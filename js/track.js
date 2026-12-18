'use strict';
// Pistin geometrisi ve pervanelerin mantığı (fizik "piksel" biriminde, 3D'de S ile küçültülür).
const S = 0.05;          // 1 piksel = 0.05 3D birimi
const HW = 100;          // yolun yarı genişliği

// "Gece Halkası": gerçek yarış kart pistleri tarzında karma bir pist (uzun düzlük sonu firkete,
// hızlı S'ler, şikan, karusel, çift tepe noktalı viraj). Start çizgisinden başlar, saat yönünün tersine döner.
// ['S', uzunluk] düzlük, ['L' | 'R', yarıçap, derece] sola / sağa viraj.
const CMDS = /*CMDS*/[['S', 1100], ['L', 170, 180], ['S', 850], ['R', 190, 180], ['S', 150], ['L', 300, 40], ['R', 300, 80], ['L', 300, 40], ['S', 200], ['L', 240, 90], ['S', 400], ['R', 180, 40], ['L', 180, 80], ['R', 180, 40], ['S', 500], ['L', 220, 90], ['S', 650], ['R', 160, 35], ['L', 160, 70], ['R', 160, 35], ['S', 300], ['L', 220, 90], ['S', 600], ['R', 220, 90], ['S', 900], ['R', 260, 180], ['S', 620], ['L', 170, 90], ['S', 120], ['L', 170, 90], ['S', 1020], ['R', 230, 90], ['S', 150], ['L', 230, 90], ['S', 200], ['L', 280, 90], ['S', 1432.81], ['L', 220, 90], ['S', 1250], ['R', 180, 180], ['S', 900], ['L', 170, 180], ['S', 250], ['R', 200, 90], ['S', 60], ['L', 200, 90], ['S', 1385.74]]/*END*/;

const TR = (() => {
  const D2R = Math.PI / 180, raw = [];
  let x = 0, y = 0, th = 0;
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
  let sm = raw;
  for (let pass = 0; pass < 2; pass++) {
    const src = sm;
    sm = src.map((_, i) => { let sx = 0, sy = 0; for (let k = -4; k <= 4; k++) { const p = src[(i + k + m) % m]; sx += p[0]; sy += p[1]; } return [sx / 9, sy / 9]; });
  }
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
const FAN_DEFS = /*FANS*/[
  [0.034, 108, 100, 3, 0.7],        // ana düzlük sonu, firketeden önce (dış kenar)
  [0.094, 0, 30, 4, 1.2],           // iki firkete arası: ortada yol ayıran küçük pervane
  [0.265, 108, 100, 3, -0.7],       // sağ taraf şikanından sonra (sol kenar)
  [0.308, 108, 58, 3, 0.8], [0.308, -108, 58, 3, -0.8],   // üst düzlük: tek sıra geçilen kapı
  [0.4246, 108, 95, 3, 0.7], [0.4406, -108, 95, 3, -0.7], // karuselden önce slalom
  [0.573, 0, 78, 2, 0.22],          // uzun iç düzlük: ortada ağır dönen dev kol
  [0.696, 108, 100, 3, 0.7],        // sol kenar düzlüğü
  [0.774, 0, 30, 4, -1.2],          // alt iç bölüm: yol ayıran
  [0.849, -108, 100, 3, -0.7],      // son firketeler arası
]/*ENDFANS*/;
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
