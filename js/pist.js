'use strict';
// Pist geometrisi. Birimler metre ve saniye. Yer düzlemi (x, z), yükseklik y.
// Açı a: ileri = (cos a, sin a), sağ = (-sin a, cos a). lat: yolun ortasından sağa uzaklık.
const HW = 6, WALL = 7.3;                       // asfaltın yarı eni, bariyerin yeri
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const angd = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Verilen noktalardan (1 m aralıklı) pist nesnesi. o: {n,x,y,z,ang,curv,Z,...} ve piste özel kurallar:
//  wl(s, yan) bariyere uzaklık, surf(i, lat) zemin (0 asfalt 1 kerb 2 kaldırım/kaçış asfaltı 3 çim 4 çakıl), gy(L,x,z) zemin yüksekliği
function makeTR(o) {
  const { n, x, y, z, ang, curv, Z, far2 } = o;
  const right = i => [-Math.sin(ang[i]), Math.cos(ang[i])];
  function refine(px, pz, c, span) {
    let best = 1e18, ri = 0, rt = 0;
    for (let k = -span; k <= span; k++) {
      const i = (c + k + n) % n, j = (i + 1) % n, ex = x[j] - x[i], ez = z[j] - z[i], t = clamp(((px - x[i]) * ex + (pz - z[i]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const qx = x[i] + ex * t - px, qz = z[i] + ez * t - pz, d = qx * qx + qz * qz; if (d < best) { best = d; ri = i; rt = t; }
    }
    return [best, ri, rt];
  }
  // o: sonuç nesnesi; hint: bilinen son yer (üst geçitte alttaki yolla karışmaması için şart)
  function loc(px, pz, hint, py, o) {
    o = o || {};
    let r = hint == null ? null : refine(px, pz, Math.floor(hint) % n, 9);
    if (!r || r[0] > far2) { let bi = 0, bd = 1e18; for (let i = 0; i < n; i += 4) { const dy = py == null ? 0 : (y[i] - py) * 4, d = (x[i] - px) ** 2 + (z[i] - pz) ** 2 + dy * dy; if (d < bd) { bd = d; bi = i; } } r = refine(px, pz, bi, 5); }
    const i = r[1], t = r[2], j = (i + 1) % n, a = ang[i] + angd(ang[j], ang[i]) * t;
    o.i = i; o.s = i + t; o.a = a; o.cx = lerp(x[i], x[j], t); o.cz = lerp(z[i], z[j], t);
    o.lat = (px - o.cx) * -Math.sin(a) + (pz - o.cz) * Math.cos(a);
    o.y = lerp(y[i], y[j], t); o.slope = y[j] - y[i]; o.k = curv[i];
    return o;
  }
  const wrap = i => ((i % n) + n) % n;
  function pos(s, lat, o) { s = wrap(s); const i = Math.floor(s), t = s - i, j = (i + 1) % n, a = ang[i] + angd(ang[j], ang[i]) * t; o = o || {}; o.a = a; o.x = lerp(x[i], x[j], t) - Math.sin(a) * lat; o.z = lerp(z[i], z[j], t) + Math.cos(a) * lat; o.y = lerp(y[i], y[j], t); return o; }
  const dist = (px, pz) => { let b = 1e18; for (let i = 0; i < n; i += 3) { const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  const within = (s, r) => { s = wrap(s); return r[0] <= r[1] ? s >= r[0] && s <= r[1] : s >= r[0] || s <= r[1]; };
  const ds = (a, b) => { let d = a - b; d = wrap(d); return d > n / 2 ? d - n : d; };
  return Object.assign(o, { right, loc, pos, dist, within, ds, wrap });
}
const SURF = [{ grip: 1, vmax: 1 }, { grip: .96, vmax: 1 }, { grip: .88, vmax: .93 }, { grip: .60, vmax: .55 }, { grip: .55, vmax: .38 }];

let TR = (() => {
  // köşe noktaları: [x, z, viraj yarıçapı]
  const K = 0.8, V = [
    [0, 0, 0],                                  // başlangıç düzlüğünün içi (köşe değil)
    [235, 0, 30], [235, 112, 19], [152, 118, 17], [146, 196, 22],   // meydan, neon sokak
    [312, 190, 34], [322, 312, 30],             // geniş cadde, hemzemin geçit
    [226, 318, 26], [172, 366, 28], [112, 308, 28],                 // park: torii kapıları
    [36, 322, 25], [40, -92, 26],               // üst geçit
    [-98, -96, 28], [-104, 0, 28],              // tünel
  ].map(([x, z, r]) => [x * K, z * K, r]);
  const raw = [], m = V.length;
  const put = (x, z) => raw.push([x, z]);
  for (let i = 0; i < m; i++) {
    const [x, z, r] = V[i], p = V[(i - 1 + m) % m], q = V[(i + 1) % m];
    if (!r) { put(x, z); continue; }
    let ux = p[0] - x, uz = p[1] - z, wx = q[0] - x, wz = q[1] - z; const lu = Math.hypot(ux, uz), lw = Math.hypot(wx, wz);
    ux /= lu; uz /= lu; wx /= lw; wz /= lw;
    const th = Math.acos(clamp(ux * wx + uz * wz, -1, 1)), t = r / Math.tan(th / 2);
    const bx = ux + wx, bz = uz + wz, bl = Math.hypot(bx, bz), h = r / Math.sin(th / 2), cx = x + bx / bl * h, cz = z + bz / bl * h;
    const a0 = Math.atan2(z + uz * t - cz, x + ux * t - cx), a1 = Math.atan2(z + wz * t - cz, x + wx * t - cx), da = angd(a1, a0), k = Math.ceil(Math.abs(da) * r / 2);
    for (let j = 0; j <= k; j++) put(cx + Math.cos(a0 + da * j / k) * r, cz + Math.sin(a0 + da * j / k) * r);
  }
  // 1 metrelik eşit adımlara böl, köşe girişlerini yumuşat
  const resample = P => {
    let L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const n = Math.round(L), st = L / n, out = []; let c = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (c < l && out.length < n) { out.push([a[0] + (b[0] - a[0]) * c / l, a[1] + (b[1] - a[1]) * c / l]); c += st; } c -= l; }
    return out;
  };
  let P = resample(raw);
  for (let k = 0; k < 3; k++) P = P.map((_, i) => { let sx = 0, sz = 0; for (let j = -4; j <= 4; j++) { const p = P[(i + j + P.length) % P.length]; sx += p[0]; sz += p[1]; } return [sx / 9, sz / 9]; });
  P = resample(P);
  const n = P.length, x = Float32Array.from(P, p => p[0]), z = Float32Array.from(P, p => p[1]), y = new Float32Array(n), ang = new Float32Array(n), curv = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = (i - 1 + n) % n, b = (i + 1) % n; ang[i] = Math.atan2(z[b] - z[a], x[b] - x[a]); }
  for (let i = 0; i < n; i++) curv[i] = angd(ang[(i + 4) % n], ang[(i - 4 + n) % n]) / 8;       // + sağa döner
  const at = (px, pz) => { let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = (x[i] - px * K) ** 2 + (z[i] - pz * K) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
  // bölgeler
  const Z = {
    alley: [at(235, 60), at(150, 175)], train: [at(317, 246), at(38.3, 246)], park: [at(300, 316), at(75, 314)],
    tunnel: [at(5, -93), at(-103, -28)], jump: at(222, 193), over: [at(39, 215), at(39, -70)],
  };
  // yükseklik: anahtar noktalar arası yumuşak geçiş, üstüne rampa
  const keys = [[at(0, 0), 0], [Z.train[0] + 26, 0], [at(226, 318), 1.2], [at(172, 356), 4.2], [at(112, 314), 1.0], [at(60, 319), 0], [Z.train[1] + 9, 0], [at(39.6, 22), 7.4], [at(39.8, -28), 7.4], [at(-10, -94), 3.4], [at(-98, -80), 0], [n + at(0, 0), 0]].map(k => k.slice()).sort((a, b) => a[0] - b[0]);
  const H = i => { i = ((i % n) + n) % n; for (let k = 0; k < keys.length - 1; k++) if (i >= keys[k][0] && i <= keys[k + 1][0]) return lerp(keys[k][1], keys[k + 1][1], smooth01((i - keys[k][0]) / (keys[k + 1][0] - keys[k][0]))); return 0; };
  for (let i = 0; i < n; i++) y[i] = H(i);
  const RAMP = 12, RH = 1.75;
  for (let k = 0; k <= RAMP; k++) y[(Z.jump + k) % n] += RH * (k / RAMP) ** 1.35;
  Z.ramp = [Z.jump, Z.jump + RAMP];

  return makeTR({ id: 'tokyo', ad: 'Tokyo Gecesi', n, x, y, z, ang, curv, Z, at, far2: 260, vmax: 26, eng: 1, hill: 1, show: 62, grid: [5, 2.4, 2], far: 900, near: .15,
    wl: () => WALL, gy: L => Math.abs(L.lat) < WALL + 1 ? L.y : 0, surf: (i, lat) => { const al = Math.abs(lat); return Math.abs(curv[i]) > .026 && al > 4.9 && al < 6.4 && curv[i] * lat > 0 ? 1 : al > 6.1 ? 2 : 0; } });
})();

// Tehlikeler yarış saatinden hesaplanır: herkesin ekranında aynı anda aynı yerdedir.
let Haz = (() => {
  const Z = TR.Z, F = [
    [TR.at(150, 0), 6.0, 3.9, 3, .42], [TR.at(150, 0) + 34, -6.0, 3.9, 3, -.42],
    [TR.at(152, 150), 0, 1.75, 4, .6],
    [Z.jump + 52, 0, 2.3, 2, .34],
    [TR.at(200, 340), 6.2, 4.1, 3, .42], [TR.at(140, 336), -6.2, 4.1, 3, -.42],
    [TR.at(39.7, -2) - 24, 6.2, 3.0, 3, .5], [TR.at(39.7, -2) - 24, -6.2, 3.0, 3, -.5],
    [TR.at(-50, -94), 0, 1.75, 4, -.55],
  ];
  const fans = F.map(([s, lat, R, blades, tps], k) => { const p = TR.pos(s, lat); return { s: TR.wrap(s), lat, x: p.x, y: p.y, z: p.z, R, blades, w: tps * Math.PI * 2, ph: k * 1.3, hub: .62 }; });
  const fanAngle = (f, t) => f.ph + f.w * t;
  // kart (yarıçap r) kanada değiyor mu? değiyorsa itiş yönü ve kanadın hızı
  function fanHit(t, x, y, z, r) {
    for (const f of fans) {
      const rx = x - f.x, rz = z - f.z, d = Math.hypot(rx, rz); if (d > f.R + r || Math.abs(y - f.y) > 1.3) continue;
      let hit = d < f.hub + r;
      for (let b = 0; b < f.blades && !hit; b++) { const a = fanAngle(f, t) + b * Math.PI * 2 / f.blades, c = Math.cos(a), s = Math.sin(a), al = clamp(rx * c + rz * s, 0, f.R); hit = Math.hypot(rx - c * al, rz - s * al) < r + .25; }
      if (hit) return { f, nx: rx / (d || 1), nz: rz / (d || 1), vx: -f.w * rz, vz: f.w * rx };
    }
    return null;
  }
  // tren: iki hemzemin geçitten arka arkaya geçer
  const T = { z: (TR.z[Z.train[0]] + TR.z[Z.train[1]]) / 2, v: 36, len: 57, from: -230, to: 480, period: 26, off: 11 };
  T.cross = Z.train.map(i => { const p = { i, x: 0 }; let b = 1e9; for (let k = -12; k <= 12; k++) { const j = TR.wrap(i + k), d = Math.abs(TR.z[j] - T.z); if (d < b) { b = d; p.i = j; p.x = TR.x[j]; } } return p; });
  const trainX = t => { const u = (((t + T.off) % T.period) + T.period) % T.period, X = T.to - u * T.v; return X > T.from - T.len ? X : null; };   // burnun x'i; -x yönüne gider
  const trainWarn = (t, k) => { const X = trainX(t), c = T.cross[k].x; if (X != null) return X + T.len + 4 > c && X - T.v * 3.4 < c; const u = (((t + T.off) % T.period) + T.period) % T.period; return T.to + (T.period - u) * T.v - T.v * 3.4 < c; };
  function trainHit(t, x, y, z) { const X = trainX(t); if (X == null || y > 3.5 || Math.abs(z - T.z) > 2.2) return null; return x > X - 1.1 && x < X + T.len + 1 ? { nose: x < X + 2.5, side: z > T.z ? 1 : -1 } : null; }
  return { fans, fanAngle, fanHit, T, trainX, trainWarn, trainHit };
})();
if (typeof module !== 'undefined') module.exports = { TR, Haz, HW, WALL, clamp, angd, lerp };

// Kayıtlı pistler. usePist geçerli pisti değiştirir; sahne ve göstergeler Pist.use (istanbul.js) ile birlikte değişir.
function usePist(id) { TR = PISTLER[id].TR; Haz = PISTLER[id].Haz; Phys.VMAX = TR.vmax; }
const PISTLER = { tokyo: { TR, Haz } }, PIST_ADI = { tokyo: 'Tokyo Gecesi', ipark: 'İstanbul Park' };
