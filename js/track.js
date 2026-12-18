'use strict';
// Pistin geometrisi ve engellerin mantığı (fizik "piksel" biriminde, 3D'de S ile küçültülür).
const S = 0.05;          // 1 piksel = 0.05 3D birimi
const HW = 100;          // yolun yarı genişliği
const WORLD = { w: 3300, h: 2300 };

const TR = (() => {
  const P = [[800, 1900], [1600, 1950], [2400, 1900], [2900, 1650], [3000, 1250], [2750, 1000], [2300, 1100], [1950, 1350],
    [1600, 1300], [1500, 1000], [1800, 750], [2400, 700], [2850, 550], [2850, 300], [2300, 220], [1500, 250],
    [800, 300], [400, 550], [330, 1000], [500, 1400], [450, 1750]];
  const raw = [], n0 = P.length;
  for (let i = 0; i < n0; i++) {
    const p0 = P[(i - 1 + n0) % n0], p1 = P[i], p2 = P[(i + 1) % n0], p3 = P[(i + 2) % n0];
    for (let s = 0; s < 40; s++) {
      const t = s / 40, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const step = 10, xs = [], ys = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = carry;
    while (d < L) { xs.push(a[0] + (b[0] - a[0]) * d / L); ys.push(a[1] + (b[1] - a[1]) * d / L); d += step; }
    carry = d - L;
  }
  const n = xs.length, X = Float32Array.from(xs), Y = Float32Array.from(ys), ang = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = (i - 1 + n) % n, b = (i + 1) % n; ang[i] = Math.atan2(Y[b] - Y[a], X[b] - X[a]); }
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
  // yolun sol tarafına doğru normal
  const nrm = i => [-Math.sin(ang[i]), Math.cos(ang[i])];
  return { x: X, y: Y, n, step, ang, nearest, nearestIdx, nrm };
})();

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const wrapIdx = d => { const N = TR.n; if (d < -N / 2) d += N; else if (d > N / 2) d -= N; return d; };

const World = (() => {
  // Kavşaktan geçen kamyon
  const ti = TR.nearestIdx(2400, 1900);
  const [tnx, tny] = TR.nrm(ti);
  const truck = { i: ti, cx: TR.x[ti], cy: TR.y[ti], nx: tnx, ny: tny, L: HW + 330, len: 170, wid: 64, P: 16, T0: 9, DUR: 5.5 };
  function truckState(t) {
    const u = t - truck.T0;
    if (u < 0) return null;
    const cyc = Math.floor(u / truck.P), ph = u - cyc * truck.P;
    if (ph > truck.DUR) return null;
    const dir = cyc % 2 ? 1 : -1, f = ph / truck.DUR;
    const s = dir * (truck.L - 2 * truck.L * f);
    return { x: truck.cx + truck.nx * s, y: truck.cy + truck.ny * s, dx: -dir * truck.nx, dy: -dir * truck.ny, s, speed: 2 * truck.L / truck.DUR, onRoad: Math.abs(s) < HW + truck.len / 2 + 20 };
  }
  function truckHit(t, x, y, r) {
    const tr = truckState(t);
    if (!tr) return null;
    const rx = x - tr.x, ry = y - tr.y;
    const along = rx * tr.dx + ry * tr.dy, side = -rx * tr.dy + ry * tr.dx;
    if (Math.abs(along) < tr.len / 2 + r && Math.abs(side) < tr.wid / 2 + r) return tr;
    return null;
  }

  // Atlama rampası
  const ri = TR.nearestIdx(1750, 240), RLEN = 7, RH = 26;
  function rampH(x, y, nr) {
    const d = wrapIdx(nr.i + nr.t - ri);
    if (d < 0 || d > RLEN || nr.d > HW - 5) return -1;
    return d / RLEN * RH;
  }

  // Patlak yangın musluğu
  const hi = TR.nearestIdx(2960, 1300);
  let [hnx, hny] = TR.nrm(hi);
  if ((TR.x[hi] - 1650) * hnx + (TR.y[hi] - 1150) * hny < 0) { hnx = -hnx; hny = -hny; }
  const hydrant = { x: TR.x[hi] + hnx * (HW + 30), y: TR.y[hi] + hny * (HW + 30), jx: TR.x[hi] + hnx * HW * 0.25, jy: TR.y[hi] + hny * HW * 0.25, r: 75, nx: hnx, ny: hny };
  const hydOn = t => (((t + 1.5) % 7) + 7) % 7 < 2.6;

  // Yanan variller (yolun içinde, kenara yakın)
  const barrels = [[1500, 1000, 46], [500, 1400, -46], [2750, 1000, 46], [900, 300, -46]].map(([x, y, off]) => {
    const i = TR.nearestIdx(x, y), [nx, ny] = TR.nrm(i);
    return { x: TR.x[i] + nx * off, y: TR.y[i] + ny * off, r: 17 };
  });

  // Polis barikatı ve koniler
  const pi = TR.nearestIdx(2150, 720);
  const [pnx, pny] = TR.nrm(pi);
  const police = { x: TR.x[pi] + pnx * 68, y: TR.y[pi] + pny * 68, a: TR.ang[pi] + 0.25, len: 92, wid: 44 };
  const coneHome = [];
  for (let k = 0; k < 9; k++) {
    const j = (pi - 16 + k * 4 + TR.n) % TR.n, [nx, ny] = TR.nrm(j);
    const off = 40 - k * 6 + (k % 2) * 8;
    coneHome.push({ x: TR.x[j] + nx * off, y: TR.y[j] + ny * off });
  }
  const cones = coneHome.map(c => ({ hx: c.x, hy: c.y, x: c.x, y: c.y, h: 0, vx: 0, vy: 0, vh: 0, rx: 0, rz: 0, sx: 0, sz: 0, t: 0 }));
  function stepCones(dt) {
    for (const c of cones) {
      if (c.h > 0 || c.vh > 0 || Math.abs(c.vx) + Math.abs(c.vy) > 1) {
        c.vh -= 1400 * dt; c.h += c.vh * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        c.rx += c.sx * dt; c.rz += c.sz * dt;
        if (c.h <= 0) { c.h = 0; c.vh = Math.abs(c.vh) > 120 ? -c.vh * 0.35 : 0; c.vx *= 0.8; c.vy *= 0.8; c.sx *= 0.7; c.sz *= 0.7; if (Math.abs(c.vx) + Math.abs(c.vy) < 8) { c.vx = c.vy = 0; c.sx = c.sz = 0; } }
      }
      c.t += dt;
      if (c.t > 14 && (c.x !== c.hx || c.y !== c.hy)) Object.assign(c, { x: c.hx, y: c.hy, h: 0, vx: 0, vy: 0, vh: 0, rx: 0, rz: 0, sx: 0, sz: 0, t: 0 });
    }
  }
  function hitCones(k) {
    let n = 0;
    for (const c of cones) {
      if (c.h > 20) continue;
      const dx = c.x - k.x, dy = c.y - k.y;
      if (dx * dx + dy * dy < 24 * 24) {
        const sp = Math.hypot(k.vx, k.vy);
        c.vx = k.vx * 1.2 + dx * 3; c.vy = k.vy * 1.2 + dy * 3; c.vh = 300 + sp * 0.8; c.h = 1;
        c.sx = (Math.random() - 0.5) * 20; c.sz = (Math.random() - 0.5) * 20; c.t = 0; n++;
      }
    }
    return n;
  }
  return { truck, truckState, truckHit, ri, RLEN, RH, rampH, hydrant, hydOn, barrels, police, cones, stepCones, hitCones };
})();
