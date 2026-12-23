'use strict';
// Yarış: kendi kartımın sürüşü, çarpışmalar, kazalar, ağdan gelen kartlar, kamera ve göstergeler.
const Game = (() => {
  const $ = id => document.getElementById(id), { camera } = Gfx, V3 = THREE.Vector3;
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window, pick = a => a[(Math.random() * a.length) | 0], seed = () => (Math.random() * 1e6) | 0;
  const COOL = 9, KL = 1.12, KW = .86, GR = Phys.GRAV, F_SLIME = 1, F_DONE = 2, F_CRASH = 4, F_SLIDE = 8, F_BOOST = 16, F_GHOST = 64, F_T1 = 128, F_T2 = 256;
  const ONO = ['GÜM!', 'ÇAT!', 'BAM!', 'DAN!', 'KÜT!'], DENT = ['EZİK!', 'GONK!', 'TOK!', 'PAT!', 'YAMUK!'], TAUNT = ['Ehliyet nerden?', 'Kör müsün?!', 'Fren nerde?!', 'Sigortan var mı?', 'OHA!', 'Arkadan daldı!'];
  let mode = 'show', phase = 'none', me = null, laps = 3, raceT = 0, goAt = 0, cdLast = 4, showT = 0, prevRank = 1, shake = 0, slowmo = 0, freeze = 0, frames = 0, lightsOff = true, lastSend = 0, lastHud = 0, seq = 0, input = null, touchMode = false;
  const remotes = new Map(), finished = new Map(), cars = new Map(), keys = {}, tkeys = {}, Lc = {}, Lr = {}; let slimes = [], bubbles = [], stage = [];

  // ---------- kart havuzu: bekleme odası, yarış ve sonuçlar aynı kartları kullanır ----------
  function carOf(id, profile) { const key = JSON.stringify(profile); let c = cars.get(id); if (c && c.key !== key) { Cars.remove(c); cars.delete(id); c = null; } if (!c) { c = Cars.make(profile); c.key = key; cars.set(id, c); c.onClick = () => Snd.play('clank', vol(c.rp.x, c.rp.z)); c.onBounce = (p, h) => { if (h > 5 && Math.random() < .5) Snd.play(p.i > 10 && p.i < 15 ? 'bonk' : 'clank', vol(p.p.x, p.p.z) * Math.min(1, h / 9)); }; } return c; }
  const vol = (x, z) => { const p = me || camera.position; return clamp(1.1 - Math.hypot(x - (me ? me.x : p.x), z - (me ? me.z : p.z)) / 70, .06, 1); };
  function makeKart(id, profile, slot, mine) {
    const [gp, gl, gb] = TR.grid, s = TR.wrap(-5 - Math.floor(slot / 2) * gp - (slot % 2) * gb), p = TR.pos(s, slot % 2 ? gl : -gl), car = carOf(id, profile); Cars.clean(car); Cars.show(car, true); car.showLabel = !mine; car.label.visible = !mine;
    return { id, profile, car, mine, x: p.x, y: p.y, z: p.z, a: p.a, s, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, vis: 0, lean: 0, air: false, airT: 0, pitch: 0, roll: 0, pv: 0, rv: 0, wv: 0, prog: -TR.ds(0, s), lapDone: -1, done: false, time: 0, lapAt: 0, best: 0, cool: 5, slowT: 0, crashT: 0, invT: 0, boostT: 0, spinT: 0, drift: 0, driftT: 0, driftQ: 0, tier: 0, driftCd: 0, driftOff: 0, draftT: 0, draft: 0,
      bumpCd: 0, wallCd: 0, walls: 0, taken: 0, crashes: 0, airSum: 0, resetCd: 0, gasAt: null, gasHeld: false, slip: 0, lat: 0, gy: p.y, slope: 0, rank: slot + 1, flags: 0, load: 0, hornT: 0, fx: 0 };
  }
  const all = () => { const l = me ? [me] : []; for (const r of remotes.values()) l.push(r); return l; };
  const ranking = () => all().sort((a, b) => { const x = finished.get(a.id), y = finished.get(b.id); return x != null && y != null ? x - y : x != null ? -1 : y != null ? 1 : b.prog - a.prog; });
  const send = (k, v) => Room.send({ t: 'fx', k, v });
  const local = (k, wx, wz) => { const c = Math.cos(k.a), s = Math.sin(k.a); return [wx * c + wz * s, -wx * s + wz * c]; };

  // ---------- başlat / durdur ----------
  function clear() { for (const b of slimes) b.m.visible = false; slimes = []; for (const b of bubbles) { Gfx.scene.remove(b.sp); } bubbles = []; remotes.clear(); finished.clear(); me = null; Fx.clear(); City.Props.reset(); }
  let helpT = 0;
  function start(o) {
    clear(); laps = o.laps || 3; const ids = new Set(o.grid.map(g => g.id)); for (const [id, c] of cars) if (!ids.has(id)) { Cars.remove(c); cars.delete(id); }
    o.grid.forEach((g, i) => { const k = makeKart(g.id, g.profile, i, g.id === o.myId); if (k.mine) me = k; else { Object.assign(k, { tx: k.x, tz: k.z, ty: k.y, ta: k.a, ts: 0, tp: 0, tr: 0, recv: 0 }); remotes.set(g.id, k); } });
    if (!me) return; mode = 'race'; phase = 'countdown'; goAt = (o.t0 || performance.now()) + 3600; raceT = (performance.now() - goAt) / 1000; cdLast = 4; prevRank = me.rank; cam.a = me.a; cam.y = me.y; shake = slowmo = freeze = 0; stage = [];
    for (const k in keys) keys[k] = false; for (const k in tkeys) tkeys[k] = false; touchMode = IS_TOUCH; $('hud').classList.remove('hidden'); $('touch').classList.toggle('hidden', !IS_TOUCH); $('help').classList.toggle('off', IS_TOUCH); clearTimeout(helpT); helpT = setTimeout(() => $('help').classList.add('off'), 9000); $('feed').innerHTML = ''; City.setStartLights(0); lightsOff = true; banner('');
  }
  function stop() { clear(); mode = 'show'; phase = 'none'; $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('splat').classList.remove('on'); $('lines').style.opacity = 0; Snd.engine(false, 0, 0); Snd.squeal(0); Snd.fan(0, 1); City.setStartLights(0); banner(''); Gfx.fx.blur = Gfx.fx.chroma = Gfx.fx.flash = 0; }

  // ---------- ekrandaki yazılar ----------
  let bt = 0; const anim = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  function banner(t, ms, small) { const e = $('banner'); e.textContent = t; e.classList.toggle('small', !!small); if (t) anim(e, 'pop'); clearTimeout(bt); if (t) bt = setTimeout(() => { e.textContent = ''; }, ms || 1300); }
  function tag(t) { const e = $('tag'); e.textContent = t; anim(e, 'pop'); }
  function feed(html) { const f = $('feed'), d = document.createElement('div'); d.innerHTML = html; f.appendChild(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.classList.add('out'), 4200); setTimeout(() => d.remove(), 4700); }
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), nm = k => `<b style="color:${k.profile.color === '#23262f' ? '#aab' : k.profile.color}">${esc(k.profile.name)}</b>`;
  function bubble(k, text) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d'); c.font = '700 48px Rubik,sans-serif'; const w = Math.min(500, c.measureText(text).width + 56); c.fillStyle = '#fff'; c.strokeStyle = '#120a24'; c.lineWidth = 8; c.beginPath(); c.roundRect((512 - w) / 2, 8, w, 84, 30); c.moveTo(240, 92); c.lineTo(256, 122); c.lineTo(276, 92); c.fill(); c.stroke(); c.fillRect(243, 82, 30, 12); c.fillStyle = '#120a24'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 52, 460); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.renderOrder = 31; Gfx.scene.add(sp); bubbles.push({ sp, k, t: 0 }); }
  function stepBubbles(dt) { bubbles = bubbles.filter(b => { b.t += dt; if (b.t > 1.9) { Gfx.scene.remove(b.sp); b.sp.material.map.dispose(); b.sp.material.dispose(); return false; } const p = Math.min(1, b.t * 7); b.sp.position.set(b.k.x, b.k.y + 2.3, b.k.z); b.sp.scale.set(3.4 * p, .85 * p, 1); return true; }); }

  // ---------- hasar ve kaza ----------
  function hurt(k, wx, wz, p, color) { const l = local(k, wx - k.x, wz - k.z), sd = seed(), ci = color ? COLORS.indexOf(color) : -1; Cars.hurt(k.car, { lx: l[0], lz: l[1], p, seed: sd, color }); send('h', [l[0].toFixed(2), l[1].toFixed(2), p.toFixed(2), sd, ci].join('|')); }
  // cause: 0 bariyer 1 kart 2 pervane 3 tren
  function crash(k, o) {
    if (k.crashT > 0 || k.invT > 0) return; const by = k.hitBy && raceT - k.hitAt < 2.6 ? k.hitBy : '', l = o.dir ? local(k, o.dir[0], o.dir[1]) : [1, 0], sd = seed(), pw = o.power || 1;
    if (o.push) { k.vx = o.push[0]; k.vz = o.push[1]; } else { k.vx *= .55; k.vz *= .55; }
    const f = o.form == null ? (Math.abs(l[0]) > Math.abs(l[1]) * 1.1 ? pick([0, 0, 2, 4, 3]) : pick([1, 1, 3, 4, 2])) : o.form, v = [f, l[0].toFixed(2), l[1].toFixed(2), k.vx.toFixed(1), k.vz.toFixed(1), pw.toFixed(2), sd, by, o.cause || 0]; send('x', v.join('|'));
    k.crashT = k.crashN = 2.1 + pw * .25; k.vy = o.up || 5.5 + 2 * pw; k.air = true; k.y += .05; k.drift = 0; k.driftQ = k.tier = 0; k.boostT = 0; k.draftT = 0; k.crashes++; k.pv = (Math.random() - .5) * 9 - l[0] * 5; k.rv = (Math.random() - .5) * 9 + l[1] * 6; k.wv = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 5);
    wreck(k, f, l, k.vx, k.vz, pw, sd, by, o.cause || 0); shake = 1; slowmo = .55; freeze = .07; Gfx.fx.flash = .5; Gfx.fx.chroma = 1.6; Snd.musicHit(1); const im = $('impact'); anim(im, 'on');
  }
  function wreck(k, f, l, vx, vz, pw, sd, by, cause) {
    const F = Cars.blow(k.car, { form: f, lx: l[0], lz: l[1], vx, vz, power: pw, seed: sd }), v = k.mine ? 1 : vol(k.x, k.z); Fx.boom(k.x, k.y, k.z, vx, vz, .8 + pw * .3); Fx.junk(k.x, k.y, k.z, vx, vz, Math.round(16 + pw * 12), 6, k.profile.color, k.s); City.Props.blast(k.x, k.y, k.z, 5.5, 9);
    Fx.word(k.x, k.y + 3.3, k.z, cause === 2 ? pick(['KIYMA!', 'ŞRAK!', 'VIJT!']) : cause === 3 ? 'DÜÜÜT!' : pick(ONO), ['#ffd21e', '#ff5fc0', '#16c8e8'][sd % 3], .95); Snd.play('crash', v); Snd.play('boing', v * .9); if (cause === 2) Snd.play('chop', v); if (cause !== 0) Snd.play('fall', v * .8);
    const a = by && (me && me.id === by ? me : remotes.get(by)), what = ['bariyere girdi', 'fena çarpıldı', 'pervaneye daldı', 'trene takıldı'][cause] || ''; feed(a ? `${nm(a)} ${nm(k)} için hurdacı çağırdı: <i>${F.ad} oldu</i>` : `${nm(k)} ${what}: <i>${F.ad} oldu</i>`);
    if (a && a === me) { tag('HURDAYA ÇEVİRDİN!'); Snd.play('ding'); me.boostT = Math.max(me.boostT, .9); }
  }
  function stepCrash(k, dt) {
    k.crashT -= dt; const gather = .62; if (k.crashT < gather && k.crashT + dt >= gather) { Cars.gather(k.car, .5); Snd.play('whoosh', .8); }
    const f = Math.exp(-(k.air ? .35 : 1.5) * dt); k.vx *= f; k.vz *= f; k.a += k.wv * dt; k.wv *= Math.exp(-1.1 * dt); k.pitch += k.pv * dt; k.roll += k.rv * dt; k.w = 0; k.steer *= .95; k.vis = Math.sin(raceT * 20) * .8;
    k.x += k.vx * dt; k.z += k.vz * dt; const L = TR.loc(k.x, k.z, k.s, null, Lc); ground(k, L); k.vy -= GR * dt; k.y += k.vy * dt;
    if (k.y <= L.y) { const h = -k.vy; k.y = L.y; k.air = false; if (h > 2) { k.vy = h * .4; k.pv *= -.45; k.rv *= -.45; k.car.vel[1] -= Math.min(9, h * .8); Snd.play('crunch', Math.min(1, h / 9)); Fx.sparks(k.x, k.y + .1, k.z, 10, k.vx, k.vz); shake = Math.max(shake, .35); } else { k.vy = 0; k.pitch += angd(0, k.pitch) * Math.min(1, dt * 7); k.roll += angd(0, k.roll) * Math.min(1, dt * 7); k.pv *= .9; k.rv *= .9; } if (Math.hypot(k.vx, k.vz) > 3 && Math.random() < .5) Fx.sparks(k.x, k.y + .08, k.z, 2, k.vx, k.vz); }
    walls(k, L, dt, true);
    if (k.crashT < gather) { const g = Math.min(1, dt * 9); k.pitch += angd(0, k.pitch) * g; k.roll += angd(0, k.roll) * g; k.pv = k.rv = 0; k.wv = 0; k.a += angd(L.a, k.a) * g; if (Math.random() < .3) Fx.emit('yildiz', k.x, k.y + 1, k.z, 1, { speed: 2, up: 2, size: .3, life: .5, spread: .5 }); }
    if (k.crashT <= 0) { const sp = Math.max(7, Math.hypot(k.vx, k.vz)); k.crashT = 0; k.invT = 1.7; k.pitch = k.roll = 0; k.a = L.a + clamp(angd(k.a, L.a), -.25, .25); k.vx = Math.cos(k.a) * sp; k.vz = Math.sin(k.a) * sp; k.w = k.steer = 0; Cars.whole(k.car); Snd.play('bonk'); Snd.play('boing', .5); Fx.emit('duman', k.x, k.y + .3, k.z, 10, { speed: 4, up: 1.5, size: .7, grow: 1.2, life: .5 }); }
    progress(k, L);
  }
  // gaza her basış toplanmayı hızlandırır
  function mash() { if (me && me.crashT > .75 && me.crashN - me.crashT > .5) { me.crashT = Math.max(.66, me.crashT - .13); me.car.vel[1] += 2.5; Snd.play('clank', .7); } }
  function resetKart() { const k = me; if (mode !== 'race' || phase !== 'race' || !k || k.done || k.resetCd > 0 || k.crashT > 0) return; const p = TR.pos(k.s, 0); Object.assign(k, { x: p.x, y: p.y, z: p.z, a: p.a, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, air: false, drift: 0, driftQ: 0, tier: 0, boostT: 0, invT: 1.5, resetCd: 1.5, pitch: 0, roll: 0 }); cam.a = k.a; Snd.play('whoosh', .6); }

  // ---------- fizik yardımcıları ----------
  function ground(k, L) { k.s = L.s; k.lat = L.lat; k.gy = L.y; k.slope = Math.abs(L.slope) > .5 ? 0 : L.slope; }
  function walls(k, L, dt, soft) {
    const lim = TR.wl(L.s, L.lat < 0 ? -1 : 1) - .8, al = Math.abs(L.lat); if (al <= lim) return; const sg = Math.sign(L.lat), nx = -Math.sin(L.a) * sg, nz = Math.cos(L.a) * sg; k.x -= nx * (al - lim); k.z -= nz * (al - lim); k.lat = lim * sg; const vn = k.vx * nx + k.vz * nz; if (vn <= 0) return;
    k.vx -= nx * vn * (soft ? 1.6 : 1.3); k.vz -= nz * vn * (soft ? 1.6 : 1.3); const px = k.x + nx * .8, pz = k.z + nz * .8; if (soft) { if (vn > 3) { Snd.play('crunch', .5); Fx.sparks(px, k.y + .4, pz, 8, k.vx, k.vz); } return; }
    if (k.drift) { k.driftQ = 0; k.tier = 0; }
    if (vn > 10.5 && k.invT <= 0) { k.walls++; crash(k, { dir: [nx, nz], power: clamp(vn / 15, .8, 1.3), cause: 0 }); return; }
    if (vn > 3.2 && k.wallCd <= 0) { k.wallCd = .4; k.walls++; if (k.drift) endDrift(k, false); const fw = k.vx * -nz + k.vz * nx >= 0 ? 1 : -1; k.a += angd(Math.atan2(nx * fw, -nz * fw), k.a) * .35; k.w *= .3; hurt(k, px, pz, vn / 13, null); Snd.play(vn > 6 ? 'crunch' : 'thud', Math.min(1, vn / 8)); if (vn > 6) { Fx.word(px, k.y + 1.6, pz, pick(DENT), '#ffd21e', .8); Snd.play('boing', .4); } Fx.sparks(px, k.y + .3, pz, 14, k.vx, k.vz); shake = Math.max(shake, Math.min(.7, vn / 12)); }
    else if (Math.hypot(k.vx, k.vz) > 6) { const f = Math.exp(-.9 * dt); k.vx *= f; k.vz *= f; Fx.sparks(px, k.y + .3, pz, 1, k.vx, k.vz); if ((k.scr = (k.scr || 0) - dt) <= 0) { k.scr = .1; Snd.play('scrape', .6); } }
  }
  // iki kart dikdörtgeni: ayırma yönü, iç içelik, temas noktası
  const CR = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  function overlap(ax, az, aa, bx, bz, ba) {
    const ca = Math.cos(aa), sa = Math.sin(aa), cb = Math.cos(ba), sb = Math.sin(ba), dx = ax - bx, dz = az - bz; if (dx * dx + dz * dz > 8) return null; let best = 9, nx = 0, nz = 0;
    for (let i = 0; i < 4; i++) { const ux = i === 0 ? ca : i === 1 ? -sa : i === 2 ? cb : -sb, uz = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb, ra = KL * Math.abs(ux * ca + uz * sa) + KW * Math.abs(uz * ca - ux * sa), rb = KL * Math.abs(ux * cb + uz * sb) + KW * Math.abs(uz * cb - ux * sb), d = dx * ux + dz * uz, ov = ra + rb - Math.abs(d); if (ov <= .01) return null; if (ov < best) { best = ov; const g = d < 0 ? -1 : 1; nx = ux * g; nz = uz * g; } }
    let sx = 0, sz = 0, n = 0; for (const [u, v] of CR) { let px = ax + ca * KL * u - sa * KW * v, pz = az + sa * KL * u + ca * KW * v, lx = (px - bx) * cb + (pz - bz) * sb, lz = (pz - bz) * cb - (px - bx) * sb; if (Math.abs(lx) < KL + .05 && Math.abs(lz) < KW + .05) { sx += px; sz += pz; n++; } px = bx + cb * KL * u - sb * KW * v; pz = bz + sb * KL * u + cb * KW * v; lx = (px - ax) * ca + (pz - az) * sa; lz = (pz - az) * ca - (px - ax) * sa; if (Math.abs(lx) < KL + .05 && Math.abs(lz) < KW + .05) { sx += px; sz += pz; n++; } }
    return { nx, nz, ov: best, cx: n ? sx / n : (ax + bx) / 2, cz: n ? sz / n : (az + bz) / 2 };
  }
  // darbenin bana etkisi: (nx,nz) beni ittiği yön, imp çarpma hızı, victim: vurulan ben miyim
  function takeHit(k, r, nx, nz, imp, cx, cz, victim) {
    k.bumpCd = .38; k.hitBy = r.id; k.hitAt = raceT; if (victim) { k.air = k.air || imp > 4; k.vy = Math.max(k.vy, imp > 4 ? 1.4 + imp * .22 : 0); }
    Fx.sparks(cx, k.y + .35, cz, Math.min(26, 6 + imp * 2 | 0), k.vx, k.vz); shake = Math.max(shake, Math.min(.8, .12 + imp * .06));
    if (imp > (victim ? 8 : 13)) { crash(k, { dir: [-nx, -nz], power: clamp(imp / 12, .8, 1.35), cause: 1, push: [k.vx + nx * 3, k.vz + nz * 3] }); return; }
    if (imp > 1.6) { hurt(k, cx, cz, clamp(imp / 9, .12, 1) * (victim ? 1 : .65), r.profile.color); Fx.junk(cx, k.y, cz, k.vx, k.vz, Math.min(8, imp | 0), 3, r.profile.color, k.s); Snd.play(imp > 4 ? 'crunch' : 'thud', clamp(imp / 6, .3, 1)); Snd.musicHit(clamp(imp / 10, .2, .8)); if (imp > 3.4) { Fx.word(cx, k.y + 1.7, cz, pick(DENT), pick(['#ffd21e', '#ff5fc0', '#16c8e8']), .85); Snd.play('boing', .5); freeze = Math.max(freeze, .03); Gfx.fx.chroma = Math.max(Gfx.fx.chroma, .7); if (imp > 5.5) Fx.emit('yildiz', cx, k.y + 1, cz, 5, { speed: 4, up: 4, g: 10, size: .34, life: .7 }); } } else Snd.play('thud', .3);
  }
  function kartHits(k) {
    for (const r of remotes.values()) {
      if (r.flags & (F_CRASH | F_GHOST) || Math.abs(r.y - k.y) > 1) continue; const h = overlap(k.x, k.z, k.a, r.x, r.z, r.a); if (!h) continue; const sep = Math.min(h.ov * .9, .9); k.x += h.nx * sep; k.z += h.nz * sep;
      const rel = (k.vx - r.vx) * h.nx + (k.vz - r.vz) * h.nz; if (rel >= 0) continue; const imp = -rel, mine = -(k.vx * h.nx + k.vz * h.nz), theirs = r.vx * h.nx + r.vz * h.nz, victim = theirs > mine, j = imp * (victim ? 1.35 : .52) + .5;
      k.vx += h.nx * j; k.vz += h.nz * j; if (!k.drift) k.w += clamp(((h.cx - k.x) * h.nz - (h.cz - k.z) * h.nx) * j * .42, -2.8, 2.8);
      if (k.bumpCd <= 0) { send('b', [r.id, (-h.nx).toFixed(2), (-h.nz).toFixed(2), imp.toFixed(1), h.cx.toFixed(1), h.cz.toFixed(1), victim ? 0 : 1].join('|')); if (!victim && imp > 3 && Math.cos(k.a - r.a) > .5 && local(k, -h.nx, -h.nz)[0] > .7) send('l', r.id + '|' + ((Math.random() * TAUNT.length) | 0)); takeHit(k, r, h.nx, h.nz, imp, h.cx, h.cz, victim); if (k.crashT > 0) return; }
    }
  }

  // ---------- yanlama ----------
  function endDrift(k, clean) {
    const t = k.tier; Phys.driftEnd(k, clean ? .62 : 0); k.driftCd = .25; k.driftQ = 0; k.tier = 0; k.driftT = 0; if (!clean || !t) return;
    k.boostT = t > 1 ? 1.5 : .85; Snd.play('boost', t > 1 ? 1 : .7); tag(t > 1 ? 'SÜPER TURBO!' : 'TURBO!'); Fx.emit('alev', k.x - Math.cos(k.a) * 1.1, k.y + .4, k.z - Math.sin(k.a) * 1.1, 12, { speed: 2.5, up: .6, size: .6, life: .35, vx: -Math.cos(k.a) * 6, vz: -Math.sin(k.a) * 6 });
  }
  function launch() { const k = me; if (k.gasAt == null || (touchMode && !k.cdT)) return; if (k.gasAt >= -.6) { k.boostT = 1.5; tag('ROKET KALKIŞ!'); Snd.play('boost', 1); } else if (k.gasAt < -1.4) { k.spinT = 1; tag('PATİNAJ!'); } }

  // ---------- kendi kartım ----------
  function stepMe(dt) {
    const k = me, live = phase === 'race'; for (const q of ['cool', 'slowT', 'invT', 'boostT', 'spinT', 'bumpCd', 'wallCd', 'driftCd', 'resetCd', 'hornT', 'propCd']) k[q] = Math.max(0, (k[q] || 0) - dt);
    if (k.crashT > 0) { stepCrash(k, dt); return; }
    const I = input ? input(k) : null, bk = I ? I.brake : keys.down || tkeys.down ? 1 : 0, gk = I ? I.gas : keys.up || (touchMode && !bk) ? 1 : 0, sk = I ? I.steer : ((keys.right || tkeys.right) ? 1 : 0) - ((keys.left || tkeys.left) ? 1 : 0), drive = live && !k.done, gas = drive ? gk : 0, brake = drive ? bk : k.done ? (Math.hypot(k.vx, k.vz) > 5 ? .5 : 0) : 0;
    k.gas = phase === 'countdown' ? gk : gas; k.brake = brake; if (phase === 'countdown') { if (gk && !k.gasHeld) k.gasAt = raceT; if (!gk) k.gasAt = null; k.gasHeld = !!gk; if (bk) k.cdT = true; }
    const n = 1 + remotes.size, bo = k.boostT > 0 ? 1 : 0, sf = TR.surf(Math.floor(k.s) % TR.n, k.lat), gs = SURF[sf]; k.surf = k.air ? 0 : sf; k.kerb = !k.air && sf === 1;
    const mod = { grip: gs.grip, vmax: Phys.VMAX * (1 + .055 * (n > 1 ? (k.rank - 1) / (n - 1) : 0)) * (k.slowT > 0 ? .78 : 1) * gs.vmax * (1 + .16 * bo + .08 * k.draft), eng: TR.eng * (k.spinT > 0 ? .3 : 1) * (1 + 1.0 * bo + .5 * k.draft), slope: TR.hill * k.slope * Math.cos(k.a - TR.ang[Math.floor(k.s) % TR.n]), drag: 0 };
    if (!live && !k.done) { k.steer += clamp(sk - k.steer, -6 * dt, 6 * dt); k.vis = k.steer; }
    else if (k.air) { k.airT += dt; k.a += k.w * dt; k.w += (sk * 1.1 - k.w) * dt * 2; k.vis = sk; k.slip = 0; k.lean *= .95; }
    else {
      if (!k.drift && drive && brake && sk && k.driftCd <= 0 && k.vx * Math.cos(k.a) + k.vz * Math.sin(k.a) > 8.5) { k.drift = Math.sign(sk); k.driftT = 0; k.driftQ = 0; k.tier = 0; k.driftOff = 0; k.bv = k.drift * 2.2; Snd.play('whoosh', .25); }
      const out = Phys.step(k, { gas, brake: k.drift && k.driftT < .15 ? 0 : brake, steer: sk }, dt, mod);
      if (k.drift) {
        const sp = Math.hypot(k.vx, k.vz); k.driftT += dt; k.driftOff = sk * k.drift > 0 ? 0 : k.driftOff + dt; if (sp > 8) k.driftQ += dt * (brake ? .4 : 1) * (sk * k.drift > 0 ? 1.1 : .8); const t = k.driftQ > 1.65 ? 2 : k.driftQ > .75 ? 1 : 0; if (t > k.tier) { k.tier = t; Snd.play('charge', t); }
        if (sk * k.drift < 0 && k.driftOff > .3 && sp > 9) { k.drift = -k.drift; k.driftOff = 0; k.driftQ *= .6; k.tier = k.driftQ > .75 ? 1 : 0; k.bv = k.drift * 2; Snd.play('whoosh', .25); } // ters yöne savurma
        else if ((!sk && k.driftOff > .13) || sp < 6 || !drive) endDrift(k, drive);
      }
      k.slip = out.slip; k.lean += (out.latG - k.lean) * Math.min(1, dt * 10); k.vis = out.steer;
    }
    k.x += k.vx * dt; k.z += k.vz * dt; const L = TR.loc(k.x, k.z, k.s, null, Lc), py = k.y; ground(k, L);
    // dikey: yer altımdan kaçarsa uçarım
    if (k.air) { k.vy -= GR * dt; k.y += k.vy * dt; k.pitch += (clamp(k.vy * .035, -.35, .35) - k.pitch) * Math.min(1, dt * 4);
      if (k.y <= L.y) { const h = -k.vy; k.y = L.y; k.air = false; k.vy = 0; k.car.vel[1] -= Math.min(11, h * .95); k.car.vel[2] += Math.min(5, h * .4); k.airSum += k.airT; if (h > 2.5) { Snd.play('land', Math.min(1, h / 10)); shake = Math.max(shake, Math.min(.6, h / 18)); Fx.sparks(k.x, k.y + .1, k.z, 14, k.vx, k.vz); Fx.emit('duman', k.x, k.y + .1, k.z, 8, { speed: 4, up: .6, size: .5, grow: 1.4, life: .5 }); } if (k.airT > .5) { tag('UÇTUN!'); k.boostT = Math.max(k.boostT, .6); Snd.play('boing', .5); } k.airT = 0; } }
    else { k.vy -= GR * dt; const by = py + k.vy * dt; if (by > L.y + .05) { k.air = true; k.airT = 0; k.y = by; if (k.vy > 2.5) Snd.play('whoosh', .5); } else { k.vy = dt > 0 ? clamp((L.y - py) / dt, -9, 9) : 0; k.y = L.y; } const tp = drive ? (brake && !k.drift ? -.045 : gas ? .02 + .02 * bo : 0) : 0; k.pitch += (tp - k.pitch) * Math.min(1, dt * 9); }
    // virajda iç arka teker kalkar, kerb sarsar
    if (!k.air) { const rt = clamp(-k.lean * .034, -.10, .10) + (k.kerb ? Math.sin(k.s * 5) * .02 - Math.sign(k.lat) * .03 : k.surf > 2 ? Math.sin(k.s * 2.3) * .035 : 0); k.roll += (rt - k.roll) * Math.min(1, dt * 9); }
    walls(k, L, dt, false); if (k.crashT > 0) return;
    if (live && !k.done) {
      const T = Math.max(0, raceT), h = Haz.fanHit(T, k.x, k.y, k.z, .82); if (h) { if (k.invT > 0) { k.x += h.nx * .25; k.z += h.nz * .25; } else { crash(k, { dir: [-h.nx, -h.nz], push: [k.vx * .45 + h.vx * .5 + h.nx * 6, k.vz * .45 + h.vz * .5 + h.nz * 6], up: 10.5, power: 1.25, form: pick([5, 5, 3]), cause: 2 }); return; } }
      const t = Haz.trainHit(T, k.x, k.y, k.z); if (t && k.invT <= 0) { crash(k, { dir: [0, -t.side], push: t.nose ? [-9, t.side * 15] : [-5, t.side * 12], up: 11, power: 1.35, form: pick([2, 1, 0]), cause: 3 }); Snd.play('trainHorn', 1); return; } if (t) k.z += t.side * .3;
      if (k.invT <= 0) { kartHits(k); if (k.crashT > 0) return; }
      const pr = City.Props.hit(k.x, k.y, k.z, k.vx, k.vz, .85); if (pr) for (const o of pr) { const f = 1 - o.hv * .045; k.vx *= f; k.vz *= f; Snd.play(o.t === 'otomat' ? 'crunch' : 'box', .8); if (o.t === 'otomat') { hurt(k, o.x, o.z, .3, null); Fx.junk(o.x, k.y + .8, o.z, k.vx, k.vz, 18, 5, pick(COLORS), k.s); Fx.word(o.x, k.y + 2.4, o.z, 'İÇECEKLER!', '#16c8e8', .9); shake = Math.max(shake, .4); } else if (o.t === 'koli' && !k.propCd) { k.propCd = .6; Fx.word(o.x, k.y + 1.8, o.z, 'KARGO!', '#ff8a1e', .8); } }
      if (!k.air && Math.hypot(k.vx, k.vz) > 4 && Cars.kick(k.x, k.y + .2, k.z, .8, k.vx, k.vz)) { Snd.play('clank'); k.car.vel[1] += 2; }
      // rüzgar gölgesi
      let b = false; const c = Math.cos(k.a), s = Math.sin(k.a); for (const r of remotes.values()) { if (r.flags & (F_DONE | F_CRASH)) continue; const dx = r.x - k.x, dz = r.z - k.z, f = dx * c + dz * s; if (f > 2 && f < 15 && Math.abs(-dx * s + dz * c) < 1.6 + f * .07 && r.vx * c + r.vz * s > 9 && Math.abs(r.y - k.y) < 2) { b = true; break; } } k.draftT = clamp(k.draftT + (b ? dt : -dt * 1.5), 0, 1.4); const d0 = k.draft; k.draft = clamp((k.draftT - .3) / .7, 0, 1); if (k.draft === 1 && d0 < 1) { tag('RÜZGAR GÖLGESİ!'); Snd.play('whoosh', .5); }
      if ((I ? I.fire : keys.fire || tkeys.fire) && k.cool <= 0) { k.cool = COOL; const v = Math.max(0, k.vx * c + k.vz * s) + 25, q = { id: k.id + ':' + seq++, owner: k.id, x: k.x + c * 1.6, y: k.z + s * 1.6, vx: c * v, vy: s * v }; slime(q, k.s, k.y); Room.send({ t: 'fire', b: { id: q.id, x: +q.x.toFixed(1), y: +q.y.toFixed(1), vx: +q.vx.toFixed(1), vy: +q.vy.toFixed(1) } }); Snd.play('slimeFire'); }
    }
    progress(k, L); k.rank = ranking().indexOf(k) + 1; if (live && k.rank < prevRank && raceT > 3 && !k.done) tag('GEÇTİN!'); prevRank = k.rank;
  }
  let REC = '', record = 0; const loadRec = () => { REC = 'carst4-rekor-' + TR.n; record = 0; try { record = +localStorage.getItem(REC) || 0; } catch (e) {} };
  function progress(k, L) {
    if (k.ps == null) k.ps = TR.wrap(k.prog); k.prog += TR.ds(L.s, k.ps); k.ps = L.s; const lap = Math.floor(k.prog / TR.n); if (phase !== 'race' || k.done || lap <= k.lapDone) return; k.lapDone = lap; if (lap < 1) return;
    const t = raceT - k.lapAt; k.lapAt = raceT; if (!k.best || t < k.best) k.best = t; Room.send({ t: 'lap', best: k.best }); if (!record || t < record) { const f = !record; record = t; try { localStorage.setItem(REC, t.toFixed(3)); } catch (e) {} if (!f) tag('REKOR!'); }
    if (lap >= laps) { k.done = true; k.time = raceT; finished.set(k.id, raceT); Snd.play('finish'); banner((ranking().indexOf(k) + 1) + '. OLDUN!', 2600); Room.send({ t: 'finish', time: raceT, wall: k.walls, taken: k.taken, dmg: Math.round(k.car.dmg), crash: k.crashes, air: +k.airSum.toFixed(1) }); } else { Snd.play('lap'); banner((lap === laps - 1 ? 'SON TUR!' : 'TUR ' + (lap + 1)) + '  ' + fmt(t, 2), 1700, true); }
  }

  // ---------- balçık ----------
  const blobM = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 1.5, .12) })); m.visible = false; Gfx.scene.add(m); return m; }); let bi = 0;
  function slime(b, s, y) { const m = blobM[bi++ % 6]; slimes = slimes.filter(q => q.m !== m); m.visible = true; slimes.push(Object.assign(b, { m, t: 0, s, h: y })); }
  function pop(b) { b.dead = true; b.m.visible = false; Fx.emit('balcik', b.x, b.m.position.y, b.y, 22, { speed: 6, up: 5, g: 16, drag: 1, size: .28, life: .7 }); Snd.play('splat', vol(b.x, b.y)); }
  function stepSlimes(dt) { for (const b of slimes) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; TR.loc(b.x, b.y, b.s, null, Lr); b.s = Lr.s; b.h = Lr.y; b.m.position.set(b.x, b.h + .7 + Math.sin(Math.min(1, b.t / 1.1) * Math.PI) * .9, b.y); const q = 1 + Math.sin(b.t * 25) * .18; b.m.scale.set(q, 1 / q, q); if (Math.random() < .5) Fx.emit('balcik', b.x, b.m.position.y, b.y, 1, { speed: .5, g: 8, size: .14, life: .4 }); if (b.t > 1.15 || Math.abs(Lr.lat) > TR.wl(Lr.s, Lr.lat < 0 ? -1 : 1)) { pop(b); continue; }
      if (me && b.owner !== me.id && phase === 'race' && !me.done && me.crashT <= 0 && me.invT <= 0 && Math.abs(me.y - b.h) < 2 && (b.x - me.x) ** 2 + (b.y - me.z) ** 2 < 2.2) { pop(b); me.slowT = 1.5; me.taken++; Room.send({ t: 'hit', by: b.owner, bid: b.id }); anim($('splat'), 'on'); tag('BALÇIKLANDIN!'); continue; }
      for (const r of remotes.values()) if (r.id !== b.owner && !(r.flags & 6) && (b.x - r.x) ** 2 + (b.y - r.z) ** 2 < 2.2) { pop(b); break; } } slimes = slimes.filter(b => !b.dead); }

  // ---------- her kartın dumanı, izi, kıvılcımı ----------
  function kartFx(k, dt) {
    const sp = Math.hypot(k.vx, k.vz), cr = k.mine ? k.crashT > 0 : !!(k.flags & F_CRASH); if (cr || !k.car.visible) return; const c = Math.cos(k.a), s = Math.sin(k.a), tier = k.mine ? k.tier : k.flags & F_T2 ? 2 : k.flags & F_T1 ? 1 : 0, bo = k.mine ? k.boostT > 0 : !!(k.flags & F_BOOST), gr = k.mine ? !k.air : k.y - k.gy < .15;
    if (k.mine) k.sliding = gr && (!!k.drift || (k.slip > 1.15 && sp > 6) || (k.brake && sp > 12) || k.spinT > 0); const sl = k.mine ? k.sliding : !!(k.flags & F_SLIDE); k.fx += dt; const tick = k.fx > .035; if (tick) k.fx = 0; const W = (f, r, h) => [k.x + c * f - s * r, k.y + h, k.z + s * f + c * r];
    if (sl && gr) for (const q of [2, 3]) { const p = W(-.62, q === 2 ? -.64 : .64, 0); if (tick) { Fx.skid(k, q, p[0], k.gy, p[2], Math.atan2(k.vz, k.vx)); if (Math.random() < .6) Fx.emit('duman', p[0], p[1] + .15, p[2], 1, { speed: .8, up: .8, size: .34, grow: 2.2, life: .55, vx: k.vx * .15, vz: k.vz * .15, color: tier > 1 ? 0xff9be6 : tier ? 0x9be2ff : 0xb9bcd8 }); if (tier) Fx.emit('kivilcim', p[0], p[1] + .08, p[2], 2, { speed: 2.5, up: 2.4, g: 12, size: .2, life: .3, color: tier > 1 ? 0xff4ad8 : 0x4ad8ff, vx: k.vx * .5, vz: k.vz * .5 }); } }
    if (!tick) return; const e = W(-1.0, .28, .42); if (bo) { Fx.emit('alev', e[0], e[1], e[2], 2, { speed: .6, up: .3, size: .42, life: .18, vx: k.vx * .7, vz: k.vz * .7 }); Fx.emit('alev', e[0], e[1], e[2], 1, { size: .24, life: .12, vx: k.vx * .8, vz: k.vz * .8, color: 0x3aa8ff }); }
    if (k.mine && k.pg && !k.gas && sp > 15) Fx.emit('alev', e[0], e[1], e[2], 5, { speed: 1, size: .3, life: .16, vx: k.vx * .7, vz: k.vz * .7 }); k.pg = k.gas;
    const d = k.car.dmg; if (d > 2.5 && Math.random() < Math.min(.55, d * .05)) { const p = W(-.34, .42, .6); Fx.emit('duman', p[0], p[1], p[2], 1, { speed: .4, up: 1.6, size: .3, grow: 2, life: .8, color: d > 7 ? 0x3a3a4c : 0x8a8ca4, vx: k.vx * .4, vz: k.vz * .4 }); }
    if (sp > 9 && gr && Math.random() < sp / 40) { const p = W(-.8, Math.random() < .5 ? -.64 : .64, .08); Fx.emit('duman', p[0], p[1], p[2], 1, { speed: .4, up: .9, size: .14, grow: 2.4, life: .28, color: 0x6a78b8, vx: k.vx * .4, vz: k.vz * .4 }); }
    // yol dışı: çim ve çakıl savrulur
    if (sp > 5 && gr) { const sf = k.mine ? k.surf : TR.surf(Math.floor(k.s) % TR.n, TR.loc(k.x, k.z, k.s, null, Lr).lat); if (sf > 2) { const p = W(-.7, Math.random() < .5 ? -.64 : .64, .1); Fx.emit('duman', p[0], p[1] + .1, p[2], 2, { speed: 1.6, up: 2.2, size: .32, grow: 2.4, life: .7, color: sf === 4 ? 0xcdb38a : 0x8a7a52, vx: k.vx * .3, vz: k.vz * .3 }); if (sf === 3 && Math.random() < .5) Fx.emit('balcik', p[0], p[1], p[2], 2, { speed: 2, up: 4, g: 14, size: .1, life: .6, color: 0x5a9a3a, vx: k.vx * .4, vz: k.vz * .4 }); } }
    // kopmuş parçanın yeri yere sürter
    if (sp > 6 && gr && k.car.parts[4].lost && Math.random() < .4) { const p = W(1.0, Math.random() - .5, .06); Fx.sparks(p[0], p[1], p[2], 1, k.vx, k.vz); }
  }

  // ---------- diğer oyuncular ----------
  function stepRemotes(dt) {
    const now = performance.now(); for (const r of remotes.values()) {
      if (r.recv) { const age = Math.min(.16, (now - r.recv) / 1000), px = r.tx + r.vx * age, pz = r.tz + r.vz * age, f = 1 - Math.exp(-dt * 14); if ((px - r.x) ** 2 + (pz - r.z) ** 2 > 200) { r.x = px; r.z = pz; r.y = r.ty; } else { r.x += (px - r.x) * f; r.z += (pz - r.z) * f; } r.y += (r.ty - r.y) * f; r.a += angd(r.ta, r.a) * f; r.pitch += angd(r.tp, r.pitch) * f; r.roll += angd(r.tr, r.roll) * f; r.vis += (r.ts - r.vis) * f; }
      const L = TR.loc(r.x, r.z, r.s, null, Lr); r.s = L.s; r.gy = L.y; r.slope = Math.abs(L.slope) > .5 ? 0 : L.slope; r.lean = r.vis * Math.min(1, Math.hypot(r.vx, r.vz) / 15) * 1.6;
      if (r.crashT > 0) { r.crashT -= dt; if (r.crashT < .6 && !r.gath) { r.gath = true; Cars.gather(r.car, .5); } } else if (r.gath && !(r.flags & F_CRASH)) { r.gath = false; Cars.whole(r.car); Snd.play('bonk', vol(r.x, r.z) * .7); }
      if (!(r.flags & F_CRASH)) { City.Props.hit(r.x, r.y, r.z, r.vx, r.vz, .85); if (Math.hypot(r.vx, r.vz) > 4) Cars.kick(r.x, r.y + .2, r.z, .8, r.vx, r.vz); } kartFx(r, dt);
    }
  }
  function onStates(m) { const p = m.p || {}, now = performance.now(); for (const id in p) { const r = remotes.get(id), s = p[id]; if (!r || !Array.isArray(s) || s.some(v => !Number.isFinite(v))) continue; r.tx = s[0]; r.tz = s[1]; r.ta = s[2]; r.vx = s[3]; r.vz = s[4]; r.prog = s[5]; r.ty = s[6]; r.tp = s[7]; r.tr = s[8]; r.flags = s[9] | 0; r.ts = clamp(s[13] || 0, -1, 1); if (!r.recv) { r.x = r.tx; r.z = r.tz; r.y = r.ty; r.a = r.ta; } r.recv = now; } }
  function onFire(m) { const b = m.b; if (mode !== 'race' || !b || (me && b.owner === me.id)) return; const r = remotes.get(b.owner); slime({ id: b.id, owner: b.owner, x: +b.x, y: +b.y, vx: +b.vx, vy: +b.vy }, r ? r.s : null, r ? r.y : 0); Snd.play('slimeFire', vol(b.x, b.y)); }
  function onHit(m) { const b = slimes.find(q => q.id === m.bid); if (b) { pop(b); slimes = slimes.filter(q => !q.dead); } if (me && m.by === me.id && m.v !== me.id) { Snd.play('ding'); tag('İSABET!'); } }
  function onHorn(m) { const r = remotes.get(m.id); if (r) Snd.horn(r.profile.horn, vol(r.x, r.z) * .8); }
  function onFx(m) {
    if (mode !== 'race') return; const v = String(m.v).split('|'), n = v.map(Number), r = remotes.get(m.id);
    if (m.k === 'l') { const k = me && v[0] === me.id ? me : remotes.get(v[0]); if (k) { bubble(k, TAUNT[(n[1] | 0) % TAUNT.length]); Snd.play('alarm', vol(k.x, k.z) * .7); } return; }
    if (!r) return; const ok = (...i) => i.every(q => Number.isFinite(n[q]));
    if (m.k === 'h' && ok(0, 1, 2, 3)) { Cars.hurt(r.car, { lx: n[0], lz: n[1], p: n[2], seed: n[3], color: COLORS[n[4]] }); if (n[2] > .3) Snd.play('crunch', vol(r.x, r.z) * .7); }
    else if (m.k === 'x' && ok(0, 1, 2, 3, 4, 5, 6)) { r.crashT = 2.1 + n[5] * .25; r.gath = false; r.flags |= F_CRASH; wreck(r, clamp(n[0] | 0, 0, 5), [n[1], n[2]], clamp(n[3], -40, 40), clamp(n[4], -40, 40), clamp(n[5], .5, 1.5), n[6], v[7], n[8] | 0); }
    else if (m.k === 'b' && me && v[0] === me.id && ok(1, 2, 3, 4, 5) && me.bumpCd <= 0 && me.invT <= 0 && me.crashT <= 0 && !me.done && phase === 'race') { const imp = clamp(n[3], 0, 30), vic = n[6] === 1, j = imp * (vic ? 1.2 : .4); me.vx += n[1] * j; me.vz += n[2] * j; takeHit(me, r, n[1], n[2], imp, n[4], n[5], vic); }
  }
  const onFin = m => { if (mode === 'race') { finished.set(m.id, +m.time || 0); const r = remotes.get(m.id); if (r) feed(`${nm(r)} bitirdi`); } };
  function onLeft(m) { const r = remotes.get(m.id); remotes.delete(m.id); const c = cars.get(m.id); if (c && (r || mode === 'show')) { Cars.remove(c); cars.delete(m.id); stage = stage.filter(q => q.car !== c); } }
  function horn() { if (mode !== 'race' || !me || me.hornT > 0) return; me.hornT = .5; Snd.horn(me.profile.horn, 1); Room.send({ t: 'horn' }); }
  function sendState() { const k = me, f = (x, d) => +x.toFixed(d), fl = (k.slowT > 0 ? 1 : 0) | (k.done ? 2 : 0) | (k.crashT > 0 ? 4 : 0) | (k.sliding ? 8 : 0) | (k.boostT > 0 ? 16 : 0) | (k.invT > 0 ? 64 : 0) | (k.tier === 1 ? 128 : 0) | (k.tier === 2 ? 256 : 0); Room.send({ t: 'st', s: [f(k.x, 2), f(k.z, 2), f(k.a, 3), f(k.vx, 1), f(k.vz, 1), f(k.prog, 1), f(k.y, 2), f(k.pitch, 2), f(k.roll, 2), fl, Math.round(k.car.dmg), k.walls, k.taken, f(k.vis, 2), k.crashes, f(k.airSum, 1)] }); }

  // ---------- kamera ----------
  const cam = { a: 0, y: 0, d: 5, h: 2, look: new V3(), p: new V3(), roll: 0, sl: 0 };
  function cameraRace(dt) {
    const k = me, sp = Math.hypot(k.vx, k.vz), q = Math.min(1.2, sp / Phys.VMAX), cr = k.crashT > 0, back = (keys.rear || tkeys.rear) && !cr, bo = k.boostT > 0; let ta = k.a; const fw = k.vx * Math.cos(k.a) + k.vz * Math.sin(k.a);
    if (cr) ta = cam.a + dt * .25; else if (sp > 3 && fw > 0) ta = k.a + angd(Math.atan2(k.vz, k.vx), k.a) * .62; cam.a += angd(ta, cam.a) * Math.min(1, dt * (cr ? 3 : 6.5)); const va = back ? k.a + Math.PI : cam.a, fx = Math.cos(va), fz = Math.sin(va), e = Math.min(1, dt * 4);
    cam.d += ((cr ? 5.1 : 4.0 + q * .9 + (bo ? .5 : 0)) - cam.d) * e; cam.h += ((cr ? 2.2 : 1.72 + q * .12) - cam.h) * e; cam.y += (k.y - cam.y) * Math.min(1, dt * (k.air ? 6 : 12)); cam.sl += (k.slope * (back ? -1 : 1) - cam.sl) * e;
    let x = k.x - fx * cam.d, z = k.z - fz * cam.d; const L = TR.loc(x, z, k.s, null, Lr); const wl = TR.wl(L.s, L.lat < 0 ? -1 : 1); if (Math.abs(L.lat) > wl - .5) { const o = (Math.abs(L.lat) - wl + .5) * Math.sign(L.lat); x += Math.sin(L.a) * o; z -= Math.cos(L.a) * o; } const y = Math.max(cam.y + cam.h - cam.sl * cam.d, L.y + .7);
    camera.position.set(x, y, z); const sh = shake * shake * .5 + (q > .9 && !cr ? (q - .9) * .05 : 0); if (sh > 0) { camera.position.x += (Math.random() - .5) * sh; camera.position.y += (Math.random() - .5) * sh; } shake = Math.max(0, shake - dt * 1.9);
    cam.look.set(k.x + fx * (cr ? 0 : 3.2), cam.y + (cr ? .8 : .95) + cam.sl * 3.2, k.z + fz * (cr ? 0 : 3.2)); if (cr) { const d = k.car.parts[15]; if (!d.on) { cam.look.x = lerp(k.x, d.p.x, .22); cam.look.z = lerp(k.z, d.p.z, .22); cam.look.y = lerp(k.y, d.p.y, .22) + .6; } } camera.lookAt(cam.look); cam.roll += ((back || cr ? 0 : clamp(k.lean, -2.5, 2.5) * .016) - cam.roll) * e; camera.rotateZ(cam.roll);
    const fov = (camera.aspect < 1 ? 78 : 62) + q * 15 + (bo ? 10 : 0); camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
    const F = Gfx.fx; F.blur += (((bo ? 1 : Math.max(0, q - .85) * 1.6) * (cr ? 0 : 1)) - F.blur) * e; F.chroma += ((bo ? .35 : 0) - F.chroma) * Math.min(1, dt * 5); F.flash = Math.max(0, F.flash - dt * 4); const lo = cr ? 0 : bo ? .55 : Math.max(k.draft * .45, clamp((q - .85) * 1.6, 0, .3)); $('lines').style.opacity = lo.toFixed(2);
  }

  // ---------- vitrin: menü, bekleme odası, podyum ----------
  // karta tıklayınca vurulur; menüde beklerken oyuncak
  let view = 'menu', SHOW_S = TR.show;
  function show(list, kind) { view = kind; const ids = new Set(list.map(p => p.id)); for (const [id, c] of cars) if (!ids.has(id)) { Cars.remove(c); cars.delete(id); } const n = list.length;
    stage = list.map((p, i) => { const car = carOf(p.id, p.profile), lat = kind === 'podium' ? [0, -2.7, 2.7, -5, 5, 0, -2.7, 2.7][i] : (i - (n - 1) / 2) * Math.min(2.4, 11 / Math.max(1, n)), ds = kind === 'podium' ? (i > 4 ? -3 : i > 2 ? -1.6 : 0) : (i % 2) * -.9 * (n > 2 ? 1 : 0), up = kind === 'podium' && i < 3 ? [1.05, .65, .35][i] : 0; if (kind !== 'podium') Cars.clean(car); else Cars.whole(car); Cars.show(car, true); car.showLabel = kind !== 'menu'; car.label.visible = car.showLabel; return { id: p.id, car, lat, ds, up, hop: Math.random() * 6, y: 0, vy: 0, hits: 0, t: 0 }; });
    pods.forEach((m, i) => { m.visible = kind === 'podium' && i < n; }); }
  const pods = [0, 1, 2].map(i => { const h = [1.05, .65, .35][i], g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(2.9, h, 2.4), new THREE.MeshBasicMaterial({ color: [0x6a4a08, 0x3a4058, 0x4a2412][i] })), t = new THREE.Mesh(new THREE.BoxGeometry(3, .08, 2.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[1.6, 1.0, .15], [.8, .9, 1.2], [1.2, .5, .2]][i]) })); b.position.y = h / 2; t.position.y = h; g.add(b, t); g.visible = false; Gfx.scene.add(g); return g; });
  // pist değişince: podyum, küçük harita, rekor ve kamera menzili
  function setTrack() { SHOW_S = TR.show; pods.forEach((g, i) => { const p = TR.pos(SHOW_S, [0, -2.7, 2.7][i]); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.a; }); camera.far = TR.far; camera.near = TR.near; camera.updateProjectionMatrix(); loadRec(); MM = mapBase(); clear(); $('hTrack').textContent = TR.ad; }
  function poke(x, y) { if (mode !== 'show' || !stage.length) return; const rc = new THREE.Raycaster(); rc.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); let b = null, bd = 1.5; for (const q of stage) { const d = rc.ray.distanceToPoint(new V3(q.car.rp.x, q.car.rp.y + .5, q.car.rp.z)); if (d < bd) { bd = d; b = q; } } if (!b) return; b.hits++; b.t = 0; b.vy = 2.4; const P = b.car.rp, a = Math.random() * 6.283;
    if (b.hits >= 6) { b.hits = -99; Cars.blow(b.car, { form: (Math.random() * 6) | 0, lx: Math.cos(a), lz: Math.sin(a), vx: 0, vz: 0, power: .75, seed: seed() }); Fx.boom(P.x, P.y, P.z, 0, 0, .8); Fx.junk(P.x, P.y, P.z, 0, 0, 20, 5, b.car.profile.color, SHOW_S); Fx.word(P.x, P.y + 1.9, P.z, pick(ONO), '#ff5fc0', .8); Snd.play('crash'); Snd.play('boing'); setTimeout(() => Cars.gather(b.car, .6), 1700); setTimeout(() => { Cars.whole(b.car); Snd.play('bonk'); b.t = 3; }, 2400); }
    else if (b.hits > 0) { Cars.hurt(b.car, { lx: Math.cos(a), lz: Math.sin(a), p: .8, seed: seed() }); Fx.sparks(P.x + Math.cos(a), P.y + .4, P.z + Math.sin(a), 14); Fx.word(P.x, P.y + 1.7, P.z, pick(DENT), '#ffd21e', .6); Snd.play('bonk'); Snd.play('boing', .5); } }
  const sP = {}, sC = {};
  function stepShow(dt) {
    showT += dt; TR.pos(SHOW_S, 0, sC); const a0 = sC.a; for (const q of stage) { TR.pos(SHOW_S + q.ds, q.lat, sP); q.t += dt; if (view !== 'podium' && q.hits && q.t > 5) { q.hits = 0; Cars.clean(q.car); } q.vy -= 14 * dt; q.y = Math.max(0, q.y + q.vy * dt); if (q.y <= 0) { if (q.vy < -1.5) q.car.vel[1] -= 4; q.vy = view === 'podium' && q.up > 1 && Math.sin(showT * 2) > .97 ? 3.2 : 0; }
      Cars.pose(q.car, { x: sP.x, y: sP.y + q.up + q.y, z: sP.z, a: a0 + Math.PI + (view === 'menu' ? .55 + Math.sin(showT * .3) * .35 : Math.sin(showT * .5 + q.hop) * .08), s: SHOW_S, gy: sP.y + q.up, speed: 0, steer: Math.sin(showT * 1.3 + q.hop) * .7, lean: Math.sin(showT * 2.1 + q.hop) * .8, wave: view !== 'menu' }, dt); }
    const n = stage.length, t = Math.sin(showT * .22) * .22, wide = innerWidth > 860, D = view === 'menu' ? 4.4 : view === 'podium' ? 8.6 : 5 + n * 1.0, a = a0 + Math.PI + t, off = view === 'menu' && wide ? 1.25 : 0; const tx = sC.x - Math.sin(a) * off * -1, tz = sC.z + Math.cos(a) * off * -1; camera.position.set(tx + Math.cos(a) * D, sC.y + (view === 'podium' ? 2.6 : 1.45), tz + Math.sin(a) * D); camera.lookAt(tx, sC.y + (view === 'menu' ? wide ? .62 : 0 : view === 'podium' ? .9 : wide ? .1 : -.4), tz); const fv = innerWidth < innerHeight ? 70 : 46; if (Math.abs(camera.fov - fv) > .1) { camera.fov = fv; camera.updateProjectionMatrix(); }
    if (view === 'podium' && Math.random() < dt * 14) Fx.emit(pick(['yildiz', 'kivilcim']), sC.x + (Math.random() - .5) * 9, sC.y + 4.5, sC.z + (Math.random() - .5) * 9, 1, { speed: 1, g: 3, size: .22, life: 1.8, color: pick([0xff5fc0, 0x16c8e8, 0xffd21e, 0x2bd96b]) });
  }

  // ---------- göstergeler ----------
  const fmt = (t, d) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(d == null ? 1 : d); };
  const mini = $('mini'), mx = mini.getContext('2d'), base = document.createElement('canvas'); base.width = mini.width; base.height = mini.height;
  const mapBase = () => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < TR.n; i++) { a = Math.min(a, TR.x[i]); c = Math.max(c, TR.x[i]); b = Math.min(b, TR.z[i]); d = Math.max(d, TR.z[i]); } const k = Math.min((mini.width - 36) / (c - a), (mini.height - 36) / (d - b)), ox = (mini.width - (c - a) * k) / 2 - a * k, oz = (mini.height - (d - b) * k) / 2 - b * k; const f = (x, z) => [x * k + ox, z * k + oz]; const q = base.getContext('2d'); q.clearRect(0, 0, base.width, base.height); q.lineJoin = q.lineCap = 'round'; for (const [w, s] of [[15, 'rgba(8,6,24,.85)'], [9, '#e9ecff']]) for (let up = 0; up < 2; up++) { q.lineWidth = TR.id === 'ipark' ? w * .75 : w; q.strokeStyle = s; for (let i = 0; i < TR.n; i += 3) { if ((TR.id === 'tokyo' && TR.y[i] > 3) !== !!up) continue; q.beginPath(); q.moveTo(...f(TR.x[i], TR.z[i])); const j = (i + 3) % TR.n; q.lineTo(...f(TR.x[j], TR.z[j])); q.stroke(); } } q.fillStyle = '#ff8a1e'; for (const h of Haz.fans) { q.beginPath(); q.arc(...f(h.x, h.z), 5, 0, 7); q.fill(); } q.strokeStyle = '#ff2e6e'; q.lineWidth = 6; q.beginPath(); const s0 = TR.pos(0, -14), s1 = TR.pos(0, 14); q.moveTo(...f(s0.x, s0.z)); q.lineTo(...f(s1.x, s1.z)); q.stroke(); return f; }; let MM = null;
  const H = {}; const set = (id, v) => { if (H[id] !== v) { H[id] = v; $(id).textContent = v; } };
  function hud() {
    const k = me; set('hLap', 'Tur ' + clamp(k.lapDone + 1, 1, laps) + '/' + laps); set('hTime', fmt(k.done ? k.time : raceT)); set('hBest', k.best ? 'En iyi ' + fmt(k.best, 2) : record ? 'Rekorun ' + fmt(record, 2) : ''); set('hPos', String(k.rank)); set('hOf', '/' + (1 + remotes.size)); if (TR.id === 'ipark') { const e = Math.round(k.slope * Math.cos(k.a - TR.ang[Math.floor(k.s) % TR.n]) * 100); set('hTrack', e > 0 ? 'Yokuş yukarı %' + e : e < 0 ? 'Yokuş aşağı %' + -e : 'Düz'); } set('hSpeed', String(Math.round(Math.hypot(k.vx, k.vz) * 3.6)));
    $('hSpdArc').style.setProperty('--v', clamp(Math.hypot(k.vx, k.vz) / (Phys.VMAX * 1.19), 0, 1).toFixed(3)); const c = $('hCool'); c.style.setProperty('--v', (1 - k.cool / COOL).toFixed(3)); c.classList.toggle('ready', k.cool <= 0); const cs = k.cool > 0 ? Math.ceil(k.cool) + ' sn' : 'Boşluk'; set('hCoolT', cs); const d = $('hDrift'); d.classList.toggle('on', !!k.drift); d.dataset.t = k.tier; d.style.setProperty('--v', clamp(k.driftQ / 1.65, 0, 1).toFixed(3));
    const g = k.car.dmg; set('hDmg', g < .3 ? 'Sapasağlam' : g < 1.5 ? 'Çizik' : g < 3.5 ? 'Yamuk' : g < 6.5 ? 'Hurda' : g < 11 ? 'Tam hurda' : 'Sanat eseri'); $('mash').classList.toggle('on', k.crashT > .75);
    mx.clearRect(0, 0, mini.width, mini.height); mx.drawImage(base, 0, 0); const X = Haz.trainX(Math.max(0, raceT)); if (X != null) { mx.strokeStyle = '#2bd96b'; mx.lineWidth = 6; mx.beginPath(); mx.moveTo(...MM(Math.max(X, -90), Haz.T.z)); mx.lineTo(...MM(Math.min(X + Haz.T.len, 270), Haz.T.z)); mx.stroke(); } for (const r of [...remotes.values(), k]) { mx.fillStyle = '#120a24'; mx.beginPath(); mx.arc(...MM(r.x, r.z), r === k ? 12 : 9, 0, 7); mx.fill(); mx.fillStyle = r === k ? '#fff' : r.profile.color; mx.beginPath(); mx.arc(...MM(r.x, r.z), r === k ? 9 : 6.5, 0, 7); mx.fill(); if (r === k) { mx.fillStyle = k.profile.color; mx.beginPath(); mx.arc(...MM(r.x, r.z), 6, 0, 7); mx.fill(); } }
  }
  let bell = 0, wasTrain = [false, false];
  function sounds(dt) {
    const k = me, sp = Math.hypot(k.vx, k.vz), cr = k.crashT > 0; k.load += ((k.gas ? 1 : 0) - k.load) * Math.min(1, dt * 9); let rpm = Math.max(clamp(sp / Phys.VMAX, 0, 1.1), k.load * .22, k.spinT > 0 ? .85 : 0); if (TR.id === 'ipark' && phase === 'race' && k.spinT <= 0) { const G = [0, .17, .32, .48, .64, .81, 1.2], u = sp / Phys.VMAX; k.gear = clamp(k.gear || 0, 0, 5); if (u > G[k.gear + 1] && k.gear < 5) { k.gear++; k.load = 0; if (k.gas) Snd.play('thud', .12); } else if (k.gear && u < G[k.gear] - .035) k.gear--; const lo = G[k.gear], hi = k.gear === 5 ? 1.06 : G[k.gear + 1]; rpm = Math.max(k.load * .22, .42 + .62 * (k.gear ? .25 + .75 * clamp((u - lo) / (hi - lo), 0, 1.1) : clamp(u / hi, 0, 1))); } if (phase === 'countdown') rpm = k.load * .5; else if (k.air && k.gas) rpm = Math.min(1.15, rpm + .18); Snd.engine(!cr, rpm, k.load);
    let fd = 1e9, ff = null; for (const f of Haz.fans) { const d = Math.hypot(f.x - k.x, f.z - k.z) - f.R + Math.abs(f.y - k.y) * 3; if (d < fd) { fd = d; ff = f; } } Snd.fan(clamp(1 - fd / 19, 0, 1), ff ? ff.blades * Math.abs(ff.w) / 6.283 : 1); let q = 0; if (!k.air && !cr) { q = clamp((k.slip - 1) * 1.2, 0, 1) * clamp((sp - 5) / 8, 0, 1); if (k.brake && sp > 11) q = Math.max(q, .4); if (k.drift) q = Math.max(q, .5); if (k.spinT > 0) q = .6; } Snd.squeal(q); Snd.musicDyn(clamp(sp / Phys.VMAX, 0, 1.15), k.boostT > 0, !!k.drift);
    if ((k.kerb || k.surf > 2) && sp > 5 && !cr) { k.rum = (k.rum || 0) - dt; if (k.rum <= 0) { k.rum = Math.max(.045, 1.2 / sp); Snd.play('rumble', .55); shake = Math.max(shake, .2); } }
    bell -= dt; const T = Math.max(0, raceT); Haz.T.cross.forEach((c, i) => { const d = Math.hypot(c.x - k.x, Haz.T.z - k.z), w = Haz.trainWarn(T, i); if (w && d < 65 && bell <= 0) { bell = .42; Snd.play('bell', clamp(1.1 - d / 65, .1, 1)); } const X = Haz.trainX(T), on = X != null && Math.abs(X - c.x) < 30; if (on && !wasTrain[i] && d < 80) { Snd.play('trainPass', clamp(1.2 - d / 80, .1, 1)); Snd.play('trainHorn', clamp(1 - d / 80, .05, .8)); } wasTrain[i] = on; });
  }
  const poseK = (k, dt) => { const sp = k.vx * Math.cos(k.a) + k.vz * Math.sin(k.a), fl = k.flags; Cars.pose(k.car, { x: k.x, y: k.y, z: k.z, a: k.a, pitch: k.pitch, roll: k.roll, slopeA: (k.mine ? k.air : k.y - k.gy > .2) ? 0 : Math.atan(k.slope) * Math.cos(k.a - TR.ang[Math.floor(k.s) % TR.n]), speed: k.spinT > 0 ? 22 : sp, steer: k.vis, lean: k.lean, lift: k.lean, gas: k.gas, brake: k.mine && k.brake, slime: k.mine ? k.slowT > 0 : fl & F_SLIME, ghost: k.mine ? k.invT > 0 : fl & F_GHOST, boost: k.mine ? k.boostT > 0 : fl & F_BOOST, s: k.s, gy: k.gy, slope: k.slope, look: k.mine && (keys.rear || tkeys.rear) ? Math.PI : 0 }, dt); };

  // ---------- döngü: yüksek tazelemeli ekranda gereksiz kare çizilmez ----------
  // 120 Hz'de 60, 144 Hz'de 72 kare çizilir; 60-100 Hz ekranlarda hiçbir kare atlanmaz
  let last = performance.now(), drawn = 0;
  function frame(now) { requestAnimationFrame(frame); if (now - drawn < 9.5) return; drawn = now; tick(now); }
  function tick(now) {
    const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now; frames++; Gfx.watch(raw); let ld = dt; if (freeze > 0) { freeze -= dt; ld = 0; } else if (slowmo > 0) { slowmo -= dt; ld = dt * .32; } let wt;
    if (mode === 'race') {
      raceT = (now - goAt) / 1000; if (phase === 'countdown') { const c = Math.ceil(-raceT); if (c !== cdLast && c >= 1 && c <= 3) { cdLast = c; banner(String(c), 900); Snd.play('beep'); City.setStartLights(4 - c); lightsOff = false; } if (raceT >= 0) { phase = 'race'; banner('BAS!', 900); Snd.play('go'); City.setStartLights(4); launch(); } } else if (!lightsOff && raceT > 2.5) { lightsOff = true; City.setStartLights(0); }
      wt = Math.max(0, raceT); if (ld > 0) { const n = Math.ceil(ld / .0125); for (let i = 0; i < n; i++) stepMe(ld / n); } stepRemotes(dt); stepSlimes(dt); stepBubbles(dt); if (ld > 0) kartFx(me, ld); if (now - lastSend > 48) { lastSend = now; sendState(); } if (Room.isHost) Room.hostTick(now); if (mode !== 'race') return;
      poseK(me, ld); for (const r of remotes.values()) poseK(r, dt); cameraRace(dt); sounds(dt); if (now - lastHud > 66) { lastHud = now; hud(); }
    } else { stepShow(dt); wt = showT; }
    City.update(wt, mode === 'race' ? ld || dt * .05 : dt); Fx.step(ld || dt * .05); Gfx.render();
  }
  requestAnimationFrame(frame);

  // ---------- tuşlar ----------
  const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire', KeyH: 'horn', KeyR: 'reset', KeyB: 'rear', KeyC: 'rear' };
  addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; const k = KM[e.code]; if (!k || mode !== 'race') return; e.preventDefault(); touchMode = false; if (e.repeat) return; if (k === 'horn') return horn(); if (k === 'reset') return resetKart(); if (k === 'up') mash(); keys[k] = true; });
  addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in tkeys) tkeys[k] = false; });
  document.querySelectorAll('#touch button').forEach(b => { const k = b.dataset.k, off = () => { b.classList.remove('on'); tkeys[k] = false; }; b.addEventListener('pointerdown', e => { e.preventDefault(); touchMode = true; b.classList.add('on'); if (k === 'horn') horn(); else { mash(); tkeys[k] = true; } }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off); b.addEventListener('contextmenu', e => e.preventDefault()); });
  $('game').addEventListener('pointerdown', e => { Snd.ensure(); if (mode === 'race') mash(); else poke(e.clientX, e.clientY); });
  return { start, stop, show, setTrack, onStates, onFire, onHit, onHorn, onFx, onFin, onLeft, fmt, get racing() { return mode === 'race'; }, get frames() { return frames; }, get me() { return me; }, get t() { return raceT; }, remotes, dbg: { crash, tick, set input(f) { input = f; }, poke, warp(s) { const p = TR.pos(s, 0); Object.assign(me, { x: p.x, y: p.y, z: p.z, a: p.a, s, ps: s, prog: me.prog - (TR.wrap(me.prog) - s) }); cam.a = p.a; cam.y = p.y; } } };
})();
