'use strict';
// Pistin geometrisi ve pervanelerin mantığı (fizik "piksel" biriminde, 3D'de S ile küçültülür).
const S = 0.05;          // 1 piksel = 0.05 3D birimi
const HW = 100;          // yolun yarı genişliği

// Tüm pistler: ?pist=otoyol veya ?pist=drift ile seçilir (varsayılan: gece).
const TRACKS = [
  {
    id: 'gece',
    name: 'Gece Halkası',
    dur: '~1 dk',
    len: '1,1 km',
    cmds: /*CMDS*/[['S', 1100], ['L', 170, 180], ['S', 850], ['R', 190, 180], ['S', 150], ['L', 300, 40], ['R', 300, 80], ['L', 300, 40], ['S', 200], ['L', 240, 90], ['S', 400], ['R', 180, 40], ['L', 180, 80], ['R', 180, 40], ['S', 500], ['L', 220, 90], ['S', 650], ['R', 160, 35], ['L', 160, 70], ['R', 160, 35], ['S', 300], ['L', 220, 90], ['S', 600], ['R', 220, 90], ['S', 900], ['R', 260, 180], ['S', 620], ['L', 170, 90], ['S', 120], ['L', 170, 90], ['S', 1020], ['R', 230, 90], ['S', 150], ['L', 230, 90], ['S', 200], ['L', 280, 90], ['S', 1432.81], ['L', 220, 90], ['S', 1250], ['R', 180, 180], ['S', 900], ['L', 170, 180], ['S', 250], ['R', 200, 90], ['S', 60], ['L', 200, 90], ['S', 1385.74]]/*END*/,
    fans: /*FANS*/[
      [0.034, 108, 78, 3, 0.55],
      [0.094, 0, 26, 4, 0.85],
      [0.265, 108, 80, 3, -0.55],
      [0.308, 108, 48, 3, 0.65], [0.308, -108, 48, 3, -0.65],
      [0.420, 108, 76, 3, 0.55], [0.448, -108, 76, 3, -0.55],
      [0.573, 0, 40, 2, 0.35],
      [0.696, 108, 80, 3, 0.55],
      [0.774, 0, 26, 4, -0.85],
      [0.849, -108, 78, 3, -0.55],
    ]/*ENDFANS*/,
  },
  {
    id: 'otoyol',
    name: 'Neon Otoyol',
    dur: '~1.5 dk',
    len: '1,7 km',
    cmds: [
      ['S', 2800], ['L', 300, 45], ['R', 300, 90], ['L', 300, 45], ['S', 2800],
      ['L', 320, 90],
      ['S', 1600], ['L', 250, 90], ['S', 2200], ['R', 240, 180], ['S', 2200], ['L', 250, 90], ['S', 1600],
      ['L', 320, 90],
      ['S', 2800], ['R', 280, 45], ['L', 280, 90], ['R', 280, 45], ['S', 2856.6],
      ['L', 320, 90],
      ['S', 1600], ['L', 250, 90], ['S', 2200], ['R', 240, 180], ['S', 2200], ['L', 250, 90], ['S', 1600],
      ['L', 320, 90],
    ],
    fans: [
      [0.04, 108, 76, 3, 0.55],
      [0.14, 0, 28, 4, 0.8],
      [0.24, -108, 78, 3, -0.55],
      [0.36, 108, 48, 3, 0.65], [0.36, -108, 48, 3, -0.65],
      [0.49, 108, 76, 3, 0.55],
      [0.60, 0, 38, 2, 0.35],
      [0.72, -108, 78, 3, -0.55],
      [0.84, 108, 48, 3, 0.6], [0.84, -108, 48, 3, -0.6],
      [0.93, 0, 26, 4, -0.8],
    ],
  },
  {
    id: 'drift',
    name: 'Drift Vadisi',
    dur: '~2 dk',
    len: '2,2 km',
    cmds: [
      ['S', 3000], ['L', 230, 90], ['S', 1800], ['R', 240, 180], ['S', 1800], ['L', 230, 90], ['S', 3000],
      ['L', 260, 90],
      ['S', 2400], ['L', 230, 90], ['S', 1900], ['R', 240, 180], ['S', 1900], ['L', 230, 90], ['S', 2400],
      ['L', 260, 90],
      ['S', 3000], ['L', 230, 90], ['S', 1800], ['R', 240, 180], ['S', 1800], ['L', 230, 90], ['S', 3000],
      ['L', 260, 90],
      ['S', 2400], ['L', 230, 90], ['S', 1900], ['R', 240, 180], ['S', 1900], ['L', 230, 90], ['S', 2400],
      ['L', 260, 90],
    ],
    fans: [
      [0.03, 108, 76, 3, 0.52],
      [0.11, -108, 76, 3, -0.52],
      [0.19, 0, 28, 4, 0.8],
      [0.29, 108, 48, 3, 0.6], [0.29, -108, 48, 3, -0.6],
      [0.39, 108, 78, 3, 0.55],
      [0.48, 0, 38, 2, 0.35],
      [0.58, -108, 76, 3, -0.55],
      [0.67, 108, 76, 3, 0.52],
      [0.76, 0, 28, 4, -0.8],
      [0.85, 108, 48, 3, 0.6], [0.85, -108, 48, 3, -0.6],
      [0.93, -108, 76, 3, -0.52],
    ],
  },
  {
    id: 'istanbul',
    name: 'İstanbul Park',
    dur: '~1.6 dk',
    len: '5,3 km (1:1)',
    scale: 1,
    exact: true,
    pts: [[0,0],[1484.4,0],[1606.7,-26.1],[1680.3,-114.5],[1684,-199.3],[1675.3,-596.2],[1664.6,-806.2],[1697.1,-953.7],[1781,-1156.7],[1959.4,-1354.9],[2214.9,-1509.9],[2696.8,-1666.7],[2965.7,-1714.2],[3295.2,-1748.5],[3880.5,-1730.7],[4243.4,-1668.3],[4444.5,-1626.2],[4721,-1522.5],[4849.2,-1512.4],[4997.3,-1543],[5153.8,-1642.1],[5252.1,-1777.3],[5312.7,-1917.2],[5353.4,-2393.3],[5389.2,-2483.4],[5467.8,-2529.3],[5567.9,-2507.2],[5862.7,-2403.9],[6130.8,-2344.9],[6282.7,-2349.9],[6362,-2409.4],[6395.6,-2494.2],[6411,-2917.8],[6383,-3019],[6305,-3111],[4256.2,-4782.5],[4134.6,-4924.7],[4105.3,-5040.1],[4131.9,-5140.9],[4179.7,-5222.6],[4260.3,-5277.5],[4479.9,-5351.9],[4654.3,-5354.1],[4797.5,-5332.1],[5473,-5049.1],[6025.1,-4785.2],[6300.4,-4636],[6437.5,-4573.9],[6534.4,-4577.3],[7049,-4727.6],[7123,-4792.6],[7367,-5201.4],[7389.1,-5312],[7369.5,-5420.9],[7258.6,-5757.5],[7141.6,-5971.3],[6952.7,-6254.7],[6852.6,-6329],[6689.5,-6378.7],[6456.8,-6400.1],[3346.8,-6180.7],[3156.3,-6125.3],[3081,-6062],[3067.2,-5959.1],[3136.5,-5764.5],[3176.3,-5604],[3140.4,-5441.2],[1579.8,-2781.7],[1432.1,-2660.2],[1213.4,-2532],[-3002,-1332.4],[-3088.2,-1274.4],[-3125.4,-1178],[-3128.5,-1081.4],[-3071.5,-966.5],[-2995.5,-917.8],[-2740.3,-882.7],[-2677.5,-836.9],[-2653.7,-777.2],[-2688.4,-662.2],[-2855,-246.5],[-2862.6,-161.8],[-2815.9,-92.7],[-2731.1,-74]],
    fans: [],
  },
];
const TRACK = (() => {
  let id = 'gece';
  try { id = new URLSearchParams(location.search).get('pist') || 'gece'; } catch (e) {}
  return TRACKS.find(t => t.id === id) || TRACKS[0];
})();
const CMDS = TRACK.cmds;

