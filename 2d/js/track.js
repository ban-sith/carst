'use strict';
// Park pisti: orta çizgi, duvarlar, arka plan resmi, ördekler ve fıskiyeler.
const WORLD = { w: 3300, h: 2300 };
const HW = 100; // yolun yarı genişliği

const TR = (() => {
  const P = [[800, 1900], [1600, 1950], [2400, 1900], [2900, 1650], [3000, 1250], [2750, 1000], [2300, 1100], [1950, 1350],
    [1600, 1300], [1500, 1000], [1800, 750], [2400, 700], [2850, 550], [2850, 300], [2300, 220], [1500, 250],
    [800, 300], [400, 550], [330, 1000], [500, 1400], [450, 1750]];
  const raw = [];
  const n0 = P.length;
  for (let i = 0; i < n0; i++) {
    const p0 = P[(i - 1 + n0) % n0], p1 = P[i], p2 = P[(i + 1) % n0], p3 = P[(i + 2) % n0];
    for (let s = 0; s < 40; s++) {
      const t = s / 40, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  // eşit aralıklı noktalar (10 px)
  const step = 10, xs = [], ys = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = carry;
    while (d < L) { xs.push(a[0] + (b[0] - a[0]) * d / L); ys.push(a[1] + (b[1] - a[1]) * d / L); d += step; }
    carry = d - L;
  }
  const n = xs.length, X = Float32Array.from(xs), Y = Float32Array.from(ys);
  const ang = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    ang[i] = Math.atan2(Y[b] - Y[a], X[b] - X[a]);
  }
  function nearestIdx(px, py) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const dx = X[i] - px, dy = Y[i] - py, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } }
    return bi;
  }
  function nearest(px, py) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < n; i += 3) { const dx = X[i] - px, dy = Y[i] - py, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } }
    let best = Infinity, ri = 0, rt = 0, rx = 0, ry = 0;
    for (let k = -5; k <= 4; k++) {
      const i = (bi + k + n) % n, j = (i + 1) % n;
      const ax = X[i], ay = Y[i], ex = X[j] - ax, ey = Y[j] - ay, L = ex * ex + ey * ey || 1;
      let t = ((px - ax) * ex + (py - ay) * ey) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t, d = (px - qx) * (px - qx) + (py - qy) * (py - qy);
      if (d < best) { best = d; ri = i; rt = t; rx = qx; ry = qy; }
    }
    return { i: ri, t: rt, x: rx, y: ry, d: Math.sqrt(best) };
  }
  return { x: X, y: Y, n, step, ang, nearest, nearestIdx };
})();

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const World = (() => {
  // Ördek geçidi: pistin sol tarafında, gölün yanında
  const di = TR.nearestIdx(380, 1150);
  let nx = -Math.sin(TR.ang[di]), ny = Math.cos(TR.ang[di]);
  const cx = TR.x[di], cy = TR.y[di];
  if ((800 - cx) * nx + (1150 - cy) * ny < 0) { nx = -nx; ny = -ny; }
  const pond = { x: cx + nx * (HW + 250), y: cy + ny * (HW + 250), r: 150 };
  const L = HW + 90;
  const tx = -ny, ty = nx;

  function ducks(t) {
    const out = [];
    const P = 22, T0 = 8, DUR = 10, half = DUR / 2;
    const u = t - T0 >= 0 ? (t - T0) % P : -1;
    if (u >= 0 && u < DUR) {
      const going = u < half;
      let f = going ? u / half : (u - half) / half;
      f = f * f * (3 - 2 * f) * 0.3 + f * 0.7;
      const dir = going ? -1 : 1;
      const sM = going ? L - 2 * L * f : -L + 2 * L * f;
      for (let k = 0; k < 4; k++) {
        let s = sM - dir * k * 24;
        s = Math.max(-L - 30, Math.min(L + 60, s));
        const w = Math.sin(t * 12 + k * 1.7) * 3;
        out.push({ x: cx + nx * s + tx * w, y: cy + ny * s + ty * w, ang: Math.atan2(ny * dir, nx * dir), big: k === 0, road: Math.abs(s) < HW + 12, swim: s > L + 20 });
      }
    } else {
      for (let k = 0; k < 4; k++) {
        const th = t * 0.35 + k * 0.42;
        out.push({ x: pond.x + Math.cos(th) * pond.r * 0.55, y: pond.y + Math.sin(th) * pond.r * 0.55, ang: th + Math.PI / 2, big: k === 0, road: false, swim: true });
      }
    }
    return out;
  }

  // Fıskiyeler
  const SPR = [[2960, 1300, 0], [2150, 720, 2.7], [1250, 255, 5.3]].map(([x, y, off]) => {
    const i = TR.nearestIdx(x, y), a = TR.ang[i];
    let sx = -Math.sin(a), sy = Math.cos(a);
    if ((TR.x[i] - 1650) * sx + (TR.y[i] - 1150) * sy < 0) { sx = -sx; sy = -sy; }
    return {
      off, r: 105,
      hx: TR.x[i] + sx * (HW + 28), hy: TR.y[i] + sy * (HW + 28),
      cx: TR.x[i] + sx * HW * 0.15, cy: TR.y[i] + sy * HW * 0.15,
    };
  });
  const PER = 8, ON = 3;
  const phase = (s, t) => (((t + s.off) % PER) + PER) % PER;
  const wetness = (s, t) => { const p = phase(s, t); return p < ON ? 1 : p < ON + 1.8 ? 1 - (p - ON) / 1.8 : 0; };
  function wetAt(t, x, y) {
    for (const s of SPR) if (wetness(s, t) > 0.35 && (x - s.cx) ** 2 + (y - s.cy) ** 2 < s.r * s.r) return true;
    return false;
  }

  function drawUnder(ctx, t) {
    for (const s of SPR) {
      const w = wetness(s, t);
      if (w > 0) {
        ctx.fillStyle = `rgba(70,165,255,${0.38 * w})`;
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const an = k / 16 * Math.PI * 2, rr = s.r * (0.88 + 0.12 * Math.sin(an * 3 + s.off));
          ctx.lineTo(s.cx + Math.cos(an) * rr, s.cy + Math.sin(an) * rr);
        }
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.35 * w})`;
        ctx.beginPath(); ctx.ellipse(s.cx - 30, s.cy - 25, 26, 9, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#6b7178'; ctx.beginPath(); ctx.arc(s.hx, s.hy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d4248'; ctx.beginPath(); ctx.arc(s.hx, s.hy, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawOver(ctx, t) {
    for (const s of SPR) {
      if (phase(s, t) >= ON) continue;
      const dx = s.cx - s.hx, dy = s.cy - s.hy, D = Math.hypot(dx, dy), ux = dx / D, uy = dy / D;
      const sweep = Math.sin(t * 2.4 + s.off) * 0.75;
      ctx.fillStyle = 'rgba(150,215,255,.85)';
      for (let j = 0; j < 36; j++) {
        const p = (t * 1.3 + j / 36) % 1;
        const b = sweep + ((j % 7) - 3) * 0.09;
        const vx = ux * Math.cos(b) - uy * Math.sin(b), vy = ux * Math.sin(b) + uy * Math.cos(b);
        const d = p * (D + s.r);
        const z = Math.sin(p * Math.PI) * 60;
        ctx.beginPath(); ctx.arc(s.hx + vx * d, s.hy + vy * d - z, 3.2 * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
      }
    }
    // Başlangıç takı
    const i0 = 0, a = TR.ang[i0];
    ctx.save(); ctx.translate(TR.x[i0], TR.y[i0]); ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-HW - 8, 14, 2 * HW + 16, 24);
    ctx.fillStyle = '#e8e8ee'; ctx.fillRect(-HW - 16, -12, 12, 24); ctx.fillRect(HW + 4, -12, 12, 24);
    ctx.fillStyle = '#ffd23f'; rr(ctx, -HW - 4, -14, 2 * HW + 8, 26, 8); ctx.fill();
    ctx.fillStyle = '#1d5e28'; ctx.font = '800 22px "Baloo 2", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CARST', 0, 0);
    ctx.restore();
  }

  function drawDuck(ctx, d, angry, t) {
    ctx.save(); ctx.translate(d.x, d.y);
    if (d.swim) {
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, d.big ? 20 : 13, d.big ? 14 : 9, d.ang, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(3, 4, d.big ? 14 : 9, d.big ? 10 : 7, d.ang, 0, Math.PI * 2); ctx.fill();
    }
    ctx.rotate(d.ang);
    const s = d.big ? 1 : 0.65; ctx.scale(s, s);
    const body = d.big ? '#ffffff' : '#ffe066', wing = d.big ? '#e6e6ee' : '#f2c94c';
    if (angry) {
      const fl = Math.sin(t * 40) * 0.5;
      ctx.fillStyle = wing;
      [-1, 1].forEach(sd => { ctx.save(); ctx.translate(-2, sd * 7); ctx.rotate(sd * (0.9 + fl)); ctx.beginPath(); ctx.ellipse(0, sd * 6, 4, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
    }
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = wing; ctx.beginPath(); ctx.ellipse(-3, 0, 7, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-18, 0); ctx.lineTo(-12, 3); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 0, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.ellipse(16.5, 0, angry ? 4.5 : 4, angry ? 3.2 : 2.4, 0, 0, Math.PI * 2); ctx.fill();
    if (angry) { ctx.strokeStyle = '#c66a00'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(20.5, 0); ctx.stroke(); }
    ctx.fillStyle = '#1b1b25'; ctx.beginPath(); ctx.arc(11.5, -3, 1.3, 0, Math.PI * 2); ctx.arc(11.5, 3, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawDucks(ctx, t, karts) {
    for (const d of ducks(t)) {
      const angry = !d.swim && karts.some(k => (k.x - d.x) ** 2 + (k.y - d.y) ** 2 < 75 * 75);
      drawDuck(ctx, d, angry, t);
    }
  }

  return { pond, ducks, wetAt, drawUnder, drawOver, drawDucks, SPR };
})();

// Sabit park resmi (bir kez çizilir)
function renderBG() {
  const cv = document.createElement('canvas');
  cv.width = WORLD.w; cv.height = WORLD.h;
  const c = cv.getContext('2d');
  const R = rng(7);
  const n = TR.n;
  c.fillStyle = '#74c45c'; c.fillRect(0, 0, WORLD.w, WORLD.h);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 0; y < WORLD.h; y += 120) c.fillRect(0, y, WORLD.w, 60);
  // kenar çiti
  c.strokeStyle = '#9a6332'; c.lineWidth = 8; c.strokeRect(24, 24, WORLD.w - 48, WORLD.h - 48);
  c.strokeStyle = '#b47a42'; c.lineWidth = 3; c.setLineDash([4, 26]); c.lineWidth = 14; c.strokeRect(24, 24, WORLD.w - 48, WORLD.h - 48); c.setLineDash([]);

  const pathLoop = () => { c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(TR.x[i % n], TR.y[i % n]); c.closePath(); };
  c.lineJoin = 'round'; c.lineCap = 'round';

  // çiçekler
  const FL = ['#ff8fab', '#ffffff', '#ffd23f', '#c77dff', '#ff6b6b'];
  for (let k = 0; k < 170; k++) {
    const x = 60 + R() * (WORLD.w - 120), y = 60 + R() * (WORLD.h - 120);
    if (TR.nearest(x, y).d < HW + 50) continue;
    if (Math.hypot(x - World.pond.x, y - World.pond.y) < World.pond.r + 30) continue;
    const col = FL[(R() * FL.length) | 0];
    for (let j = 0; j < 7; j++) {
      const fx = x + (R() - 0.5) * 40, fy = y + (R() - 0.5) * 30;
      c.fillStyle = col; c.beginPath(); c.arc(fx, fy, 3.6, 0, 7); c.fill();
      c.fillStyle = '#ffcc33'; c.beginPath(); c.arc(fx, fy, 1.3, 0, 7); c.fill();
    }
  }

  // gölet
  const P = World.pond;
  c.fillStyle = '#e6d39b'; c.beginPath(); c.ellipse(P.x, P.y, P.r + 18, P.r * 0.86 + 18, 0.3, 0, 7); c.fill();
  const g = c.createRadialGradient(P.x - 40, P.y - 40, 10, P.x, P.y, P.r);
  g.addColorStop(0, '#6fd3ff'); g.addColorStop(1, '#2a8fd0');
  c.fillStyle = g; c.beginPath(); c.ellipse(P.x, P.y, P.r, P.r * 0.86, 0.3, 0, 7); c.fill();
  [[50, 30], [-60, 40], [30, -55]].forEach(([dx, dy], i) => {
    c.fillStyle = '#3fae4f'; c.beginPath(); c.arc(P.x + dx, P.y + dy, 14 - i * 2, 0.5, Math.PI * 2 + 0.1); c.lineTo(P.x + dx, P.y + dy); c.fill();
  });
  c.fillStyle = '#ff8fab'; c.beginPath(); c.arc(P.x + 50, P.y + 30, 4, 0, 7); c.fill();
  c.fillStyle = '#7a5a2e';
  for (let k = 0; k < 9; k++) { const an = 2.2 + k * 0.12; c.fillRect(P.x + Math.cos(an) * (P.r + 6), P.y + Math.sin(an) * (P.r * 0.86 + 6) - 18, 3, 18); }
  // bank
  const bench = (x, y, a) => {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-28, -6, 60, 22);
    c.fillStyle = '#9a6332'; for (let i = 0; i < 3; i++) c.fillRect(-30, -10 + i * 7, 60, 5);
    c.fillStyle = '#555'; c.fillRect(-26, -12, 4, 26); c.fillRect(22, -12, 4, 26);
    c.restore();
  };
  bench(P.x + 40, P.y - P.r - 40, 0.2); bench(P.x + P.r + 40, P.y + 40, 1.6);

  // çit (yol kenarı çalılar)
  pathLoop(); c.strokeStyle = '#2f8a3a'; c.lineWidth = 2 * HW + 48; c.stroke();
  for (let i = 0; i < n; i += 2) {
    const a = TR.ang[i], ox = -Math.sin(a), oy = Math.cos(a);
    for (const s of [-1, 1]) {
      const x = TR.x[i] + ox * s * (HW + 19), y = TR.y[i] + oy * s * (HW + 19);
      if (TR.nearest(x, y).d < HW + 10) continue;
      c.fillStyle = '#38a344'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
      c.fillStyle = '#54c25a'; c.beginPath(); c.arc(x - 3.5, y - 3.5, 6, 0, 7); c.fill();
    }
  }
  // kaldırım + yol
  pathLoop(); c.strokeStyle = '#ffffff'; c.lineWidth = 2 * HW + 16; c.stroke();
  c.setLineDash([26, 26]); c.strokeStyle = '#e63946'; c.stroke(); c.setLineDash([]);
  pathLoop(); c.strokeStyle = '#9896a1'; c.lineWidth = 2 * HW; c.stroke();
  for (let k = 0; k < 5000; k++) {
    const i = (R() * n) | 0, a = TR.ang[i], off = (R() * 2 - 1) * (HW - 4);
    c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)';
    c.fillRect(TR.x[i] - Math.sin(a) * off + R() * 10, TR.y[i] + Math.cos(a) * off + R() * 10, 3, 3);
  }
  pathLoop(); c.setLineDash([34, 34]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
  // yön okları
  for (let i = 60; i < n; i += 160) {
    c.save(); c.translate(TR.x[i], TR.y[i]); c.rotate(TR.ang[i]);
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (const o of [-55, 55]) { c.beginPath(); c.moveTo(18, o); c.lineTo(-8, o - 14); c.lineTo(-2, o); c.lineTo(-8, o + 14); c.fill(); }
    c.restore();
  }
  // başlangıç çizgisi (dama)
  c.save(); c.translate(TR.x[0], TR.y[0]); c.rotate(TR.ang[0]);
  const sq = 12.5;
  for (let r = 0; r < 2; r++) for (let k = 0; k < 16; k++) {
    c.fillStyle = (r + k) % 2 ? '#222' : '#fff';
    c.fillRect(-sq + r * sq, -HW + k * sq, sq, sq);
  }
  c.restore();
  // ağaçlar
  const trees = [];
  for (let k = 0; k < 400 && trees.length < 85; k++) {
    const x = 90 + R() * (WORLD.w - 180), y = 90 + R() * (WORLD.h - 180), r = 32 + R() * 22;
    if (TR.nearest(x, y).d < HW + 45 + r) continue;
    if (Math.hypot(x - P.x, y - P.y) < P.r + r + 40) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.y - y) < t.r + r)) continue;
    trees.push({ x, y, r });
  }
  for (const t of trees) { c.fillStyle = 'rgba(20,60,20,.28)'; c.beginPath(); c.ellipse(t.x + 14, t.y + 16, t.r * 1.05, t.r * 0.9, 0, 0, 7); c.fill(); }
  for (const t of trees) {
    const blobs = [[0, 0, 1], [-0.45, 0.2, 0.7], [0.45, 0.25, 0.7], [0.1, -0.45, 0.65]];
    c.fillStyle = '#2f8a35';
    for (const [bx, by, br] of blobs) { c.beginPath(); c.arc(t.x + bx * t.r, t.y + by * t.r, br * t.r, 0, 7); c.fill(); }
    c.fillStyle = '#45a944';
    for (const [bx, by, br] of blobs) { c.beginPath(); c.arc(t.x + bx * t.r - br * t.r * 0.2, t.y + by * t.r - br * t.r * 0.22, br * t.r * 0.72, 0, 7); c.fill(); }
    c.fillStyle = '#66c45a'; c.beginPath(); c.arc(t.x - t.r * 0.35, t.y - t.r * 0.4, t.r * 0.3, 0, 7); c.fill();
    if (R() < 0.3) { c.fillStyle = '#ff5a5f'; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(t.x + (R() - 0.5) * t.r * 1.3, t.y + (R() - 0.5) * t.r * 1.3, 4, 0, 7); c.fill(); } }
  }
  return cv;
}
