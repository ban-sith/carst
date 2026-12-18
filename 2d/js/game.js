'use strict';
// Yarışın kendisi: sürüş, su balonları, top, ördekler, çizim ve ekran göstergeleri.
const Game = (() => {
  const $ = id => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d');
  const mini = $('mini'), mctx = mini.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  }
  addEventListener('resize', resize); resize();

  const BG = renderBG();
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  let mode = 'attract', phase = 'none';
  let me = null, laps = 3, raceT = 0, goAt = 0, cdLast = 4, attractT = 0, prevRank = 1;
  const remotes = new Map();
  const finished = new Map();
  let balloons = [], parts = [], seq = 0;
  const ball = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, tx: 0, ty: 0, recv: 0 };
  const cam = { x: 1600, y: 1100 };
  let lastSend = 0, lastHud = 0, bannerTimer = 0, helpTimer = 0;
  const keys = {}, tkeys = {};
  let touchMode = false;
  const COOL = 2.2;

  const DEMO = [
    { name: 'Pıtırcık', color: '#ff4d4d', hat: 'tac', face: 'gulen', horn: 'dut' },
    { name: 'Fasulye', color: '#2ec4ff', hat: 'tavsan', face: 'dil', horn: 'ordek' },
    { name: 'Bıdık', color: '#ffd23f', hat: 'kovboy', face: 'saskin', horn: 'zil' },
  ];

  // ---------- Kart ----------
  function makeKart(id, profile, slot) {
    const N = TR.n, row = Math.floor(slot / 2), col = slot % 2;
    const back = Math.round((60 + row * 70) / TR.step);
    const i = (N - back) % N;
    const a = TR.ang[i], nx = -Math.sin(a), ny = Math.cos(a), off = (col ? 1 : -1) * 42;
    return {
      id, profile, x: TR.x[i] + nx * off, y: TR.y[i] + ny * off, a, vx: 0, vy: 0, z: 0, vz: 0,
      prog: i - N, lastIdx: i, lapDone: -1, done: false, time: 0,
      slowT: 0, fo: 0, foT: 0, cool: 0, wallHits: 0, hitsTaken: 0,
      bumpCd: 0, wallCd: 0, duckCd: 0, ballCd: 0, wasWet: false, rank: slot + 1, hornT: 0, puff: 0, drip: 0,
    };
  }
  const setFace = (k, code, dur) => { k.fo = code; k.foT = dur; };
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const volAt = (x, y) => me ? Math.max(0.2, 1 - Math.hypot(x - me.x, y - me.y) / 1400) : 1;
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
  function start(o) {
    laps = o.laps || 3;
    remotes.clear(); finished.clear(); balloons = []; parts = [];
    me = null;
    o.grid.forEach((g, i) => {
      const k = makeKart(g.id, g.profile, i);
      if (g.id === o.myId) me = k;
      else remotes.set(g.id, Object.assign(k, { tx: k.x, ty: k.y, ta: k.a, recv: 0, flags: 0 }));
    });
    if (!me) me = makeKart(o.myId, DEMO[0], o.grid.length);
    const bi = TR.nearestIdx(1900, 235);
    Object.assign(ball, { x: TR.x[bi], y: TR.y[bi], tx: TR.x[bi], ty: TR.y[bi], vx: 0, vy: 0, recv: 0 });
    cam.x = me.x; cam.y = me.y;
    mode = 'race'; phase = 'countdown';
    goAt = performance.now() + 3200; raceT = -3.2; cdLast = 4; prevRank = me.rank;
    for (const k in keys) keys[k] = false;
    for (const k in tkeys) tkeys[k] = false;
    touchMode = IS_TOUCH;
    $('hud').classList.remove('hidden');
    $('touch').classList.toggle('hidden', !IS_TOUCH);
    document.body.classList.add('racing');
    document.body.classList.toggle('touch', IS_TOUCH);
    $('help').classList.remove('off');
    clearTimeout(helpTimer); helpTimer = setTimeout(() => $('help').classList.add('off'), 9000);
    banner('');
  }
  function stop() {
    mode = 'attract'; phase = 'none'; me = null;
    remotes.clear(); balloons = [];
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    document.body.classList.remove('racing', 'touch');
    banner('');
  }
  function banner(text, ms) {
    const el = $('banner');
    el.textContent = text;
    el.classList.remove('pop'); void el.offsetWidth; if (text) el.classList.add('pop');
    clearTimeout(bannerTimer);
    if (text) bannerTimer = setTimeout(() => { el.textContent = ''; }, ms || 1300);
  }

  // ---------- Parçacıklar ----------
  function burst(x, y, type, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 160;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.5 + Math.random() * 0.4, type, rot: Math.random() * 6 });
    }
  }
  function stepParts(dt) {
    for (const p of parts) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = Math.exp(-3 * dt); p.vx *= f; p.vy *= f; p.rot += dt * 6;
    }
    parts = parts.filter(p => p.life < p.max);
    if (parts.length > 500) parts.splice(0, parts.length - 500);
  }
  function drawParts() {
    for (const p of parts) {
      if (p.type === 'puff') continue;
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, k);
      if (p.type === 'drop') { ctx.fillStyle = '#5cc8ff'; circ(ctx, p.x, p.y, 4 * k + 1.5); ctx.fill(); }
      else if (p.type === 'drip') { ctx.fillStyle = '#5cc8ff'; circ(ctx, p.x, p.y, 2.5); ctx.fill(); }
      else if (p.type === 'leaf') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#3fae4f'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, 7); ctx.fill(); ctx.restore(); }
      else if (p.type === 'feather') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.5, 0, 0, 7); ctx.fill(); ctx.restore(); }
      else if (p.type === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#ffd23f'; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7.5, a = i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.fill(); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Kendi kartım ----------
  function stepMe(dt) {
    const k = me; if (!k) return;
    const live = phase === 'race', T = Math.max(0, raceT);
    k.cool = Math.max(0, k.cool - dt); k.slowT = Math.max(0, k.slowT - dt);
    k.foT -= dt; if (k.foT <= 0) k.fo = 0;
    k.bumpCd -= dt; k.wallCd -= dt; k.duckCd -= dt; k.ballCd -= dt; k.hornT -= dt;

    let gas = 0, brake = 0, steer = 0, fire = false;
    if (live && !k.done) {
      brake = (keys.down || tkeys.down) ? 1 : 0;
      gas = (keys.up || (touchMode && !brake)) ? 1 : 0;
      steer = ((keys.right || tkeys.right) ? 1 : 0) - ((keys.left || tkeys.left) ? 1 : 0);
      fire = !!(keys.fire || tkeys.fire);
    } else if (k.done) {
      steer = ((keys.right || tkeys.right) ? 1 : 0) - ((keys.left || tkeys.left) ? 1 : 0);
    }
    const n = 1 + remotes.size;
    const boost = n > 1 ? 1 + 0.12 * (k.rank - 1) / (n - 1) : 1;
    const maxS = 440 * boost * (k.slowT > 0 ? 0.5 : 1);
    const wet = World.wetAt(T, k.x, k.y);
    if (wet && !k.wasWet && Math.hypot(k.vx, k.vy) > 120) Snd.play('slip');
    k.wasWet = wet;

    let c = Math.cos(k.a), s = Math.sin(k.a);
    const fwd0 = k.vx * c + k.vy * s;
    k.a += steer * 2.7 * Math.max(-1, Math.min(1, fwd0 / 160)) * dt * (k.z > 2 ? 0.35 : 1);
    if (wet) k.a += (Math.random() - 0.5) * 0.8 * dt;
    c = Math.cos(k.a); s = Math.sin(k.a);
    let fwd = k.vx * c + k.vy * s, lat = -k.vx * s + k.vy * c;
    if (gas && fwd < maxS) fwd = Math.min(maxS, fwd + 560 * dt);
    if (brake) { fwd -= (fwd > 0 ? 900 : 420) * dt; if (fwd < -170) fwd = -170; }
    if (!gas && !brake) fwd *= Math.exp(-(k.done ? 1.6 : 1.1) * dt);
    if (fwd > maxS) fwd -= (fwd - maxS) * Math.min(1, 4 * dt);
    lat *= Math.exp(-(wet ? 1.1 : 10) * dt);
    k.vx = c * fwd - s * lat; k.vy = s * fwd + c * lat;

    if (k.z > 0 || k.vz > 0) { k.vz -= 1500 * dt; k.z += k.vz * dt; if (k.z <= 0) { k.z = 0; k.vz = 0; } }
    k.x += k.vx * dt; k.y += k.vy * dt;

    // duvar (çalı çit): yumuşakça sek
    const nr = TR.nearest(k.x, k.y), lim = HW - 15;
    if (nr.d > lim) {
      const nx = (k.x - nr.x) / nr.d, ny = (k.y - nr.y) / nr.d;
      k.x = nr.x + nx * lim; k.y = nr.y + ny * lim;
      const vn = k.vx * nx + k.vy * ny;
      if (vn > 0) {
        k.vx -= nx * vn * 1.5; k.vy -= ny * vn * 1.5;
        if (vn > 110 && k.wallCd <= 0 && live) {
          k.wallCd = 0.8; if (!k.done) k.wallHits++;
          setFace(k, 3, 1.0); Snd.play('bonk'); burst(k.x + nx * 18, k.y + ny * 18, 'leaf', 7);
        }
      }
    }

    // ilerleme ve turlar
    const N = TR.n, idx = nr.i + nr.t;
    let d = idx - k.lastIdx;
    if (d < -N / 2) d += N; else if (d > N / 2) d -= N;
    k.prog += d; k.lastIdx = idx;
    const lapNow = Math.floor(k.prog / N);
    if (live && !k.done && lapNow > k.lapDone) {
      k.lapDone = lapNow;
      if (k.lapDone >= laps) {
        k.done = true; k.time = raceT; finished.set(k.id, raceT);
        Snd.play('finish');
        const pos = ranking().indexOf(k) + 1;
        banner(pos + '. oldun!', 2500);
        Room.send({ t: 'finish', time: raceT, wall: k.wallHits, taken: k.hitsTaken });
      } else if (k.lapDone >= 1) {
        Snd.play('lap');
        banner(k.lapDone === laps - 1 ? 'Son tur!' : 'Tur ' + (k.lapDone + 1));
      }
    }

    // su balonu at
    if (fire && k.cool <= 0 && live && !k.done) {
      k.cool = COOL;
      const sp = Math.max(0, fwd) + 620;
      const b = { id: k.id + ':' + (seq++), owner: k.id, x: k.x + c * 28, y: k.y + s * 28, vx: c * sp, vy: s * sp, age: 0 };
      balloons.push(b);
      Room.send({ t: 'fire', b: { id: b.id, x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) } });
      Snd.play('fire');
    }

    // ördekler
    if (live && k.duckCd <= 0 && k.z <= 0) {
      for (const dk of World.ducks(T)) {
        if (dk.road && (dk.x - k.x) ** 2 + (dk.y - k.y) ** 2 < 28 * 28) {
          k.duckCd = 1.6; k.vz = 420; k.z = 0.1; k.vx *= 0.55; k.vy *= 0.55;
          setFace(k, 4, 1.8); Snd.play('quack', 1.3); Snd.play('quack', 1.3, 0.18);
          burst(dk.x, dk.y, 'feather', 9);
          break;
        }
      }
    }

    // diğer kartlarla tos
    if (!k.done) for (const r of remotes.values()) {
      if (r.flags & 2) continue;
      const dx = k.x - r.x, dy = k.y - r.y, d2 = dx * dx + dy * dy;
      if (d2 < 32 * 32 && d2 > 0.01) {
        const dd = Math.sqrt(d2), nx = dx / dd, ny = dy / dd, ov = 32 - dd;
        k.x += nx * ov * 0.6; k.y += ny * ov * 0.6;
        const rel = (k.vx - r.vx) * nx + (k.vy - r.vy) * ny;
        if (rel < 0) { k.vx -= nx * rel * 1.1; k.vy -= ny * rel * 1.1; }
        k.vx += nx * 50; k.vy += ny * 50;
        if (k.bumpCd <= 0) { k.bumpCd = 0.5; Snd.play('boing'); burst((k.x + r.x) / 2, (k.y + r.y) / 2, 'star', 6); }
      }
    }
    // plaj topu
    const bx = k.x - ball.x, by = k.y - ball.y, bd = Math.hypot(bx, by);
    if (bd < 38 && bd > 0.01) {
      k.x += bx / bd * (38 - bd) * 0.5; k.y += by / bd * (38 - bd) * 0.5;
      if (k.ballCd <= 0) { k.ballCd = 0.5; Snd.play('boing', 0.6); }
    }

    // sıralama, sırıtma
    k.rank = ranking().indexOf(k) + 1;
    if (live && k.rank < prevRank && T > 2) setFace(k, 2, 1.3);
    prevRank = k.rank;
    effects(k, dt, k.slowT > 0);
  }

  function effects(k, dt, wet) {
    const sp = Math.hypot(k.vx, k.vy);
    k.puff -= dt;
    if (sp > 80 && k.puff <= 0) {
      k.puff = 0.14;
      parts.push({ x: k.x - Math.cos(k.a) * 26, y: k.y - Math.sin(k.a) * 26, vx: -Math.cos(k.a) * 30, vy: -Math.sin(k.a) * 30, life: 0, max: 0.45, type: 'puff', rot: 0 });
    }
    if (wet) {
      k.drip -= dt;
      if (k.drip <= 0) { k.drip = 0.06; parts.push({ x: k.x + (Math.random() - 0.5) * 30, y: k.y + (Math.random() - 0.5) * 20, vx: 0, vy: 0, life: 0, max: 0.7, type: 'drip', rot: 0 }); }
    }
  }

  // ---------- Diğer oyuncular ----------
  function stepRemotes(dt) {
    const now = performance.now();
    for (const r of remotes.values()) {
      r.hornT -= dt;
      if (!r.recv) continue;
      const age = Math.min(0.25, (now - r.recv) / 1000);
      const px = r.tx + r.vx * age, py = r.ty + r.vy * age;
      const dx = px - r.x, dy = py - r.y;
      if (dx * dx + dy * dy > 250 * 250) { r.x = px; r.y = py; }
      else { const f = Math.min(1, dt * 12); r.x += dx * f; r.y += dy * f; }
      let da = r.ta - r.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      r.a += da * Math.min(1, dt * 12);
      effects(r, dt, r.flags & 1);
    }
  }

  // ---------- Top ----------
  function stepBallHost(dt) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    const f = Math.exp(-0.6 * dt); ball.vx *= f; ball.vy *= f;
    const nr = TR.nearest(ball.x, ball.y), lim = HW - 22;
    if (nr.d > lim) {
      const nx = (ball.x - nr.x) / nr.d, ny = (ball.y - nr.y) / nr.d;
      ball.x = nr.x + nx * lim; ball.y = nr.y + ny * lim;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn > 0) { ball.vx -= nx * vn * 1.8; ball.vy -= ny * vn * 1.8; }
    }
    for (const k of allKarts()) {
      if (k.flags & 2) continue;
      const dx = ball.x - k.x, dy = ball.y - k.y, d = Math.hypot(dx, dy);
      if (d < 38 && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        ball.x = k.x + nx * 38; ball.y = k.y + ny * 38;
        const rel = (ball.vx - k.vx) * nx + (ball.vy - k.vy) * ny;
        if (rel < 0) { ball.vx -= nx * rel * 1.7; ball.vy -= ny * rel * 1.7; }
        ball.vx += nx * 40; ball.vy += ny * 40;
      }
    }
    ball.rot += Math.hypot(ball.vx, ball.vy) * dt / 22;
  }
  function stepBallClient(dt) {
    if (ball.recv) {
      const age = Math.min(0.25, (performance.now() - ball.recv) / 1000);
      const px = ball.tx + ball.vx * age, py = ball.ty + ball.vy * age;
      const f = Math.min(1, dt * 12);
      ball.x += (px - ball.x) * f; ball.y += (py - ball.y) * f;
    }
    ball.rot += Math.hypot(ball.vx, ball.vy) * dt / 22;
  }
  function drawBall() {
    ctx.save(); ctx.translate(ball.x, ball.y);
    ctx.fillStyle = 'rgba(20,40,10,.25)'; ctx.beginPath(); ctx.ellipse(6, 8, 22, 18, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.clip();
    const cols = ['#ff4d4d', '#ffffff', '#2ec4ff', '#ffffff', '#ffd23f', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 23, ball.rot + i * Math.PI / 3, ball.rot + (i + 1) * Math.PI / 3); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-8, -9, 7, 4, -0.6, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke();
    ctx.restore();
  }

  // ---------- Su balonları ----------
  function pop(b) {
    if (b.dead) return;
    b.dead = true;
    burst(b.x, b.y, 'drop', 16);
    Snd.play('splash', volAt(b.x, b.y));
  }
  function stepBalloons(dt) {
    for (const b of balloons) {
      if (b.dead) continue;
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.age > 1.15) { pop(b); continue; }
      if (TR.nearest(b.x, b.y).d > HW + 30) { pop(b); continue; }
      if ((b.x - ball.x) ** 2 + (b.y - ball.y) ** 2 < 32 * 32) {
        if (Room.isHost) { ball.vx += b.vx * 0.25; ball.vy += b.vy * 0.25; }
        pop(b); continue;
      }
      if (me && phase === 'race' && b.owner !== me.id && !me.done && dist2(b, me) < 27 * 27) {
        pop(b);
        me.slowT = 2; me.hitsTaken++; setFace(me, 1, 2.2);
        Room.send({ t: 'hit', by: b.owner, bid: b.id });
        const w = $('wet'); w.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.remove('on')));
        continue;
      }
      for (const r of remotes.values()) {
        if (r.id !== b.owner && !(r.flags & 2) && dist2(b, r) < 27 * 27) { pop(b); break; }
      }
    }
    balloons = balloons.filter(b => !b.dead);
  }
  function drawBalloons() {
    for (const b of balloons) {
      const z = Math.sin(Math.min(1, b.age / 1.15) * Math.PI) * 26;
      ctx.fillStyle = 'rgba(20,40,10,.22)'; ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 4, 9, 7, 0, 0, 7); ctx.fill();
      const a = Math.atan2(b.vy, b.vx);
      ctx.save(); ctx.translate(b.x, b.y - z); ctx.rotate(a);
      ctx.fillStyle = '#2ec4ff'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#0a8fc7'; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-18, -4); ctx.lineTo(-18, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(3, -4, 4, 2.4, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }

  // ---------- Ağdan gelenler ----------
  function onStates(m) {
    const p = m.p || {}, now = performance.now();
    for (const id in p) {
      if (me && id === me.id) continue;
      const r = remotes.get(id), s = p[id];
      if (!r || !Array.isArray(s)) continue;
      r.tx = +s[0] || 0; r.ty = +s[1] || 0; r.ta = +s[2] || 0; r.vx = +s[3] || 0; r.vy = +s[4] || 0;
      r.prog = +s[5] || 0; r.fo = s[6] | 0; r.flags = s[7] | 0; r.z = +s[10] || 0; r.recv = now;
    }
    if (!Room.isHost && Array.isArray(m.b)) {
      ball.tx = +m.b[0] || 0; ball.ty = +m.b[1] || 0; ball.vx = +m.b[2] || 0; ball.vy = +m.b[3] || 0;
      if (!ball.recv) { ball.x = ball.tx; ball.y = ball.ty; }
      ball.recv = now;
    }
  }
  function onFire(m) {
    if (mode !== 'race' || !m.b || (me && m.b.owner === me.id)) return;
    const b = m.b;
    balloons.push({ id: b.id, owner: b.owner, x: b.x, y: b.y, vx: b.vx, vy: b.vy, age: 0 });
    Snd.play('fire', volAt(b.x, b.y));
  }
  function onHit(m) {
    if (mode !== 'race') return;
    const b = balloons.find(x => x.id === m.bid);
    if (b) pop(b);
    if (me && m.by === me.id) Snd.play('ding');
  }
  function onHorn(m) {
    if (mode !== 'race') return;
    if (me && m.id === me.id) return;
    const r = remotes.get(m.id);
    if (!r) return;
    r.hornT = 0.8;
    Snd.horn(r.profile.horn, volAt(r.x, r.y));
  }
  function onFin(m) { if (mode === 'race') finished.set(m.id, +m.time || 0); }
  function onLeft(m) { remotes.delete(m.id); }
  function horn() {
    if (mode !== 'race' || !me) return;
    me.hornT = 0.8;
    Snd.horn(me.profile.horn, 1);
    Room.send({ t: 'horn' });
  }
  function sendState() {
    const k = me;
    Room.send({ t: 'st', s: [Math.round(k.x), Math.round(k.y), Math.round(k.a * 100) / 100, Math.round(k.vx), Math.round(k.vy), Math.round(k.prog * 10) / 10, k.fo, (k.slowT > 0 ? 1 : 0) | (k.done ? 2 : 0), k.wallHits, k.hitsTaken, Math.round(k.z)] });
  }

  // ---------- Çizim ----------
  function viewScale() { return Math.max(0.5, Math.min(1.3, Math.min(W, H * 1.4) / 860)); }
  function demoKarts() {
    return DEMO.map((p, j) => {
      const sp = 300 + j * 18;
      const f = (attractT * sp / TR.step + j * 26) % TR.n, i = Math.floor(f), i2 = (i + 1) % TR.n, t = f - i;
      const a = TR.ang[i], off = [-40, 30, -5][j];
      return {
        x: TR.x[i] + (TR.x[i2] - TR.x[i]) * t - Math.sin(a) * off, y: TR.y[i] + (TR.y[i2] - TR.y[i]) * t + Math.cos(a) * off,
        a, profile: p, z: 0, fo: 0, hornT: 0, flags: 0, done: false,
      };
    });
  }
  function render(now) {
    const sc = viewScale();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#4f9e45'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (W / 2 - cam.x * sc), DPR * (H / 2 - cam.y * sc));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(BG, 0, 0);
    const wt = mode === 'race' ? Math.max(0, raceT) : attractT;
    World.drawUnder(ctx, wt);
    const karts = mode === 'race' ? allKarts() : demoKarts();
    World.drawDucks(ctx, wt, karts);
    if (mode === 'race') drawBall();
    for (const p of parts) if (p.type === 'puff') { ctx.globalAlpha = 0.5 * (1 - p.life / p.max); ctx.fillStyle = '#fff'; circ(ctx, p.x, p.y, 4 + 10 * p.life / p.max); ctx.fill(); }
    ctx.globalAlpha = 1;
    karts.slice().sort((a, b) => a.y - b.y).forEach(k => {
      const done = k === me ? k.done : !!(k.flags & 2);
      drawKart(ctx, k.x, k.y, k.a, k.profile, {
        z: k.z, expr: EXPR[k.fo] || null, label: true, alpha: done ? 0.6 : 1, note: k.hornT > 0,
      });
    });
    drawBalloons();
    drawParts();
    World.drawOver(ctx, wt);
    if (mode === 'race') drawMini();
  }
  const MM = { s: Math.min(340 / WORLD.w, 236 / WORLD.h) };
  MM.ox = (360 - WORLD.w * MM.s) / 2; MM.oy = (250 - WORLD.h * MM.s) / 2;
  function drawMini() {
    const c = mctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 360, 250);
    c.setTransform(MM.s, 0, 0, MM.s, MM.ox, MM.oy);
    c.lineJoin = 'round';
    c.beginPath(); for (let i = 0; i <= TR.n; i += 4) c.lineTo(TR.x[i % TR.n], TR.y[i % TR.n]); c.closePath();
    c.strokeStyle = '#8f8d99'; c.lineWidth = 2 * HW; c.stroke();
    c.fillStyle = '#5ab8f0'; c.beginPath(); c.arc(World.pond.x, World.pond.y, World.pond.r, 0, 7); c.fill();
    c.fillStyle = '#ffd23f'; c.fillRect(TR.x[0] - 20, TR.y[0] - HW, 40, 2 * HW);
    for (const k of allKarts()) {
      if (k === me) continue;
      c.fillStyle = k.profile.color; c.beginPath(); c.arc(k.x, k.y, 55, 0, 7); c.fill();
    }
    if (me) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(me.x, me.y, 95, 0, 7); c.fill();
      c.fillStyle = me.profile.color; c.beginPath(); c.arc(me.x, me.y, 70, 0, 7); c.fill();
    }
  }
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
  function hud() {
    if (!me) return;
    $('hLap').textContent = 'Tur ' + Math.min(laps, Math.max(1, me.lapDone + 1)) + '/' + laps;
    $('hTime').textContent = fmt(me.done ? me.time : raceT);
    $('hPos').textContent = me.rank + '.';
    $('hOf').textContent = '/' + (1 + remotes.size);
    const f = $('hCoolFill'); f.style.width = (100 * (1 - me.cool / COOL)) + '%'; f.classList.toggle('ready', me.cool <= 0);
  }

  // ---------- Döngü ----------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (mode === 'race') {
      raceT = (now - goAt) / 1000;
      if (phase === 'countdown') {
        const c = Math.ceil(-raceT);
        if (c !== cdLast && c >= 1 && c <= 3) { cdLast = c; banner(String(c), 900); Snd.play('beep'); }
        if (raceT >= 0) { phase = 'race'; banner('GİT!', 900); Snd.play('go'); }
      }
      stepMe(dt); stepRemotes(dt);
      if (Room.isHost) stepBallHost(dt); else stepBallClient(dt);
      stepBalloons(dt);
      if (me && now - lastSend > 50) { lastSend = now; sendState(); }
      if (Room.isHost) Room.hostTick(now, [Math.round(ball.x), Math.round(ball.y), Math.round(ball.vx), Math.round(ball.vy)]);
      if (me) {
        const tx = me.x + me.vx * 0.35, ty = me.y + me.vy * 0.35, f = Math.min(1, dt * 5);
        cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f;
      }
      if (now - lastHud > 100) { lastHud = now; hud(); }
    } else {
      attractT += dt;
      const d = demoKarts()[0], f = Math.min(1, dt * 3);
      cam.x += (d.x - cam.x) * f; cam.y += (d.y - cam.y) * f;
    }
    stepParts(dt);
    render(now);
  }
  requestAnimationFrame(frame);

  // ---------- Klavye / dokunmatik ----------
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire', KeyH: 'horn' };
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = KEYMAP[e.code]; if (!k) return;
    if (mode === 'race') { e.preventDefault(); touchMode = false; }
    if (k === 'horn') { if (!e.repeat) horn(); return; }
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

  return { start, stop, onStates, onFire, onHit, onHorn, onFin, onLeft, fmt, get racing() { return mode === 'race'; } };
})();