const TR = (() => {
  const D2R = Math.PI / 180, raw = [];
  let x = 0, y = 0, th = 0, sm;
  if (TRACK.pts) {
    // Gerçek GPS koordinatları: düzlükler dümdüz kalsın, köşeler yumuşak dönsün
    const P = TRACK.pts, np = P.length, sc = TRACK.scale || 1;
    if (TRACK.exact) {
      sm = [];
      for (let i = 0; i < np; i++) {
        const a = P[i], b = P[(i + 1) % np], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const k = Math.max(1, Math.round(L / 10));
        for (let s = 0; s < k; s++) sm.push([(a[0] + (b[0] - a[0]) * s / k) * sc, (a[1] + (b[1] - a[1]) * s / k) * sc]);
      }
      const mm = sm.length;
      for (let pass = 0; pass < 2; pass++) {
        const src = sm;
        sm = src.map((_, i) => { let sx = 0, sy = 0; for (let k = -3; k <= 3; k++) { const p = src[(i + k + mm) % mm]; sx += p[0]; sy += p[1]; } return [sx / 7, sy / 7]; });
      }
    } else {
      const segs = 14; sm = [];
      for (let i = 0; i < np; i++) {
        const p0 = P[(i - 1 + np) % np], p1 = P[i], p2 = P[(i + 1) % np], p3 = P[(i + 2) % np];
        for (let s = 0; s < segs; s++) {
          const t = s / segs, t2 = t * t, t3 = t2 * t;
          const sx = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
          const sy = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
          sm.push([sx * sc, sy * sc]);
        }
      }
    }
  } else {
    for (const [c, a, b] of CMDS) {
      if (c === 'S') {
        const k = Math.max(1, Math.round(a / 10)), d = a / k;
        for (let i = 0; i < k; i++) { raw.push([x, y]); x += Math.cos(th) * d; y += Math.sin(th) * d; }
      } else {
        const sg = c === 'L' ? -1 : 1, ang = b * D2R, k = Math.max(2, Math.round(a * ang / 10)), da = ang / k * sg, ch = 2 * a * Math.sin(Math.abs(da) / 2);
        for (let i = 0; i < k; i++) { raw.push([x, y]); th += da / 2; x += Math.cos(th) * ch; y += Math.sin(th) * ch; th += da / 2; }
      }
    }
    // kapanıştaki küsurat hatasını yay, köşe girişlerini yumuşat, dünyaya yerleştir
    const m = raw.length;
    for (let i = 0; i < m; i++) { raw[i][0] -= x * i / m; raw[i][1] -= y * i / m; }
    sm = raw;
    for (let pass = 0; pass < 2; pass++) {
      const src = sm;
      sm = src.map((_, i) => { let sx = 0, sy = 0; for (let k = -4; k <= 4; k++) { const p = src[(i + k + m) % m]; sx += p[0]; sy += p[1]; } return [sx / 9, sy / 9]; });
    }
  }
  const m = sm.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of sm) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const PAD = 450;
  for (const p of sm) { p[0] += PAD - minX; p[1] += PAD - minY; }
  const world = { w: maxX - minX + 2 * PAD, h: maxY - minY + 2 * PAD };

  const step = 10, xs = [], ys = [];
  let carry = 0;
  for (let i = 0; i < m; i++) {
    const a = sm[i], b = sm[(i + 1) % m], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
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
  // bilinen bir noktanın yakınında arama (parçalar için ucuz); çok uzaklaştıysa baştan arar
  function nearestAt(px, py, hint) {
    let best = Infinity, ri = 0, rt = 0, rx = 0, ry = 0;
    for (let k = -9; k <= 9; k++) {
      const i = (hint + k + n) % n, j = (i + 1) % n;
      const ax = X[i], ay = Y[i], ex = X[j] - ax, ey = Y[j] - ay, L = ex * ex + ey * ey || 1;
      let t = ((px - ax) * ex + (py - ay) * ey) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t, d = (px - qx) * (px - qx) + (py - qy) * (py - qy);
      if (d < best) { best = d; ri = i; rt = t; rx = qx; ry = qy; }
    }
    return best > 200 * 200 ? nearest(px, py) : { i: ri, t: rt, x: rx, y: ry, d: Math.sqrt(best) };
  }
  // yolun sol tarafına doğru normal
  const nrm = i => [-Math.sin(ang[i]), Math.cos(ang[i])];
  // ---------- Viraj bilgisi: yarış çizgisi, kabartmalı kerbler, kaçış alanları ----------
  // bend: yolun ne kadar ve hangi yöne döndüğü (+ sola). Hepsi pistten bir kez hesaplanır, herkeste aynıdır.
  const smooth = (src, w, times) => {
    let a = src;
    for (let t = 0; t < times; t++) { const b = new Float32Array(n); for (let i = 0; i < n; i++) { let sum = 0; for (let k = -w; k <= w; k++) sum += a[(i + k + n) % n]; b[i] = sum / (2 * w + 1); } a = b; }
    return a;
  };
  const bendRaw = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = (i - 24 + n) % n, b = (i + 24) % n; bendRaw[i] = (X[a] + X[b] - 2 * X[i]) * -Math.sin(ang[i]) + (Y[a] + Y[b] - 2 * Y[i]) * Math.cos(ang[i]); }
  const bend = smooth(bendRaw, 8, 1);
  // yarış çizgisi: virajın içine sokulur, çıkışta dışa açılır
  const line = smooth(Float32Array.from(bend, v => Math.max(-(HW - 44), Math.min(HW - 44, v * 0.8))), 24, 2);
  // kerb: virajların iç kenarında (1 = sol, 2 = sağ)
  const startZone = i => i > n - 80 || i < 120;
  const kerb = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (Math.abs(bend[i]) > 150 && !startZone(i)) for (let k = -5; k <= 5; k++) kerb[(i + k + n) % n] = bend[i] > 0 ? 1 : 2;
  // kaçış alanı: virajların dış kenarında bariyer geri çekilir, araya kum ya da çim girer. Pistin başka bir koluna yer kalmıyorsa daralır.
  const RUN = 64, want = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) if (Math.abs(bend[i]) > 165 && !startZone(i)) { const w = want[bend[i] > 0 ? 1 : 0]; for (let k = -22; k <= 22; k++) { const j = (i + k + n) % n; if (!startZone(j)) w[j] = RUN; } }
  const farDist = (px, py, i) => {
    let bd = Infinity;
    for (let j = 0; j < n; j += 4) { let dj = Math.abs(j - i); if (dj > n / 2) dj = n - dj; if (dj < 60) continue; const dx = X[j] - px, dy = Y[j] - py, d = dx * dx + dy * dy; if (d < bd) bd = d; }
    return Math.sqrt(bd);
  };
  const ext = want.map((w, si) => {
    const sgn = si === 0 ? 1 : -1, lim = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!w[i]) continue;
      const nx = -Math.sin(ang[i]) * sgn, ny = Math.cos(ang[i]) * sgn;
      for (let e = RUN; e > 0; e -= 16) { const L = HW + 17 + e; if (farDist(X[i] + nx * L, Y[i] + ny * L, i) >= HW + 17 + RUN + 44) { lim[i] = e; break; } }
    }
    const sm = smooth(lim, 14, 2);
    for (let i = 0; i < n; i++) if (sm[i] < 4) sm[i] = 0;
    return sm;
  });
  // noktanın yolun hangi yanında olduğu (+1 sol, -1 sağ) ve o yandaki ek genişlik
  const sideOf = (i, px, py) => (px - X[i]) * -Math.sin(ang[i]) + (py - Y[i]) * Math.cos(ang[i]) >= 0 ? 1 : -1;
  const extOf = (i, sd) => ext[sd > 0 ? 0 : 1][((i % n) + n) % n];
  const extAt = (i, px, py) => extOf(i, sideOf(i, px, py));
  return { x: X, y: Y, n, step, ang, nearest, nearestAt, nearestIdx, nrm, world, bend, line, kerb, ext: extOf, extAt, sideOf };
})();
const WORLD = TR.world;

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const wrapIdx = d => { const N = TR.n; if (d < -N / 2) d += N; else if (d > N / 2) d -= N; return d; };

