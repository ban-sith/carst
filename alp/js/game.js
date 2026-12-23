'use strict';
// Yarış: kart fiziği, kazalar ve dağılma, balçık, pervaneler, ağ ve kamera.
const Game = (() => {
  const $ = id => document.getElementById(id);
  const { scene, camera } = City;
  const mini = $('mini'), mctx = mini.getContext('2d');
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const COOL = 2.0, MAXS = Phys.VMAX;
  const TAUNTS = ['OHA!', 'Kör müsün?!', 'Ehliyet nerden?', 'Arkadan daldı!', 'Sigortan var mı?', 'Fren nerde?!'];
  const ONO = ['GÜM!', 'ÇAT!', 'BAM!', 'DAN!', 'PAT!'], CHOP = ['VIJT!', 'ŞRAK!', 'KIYMA!', 'HAŞAT!'];
  const pick = a => a[(Math.random() * a.length) | 0];
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const angd = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

  let mode = 'attract', phase = 'none';
  let me = null, laps = 3, raceT = 0, goAt = 0, cdLast = 4, attractT = 0, prevRank = 1;
  const remotes = new Map(), finished = new Map();
  let slimes = [], bubbles = [], seq = 0;
  let lastSend = 0, lastHud = 0, bannerTimer = 0, helpTimer = 0, shake = 0, slowmo = 0, freeze = 0, linesOp = 0, lightsOff = true;
  const keys = {}, tkeys = {};
  let touchMode = false;
  const camA = { a: 0 };

  const DEMO = [
    { name: 'Hurdacı', color: '#ff2e63', helmet: '#2b2e3b', pattern: 'alev', horn: 'dut', num: 7, plate: 'sari' },
    { name: 'Turbo', color: '#00e5ff', helmet: '#f2f2f2', pattern: 'simsek', horn: 'dut', num: 34, plate: 'beyaz' },
    { name: 'Gece', color: '#b14cff', helmet: '#ffe156', pattern: 'dama', horn: 'dut', num: 61, plate: 'siyah' },
  ].map(sanitizeProfile);
  const demos = DEMO.map((p, i) => ({ p, car: Cars.make('demo' + i, p), pa: 0, steer: 0 }));
  demos[0].car.setDamage(5);
  demos[2].car.setDamage(2);
  [[0.9, 0.1, 0, 4, 21], [0.2, -0.6, 0, 1, 77], [0.3, -0.6, 4, 0, 140], [-1, 0.2, 0, 3, 9], [0.1, 0.6, 1, 0, 200], [0, 0.6, 2, 0, 33], [0.1, 0.6, 3, 0, 60]].forEach(([x, z, ty, ci, sd]) => Cars.scar(demos[0].car, x, z, ty, parseInt(COLORS[ci].slice(1), 16), sd));
  [[0.2, 0.6, 0, 0, 50], [-1, -0.2, 0, 5, 91], [0.9, -0.2, 1, 0, 18]].forEach(([x, z, ty, ci, sd]) => Cars.scar(demos[2].car, x, z, ty, parseInt(COLORS[ci].slice(1), 16), sd));

  // ---------- Kart ----------
  function makeKart(id, profile, slot, isMe) {
    const N = TR.n, row = Math.floor(slot / 2), col = slot % 2;
    const back = Math.round((60 + row * 75) / TR.step), i = (N - back) % N;
    const a = TR.ang[i], [nx, ny] = TR.nrm(i), off = (col ? 1 : -1) * 42;
    const car = Cars.make(id, profile);
    car.label.visible = !isMe;
    return {
      id, profile, car, x: TR.x[i] + nx * off, y: TR.y[i] + ny * off, a, vx: 0, vy: 0, w: 0, steer: 0, h: 0, vh: 0,
      pitch: 0, roll: 0, vis: 0, lean: 0, slip: 0, load: 0, gas: 0, brake: 0, edge: false, sliding: false,
      prog: i - N, lastIdx: i, lapDone: -1, done: false, time: 0, lapAt: 0, best: 0,
      slowT: 0, cool: 0, crashT: 0, invT: 0, dmg: 0, wallHits: 0, hitsTaken: 0,
      drift: 0, driftT: 0, driftQ: 0, driftTier: 0, driftCd: 0, driftOff: 0, boostT: 0, spinT: 0, draft: 0, draftT: 0, draftOn: false,
      gasAt: null, gasHeld: false, cdTouched: false, kickCd: 0,
      bumpCd: 0, wallCd: 0, rearCd: 0, skidT: 0, smokeT: 0, sparkT: 0, rumbleT: 0, rank: slot + 1, hornT: 0, flags: 0,
    };
  }
  // dünya yönünü kartın kendi eksenine çevir: [ileri, sağ]
  const loc = (k, wx, wy) => { const c = Math.cos(k.a), s = Math.sin(k.a); return [wx * c + wy * s, -wx * s + wy * c]; };
  const v3 = (k, h) => new THREE.Vector3(k.x * S, (h == null ? k.h : h) * S, k.y * S);
  const volAt = (x, y) => me ? Math.max(0.15, 1 - Math.hypot(x - me.x, y - me.y) / 1500) : 1;
  // Kart gövdesi: 3D modelle birebir eşleşecek şekilde (ön tampon 1.325, arka tampon -1.03, arka lastik ±0.75)
  const KL = 23.5, KW = 14.8, KO = 3, KC = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  // İki kart dikdörtgeni kesişiyorsa { nx, ny: ikinciden birinciye ayırma yönü, ov: iç içe geçme, cx, cy: temas noktası } döner.
  function kartOverlap(ax, ay, aa, bx, by, ba) {
    const ca = Math.cos(aa), sa = Math.sin(aa), cb = Math.cos(ba), sb = Math.sin(ba);
    const acx = ax + ca * KO, acy = ay + sa * KO, bcx = bx + cb * KO, bcy = by + sb * KO, dx = acx - bcx, dy = acy - bcy;
    if (dx * dx + dy * dy > 3100) return null;
    let best = 1e9, nx = 0, ny = 0;
    for (let i = 0; i < 4; i++) {
      const ux = i === 0 ? ca : i === 1 ? -sa : i === 2 ? cb : -sb, uy = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb;
      const ra = KL * Math.abs(ux * ca + uy * sa) + KW * Math.abs(uy * ca - ux * sa), rb = KL * Math.abs(ux * cb + uy * sb) + KW * Math.abs(uy * cb - ux * sb);
      const dist = dx * ux + dy * uy, ov = ra + rb - Math.abs(dist);
      if (ov <= 0) return null;
      if (ov < best) { best = ov; const sg = dist < 0 ? -1 : 1; nx = ux * sg; ny = uy * sg; }
    }
    // çok küçük sayısal temasları (gözle görünmeyen) yok say
    if (best < 0.35) return null;
    // temas noktası: birbirinin içine giren köşelerin ortası
    let sx = 0, sy = 0, cnt = 0;
    for (const [u, v] of KC) {
      let px = acx + ca * KL * u - sa * KW * v, py = acy + sa * KL * u + ca * KW * v, lx = (px - bcx) * cb + (py - bcy) * sb, ly = (py - bcy) * cb - (px - bcx) * sb;
      if (Math.abs(lx) <= KL + 1 && Math.abs(ly) <= KW + 1) { sx += px; sy += py; cnt++; }
      px = bcx + cb * KL * u - sb * KW * v; py = bcy + sb * KL * u + cb * KW * v; lx = (px - acx) * ca + (py - acy) * sa; ly = (py - acy) * ca - (px - acx) * sa;
      if (Math.abs(lx) <= KL + 1 && Math.abs(ly) <= KW + 1) { sx += px; sy += py; cnt++; }
    }
    return { nx, ny, ov: best, cx: cnt ? sx / cnt : (acx + bcx) / 2, cy: cnt ? sy / cnt : (acy + bcy) / 2 };
  }
  const allKarts = () => { const a = []; if (me) a.push(me); for (const r of remotes.values()) a.push(r); return a; };
  function ranking() {
    return allKarts().sort((a, b) => {
      const fa = finished.get(a.id), fb = finished.get(b.id);
      if (fa != null && fb != null) return fa - fb;
      if (fa != null) return -1;
      if (fb != null) return 1;
      return b.prog - a.prog;
    });
  }

  // ---------- Başlat / durdur ----------
  function clearRace() {
    if (me) Cars.remove(me.car);
    for (const r of remotes.values()) Cars.remove(r.car);
    for (const s of slimes) scene.remove(s.m);
    for (const b of bubbles) scene.remove(b.s);
    remotes.clear(); finished.clear(); slimes = []; bubbles = []; me = null;
  }
  function start(o) {
    clearRace();
    laps = o.laps || 3;
    o.grid.forEach((g, i) => {
      const k = makeKart(g.id, g.profile, i, g.id === o.myId);
      if (g.id === o.myId) me = k;
      else { k.tx = k.x; k.ty = k.y; k.ta = k.a; k.ts = 0; k.recv = 0; remotes.set(g.id, k); }
    });
    if (!me) me = makeKart(o.myId, DEMO[0], o.grid.length, true);
    demos.forEach(d => { d.car.root.visible = false; });
    mode = 'race'; phase = 'countdown';
    goAt = performance.now() + 3200; raceT = -3.2; cdLast = 4; prevRank = me.rank; camA.a = me.a;
    shake = slowmo = freeze = 0;
    for (const k in keys) keys[k] = false;
    for (const k in tkeys) tkeys[k] = false;
    touchMode = IS_TOUCH;
    $('hud').classList.remove('hidden');
    $('touch').classList.toggle('hidden', !IS_TOUCH);
    document.body.classList.add('racing');
    document.body.classList.toggle('touch', IS_TOUCH);
    $('help').classList.remove('off');
    clearTimeout(helpTimer); helpTimer = setTimeout(() => $('help').classList.add('off'), 9000);
    City.setStartLights(0); lightsOff = true;
    Fx.clear();
    banner('');
  }
  function stop() {
    clearRace();
    mode = 'attract'; phase = 'none';
    demos.forEach(d => { d.car.root.visible = true; });
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    document.body.classList.remove('racing', 'touch');
    $('slime').classList.remove('on'); $('impact').classList.remove('on'); $('ono').classList.remove('on'); $('game').classList.remove('impact');
    $('lines').style.opacity = 0; linesOp = 0;
    Snd.engine(false, 0, 0); Snd.squeal(0); Snd.fan(0, 1);
    City.setStartLights(0);
    banner('');
  }
  function banner(text, ms, small) {
    const el = $('banner');
    el.textContent = text;
    el.classList.toggle('small', !!small);
    el.classList.remove('pop'); void el.offsetWidth; if (text) el.classList.add('pop');
    clearTimeout(bannerTimer);
    if (text) bannerTimer = setTimeout(() => { el.textContent = ''; }, ms || 1300);
  }
  function tag(text) {
    const el = $('tag'); el.textContent = text;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  // manga tarzı çarpma karesi ve dev ses yazısı
  function impact(text) {
    const el = $('impact'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    const g = $('game'); g.classList.add('impact'); setTimeout(() => g.classList.remove('impact'), 70);
    const o = $('ono'); o.textContent = text; o.classList.remove('on'); void o.offsetWidth; o.classList.add('on');
  }

  // ---------- Hasar ve kaza ----------
  // Her darbe kartta iz bırakır. İz, kartın sahibinin ekranında oluşur ve herkese bildirilir: herkes aynı kartı görür.
  // type: 0 vuranın boyası, 1 çizik, 2 pervane kesiği, 3 yanık, 4 bariyerin lastik izi. (wx, wy): darbenin pistteki yeri
  function scarMe(k, wx, wy, type, color) {
    if (k !== me) return;
    const l = loc(k, wx - k.x, wy - k.y), lx = clamp(l[0] * S, -1.2, 1.4), lz = clamp(l[1] * S, -0.8, 0.8), seed = (Math.random() * 256) | 0, ci = Math.max(0, COLORS.indexOf(color));
    Cars.scar(k.car, lx, lz, type, parseInt(COLORS[ci].slice(1), 16), seed);
    const b36 = (x, w) => ('0' + Math.round(x).toString(36)).slice(-w);
    Room.send({ t: 'fx', k: 'scar', v: b36((lx + 2) * 100, 2) + b36((lz + 2) * 100, 2) + type + ci + b36(seed, 2) });
  }
  const DENT_ONO = ['EZİK!', 'GONK!', 'TOK!', 'PAT!', 'YAMUK!'];
  function addDamage(k, n, quiet, dir) {
    const vel = new THREE.Vector3(k.vx * S, 0, k.vy * S);
    for (let i = 0; i < n; i++) {
      if (k.dmg >= Cars.MAXDMG) break;
      k.dmg++;
      Cars.hit(k.car, k.dmg, dir).forEach(m => Cars.detach(m, vel));
    }
    if (quiet) return;
    Fx.sparks(v3(k, 15), 14);
    Snd.play('crunch', volAt(k.x, k.y));
  }
  // Sert kaza: şiddetine göre süre ve saçılma değişir; sürücü darbe yönüne göre takla atar, sonra parçalar geri toplanır.
  function crash(k, o) {
    if (k.crashT > 0 || k.invT > 0) return;
    o = o || {};
    const sp = Math.hypot(k.vx, k.vy);
    const sev = clamp(o.sev || (o.up ? 1.2 : 0.75 + sp / 520), 0.75, 1.3);
    addDamage(k, 1, true, o.dir);
    k.crashT = 1.15 + sev * 0.55; k.drift = 0; k.driftQ = 0; k.driftTier = 0; k.boostT = 0; k.draftT = 0; k.draft = 0;
    if (o.push) { k.vx += o.push[0]; k.vy += o.push[1]; } else { k.vx *= 0.62; k.vy *= 0.62; }
    k.vh = o.up || (190 * sev + Math.random() * 110); k.h = Math.max(k.h, 1);
    k.w = (o.dir && o.dir[1] ? Math.sign(o.dir[1]) : (Math.random() < 0.5 ? -1 : 1)) * (5 + Math.random() * 4.5) * sev;
    k.pitch = k.roll = 0; k.slip = 0; k.lean = 0;
    const cv = new THREE.Vector3(k.vx * S, 0, k.vy * S);
    Cars.explode(k.car, cv, o.dir, 0.9 + sev * 0.35); Cars.junk(k.car, cv, Math.round(5 + sev * 3));
    k.dizzyT = Math.max(k.dizzyT || 0, 3.2);
    Fx.emit('slime', v3(k, 18), 10, { speed: 5.5, up: 2.2, g: 16, size: 0.36, grow: 0.2, life: 0.55, color: 0xe6202e });
    Fx.boom(v3(k, 15));
    Snd.play('crash');
    if (k === me) { shake = Math.max(shake, Math.min(1.1, 0.7 + sev * 0.3)); slowmo = 0.35 + sev * 0.18; freeze = 0.055; impact(o.word || pick(ONO)); City.setFx(0.85, 1.0); Snd.musicHit(1.0); }
  }
  function recover(k) {
    const sp = Math.hypot(k.vx, k.vy) * 0.85, th = Math.atan2(k.vy, k.vx);
    const blend = sp > 30 ? th + angd(k.a, th) * 0.65 : k.a;
    k.crashT = 0; k.invT = 1.5; k.w = 0; k.steer = 0; k.pitch = k.roll = 0;
    k.vx = Math.cos(blend) * sp; k.vy = Math.sin(blend) * sp;
    Cars.reassemble(k.car);
    Snd.play('whoosh', 0.5);
  }
  // R tuşu: sıkışınca veya ters dönünce en yakın pist merkezine temizce sıfırla
  function resetKart() {
    if (mode !== 'race' || phase !== 'race' || !me || me.done) return;
    if ((me.resetCd || 0) > 0) return;
    const k = me, nr = TR.nearest(k.x, k.y);
    k.x = nr.x; k.y = nr.y; k.a = TR.ang[nr.i];
    k.vx = k.vy = k.w = 0; k.h = k.vh = 0; k.pitch = k.roll = 0; k.steer = k.vis = 0;
    k.drift = 0; k.driftQ = 0; k.driftTier = 0; k.boostT = 0; k.spinT = 0; k.draft = 0; k.draftT = 0;
    k.crashT = 0; k.invT = 1.6; k.resetCd = 1.2; k.lastIdx = nr.i + nr.t;
    camA.a = k.a;
    Cars.reassemble(k.car);
    Snd.play('whoosh', 0.6);
    tag('SIFIRLANDI!');
  }
  function stepCrash(k, dt, live) {
    k.crashT -= dt;
    const f = Math.exp(-1.0 * dt); k.vx *= f; k.vy *= f;
    k.x += k.vx * dt; k.y += k.vy * dt;
    if (k.crashT > 0.45) { k.a += k.w * dt; k.w *= Math.exp(-1.0 * dt); }
    else { const nr = TR.nearest(k.x, k.y); k.a += angd(TR.ang[nr.i], k.a) * Math.min(1, dt * 10); }
    k.vh -= 1500 * dt; k.h += k.vh * dt;
    if (k.h < 0) { k.h = 0; if (k.vh < -120) { k.vh = -k.vh * 0.42; Snd.play('thud', 0.6); Fx.sparks(v3(k, 3), 8); } else k.vh = 0; }
    k.sparkT -= dt;
    if (k.h < 3 && k.sparkT <= 0 && Math.hypot(k.vx, k.vy) > 50) { k.sparkT = 0.04; Fx.emit('spark', v3(k, 3), 2, { speed: 3, up: 1, g: 14, size: 0.3, grow: -0.5, life: 0.35 }); }
    wall(k, false);
    if (k.crashT <= 0) recover(k);
    progress(k, live);
  }

  // ---------- Yanlama, turbo, kalkış ----------
  // yanlamayı temiz bitiren, ne kadar uzun tuttuysa o kadar turbo alır
  function endDrift(k, clean) {
    const tier = k.driftTier;
    Phys.driftEnd(k, clean ? 0.6 : 0);
    k.driftCd = 0.3; k.driftQ = 0; k.driftTier = 0; k.driftT = 0;
    if (!clean || !tier) return;
    k.boostT = tier > 1 ? 1.3 : 0.7;
    Snd.play('boost', tier > 1 ? 1 : 0.7);
    tag(tier > 1 ? 'SÜPER TURBO!' : 'TURBO!');
    City.setFx(tier > 1 ? 0.9 : 0.55, tier > 1 ? 0.55 : 0.3);
    const c = Math.cos(k.a), s = Math.sin(k.a);
    Fx.emit('fire', P3(k.x - c * 22, k.y - s * 22, 9), tier > 1 ? 14 : 8, { speed: 2.5, up: 0.6, size: 0.7, life: 0.4, vx: -c * 6, vz: -s * 6 });
  }
  // ışıklar sönerken: son anda gaza basan roket gibi kalkar, erkenden basılı tutan patinaj yapar
  function launch() {
    const k = me; if (!k || k.gasAt == null || (touchMode && !k.cdTouched)) return;
    if (k.gasAt >= -0.55) { k.boostT = 1.3; tag('ROKET KALKIŞ!'); Snd.play('boost', 1); City.setFx(0.85, 0.5); }
    else { k.spinT = 1.0; tag('PATİNAJ!'); }
  }

  // ---------- Kendi kartım ----------
  function stepMe(dt) {
    const k = me; if (!k) return;
    const live = phase === 'race', T = Math.max(0, raceT);
    k.cool = Math.max(0, k.cool - dt); k.slowT = Math.max(0, k.slowT - dt);
    k.invT = Math.max(0, k.invT - dt); k.bumpCd -= dt; k.wallCd -= dt; k.rearCd -= dt; k.hornT -= dt; k.driftCd -= dt; k.kickCd -= dt; k.resetCd = Math.max(0, (k.resetCd || 0) - dt); k.dizzyT = Math.max(0, (k.dizzyT || 0) - dt);
    k.boostT = Math.max(0, k.boostT - dt); k.spinT = Math.max(0, k.spinT - dt);
    if (k.crashT > 0) { stepCrash(k, dt, live); return; }

    const brakeKey = (keys.down || tkeys.down) ? 1 : 0, gasKey = (keys.up || (touchMode && !brakeKey)) ? 1 : 0;
    const steerKey = ((keys.right || tkeys.right) ? 1 : 0) - ((keys.left || tkeys.left) ? 1 : 0);
    const drive = live && !k.done;
    const gas = drive ? gasKey : 0, brake = drive ? brakeKey : 0, fire = drive && !!(keys.fire || tkeys.fire);
    k.gas = phase === 'countdown' ? gasKey : gas; k.brake = brake;
    const n = 1 + remotes.size, comeback = n > 1 ? 1 + 0.08 * (k.rank - 1) / (n - 1) : 1;
    const boost = k.boostT > 0 ? 1 : 0;
    const vmax = MAXS * comeback * (k.slowT > 0 ? 0.6 : 1) * (1 + 0.13 * boost + 0.08 * k.draft);
    const eng = (k.spinT > 0 ? 0.3 : 1) * (1 + 0.9 * boost + 0.5 * k.draft);
    // kum ve çim: tutuş azalır, kart yavaşlar
    const mod = { grip: k.off ? 0.6 : k.edge ? 0.94 : 1, vmax: k.off ? vmax * 0.68 : vmax, eng };
    const air = k.h > 0.5;
    if (phase === 'countdown') {
      if (gasKey && !k.gasHeld) k.gasAt = raceT;
      if (!gasKey) k.gasAt = null;
      k.gasHeld = !!gasKey; if (brakeKey) k.cdTouched = true;
    }
    if (!live && !k.done) {
      // start ışıklarını beklerken: sadece direksiyon oynar
      k.vx = k.vy = k.w = 0;
      k.steer += clamp(steerKey - k.steer, -6 * dt, 6 * dt); k.vis = k.steer; k.slip = 0; k.lean = 0;
    } else if (air) {
      Phys.air(k, dt); k.slip = 0; k.lean *= Math.exp(-6 * dt);
    } else {
      // virajda geri/fren tuşuna dokununca arka atılır
      if (!k.drift && drive && brake && steerKey && k.driftCd <= 0 && k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a) > 165) {
        k.drift = steerKey; k.driftT = 0; k.driftQ = 0; k.driftTier = 0; k.driftOff = 0;
      }
      let out;
      if (k.drift) {
        out = Phys.drift(k, { gas, brake, steer: steerKey }, dt, mod);
        const sp = Math.hypot(k.vx, k.vy);
        k.driftT += dt; k.driftOff = steerKey === k.drift ? 0 : k.driftOff + dt;
        if (sp > 170) k.driftQ += dt * (brake ? 0.35 : 1);
        const tier = k.driftQ >= 1.7 ? 2 : k.driftQ >= 0.75 ? 1 : 0;
        if (tier > k.driftTier) { k.driftTier = tier; Snd.play('charge', tier); }
        if (k.driftOff > 0.12 || sp < 120 || !drive) endDrift(k, drive);
      } else out = Phys.step(k, { gas, brake: brake || (k.done && Math.hypot(k.vx, k.vy) > 25 ? 1 : 0), steer: steerKey, drag: k.slowT > 0 ? 0.5 : 0 }, dt, mod);
      k.slip = out.slipR; k.lean += (out.latG - k.lean) * Math.min(1, dt * 10); k.vis = clamp(out.delta / 0.5, -1, 1);
    }
    const c = Math.cos(k.a), s = Math.sin(k.a), fwd = k.vx * c + k.vy * s;

    // dikey: bir çarpmayla havalandıysa iniş
    const nr0 = TR.nearest(k.x, k.y);
    // kerb (virajın iç kenarındaki kabartma) ve yol dışı
    const sd0 = TR.sideOf(nr0.i, k.x, k.y), onKerb = TR.kerb[nr0.i] === (sd0 > 0 ? 1 : 2) && nr0.d > HW - 42 && nr0.d < HW + 6;
    k.edge = onKerb;
    k.off = nr0.d > HW - 3;
    // kerbe çıkan taraf kalkar: kartın sağı mı solu mu?
    k.kerb = onKerb ? (loc(k, -Math.sin(TR.ang[nr0.i]) * sd0, Math.cos(TR.ang[nr0.i]) * sd0)[1] > 0 ? 1 : -1) : 0;
    if (k.h > 0 || k.vh > 0) {
      k.vh -= 1500 * dt; k.h += k.vh * dt;
      k.pitch = clamp(k.vh / 1400, -0.35, 0.35);
      if (k.h <= 0) {
        k.h = 0; k.vh = 0; k.pitch = 0; k.roll = 0;
        Snd.play('land'); Fx.sparks(v3(k, 3), 14); shake = Math.max(shake, 0.4);
      }
    } else {
      // gazda burun hafif kalkar, sert frende dalar: keyifli süspansiyon hissi
      const targetPitch = live && !k.done ? (brake ? -0.048 : gas && fwd > 20 ? 0.03 * (1 + boost * 0.7) : 0) : 0;
      k.pitch += (targetPitch - k.pitch) * Math.min(1, dt * 8);
      k.roll *= Math.exp(-9 * dt);
    }

    // pervaneler: kanada değen paramparça olur
    if (live && !k.done && k.h < 40) {
      const fh = World.fanHit(T, k.x, k.y, 15);
      if (fh) {
        if (k.invT > 0) { k.x += fh.nx * 5; k.y += fh.ny * 5; }          // toparlanırken dışarı it
        else {
          // pervanenin değdiği yerde kesik ve yanık kalır
          scarMe(k, k.x - fh.nx * 14, k.y - fh.ny * 14, 3); scarMe(k, k.x - fh.nx * 14, k.y - fh.ny * 14, 2);
          crash(k, { push: [fh.vx * 0.7 + fh.nx * 170 - k.vx * 0.45, fh.vy * 0.7 + fh.ny * 170 - k.vy * 0.45], up: 440, word: pick(CHOP), dir: loc(k, -fh.nx, -fh.ny) });
          Snd.play('chop');
        }
      }
    }
    if (k.crashT <= 0) wall(k, live, dt);

    // diğer kartlarla çarpışma: kartlar gerçek boyutlarında birer dikdörtgen, tamponlar ve yan kasalar gerçekten değer
    if (!k.done && k.invT <= 0 && k.crashT <= 0) {
      let pushed = false;
      for (const r of remotes.values()) {
        if (r.flags & (2 | 4 | 64)) continue;
        if (Math.abs(r.h - k.h) > 26) continue;
        const hit = kartOverlap(k.x, k.y, k.a, r.x, r.y, r.a);
        if (!hit) continue;
        pushed = true;
        const nx = hit.nx, ny = hit.ny, dx = k.x - r.x, dy = k.y - r.y, dd = Math.hypot(dx, dy) || 1;
        // Kendi ekranımda arabalar asla iç içe geçmesin: çakışmanın tamamına yakınını hemen ayır
        const sep = Math.min(hit.ov * 0.96, 36);
        k.x += nx * sep; k.y += ny * sep;
        const rel = (k.vx - r.vx) * nx + (k.vy - r.vy) * ny;
        if (rel < 0) {
          // kim kime vurdu? Vuran hızının çoğunu korur, vurulan temas yönünde tokça itilir
          const mine = -(k.vx * nx + k.vy * ny), theirs = r.vx * nx + r.vy * ny, kf = theirs > mine ? 1.48 : 0.6;
          const jx = -nx * rel * kf, jy = -ny * rel * kf;
          k.vx += jx; k.vy += jy;
          // darbe merkezden uzaksa kartı döndürür: arka köşeden dürtülen kart spin atar
          if (!k.drift) k.w += clamp(((hit.cx - k.x) * jy - (hit.cy - k.y) * jx) / 259 * 0.34, -2.6, 2.6);
        } else if (rel < 30) { k.vx += nx * 18; k.vy += ny * 18; }      // yapışık kalmasınlar diye net ayırma
        // yan yana sürtünme: temas eden kartlar birbirinin hızına doğru çekilir
        const tx = -ny, ty = nx, slide = (k.vx - r.vx) * tx + (k.vy - r.vy) * ty, drag = clamp(slide, -1, 1) * Math.min(Math.abs(slide), 220 * dt);
        k.vx -= tx * drag * 0.45; k.vy -= ty * drag * 0.45;
        if (k.bumpCd <= 0) {
          k.bumpCd = 0.42;
          const cp = P3(hit.cx, hit.cy, 9), imp = -rel;
          Fx.sparks(cp, imp > 150 ? 18 : 10);
          // arkadan daldım mı?
          const fx = Math.cos(k.a), fy = Math.sin(k.a);
          if (k.rearCd <= 0 && (-dx * fx - dy * fy) / dd > 0.7 && fx * Math.cos(r.a) + fy * Math.sin(r.a) > 0.5 && imp > 90) {
            k.rearCd = 2.5;
            Room.send({ t: 'fx', k: 'rear', v: r.id + '|' + ((Math.random() * TAUNTS.length) | 0) });
          }
          // karşıdakinin boyası temas yerinde kalır; sert vuruşta çizik de olur
          if (imp > 35) { scarMe(k, hit.cx, hit.cy, 0, r.profile.color); if (imp > 140) scarMe(k, hit.cx, hit.cy, 1); }
          if (imp > 330) { crash(k, { dir: loc(k, -nx, -ny) }); break; }
          if (imp > 175) {
            addDamage(k, 1, false, loc(k, -nx, -ny));
            k.vh = Math.max(k.vh, 85); k.dizzyT = Math.max(k.dizzyT || 0, 1.8);
            Cars.jolt(k.car, 1); Cars.jolt(r.car, 0.8);
            cp.y += 2; Fx.ono(cp, 'ÇAT!');
            shake = Math.max(shake, 0.62); freeze = Math.max(freeze, 0.032); City.setFx(0.35, 0.65); Snd.musicHit(0.75);
          } else if (imp > 55) {
            Cars.jolt(k.car, 0.6); Cars.jolt(r.car, 0.45); Snd.musicHit(0.35);
            if (Cars.dent(k.car, loc(k, -nx, -ny))) { Snd.play('crunch', 0.6); cp.y += 2; Fx.ono(cp, pick(DENT_ONO)); shake = Math.max(shake, 0.36); }
            else { Snd.play('thud', Math.min(0.95, 0.35 + imp / 240)); shake = Math.max(shake, 0.25); }
          } else { Cars.jolt(k.car, 0.3); Snd.play('thud', 0.3); shake = Math.max(shake, 0.14); }
        }
      }
      // kart itişmesi seni bariyerin içine itmesin
      if (pushed && k.crashT <= 0) wall(k, false, dt);
    }

    // rüzgar gölgesi: birinin tam arkasında gidince hava seni çeker
    let behind = false;
    if (drive && fwd > 200 && k.crashT <= 0) for (const r of remotes.values()) {
      if (r.flags & (2 | 4)) continue;
      const dx = r.x - k.x, dy = r.y - k.y, along = dx * c + dy * s, lat = -dx * s + dy * c;
      if (along > 34 && along < 300 && Math.abs(lat) < 30 + along * 0.07 && r.vx * c + r.vy * s > 180) { behind = true; break; }
    }
    k.draftT = behind ? Math.min(1.5, k.draftT + dt) : Math.max(0, k.draftT - dt * 1.4);
    k.draft = clamp((k.draftT - 0.35) / 0.7, 0, 1);
    if (k.draft >= 1 && !k.draftOn) { k.draftOn = true; tag('RÜZGAR GÖLGESİ!'); Snd.play('whoosh', 0.5); } else if (k.draft < 0.15) k.draftOn = false;

    // yolda kalan parçalar: üstünden geçen sarsılır, parça savrulur
    if (k.crashT <= 0 && k.h < 4 && Math.hypot(k.vx, k.vy) > 70 && Cars.kick(k.x, k.y, 17, k.vx, k.vy) && k.kickCd <= 0) {
      k.kickCd = 0.25; k.pitch = 0.09; k.roll = (Math.random() - 0.5) * 0.16;
      Snd.play('thud', 0.5); shake = Math.max(shake, 0.22);
    }

    progress(k, live);

    // balçık at
    if (fire && k.cool <= 0 && k.crashT <= 0) {
      k.cool = COOL;
      const sp = Math.max(0, fwd) + 650;
      const b = { id: k.id + ':' + (seq++), owner: k.id, x: k.x + c * 30, y: k.y + s * 30, vx: c * sp, vy: s * sp };
      addSlime(b);
      Room.send({ t: 'fire', b: { id: b.id, x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) } });
      Snd.play('slimeFire');
    }

    k.rank = ranking().indexOf(k) + 1;
    if (live && k.rank < prevRank && T > 2) tag('GEÇTİN!');
    prevRank = k.rank;
  }
  function wall(k, live, dt) {
    const nr = TR.nearest(k.x, k.y), lim = HW - 16 + TR.extAt(nr.i, k.x, k.y);
    if (nr.d <= lim) return;
    const nx = (k.x - nr.x) / nr.d, ny = (k.y - nr.y) / nr.d;
    k.x = nr.x + nx * lim; k.y = nr.y + ny * lim;
    const vn = k.vx * nx + k.vy * ny;
    if (vn <= 0) return;
    const tan = -k.vx * ny + k.vy * nx;
    k.vx -= nx * vn * 1.35; k.vy -= ny * vn * 1.35;
    if (!live || k.crashT > 0) return;
    const cp = P3(k.x + nx * 18, k.y + ny * 18, 12);
    if (k.drift) { k.driftQ = 0; k.driftTier = 0; }                  // duvara değen turbo alamaz
    if (vn > 300 && k.invT <= 0) { k.wallHits++; scarMe(k, k.x + nx * 14, k.y + ny * 14, 4); scarMe(k, k.x + nx * 14, k.y + ny * 14, 1); crash(k, { dir: loc(k, nx, ny) }); return; }
    if (vn > 90 && k.wallCd <= 0) {
      k.wallCd = 0.5; k.wallHits++;
      // bariyerin lastiği değdiği yanda siyah iz bırakır
      scarMe(k, k.x + nx * 14, k.y + ny * 14, 4); if (vn > 170) scarMe(k, k.x + nx * 14, k.y + ny * 14, 1);
      if (k.drift) endDrift(k, false);
      // lastik bariyer kartı yola doğru çevirir
      const sg = tan >= 0 ? 1 : -1, ta = Math.atan2(sg * nx - ny * 0.25, -sg * ny - nx * 0.25);
      k.a += angd(ta, k.a) * 0.45; k.w *= 0.3;
      if (vn > 170) { addDamage(k, 1, false, loc(k, nx, ny)); cp.y += 2; Fx.ono(cp, 'ÇAT!'); } else if (vn > 120 && Cars.dent(k.car, loc(k, nx, ny))) Snd.play('crunch', 0.5); else Snd.play('thud', 0.7);
      Fx.sparks(cp, 12); shake = Math.max(shake, Math.min(0.7, vn / 450));
    } else if (Math.abs(tan) > 160) {
      // sürtünerek gitmek yavaşlatır (kare hızından bağımsız)
      const fr = Math.exp(-2.0 * (dt || 1 / 60)); k.vx *= fr; k.vy *= fr;
      Fx.sparks(cp, 1);
      k.scr = (k.scr || 0) - 1;
      if (k.scr <= 0) { k.scr = 7; Snd.play('scrape', 0.6); }
      if ((k.rubN = (k.rubN || 0) + 1) % 40 === 0) scarMe(k, k.x + nx * 14, k.y + ny * 14, 4);
    }
  }
  function progress(k, live) {
    const nr = TR.nearest(k.x, k.y), N = TR.n, idx = nr.i + nr.t;
    k.prog += wrapIdx(idx - k.lastIdx); k.lastIdx = idx;
    const lapNow = Math.floor(k.prog / N);
    if (live && !k.done && lapNow > k.lapDone) {
      k.lapDone = lapNow;
      // tur süresi: ilk tur start ışığından, sonrakiler çizgiden çizgiye ölçülür
      let lapTxt = '';
      if (k.lapDone >= 1) {
        const lt = raceT - k.lapAt; k.lapAt = raceT;
        if (!k.best || lt < k.best) k.best = lt;
        Room.send({ t: 'lap', best: k.best });
        lapTxt = fmtLap(lt);
        if (!record || lt < record) {
          const first = !record; record = lt;
          try { localStorage.setItem(REC_KEY, lt.toFixed(3)); } catch (e) {}
          if (!first) tag('REKOR! ' + lapTxt);
        }
      }
      if (k.lapDone >= laps) {
        k.done = true; k.time = raceT; finished.set(k.id, raceT);
        Snd.play('finish');
        banner((ranking().indexOf(k) + 1) + '. oldun!', 2500);
        Room.send({ t: 'finish', time: raceT, wall: k.wallHits, taken: k.hitsTaken, dmg: k.dmg });
      } else if (k.lapDone >= 1) {
        Snd.play('lap');
        banner((k.lapDone === laps - 1 ? 'Son tur!' : 'Tur ' + (k.lapDone + 1)) + ' · ' + lapTxt, 1600, true);
      }
    }
  }

  // ---------- Efektler (her kart için) ----------
  function kartFx(k, dt, isMe) {
    const sp = Math.hypot(k.vx, k.vy), crashing = isMe ? k.crashT > 0 : !!(k.flags & 4);
    if (isMe) k.sliding = !crashing && k.h <= 1 && (!!k.drift || (k.slip > 1.1 && sp > 110) || (k.brake && sp > 230));
    const tier = isMe ? k.driftTier : (k.flags & 256 ? 2 : k.flags & 128 ? 1 : 0), boosting = isMe ? k.boostT > 0 : !!(k.flags & 16);
    const sliding = isMe ? k.sliding : !!(k.flags & 8) && k.h <= 1;
    const c = Math.cos(k.a), s = Math.sin(k.a), ex = k.x - c * 20 - s * 9, ey = k.y - s * 20 + c * 9;      // egzozun ucu
    if (sliding) {
      k.skidT -= dt;
      if (k.skidT <= 0) {
        k.skidT = 0.02; k.puff = !k.puff;
        const yaw = -Math.atan2(k.vy, k.vx);
        for (const sd of [-1, 1]) {
          const wx = k.x - c * 12.4 - s * sd * 12, wy = k.y - s * 12.4 + c * sd * 12;
          Skids.add(wx * S, wy * S, yaw);
          if (k.puff && sd === (k.puffSide = -(k.puffSide || 1))) Fx.emit('tire', P3(wx, wy, 4), 1, { speed: 0.8, up: 0.5, size: 0.55, grow: 2.2, life: 0.55, color: tier > 1 ? 0xff9be6 : tier === 1 ? 0x9be2ff : undefined });
        }
      }
    }
    // yanlama dolunca arka tekerlerden renkli kıvılcım, turboda egzozdan alev
    k.fxT = (k.fxT || 0) - dt;
    if (!crashing && k.fxT <= 0 && (tier || boosting || (isMe && k.spinT > 0))) {
      k.fxT = 0.035;
      if (tier) for (const sd of [-1, 1]) Fx.emit('spark', P3(k.x - c * 12.4 - s * sd * 12, k.y - s * 12.4 + c * sd * 12, 3), 1, { speed: 2.2, up: 1.6, g: 12, size: 0.42, grow: -0.6, life: 0.3, color: tier > 1 ? 0xff4ad8 : 0x4ad8ff });
      if (boosting) {
        // turbo: egzozdan mavi çekirdekli alev, kendi kartımda ekrandan geçen hız çizgileri
        Fx.emit('fire', P3(ex, ey, k.h + 7), 1, { speed: 0.8, up: 0.3, size: 0.6, life: 0.22, vx: -c * 5, vz: -s * 5 });
        Fx.emit('fire', P3(ex, ey, k.h + 7), 1, { speed: 0.3, up: 0.1, size: 0.3, life: 0.12, vx: -c * 4, vz: -s * 4, color: 0x4aa8ff });
        if (isMe && sp > 200) for (let j = 0; j < 2; j++) {
          const ux = k.vx / sp, uy = k.vy / sp, f = (16 + Math.random() * 16) / S, l = (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 6) / S;
          Fx.emit('streak', P3(k.x + ux * f - uy * l, k.y + uy * f + ux * l, (0.5 + Math.random() * 4.5) / S), 1, { speed: 0, spread: 0, size: 0.24, grow: 0, life: 0.4, vx: -ux * 26, vz: -uy * 26 });
        }
      }
      if (isMe && k.spinT > 0) for (const sd of [-1, 1]) Fx.emit('tire', P3(k.x - c * 12.4 - s * sd * 12, k.y - s * 12.4 + c * sd * 12, 4), 1, { speed: 1.2, up: 0.8, size: 0.6, grow: 2.4, life: 0.5 });
    }
    k.smokeT -= dt;
    if (k.dmg >= 5 && k.smokeT <= 0 && !crashing) {
      k.smokeT = k.dmg >= 9 ? 0.07 : 0.16;
      Fx.emit('smoke', P3(k.x - c * 6 - s * 7, k.y - s * 6 + c * 7, k.h + 14), 1, { speed: 0.6, up: 1.8, size: 0.5, grow: 2.2, life: 0.9 });
      if (k.dmg >= 9) Fx.emit('fire', P3(k.x - c * 6 - s * 7, k.y - s * 6 + c * 7, k.h + 12), 1, { speed: 0.5, up: 1.4, size: 0.5, life: 0.35 });
    }
    // eksik tekerlekle giden kartın o köşesi yere sürtüp kıvılcım saçar
    if (!crashing && k.h <= 1 && sp > 70 && k.car && k.car.detached) {
      k.rimT = (k.rimT || 0) - dt;
      if (k.rimT <= 0) {
        k.rimT = 0.055;
        const det = k.car.detached;
        for (const [wk, lx, lz] of [['wFL', 16.4, -11.2], ['wFR', 16.4, 11.2], ['wRL', -12.4, -12], ['wRR', -12.4, 12]]) {
          if (det[wk]) Fx.emit('spark', P3(k.x + c * lx - s * lz, k.y + s * lx + c * lz, 2.5), 1, { speed: 3.5, up: 1.4, g: 16, size: 0.32, grow: -0.6, life: 0.3 });
        }
      }
    }
    if (crashing || k.h > 1) return;
    // ıslak yol: arka tekerler hızla ince su serpintisi kaldırır; kumda ve çimde toz
    k.sprayT = (k.sprayT || 0) - dt;
    if (sp > 150 && k.sprayT <= 0) {
      k.sprayT = 0.045; k.spraySide = -(k.spraySide || 1);
      const sd = k.spraySide, q = Math.min(1, (sp - 150) / 250), wx = k.x - c * 17 - s * sd * 12, wy = k.y - s * 17 + c * sd * 12;
      if (k.off) Fx.emit('smoke', P3(wx, wy, 3), 1, { speed: 1.2, up: 0.9, size: 0.7, grow: 2.4, life: 0.6, color: 0xc9b8a8 });
      else Fx.emit('mist', P3(wx, wy, 4), 1, { speed: 0.5, up: 1.1 + q, size: 0.45 + q * 0.3, grow: 2.6, life: 0.32 + q * 0.2, vx: k.vx * S * 0.3, vz: k.vy * S * 0.3 });
    }
    // gazdan ayak çekince egzoz alev tükürür
    if (isMe) {
      if (k.pGas && !k.gas && sp > 300) Fx.emit('fire', P3(ex, ey, 7), 5, { speed: 1.4, up: 0.4, size: 0.4, life: 0.2, vx: -c * 6, vz: -s * 6 });
      k.pGas = k.gas;
    }
  }

  // ---------- Diğer oyuncular ----------
  // Uzaktaki kart kerbde mi, yol dışında mı: ağdan gelmez, konumundan hesaplanır (birkaç karede bir).
  function trackSide(k) {
    const nr = TR.nearest(k.x, k.y), sd = TR.sideOf(nr.i, k.x, k.y), on = TR.kerb[nr.i] === (sd > 0 ? 1 : 2) && nr.d > HW - 42 && nr.d < HW + 6;
    k.off = nr.d > HW - 3;
    k.kerb = on && k.h < 2 && !(k.flags & 4) ? (loc(k, -Math.sin(TR.ang[nr.i]) * sd, Math.cos(TR.ang[nr.i]) * sd)[1] > 0 ? 1 : -1) : 0;
  }
  function stepRemotes(dt) {
    const now = performance.now();
    for (const r of remotes.values()) {
      r.hornT -= dt;
      if (!r.recv) continue;
      const age = Math.min(0.12, (now - r.recv) / 1000);
      const px = r.tx + r.vx * age, py = r.ty + r.vy * age, dx = px - r.x, dy = py - r.y;
      const f = Math.min(1, dt * 12);
      if (dx * dx + dy * dy > 300 * 300) { r.x = px; r.y = py; } else { r.x += dx * f; r.y += dy * f; }
      r.a += angd(r.ta, r.a) * f; r.pitch += angd(r.tp, r.pitch) * f; r.roll += angd(r.tr, r.roll) * f;
      r.steer += (r.ts - r.steer) * f; r.h += (r.th - r.h) * f;
      if (!(r.flags & 4) && r.h < 4) Cars.kick(r.x, r.y, 17, r.vx, r.vy);
      kartFx(r, dt, false);
    }
  }

  // ---------- Balçık ----------
  const slimeG = new THREE.SphereGeometry(0.42, 12, 8);
  const slimeM = toon(0x7dff3a, { emissive: 0x2f9a00 });
  function addSlime(b) {
    const m = ink(new THREE.Mesh(slimeG, slimeM), 0.05);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x7dff3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    gl.scale.set(2.2, 2.2, 1); m.add(gl);
    scene.add(m);
    slimes.push(Object.assign(b, { m, age: 0 }));
  }
  function pop(b) {
    if (b.dead) return;
    b.dead = true; scene.remove(b.m);
    const p = P3(b.x, b.y, b.z || 15);
    Fx.emit('slime', p, 18, { speed: 4, up: 1.5, g: 14, size: 0.45, grow: 0.3, life: 0.7 });
    Snd.play('splat', volAt(b.x, b.y));
  }
  function stepSlimes(dt) {
    for (const b of slimes) {
      if (b.dead) continue;
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      b.z = 20 + Math.sin(Math.min(1, b.age / 1.1) * Math.PI) * 26;
      b.m.position.copy(P3(b.x, b.y, b.z));
      const sq = 1 + Math.sin(b.age * 25) * 0.15; b.m.scale.set(sq, 1 / sq, sq);
      if (b.age > 1.1 || TR.nearest(b.x, b.y).d > HW + 25 + 70) { pop(b); continue; }
      if (me && phase === 'race' && b.owner !== me.id && !me.done && me.crashT <= 0 && (b.x - me.x) ** 2 + (b.y - me.y) ** 2 < 30 * 30 && Math.abs(me.h - b.z) < 50) {
        pop(b);
        me.slowT = 2.2; me.hitsTaken++;
        Room.send({ t: 'hit', by: b.owner, bid: b.id });
        const w = $('slime'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on');
        clearTimeout(stepSlimes.t); stepSlimes.t = setTimeout(() => w.classList.remove('on'), 2300);
        banner('BALÇIKLANDIN!', 1100, true);
        continue;
      }
      for (const r of remotes.values()) if (r.id !== b.owner && !(r.flags & 6) && (b.x - r.x) ** 2 + (b.y - r.y) ** 2 < 30 * 30) { pop(b); break; }
    }
    slimes = slimes.filter(b => !b.dead);
  }

  // ---------- Laf balonları ----------
  function bubble(k, text) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: canvasTex(512, 128, (c, w, h) => {
        c.font = '800 60px "Russo One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const tw = Math.min(w - 10, c.measureText(text).width + 50);
        c.fillStyle = '#fff'; c.strokeStyle = '#0b0820'; c.lineWidth = 8; c.lineJoin = 'round';
        c.beginPath(); c.roundRect((w - tw) / 2, 10, tw, h - 34, 26); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(w / 2 - 14, h - 26); c.lineTo(w / 2, h - 4); c.lineTo(w / 2 + 14, h - 26); c.fill(); c.stroke();
        c.fillRect(w / 2 - 12, h - 34, 24, 10);
        c.fillStyle = '#0b0820'; c.fillText(text, w / 2, h / 2 - 8);
      }), depthTest: false, transparent: true,
    }));
    s.scale.set(5, 1.25, 1); s.renderOrder = 11; scene.add(s);
    bubbles.push({ s, k, t: 0 });
  }
  function stepBubbles(dt) {
    for (const b of bubbles) {
      b.t += dt;
      b.s.position.copy(v3(b.k, b.k.h + 70 + b.t * 20));
      const p = Math.min(1, b.t * 6); b.s.scale.set(5 * p, 1.25 * p, 1);
      b.s.material.opacity = b.t > 1.6 ? Math.max(0, 1 - (b.t - 1.6) * 3) : 1;
    }
    bubbles = bubbles.filter(b => { if (b.t > 2) { scene.remove(b.s); return false; } return true; });
  }

  // ---------- Ağdan gelenler ----------
  function onStates(m) {
    const p = m.p || {}, now = performance.now();
    for (const id in p) {
      if (me && id === me.id) continue;
      const r = remotes.get(id), s = p[id];
      if (!r || !Array.isArray(s)) continue;
      r.tx = +s[0] || 0; r.ty = +s[1] || 0; r.ta = +s[2] || 0; r.vx = +s[3] || 0; r.vy = +s[4] || 0;
      r.prog = +s[5] || 0; r.th = +s[6] || 0; r.tp = +s[7] || 0; r.tr = +s[8] || 0;
      const fl = s[9] | 0, pk = s[10] | 0, dmg = Math.min(Cars.MAXDMG, pk & 15), vel = new THREE.Vector3(r.vx * S, 0, r.vy * S);
      if (!r.recv) { r.x = r.tx; r.y = r.ty; r.a = r.ta; r.pitch = r.tp; r.roll = r.tr; r.h = r.th; }
      if (dmg > r.dmg) {
        r.dmg = dmg;
        Cars.setState(r.car, pk).forEach(mm => Cars.detach(mm, vel));
        Fx.sparks(v3(r, 15), 10);
        if (!(fl & 4)) Snd.play('crunch', volAt(r.x, r.y) * 0.8);
      } else if (dmg === r.dmg && pk !== r.pk) Cars.setState(r.car, pk);      // parça kopmadan ezildi
      r.pk = pk;
      if ((fl & 4) && !(r.flags & 4)) { Cars.explode(r.car, vel); Cars.junk(r.car, vel, 5); Fx.boom(v3(r, 15)); Fx.ono(v3(r, 70), pick(ONO)); Snd.play('crash', volAt(r.x, r.y)); }
      if (!(fl & 4) && (r.flags & 4)) Cars.reassemble(r.car);
      r.flags = fl; r.ts = clamp(+s[13] || 0, -1, 1);
      r.recv = now;
    }
  }
  function onFire(m) {
    if (mode !== 'race' || !m.b || (me && m.b.owner === me.id)) return;
    const b = m.b;
    addSlime({ id: b.id, owner: b.owner, x: +b.x, y: +b.y, vx: +b.vx, vy: +b.vy });
    Snd.play('slimeFire', volAt(b.x, b.y));
  }
  function onHit(m) {
    if (mode !== 'race') return;
    const b = slimes.find(x => x.id === m.bid);
    if (b) pop(b);
    if (me && m.by === me.id) { Snd.play('ding'); tag('İSABET!'); }
  }
  function onHorn(m) {
    if (mode !== 'race' || (me && m.id === me.id)) return;
    const r = remotes.get(m.id); if (!r) return;
    r.hornT = 0.8; Snd.horn(r.profile.horn, volAt(r.x, r.y) * 0.8);
  }
  function onFx(m) {
    if (m.k === 'scar') {
      if (mode !== 'race' || (me && m.id === me.id)) return;
      const r = remotes.get(m.id), v = String(m.v), n2 = (a, b) => parseInt(v.slice(a, b), 36) || 0;
      if (r) Cars.scar(r.car, clamp(n2(0, 2) / 100 - 2, -1.2, 1.4), clamp(n2(2, 4) / 100 - 2, -0.8, 0.8), Math.min(4, n2(4, 5)), parseInt(COLORS[n2(5, 6) % COLORS.length].slice(1), 16), n2(6, 8) & 255);
      return;
    }
    if (mode !== 'race' || m.k !== 'rear') return;
    const [vid, ti] = String(m.v).split('|');
    const victim = vid === (me && me.id) ? me : remotes.get(vid);
    if (!victim) return;
    bubble(victim, TAUNTS[(+ti || 0) % TAUNTS.length]);
    Snd.play('alarm', volAt(victim.x, victim.y));
  }
  function onFin(m) { if (mode === 'race') finished.set(m.id, +m.time || 0); }
  function onLeft(m) { const r = remotes.get(m.id); if (r) { Cars.remove(r.car); remotes.delete(m.id); } }
  function horn() {
    if (mode !== 'race' || !me) return;
    me.hornT = 0.8; Snd.horn(me.profile.horn, 1); Room.send({ t: 'horn' });
  }
  function sendState() {
    const k = me, r2 = x => Math.round(x * 100) / 100;
    const flags = (k.slowT > 0 ? 1 : 0) | (k.done ? 2 : 0) | (k.crashT > 0 ? 4 : 0) | (k.sliding ? 8 : 0) | (k.boostT > 0 ? 16 : 0) | (k.invT > 0 ? 64 : 0) | (k.driftTier === 1 ? 128 : 0) | (k.driftTier === 2 ? 256 : 0);
    Room.send({ t: 'st', s: [Math.round(k.x), Math.round(k.y), r2(k.a), Math.round(k.vx), Math.round(k.vy), Math.round(k.prog * 10) / 10, Math.round(k.h), r2(k.pitch), r2(k.roll), flags, Cars.pack(k.car), k.wallHits, k.hitsTaken, r2(k.vis)] });
  }

  // ---------- Kamera ----------
  const camPos = new THREE.Vector3(80, 30, 120), look = new THREE.Vector3();
  let camDist = 6, camH = 2.2, camY = 0;
  // kamera pistin dışına (ağaçların, direklerin içine) çıkmasın
  function keepOnTrack(p) {
    const cn = TR.nearest(p.x / S, p.z / S), lim = HW + 6 + TR.extAt(cn.i, p.x / S, p.z / S);
    if (cn.d > lim) { const f = lim / cn.d; p.x = (cn.x + (p.x / S - cn.x) * f) * S; p.z = (cn.y + (p.z / S - cn.y) * f) * S; }
  }
  function cameraRace(dt) {
    const k = me, sp = Math.hypot(k.vx, k.vy), sp01 = Math.min(1.15, sp / MAXS), crashing = k.crashT > 0;
    const lookBack = !!(keys.rear || tkeys.rear) && !crashing;
    const fwd = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a);
    let ta = k.a;
    // kamera hız yönüne de bakar: kart kayınca burnunun içeri döndüğü görünür
    if (crashing) ta = sp > 50 ? Math.atan2(k.vy, k.vx) : camA.a;
    else if (sp > 60 && fwd > 0) ta = k.a + angd(Math.atan2(k.vy, k.vx), k.a) * 0.6;
    camA.a += angd(ta, camA.a) * Math.min(1, dt * (crashing ? 2.5 : 6.5));
    const viewA = lookBack ? k.a + Math.PI : camA.a;
    const fx = Math.cos(viewA), fz = Math.sin(viewA), e = Math.min(1, dt * 4);
    camDist += ((crashing ? 8.5 : 5.2 + sp01 * 1.5) - camDist) * e;
    camH += ((crashing ? 3.3 : 1.95 + sp01 * 0.3) - camH) * e;
    camY += (Math.min(k.h, 200) * S * 0.7 - camY) * Math.min(1, dt * 8);
    const px = k.x * S, pz = k.y * S, side = lookBack ? 0 : clamp(k.lean, -2.5, 2.5) * 0.2;
    camPos.set(px - fx * camDist + fz * side, camY + camH, pz - fz * camDist - fx * side);
    keepOnTrack(camPos);
    camera.position.copy(camPos);
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 0.5; camera.position.y += (Math.random() - 0.5) * shake * 0.5; shake = Math.max(0, shake - dt * 2.2); }
    else if (!crashing && sp01 > 0.78) { const r = (sp01 - 0.78) * 0.14 + (k.boostT > 0 ? 0.04 : 0); camera.position.x += (Math.random() - 0.5) * r; camera.position.y += (Math.random() - 0.5) * r; }
    look.set(px + fx * 2.6, camY + 0.8, pz + fz * 2.6);
    camera.lookAt(look);
    if (!lookBack) camera.rotateZ(clamp(k.lean, -2.5, 2.5) * 0.012);
    const fov = 60 + sp01 * 18 + (k.boostT > 0 ? 9 : 0);
    if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
    const lo = crashing ? 0 : Math.max(clamp((sp01 - 0.72) / 0.28, 0, 1) * 0.42, k.draft * 0.5, k.boostT > 0 ? 0.6 : 0);
    if (Math.abs(lo - linesOp) > 0.02) { linesOp = lo; $('lines').style.opacity = lo.toFixed(2); }
    if (!crashing) {
      const blur = k.boostT > 0 ? 0.62 : Math.max(0, (sp01 - 0.88) / 0.22 * 0.35);
      if (blur > 0.01) City.setFx(blur, null);
    }
  }
  function cameraAttract(dt) {
    const P = demos[0].car.root.position, t = attractT * 0.15;
    const want = new THREE.Vector3(P.x + Math.cos(t) * 8.5, 2.6 + Math.sin(t * 0.7) * 1.1, P.z + Math.sin(t) * 8.5);
    keepOnTrack(want);
    camPos.lerp(want, Math.min(1, dt * 3));
    camera.position.copy(camPos);
    camera.lookAt(P.x, 0.8, P.z);
    if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
  }

  // ---------- Mini harita ve gösterge ----------
  const MM = { s: Math.min(340 / WORLD.w, 236 / WORLD.h) };
  MM.ox = (360 - WORLD.w * MM.s) / 2; MM.oy = (250 - WORLD.h * MM.s) / 2;
  function drawMini() {
    const c = mctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 360, 250);
    c.setTransform(MM.s, 0, 0, MM.s, MM.ox, MM.oy);
    c.lineJoin = 'round';
    c.beginPath(); for (let i = 0; i <= TR.n; i += 4) c.lineTo(TR.x[i % TR.n], TR.y[i % TR.n]); c.closePath();
    c.strokeStyle = '#c94330'; c.lineWidth = 2 * HW + 52; c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = '#4e5d58'; c.lineWidth = 2 * HW; c.stroke();
    c.fillStyle = '#fbf4e2'; c.fillRect(TR.x[0] - 20, TR.y[0] - HW, 40, 2 * HW);
    c.fillStyle = '#e86a24'; for (const f of World.fans) { c.beginPath(); c.arc(f.x, f.y, 55, 0, 7); c.fill(); }
    for (const k of remotes.values()) { c.fillStyle = k.profile.color; c.beginPath(); c.arc(k.x, k.y, 90, 0, 7); c.fill(); }
    if (me) {
      c.fillStyle = '#241e1a'; c.beginPath(); c.arc(me.x, me.y, 165, 0, 7); c.fill();
      c.fillStyle = me.profile.color; c.beginPath(); c.arc(me.x, me.y, 118, 0, 7); c.fill();
    }
  }
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
  // tur süresi yüzde bir saniye hassasiyetle yazılır
  const fmtLap = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  // bu bilgisayardaki en iyi tur (pist değişirse eski rekor sayılmaz)
  const REC_KEY = 'carst3d-rekor-' + TR.n + '-' + Math.round(TR.n * TR.step);
  let record = 0, bestShown = -1;
  try { record = +localStorage.getItem(REC_KEY) || 0; } catch (e) {}
  function hud() {
    if (!me) return;
    $('hLap').textContent = 'Tur ' + Math.min(laps, Math.max(1, me.lapDone + 1)) + '/' + laps;
    $('hTime').textContent = fmt(me.done ? me.time : raceT);
    const bv = me.best || -record;                        // bu yarışta tur atılmadıysa eski rekor gösterilir
    if (bv !== bestShown) { bestShown = bv; $('hBest').textContent = me.best ? 'En iyi tur ' + fmtLap(me.best) : record ? 'Rekorun ' + fmtLap(record) : ''; }
    $('hPos').textContent = me.rank + '.';
    $('hOf').textContent = '/' + (1 + remotes.size);
    $('hSpeed').textContent = Math.round(Math.hypot(me.vx, me.vy) * 0.18);
    $('hDmg').textContent = me.dmg === 0 ? 'Sapasağlam' : me.dmg < 4 ? 'Çizik' : me.dmg < 8 ? 'Hurda' : me.dmg < 10 ? 'Tam hurda' : 'Üç tekerlek';
    const f = $('hCoolFill'); f.style.width = (100 * (1 - me.cool / COOL)) + '%'; f.classList.toggle('ready', me.cool <= 0);
  }
  function sounds(dt) {
    const k = me, sp = Math.hypot(k.vx, k.vy), ground = k.h <= 0.5, crashing = k.crashT > 0;
    k.load += ((k.gas ? 1 : 0) - k.load) * Math.min(1, dt * 9);
    let rpm = Math.max(clamp(sp / MAXS, 0, 1.1), k.load * 0.22, k.spinT > 0 && k.gas ? 0.85 : 0);        // kalkışta santrifüj debriyaj kaçırır
    if (phase === 'countdown') rpm = k.load * 0.5;
    else if (!ground && k.gas) rpm = Math.min(1.15, rpm + 0.18);       // havada tekerler boşa döner
    Snd.engine(!crashing, rpm, k.load);
    // en yakın pervanenin uğultusu
    let fd = 1e9, ff = null;
    for (const f of World.fans) { const d = Math.hypot(f.x - k.x, f.y - k.y) - f.R; if (d < fd) { fd = d; ff = f; } }
    Snd.fan(ff ? clamp(1 - fd / 380, 0, 1) : 0, ff ? ff.blades * Math.abs(ff.w) / 6.283 : 1);
    let sq = 0;
    if (ground && !crashing) {
      sq = clamp((k.slip - 0.95) * 1.4, 0, 1) * clamp((sp - 100) / 150, 0, 1);
      if (k.brake && sp > 230) sq = Math.max(sq, 0.4);
      if (k.drift) sq = Math.max(sq, 0.5); else if (k.spinT > 0) sq = Math.max(sq, 0.6);
    }
    Snd.squeal(sq);
    // müziği hıza, drifte ve turboya göre canlı şekillendir
    Snd.musicDyn(clamp(sp / MAXS, 0, 1.15), k.boostT > 0, !!k.drift);
    // kerb tırtıkları
    if (k.edge && ground && !crashing && sp > 90) {
      k.rumbleT -= dt;
      if (k.rumbleT <= 0) { k.rumbleT = Math.max(0.045, 26 / sp); Snd.play('rumble', 0.55); shake = Math.max(shake, 0.07); }
    }
  }

  // menüdeki gösteri kartları pervanelerin yanından dolaşsın
  function demoOff(fi, off) {
    let w = 0, t = 0, n = 0;
    for (const f of World.fans) {
      const d = Math.abs(wrapIdx(fi - f.i)), k = clamp(1.7 - d / 22, 0, 1);
      if (k <= 0) continue;
      w = Math.max(w, k); n++;
      t += Math.abs(f.off) > 50 ? -Math.sign(f.off) * 52 : (off < 0 ? -1 : 1) * Math.min(72, f.R + 32);
    }
    return n ? off + (t / n - off) * w : off;
  }

  // ---------- Döngü ----------
  let last = performance.now();
  // 120-240 Hz ekranlarda her tazelemede çizmek bilgisayarı boşuna yorar: 60 kare/sn'nin altına düşmeyecek
  // şekilde tazelemelerin bir kısmı atlanır (144 Hz -> 72, 120 -> 60, 240 -> 60).
  let rafPrev = 0, rafN = 0, rafSum = 0, rafSkip = 1, rafI = 0, frames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const d = now - rafPrev; rafPrev = now;
    if (d > 2 && d < 40 && rafN < 90) { rafSum += d; if (++rafN === 90) rafSkip = Math.max(1, Math.floor((1000 / (rafSum / 90) + 3) / 60)); }
    if (++rafI % rafSkip) return;
    frames++;
    tick(now);
  }
  function tick(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    // kaza anı: kısa donma, ardından ağır çekim (sadece kendi kartım ve efektler)
    let ldt = dt;
    if (freeze > 0) { freeze -= dt; ldt = 0; } else if (slowmo > 0) { slowmo -= dt; ldt = dt * 0.3; }
    let wt;
    if (mode === 'race') {
      raceT = (now - goAt) / 1000;
      if (phase === 'countdown') {
        const c = Math.ceil(-raceT);
        if (c !== cdLast && c >= 1 && c <= 3) { cdLast = c; banner(String(c), 900); Snd.play('beep'); City.setStartLights(4 - c); lightsOff = false; }
        if (raceT >= 0) { phase = 'race'; banner('GİT!', 900); Snd.play('go'); City.setStartLights(4); launch(); }
      } else if (!lightsOff && raceT > 2) { lightsOff = true; City.setStartLights(0); }
      wt = Math.max(0, raceT);
      if (ldt > 0) stepMe(ldt);
      stepRemotes(dt); stepSlimes(dt); stepBubbles(dt);
      if (me && ldt > 0) kartFx(me, ldt, true);
      if (me && now - lastSend > 50) { lastSend = now; sendState(); }
      if (Room.isHost) Room.hostTick(now);
      if (me) {
        Cars.pose(me.car, { x: me.x, y: me.y, a: me.a, h: me.h, pitch: me.pitch, roll: me.roll, speed: me.vx * Math.cos(me.a) + me.vy * Math.sin(me.a), steer: me.vis, lean: me.lean, kerb: me.kerb, slimed: me.slowT > 0, dizzy: me.dizzyT || 0, fire: false, alpha: me.invT > 0 ? 0 : 1, dt: ldt, showLabel: false, gs: Math.hypot(me.vx, me.vy), settle: me.crashT > 0 && me.crashT < 0.4, gas: me.gas, brake: me.brake });
        City.setHeadlight(me.x, me.y, me.a, me.h);
        cameraRace(dt);
        sounds(dt);
      }
      for (const r of remotes.values()) {
        const sp = r.vx * Math.cos(r.a) + r.vy * Math.sin(r.a);
        if ((r.sideN = (r.sideN || 0) + 1) % 4 === 0) trackSide(r);
        Cars.pose(r.car, { x: r.x, y: r.y, a: r.a, h: r.h, pitch: r.pitch, roll: r.roll, speed: sp, kerb: r.kerb || 0, steer: r.steer || 0, lean: (r.steer || 0) * Math.min(1, Math.abs(sp) / MAXS) * 2, slimed: !!(r.flags & 1), fire: false, alpha: r.flags & 64 ? 0 : 1, dt, showLabel: true, gs: Math.hypot(r.vx, r.vy) });
        Cars.lod(r.car, camera.position);
      }
      if (now - lastHud > 100) { lastHud = now; hud(); drawMini(); }
    } else {
      attractT += dt; wt = attractT;
      demos.forEach((d, j) => {
        const f = (attractT * (300 + j * 12) / TR.step + j * 26) % TR.n, i = Math.floor(f), i2 = (i + 1) % TR.n, t = f - i;
        const a = TR.ang[i] + angd(TR.ang[i2], TR.ang[i]) * t, [nx, ny] = TR.nrm(i), off = demoOff(f, [-38, 30, -4][j]);
        const x = TR.x[i] + (TR.x[i2] - TR.x[i]) * t + nx * off, y = TR.y[i] + (TR.y[i2] - TR.y[i]) * t + ny * off;
        const turn = dt > 0 ? clamp(angd(a, d.pa) / dt / 1.6, -1, 1) : 0; d.pa = a;
        d.steer += (turn - d.steer) * Math.min(1, dt * 6);
        Cars.pose(d.car, { x, y, a, h: 0, pitch: 0, roll: 0, speed: 300, steer: d.steer, lean: d.steer * 1.6, slimed: false, fire: false, alpha: 1, dt, showLabel: true });
        if (j === 0) {
          City.setHeadlight(x, y, a, 0);
          d.fx = d.fx || { h: 0, vx: 0, vy: 0, dmg: 5, flags: 0, crashT: 0, smokeT: 0, skidT: 0 };
          Object.assign(d.fx, { x, y, a });
          kartFx(d.fx, dt, false);
        }
      });
      cameraAttract(dt);
    }
    City.update(wt, dt);
    Cars.stepDebris(ldt);
    Fx.step(ldt || dt * 0.05);
    City.render();
  }
  requestAnimationFrame(frame);

  // ---------- Klavye / dokunmatik ----------
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire', KeyH: 'horn', KeyR: 'reset', KeyB: 'rear', KeyC: 'rear', ShiftLeft: 'rear', ShiftRight: 'rear' };
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = KEYMAP[e.code]; if (!k) return;
    if (mode === 'race') { e.preventDefault(); touchMode = false; }
    if (k === 'horn') { if (!e.repeat) horn(); return; }
    if (k === 'reset') { if (!e.repeat) resetKart(); return; }
    keys[k] = true;
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in tkeys) tkeys[k] = false; });
  document.querySelectorAll('#touch button').forEach(b => {
    const k = b.dataset.k;
    const on = e => { e.preventDefault(); Snd.ensure(); touchMode = true; b.classList.add('on'); if (k === 'horn') horn(); else tkeys[k] = true; };
    const off = () => { b.classList.remove('on'); tkeys[k] = false; };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  return { get me() { return me; }, _dbg: { stepMe, crash, addDamage, keys, tick, kartOverlap }, start, stop, onStates, onFire, onHit, onHorn, onFx, onFin, onLeft, fmt, fmtLap, get frames() { return frames; }, get racing() { return mode === 'race'; } };
})();