// Dönen pervaneler: kanada değen kart paramparça olur. Açı yarış saatinden hesaplanır,
// bu yüzden herkesin ekranında aynı anda aynı yerdedir.
// [pist oranı (0..1), yan kayma (+ sol, - sağ; yol kenarı = ±HW), kanat boyu, kanat sayısı, tur/sn (işaret = yön)]
const FAN_DEFS = TRACK.fans;
const World = (() => {
  const fans = FAN_DEFS.map(([f, off, R, blades, tps], k) => {
    const i = Math.round(f * TR.n) % TR.n, [nx, ny] = TR.nrm(i);
    return { i, x: TR.x[i] + nx * off, y: TR.y[i] + ny * off, off, R, blades, w: tps * Math.PI * 2, ph: k * 1.3, hub: 13 };
  });
  const fanAngle = (f, t) => f.ph + f.w * t;
  // r yarıçaplı bir daire kanada ya da göbeğe değiyor mu? Değiyorsa kanadın o noktadaki hızını da verir.
  function fanHit(t, x, y, r) {
    for (const f of fans) {
      const rx = x - f.x, ry = y - f.y, d2 = rx * rx + ry * ry, lim = f.R + r + 6;
      if (d2 > lim * lim) continue;
      const d = Math.sqrt(d2) || 1;
      let hit = d < f.hub + r;
      if (!hit) {
        const a0 = fanAngle(f, t);
        for (let b = 0; b < f.blades; b++) {
          const a = a0 + b * Math.PI * 2 / f.blades, bx = Math.cos(a), by = Math.sin(a);
          const along = Math.max(0, Math.min(f.R, rx * bx + ry * by)), px = rx - bx * along, py = ry - by * along;
          if (px * px + py * py < (r + 6) * (r + 6)) { hit = true; break; }
        }
      }
      if (hit) return { f, nx: rx / d, ny: ry / d, vx: -f.w * ry, vy: f.w * rx };
    }
    return null;
  }
  return { fans, fanAngle, fanHit };
})();
