'use strict';
// İstanbul Park: gerçek pist çizgisi, yükseklikler ve tesis yerleri (js/istanbul_veri.js) üzerine kurulan gün batımı sahnesi.
// Sahne yalnızca bu pist ilk kez seçilince yüklenir ve kurulur.
function istanbulTR(D) {
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const m = D.cl.length / 2, C = i => { i = ((i % m) + m) % m; return [D.cl[i * 2] / 10, D.cl[i * 2 + 1] / 10]; }, raw = [];
  for (let i = 0; i < m; i++) { const a = C(i - 1), b = C(i), c = C(i + 1), d = C(i + 2); for (let k = 0; k < 8; k++) raw.push([cr(a[0], b[0], c[0], d[0], k / 8), cr(a[1], b[1], c[1], d[1], k / 8)]); }
  let L = 0; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const n = D.len, st = L / n, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), ang = new Float32Array(n), curv = new Float32Array(n);
  { let c = 0, q = 0; for (let i = 0; i < raw.length && q < n; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (c < l && q < n) { x[q] = a[0] + (b[0] - a[0]) * c / l; z[q++] = a[1] + (b[1] - a[1]) * c / l; c += st; } c -= l; } for (; q < n; q++) { x[q] = x[q - 1] * .5 + x[0] * .5; z[q] = z[q - 1] * .5 + z[0] * .5; } }
  const ne = D.el.length, E = i => D.el[((i % ne) + ne) % ne] / 10; for (let i = 0; i < n; i++) { const u = i * ne / n, k = Math.floor(u); y[i] = cr(E(k - 1), E(k), E(k + 1), E(k + 2), u - k); }
  { const t = y.slice(); for (let i = 0; i < n; i++) { let s = 0; for (let j = -8; j <= 8; j++) s += t[(i + j + n) % n]; y[i] = s / 17; } }
  // haritadaki nokta kırıkları: yarıçapı 15 m'nin altına düşen yerler birkaç metre içinde yumuşatılır
  for (let p = 0; p < 60; p++) { const w = new Float32Array(n); let any = 0; for (let i = 0; i < n; i++) { const a = (i - 5 + n) % n, b = (i + 5) % n, c = Math.abs(angd(Math.atan2(z[b] - z[i], x[b] - x[i]), Math.atan2(z[i] - z[a], x[i] - x[a]))) / 5; if (c > 1 / 15) { any = 1; for (let j = -10; j <= 10; j++) { const k = (i + j + n) % n; w[k] = Math.max(w[k], 1 - Math.abs(j) / 11); } } } if (!any) break; const X = x.slice(), Z = z.slice(); for (let i = 0; i < n; i++) if (w[i]) { const a = (i - 4 + n) % n, b = (i + 4) % n; x[i] += ((X[a] + X[b]) / 2 - X[i]) * .4 * w[i]; z[i] += ((Z[a] + Z[b]) / 2 - Z[i]) * .4 * w[i]; } }
  for (let i = 0; i < n; i++) ang[i] = Math.atan2(z[(i + 1) % n] - z[(i - 1 + n) % n], x[(i + 1) % n] - x[(i - 1 + n) % n]);
  for (let i = 0; i < n; i++) curv[i] = angd(ang[(i + 5) % n], ang[(i - 5 + n) % n]) / 10;
  const HW2 = 7.5, KERB = 1.2, W = i => ((i % n) + n) % n;
  // ---------- bariyer uzaklığı: viraj dışında geniş kaçış, içeride ve yan yana yollarda dar ----------
  const box = (A, r) => { const o = new Float32Array(n); let s = 0; for (let j = -r; j <= r; j++) s += A[W(j)]; for (let i = 0; i < n; i++) { o[i] = s / (2 * r + 1); s += A[W(i + r + 1)] - A[W(i - r)]; } return o; };
  const wl = [new Float32Array(n), new Float32Array(n)], ro = [new Float32Array(n), new Float32Array(n)], kb = [new Float32Array(n), new Float32Array(n)], cs = box(curv, 6);
  const obst = []; for (const [cx, cz, w, d, a] of [...D.tribun, ...D.bina]) { const c = Math.cos(a), s = Math.sin(a), k = Math.ceil(w / 14); for (let i = 0; i <= k; i++) for (const q of [-.5, .5]) { const u = (i / k - .5) * w, v = q * d; obst.push([cx + u * c - v * s, cz + u * s + v * c, 7]); } }
  for (let i = 0; i < D.pit.length; i += 2) obst.push([D.pit[i] / 10, D.pit[i + 1] / 10, 8]); for (let i = 1; i < D.pitBina.length; i++) { const [a, b] = [D.pitBina[i - 1], D.pitBina[i]], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14); for (let j = 0; j < k; j++) obst.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), 7]); }
  for (const sd of [0, 1]) {
    const sg = sd ? 1 : -1, out = new Float32Array(n), t = new Float32Array(n);
    for (let i = 0; i < n; i++) t[i] = -sg * cs[i] > 0 ? smooth01((Math.abs(cs[i]) - .003) / .008) : 0;
    for (let i = 0; i < n; i++) { let b = 0; for (let j = -70; j <= 35; j += 5) b = Math.max(b, t[W(i + j)]); out[i] = b; }   // kaçış virajdan biraz önce başlar, çıkışta uzar
    const o2 = box(out, 20); for (let i = 0; i < n; i++) wl[sd][i] = HW2 + 7.5 + 19 * o2[i];
    for (let i = 0; i < n; i += 2) {
      const nx = -Math.sin(ang[i]) * sg, nz = Math.cos(ang[i]) * sg; let lim = 99;
      if (sg * curv[i] > .002) lim = .74 / Math.abs(curv[i]);
      for (let j = 0; j < n; j += 6) { const dx = x[j] - x[i], dz = z[j] - z[i], d2 = dx * dx + dz * dz; if (d2 > 6400) continue; let q = Math.abs(i - j); q = Math.min(q, n - q); if (q < 110) continue; const f = dx * nx + dz * nz; if (f > 0) lim = Math.min(lim, Math.sqrt(d2) / 2 - 3); }
      for (const [ox, oz, m2] of obst) { const dx = ox - x[i], dz = oz - z[i], d2 = dx * dx + dz * dz; if (d2 > 3600) continue; const f = dx * nx + dz * nz; if (f > 0) lim = Math.min(lim, Math.sqrt(d2) - m2); }
      for (const j of [i, W(i + 1)]) wl[sd][j] = Math.max(HW2 + 2.2, Math.min(wl[sd][j], lim));
    }
    for (let p = 0; p < 2; p++) { for (let i = 0; i < 2 * n; i++) wl[sd][W(i + 1)] = Math.min(wl[sd][W(i + 1)], wl[sd][W(i)] + .22); for (let i = 2 * n; i > 0; i--) wl[sd][W(i - 1)] = Math.min(wl[sd][W(i - 1)], wl[sd][W(i)] + .22); }
    for (let i = 0; i < n; i++) ro[sd][i] = out[i] > .25 ? Math.max(0, (wl[sd][i] - HW2 - KERB) * .62) : 0; ro[sd] = box(ro[sd], 9); wl[sd] = box(wl[sd], 4);
    // kerb: viraj içinde apekste, dışarıda giriş ve çıkışta
    for (let i = 0; i < n; i++) { const c = sg * cs[i]; let k = c > .0045 ? 1 : 0; if (!k && Math.abs(cs[i]) < .006) for (let j = 5; j < 45; j += 5) if (-sg * cs[W(i - j)] > .008 || (j < 25 && -sg * cs[W(i + j)] > .008)) k = 1; kb[sd][i] = k; } kb[sd] = box(kb[sd], 3);
  }
  const TRI = makeTR({ id: 'ipark', ad: 'İstanbul Park', n, x, y, z, ang, curv, Z: {}, far2: 2200, vmax: 44, eng: 1.15, hill: 1.9, show: 46, grid: [8, 3.2, 4], far: 7000, near: .25, HW: HW2, KERB, wlA: wl, ro, kb,
    wl: (s, sg) => { const i = Math.floor(s), a = wl[sg < 0 ? 0 : 1], q = i >= n ? i - n : i; return lerp(a[q], a[(q + 1) % n], s - i); },
    surf: (i, lat) => { const al = Math.abs(lat), sd = lat < 0 ? 0 : 1; if (al < HW2 - .1) return 0; if (al < HW2 + KERB) return kb[sd][i] > .5 ? 1 : al < HW2 + .35 ? 0 : ro[sd][i] > 1 ? 2 : 3; if (al < HW2 + KERB + ro[sd][i]) return 2; return ro[sd][i] > 3 ? 4 : 3; },
    gy: (L, px, pz) => Math.abs(L.lat) < TRI.wl(L.s, L.lat < 0 ? -1 : 1) + 1 ? L.y : TRI.arazi(px, pz), arazi: () => 0 });
  return TRI;
}

function istanbulSahne(D, TR) {
  const { U, COMMON, hex, merge } = Gfx, R = rng(1923), N = TR.n, root = new THREE.Group(), cast = new THREE.Group(); root.add(cast); Gfx.scene.add(root); root.visible = false;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), pick = a => a[(R() * a.length) | 0], model = nm => merge([GLB.istanbul.getObjectByName(nm)]), HW = TR.HW, KB = TR.KERB;

  // ---------- arazi yüksekliği: gerçek yükseklik ızgarası, piste yaklaşınca pist kotuna oturur ----------
  const G = D.grid, dem = (px, pz) => { const u = clamp((px - G.x0) / G.st, 0, G.nx - 1.001), v = clamp((pz - G.z0) / G.st, 0, G.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = smooth01(u - i), b = smooth01(v - j), q = (k, l) => D.dem[l * G.nx + k] / 10; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  const near = (px, pz) => { let w = 0, h = 0, b = 1e18, bi = 0; for (let i = 0; i < N; i += 6) { const d = (TR.x[i] - px) ** 2 + (TR.z[i] - pz) ** 2; if (d < b) { b = d; bi = i; } if (d < 40000) { const q = 1 / (d + 30) ** 2; w += q; h += q * TR.y[i]; } } return [Math.sqrt(b), w ? h / w : 0, bi]; };
  const hAt = (px, pz) => { const [d, h, bi] = near(px, pz), g = dem(px, pz); let y = d > 195 ? g : lerp(h, g, smooth01((d - 45) / 100)); const s = -Math.sin(TR.ang[bi]) * (px - TR.x[bi]) + Math.cos(TR.ang[bi]) * (pz - TR.z[bi]) < 0 ? -1 : 1, w = TR.wl(bi, s); if (d < w + 7) y -= .95 * smooth01((w + 7 - d) / 7); return y; };
  const axis = (a, b, st, far) => { const o = []; for (const f of far.slice().reverse()) o.push(a - f); for (let v = a; v <= b; v += st) o.push(v); for (const f of far) o.push(o[o.length - 1] - (o[o.length - 1] - b) + f); return o; };
  const X = axis(-1480, 1580, 17, [120, 500, 1400, 3400]), ZZ = axis(-1430, 1380, 17, [120, 500, 1400, 3400]), nx = X.length, nz = ZZ.length, H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let h = hAt(X[i], ZZ[j]); const e = Math.max(-1480 - X[i], X[i] - 1580, -1430 - ZZ[j], ZZ[j] - 1380, 0); if (e > 0) h = lerp(h, 26 + 34 * Math.sin(X[i] * .0021 + 1) * Math.cos(ZZ[j] * .0017), smooth01(e / 1500)); H[j * nx + i] = h; }
  const f0 = 4, arazi = (px, pz) => { const u = clamp((px - X[f0]) / 17, 0, nx - 10), v = clamp((pz - ZZ[f0]) / 17, 0, nz - 10), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = (j + f0) * nx + i + f0, h00 = H[o], h10 = H[o + 1], h01 = H[o + nx], h11 = H[o + nx + 1]; return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); };
  TR.arazi = arazi;

  // ---------- kuşbakışı zemin resmi: orman, servis yolları, otoparklar, padok ----------
  const M = { x: -1480, z: -1430, w: 3060, h: 2810 }, cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1880; const c = cv.getContext('2d', { willReadFrequently: true }), mx = v => (v - M.x) / M.w * 2048, mz = v => (v - M.z) / M.h * 1880, S = 2048 / M.w;
  const poly = (a, k) => { c.beginPath(); for (let i = k || 0; i < a.length; i += 2) c.lineTo(mx(a[i] / 10), mz(a[i + 1] / 10)); };
  c.fillStyle = '#6f8f3e'; c.fillRect(0, 0, 2048, 1880); for (let k = 0; k < 900; k++) { c.globalAlpha = .10; c.fillStyle = pick(['#a59a4a', '#4f7a34', '#8a9a48', '#5f8238']); c.beginPath(); c.ellipse(R() * 2048, R() * 1880, 20 + R() * 90, 10 + R() * 50, R() * 3, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = '#47692f'; for (const p of D.orman) { poly(p); c.fill(); }
  c.lineCap = c.lineJoin = 'round'; c.fillStyle = '#6d6a70'; for (const p of D.otopark) { poly(p); c.fill(); }
  for (const p of D.yol) { c.strokeStyle = p[0] > 8 ? '#5a5862' : '#8a8478'; c.lineWidth = p[0] * S * 1.15; poly(p, 1); c.stroke(); }
  { const B = D.pitBina; c.strokeStyle = c.fillStyle = '#74717a'; c.lineWidth = 46 * S; c.beginPath(); for (const [a, b] of B) c.lineTo(mx(a), mz(b)); c.closePath(); c.stroke(); c.fill(); c.lineWidth = 16 * S; poly(D.pit); c.stroke(); }
  for (const [a, b, w, d, q] of [...D.tribun, ...D.bina]) { c.save(); c.translate(mx(a), mz(b)); c.rotate(q); c.fillStyle = '#8d8a90'; c.fillRect(-(w / 2 + 6) * S, -(d / 2 + 6) * S, (w + 12) * S, (d + 12) * S); c.restore(); }
  const px = c.getImageData(0, 0, 2048, 1880).data, zemin = (a, b) => { const i = clamp(Math.round(mx(a)), 0, 2047), j = clamp(Math.round(mz(b)), 0, 1879), o = (j * 2048 + i) * 4, r = px[o], g = px[o + 1], bl = px[o + 2]; return g - bl < 22 ? 'sert' : Math.abs(r - 71) + Math.abs(g - 105) < 14 ? 'orman' : 'cim'; };
  const tG = new THREE.CanvasTexture(cv); tG.colorSpace = THREE.SRGBColorSpace; tG.anisotropy = 8; tG.flipY = false;

  // ---------- yazılar: bariyer reklamları, fren tabelaları, dev ekran, bayrak ----------
  const at = document.createElement('canvas'); at.width = 1024; at.height = 1024; { const q = at.getContext('2d'); q.textAlign = 'center'; q.textBaseline = 'middle';
    [['İSTANBUL PARK', '#d8232f', '#fff'], ['CARST', '#ffd21e', '#1a1c28'], ['ÇAY MOLASI', '#f4efe2', '#b3202a'], ['LASTİKÇİ HAYRİ', '#15181f', '#ffd21e'], ['SİMİT GP', '#e8701c', '#fff'], ['BOĞAZ MOTOR', '#2456b8', '#fff'], ['AYRAN TURBO', '#f4f6fa', '#2456b8'], ['KÖFTE & KONTRA', '#1f8a4c', '#fff']].forEach(([t, b, f], i) => { q.fillStyle = b; q.fillRect(0, i * 80, 1024, 80); q.fillStyle = f; q.font = '58px "Russo One",sans-serif'; q.fillText(t, 512, i * 80 + 43, 960); });
    ['150', '100', '50'].forEach((t, i) => { q.fillStyle = '#f6f4ee'; q.fillRect(i * 170, 640, 170, 170); q.fillStyle = '#15181f'; q.font = '96px "Russo One",sans-serif'; q.fillText(t, i * 170 + 85, 730, 156); });
    q.fillStyle = '#e30a17'; q.fillRect(512, 640, 270, 180); q.fillStyle = '#fff'; q.beginPath(); q.arc(512 + 90, 730, 45, 0, 7); q.fill(); q.fillStyle = '#e30a17'; q.beginPath(); q.arc(512 + 101.25, 730, 36, 0, 7); q.fill(); q.fillStyle = '#fff'; q.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 22.5 * .382 : 22.5, t = Math.PI + k * Math.PI / 5; q.lineTo(512 + 144.5 + Math.cos(t) * r, 730 + Math.sin(t) * r); } q.fill();
    const g = q.createLinearGradient(0, 824, 512, 1024); g.addColorStop(0, '#2a1a6a'); g.addColorStop(1, '#ff4a5e'); q.fillStyle = g; q.fillRect(0, 824, 512, 200); q.fillStyle = '#fff'; q.font = '92px "Russo One",sans-serif'; q.fillText('CARST', 256, 895); q.fillStyle = '#ffd21e'; q.font = '44px "Russo One",sans-serif'; q.fillText('İSTANBUL PARK', 256, 975, 480); }
  const tA = new THREE.CanvasTexture(at); tA.colorSpace = THREE.SRGBColorSpace; tA.anisotropy = 8; tA.flipY = false;

  // ---------- ışık ve sabit gölge haritası ----------
  const shM = new THREE.Matrix4(), SZ = Gfx.level >= 2 || Gfx.renderer.capabilities.maxTextureSize < 4096 ? 2048 : 4096, shT = new THREE.WebGLRenderTarget(SZ, SZ, { format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); shT.depthTexture = new THREE.DepthTexture(SZ, SZ, THREE.UnsignedIntType);
  const uni = { uT: U.uT, uCam: U.uCam, uDay: { value: 1 }, uSun: U.uSun, tG: { value: tG }, tA: { value: tA }, tSh: { value: shT.depthTexture }, uShM: { value: shM } };
  const DAY = COMMON + `uniform sampler2D tG,tA,tSh;uniform mat4 uShM;
float golge(vec3 w){vec3 p=(uShM*vec4(w,1.)).xyz*.5+.5;if(p.x<.0||p.x>1.||p.y<0.||p.y>1.)return 1.;float s=0.;const float e=.55/${SZ}.;p.z-=.0006;s+=step(p.z,texture2D(tSh,p.xy+vec2(-e,-e*.4)).r);s+=step(p.z,texture2D(tSh,p.xy+vec2(e*.4,-e)).r);s+=step(p.z,texture2D(tSh,p.xy+vec2(e,e*.4)).r);s+=step(p.z,texture2D(tSh,p.xy+vec2(-e*.4,e)).r);return s*.25;}
const vec3 AMB=vec3(.33,.31,.50),GUN=vec3(1.22,.78,.42);
`;
  const mk = (vs, fs, o) => new THREE.ShaderMaterial(Object.assign({ uniforms: uni, vertexShader: vs, fragmentShader: DAY + fs }, o));

  // ---------- arazi ağı ----------
  { const mat = mk('varying vec3 vW,vN;void main(){vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', `varying vec3 vW,vN;void main(){vec3 n=normalize(vN);vec2 u=(vW.xz-vec2(${M.x}.,${M.z}.))/vec2(${M.w}.,${M.h}.);vec3 c=texture2D(tG,clamp(u,.002,.998)).rgb;float gr=smoothstep(.005,.05,c.g-c.b),d=distance(vW,uCam);
 float a=vn(vW.xz*.9),b=vn(vW.xz*.12);c*=mix(1.,.72+.36*b+.22*step(.55,a)*exp(-d*.01),gr);c=mix(c,c*vec3(1.25,1.08,.7),smoothstep(.45,.75,vn(vW.xz*.021+4.))*.6*gr);
 float l=max(dot(n,uSun),0.);l=smoothstep(.08,.62,l);c*=AMB+GUN*l*golge(vW+vec3(0.,.3,0.));gl_FragColor=vec4(sis(c,vW,1.),1.);}`);
    const P = new Float32Array(nx * nz * 3), NM = new Float32Array(nx * nz * 3); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i; P.set([X[i], H[o], ZZ[j]], o * 3); const i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1), v = V3(-(H[j * nx + i1] - H[j * nx + i0]) / (X[i1] - X[i0]), 1, -(H[j1 * nx + i] - H[j0 * nx + i]) / (ZZ[j1] - ZZ[j0])).normalize(); NM.set([v.x, v.y, v.z], o * 3); }
    const aP = new THREE.BufferAttribute(P, 3), aN = new THREE.BufferAttribute(NM, 3), K = 5; for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const I = [], i0 = Math.floor((nx - 1) * a / K), i1 = Math.floor((nx - 1) * (a + 1) / K), j0 = Math.floor((nz - 1) * b / K), j1 = Math.floor((nz - 1) * (b + 1) / K), bs = new THREE.Box3(); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * nx + i; bs.expandByPoint(V3(X[i], H[o], ZZ[j])); if (i < i1 && j < j1) I.push(o, o + nx, o + 1, o + 1, o + nx, o + nx + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setIndex(I); g.boundingSphere = bs.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.renderOrder = 3; root.add(m); } }

  // ---------- yol, kerb, kaçış alanı ----------
  const strip = (cols, f, from, to, st) => { const P = [], A = [], I = [], len = Math.ceil((to - from) / st); for (let q = 0; q <= len; q++) { const s = Math.min(to, from + q * st), i = TR.wrap(s); for (let k = 0; k < cols; k++) { const v = f(i, k, s); P.push(v[0], v[1], v[2]); A.push(v[3], v[4], v[5], v[6]); } if (q < len) for (let k = 0; k < cols - 1; k++) { const a = q * cols + k, b = a + cols; I.push(a, a + 1, b, b, a + 1, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  const sVS = 'attribute vec4 aD;varying vec4 vD;varying vec3 vW,vN;void main(){vD=aD;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
  const HWs = HW.toFixed(2), KBs = KB.toFixed(2);
  const yolMat = mk(sVS, `varying vec4 vD;varying vec3 vW,vN;float ln(float d,float w){float a=fwidth(d)+1e-4;return 1.-smoothstep(w-a,w+a,abs(d));}
void main(){float s=vD.x,lat=vD.y,kb=vD.z,ro=vD.w,al=abs(lat);vec3 n=normalize(vN);if(n.y<0.)n=-n;vec3 V=normalize(uCam-vW);float d=distance(uCam,vW),g=vn(vW.xz*11.),b=vn(vW.xz*.5),b2=vn(vec2(s*.03,lat*.35));
 vec3 as=vec3(.105,.102,.118)*(.86+.18*g+.16*b);as*=1.-.30*exp(-pow((lat+(b2-.5)*5.)*.34,2.));
 float gr=smoothstep(.3,.7,vn(vec2(s*.02,lat*.9)));vec3 c=as;
 float pl=ln(al-${(HW - .3).toFixed(2)},.11);c=mix(c,vec3(.80,.79,.76),pl*(.8+.2*g));
 // başlangıç çizgisi ve kalkış yerleri
 float sn=s>${N / 2}.?s-${N}.:s;if(al<${(HW - .4).toFixed(2)}){if(abs(sn-.6)<.6)c=mix(vec3(.03),vec3(.82),mod(floor(lat*1.67)+floor(sn*1.67+10.),2.));
  if(sn<-2.&&sn>-86.){float side=step(0.,lat);float q=mod(-sn-5.-side*4.,8.);float in_=step(1.9,al)*step(al,4.5);c=mix(c,vec3(.8),in_*max(step(q,.22),0.));c=mix(c,vec3(.8),step(q,1.6)*(ln(al-1.95,.08)+ln(al-4.45,.08)));}}
 // yol kenarı: kerb, sonra kaçış asfaltı, çakıl ya da çim
 float o=al-${HWs},aa=fwidth(o)+.01;
 vec3 cim=vec3(.115,.20,.040)*(.75+.35*vn(vW.xz*1.3)+.25*step(.55,vn(vW.xz*4.))*exp(-d*.02));cim=mix(cim,vec3(.27,.25,.08),smoothstep(.45,.8,vn(vW.xz*.09))*.55);
 vec3 cak=vec3(.50,.40,.26)*(.72+.45*vn(vW.xz*6.)*exp(-d*.012)+.10);
 vec3 ka=vec3(.155,.15,.165)*(.88+.2*b);ka=mix(ka,vec3(.10,.25,.42),step(.5,fract((s+al*.6)/9.))*step(${(KB + 1).toFixed(1)},o)*step(o,ro-1.)*.55);
 float ek=o-${KBs};vec3 dis=mix(ka,ro>3.?cak:cim,smoothstep(ro-aa,ro+aa,ek));dis=ro<.8?cim:dis;
 vec3 kr=mix(vec3(.66,.035,.05),vec3(.80,.79,.77),step(.5,fract(s/3.)))*(.85+.15*step(.12,fract(s*2.)));
 float kq=step(.5,kb);vec3 kn=mix(ro<.8?cim:ka,kr,kq);c=mix(c,mix(kn,dis,smoothstep(-aa,aa,ek)),smoothstep(-aa,aa,o));
 float tarmac=1.-smoothstep(-aa,aa,o)*(1.-step(ek,ro)*step(.8,ro));
 float sh=golge(vW+vec3(0.,.12,0.)),l=smoothstep(.05,.55,max(dot(n,uSun),0.));vec3 li=AMB+GUN*l*sh;c*=li;
 // alçak güneş asfaltta parlar
 vec3 h=reflect(-V,normalize(n+vec3(g-.5,0.,b-.5)*.07));float sp=pow(max(dot(h,uSun),0.),22.);c+=vec3(1.5,.72,.28)*sp*sh*.55*tarmac;c+=ufuk(-V)*pow(1.-max(dot(n,V),0.),5.)*.35*tarmac;
 gl_FragColor=vec4(sis(c,vW,1.),1.);}`, { side: THREE.DoubleSide });
  const cols = i => { const l = TR.wlA[0][i], r = TR.wlA[1][i]; return [-l - .3, -HW - KB - .2, -HW, 0, 0, HW, HW + KB + .2, r + .3]; }, KY = [0, .015, .05, .02, .02, .05, .015, 0], CH = 178;
  for (let a = 0; a < N; a += CH) { const b = Math.min(N, a + CH), g = strip(8, (i, k, s) => { const ii = Math.floor(i) % N, lt = cols(ii)[k], p = TR.pos(i, lt), sd = k < 4 ? 0 : 1; return [p.x, p.y + KY[k], p.z, s, lt, TR.kb[sd][ii], TR.ro[sd][ii]]; }, a, b, 2); const m = new THREE.Mesh(g, yolMat); m.renderOrder = 1; root.add(m); }

  // ---------- bariyer: çelik ray, virajda lastik duvar, düzlükte reklam ----------
  const barMat = mk(sVS, `varying vec4 vD;varying vec3 vW,vN;void main(){float s=vD.x,h=vD.y,sd=vD.z,ty=vD.w;vec3 n=normalize(vN);vec3 V=normalize(uCam-vW);if(dot(n,V)<0.)n=-n;vec3 c;
 if(h<-.01){c=vec3(.115,.20,.040)*(.75+.4*vn(vW.xz*1.1));c=mix(c,vec3(.27,.25,.08),smoothstep(.45,.8,vn(vW.xz*.09))*.55);c*=AMB+GUN*smoothstep(.08,.6,max(dot(n,uSun),0.))*golge(vW+vec3(0.,.4,0.));gl_FragColor=vec4(sis(c,vW,1.),1.);return;}
 float q=mod(floor(s/10.),8.),f=fract(s/10.);if(sd>0.)f=1.-f;
 vec3 rek=texture2D(tA,vec2(f,(q+1.-clamp(h/1.05,.02,.98))*80./1024.)).rgb;
 vec3 ray=vec3(.50,.52,.57)*(.62+.38*abs(sin(h*9.)));ray*=.8+.2*step(.04,fract(s/4.));
 vec2 t=vec2(s*1.55,h*4.);vec3 las=mix(vec3(.035),mix(vec3(.62,.05,.06),vec3(.8),step(.5,fract(floor(t.x)*.25))),step(.75,h))*(.55+.6*sin(fract(t.x)*3.14)*(.6+.4*sin(fract(t.y)*3.14)));
 c=ty>1.5?las:ty>.5?rek:ray;c*=AMB+vec3(.12,.10,.10)+GUN*smoothstep(-.02,.1,dot(n,uSun))*.8*golge(vW+n*.5);gl_FragColor=vec4(sis(c,vW,1.),1.);}`, { side: THREE.DoubleSide });
  for (const sg of [-1, 1]) { const sd = sg < 0 ? 0 : 1; for (let a = 0; a < N; a += CH) { const b = Math.min(N, a + CH), ty = i => TR.ro[sd][i] > 5 ? 2 : Math.abs(TR.curv[i]) < .003 && (TR.within(i, [N - 420, 330]) || (i % 700) < 330) ? 1 : 0, E = [[0, 0], [0, 1.05], [.35, 1.05], [.35, 0]];
      const g = strip(4, (i, k, s) => { const ii = Math.floor(i) % N, p = TR.pos(i, sg * (TR.wlA[sd][ii] + E[k][0])); return [p.x, p.y + E[k][1], p.z, s, E[k][1], sg, ty(Math.floor(ii / 10) * 10)]; }, a, b, 2); const m = new THREE.Mesh(g, barMat); m.renderOrder = 2; cast.add(m);
      const e = strip(3, (i, k, s) => { const ii = Math.floor(i) % N, w = TR.wlA[sd][ii], inn = sg * TR.curv[ii] > .002 ? Math.max(.6, .93 / Math.abs(TR.curv[ii]) - w) : 99, o = Math.min([.3, 5, 12][k], inn), p = TR.pos(i, sg * (w + o)); return [p.x, k ? Math.max(arazi(p.x, p.z) - (k > 1 ? .25 : -.05), k > 1 ? -99 : p.y - 2.5) : p.y, p.z, s, -1, sg, 0]; }, a, b, 4); const m2 = new THREE.Mesh(e, barMat); m2.renderOrder = 3; root.add(m2); } }
  // pit yolu
  { const P = []; for (let i = 0; i < D.pit.length; i += 2) P.push([D.pit[i] / 10, D.pit[i + 1] / 10]); const g = new THREE.BufferGeometry(), V = [], A = [], I = []; let L = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l, z = (b[0] - a[0]) / l; if (i) L += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); for (const w of [-5.5, 0, 5.5]) { const X1 = p[0] + x * w, Z1 = p[1] + z * w; V.push(X1, Math.max(arazi(X1, Z1), near(X1, Z1)[1] - .3) + .08, Z1); A.push(L + 200, w * 1.27, 0, 0); } if (i) { const q = i * 3; I.push(q - 3, q - 2, q, q, q - 2, q + 1, q - 2, q - 1, q + 1, q + 1, q - 1, q + 2); } }); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); root.add(new THREE.Mesh(g, yolMat)); }

  // ---------- tesisler ve ağaçlar ----------
  const oVS = `attribute vec3 aCol;attribute vec2 aKP;attribute vec4 iTint;varying vec3 vN,vW,vC,vL,vT;varying vec2 vUv;varying float vK,vS;uniform float uT;
void main(){vK=aKP.x;vC=aCol;vUv=uv;vT=iTint.rgb;vS=iTint.a;vec4 p=vec4(position,1.);
#ifdef BEZ
if(vK>22.5&&vK<23.5){float q=p.x;p.z+=sin(q*2.1-uT*5.+vS*9.)*.13*q;p.y+=sin(q*1.4-uT*3.7)*.05*q;}
#endif
#ifdef KISI
p.y+=abs(sin(uT*(4.+vS*3.)+vS*40.))*.16*step(.2,position.y);
#endif
mat4 I=modelMatrix*instanceMatrix;vL=position*vec3(length(I[0].xyz),1.,1.)+vec3(vS*300.,0.,0.);vec4 w=I*p;vW=w.xyz;vN=mat3(I)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const oFS = `varying vec3 vN,vW,vC,vL,vT;varying vec2 vUv;varying float vK,vS;
void main(){vec3 n=normalize(vN),V=normalize(uCam-vW);if(!gl_FrontFacing)n=-n;float k=floor(vK+.5);vec3 c=vC;float em=0.,sp=0.;
 if(k==10.)c=vT;
 else if(k==21.){float r=floor(vW.y*2.3),x=vL.x/.62,id=floor(x),h=h21(vec2(id,r)),f=fract(x)-.5,y=vUv.y;float dolu=step(h,mix(.62,.93,vS));float hop=.09*abs(sin(uT*(3.+h*4.)+h*40.))*step(.55,h21(vec2(id,r+9.)));
  float bas=step(length(vec2(f*.62,(y-hop-.80)*1.02)),.125),gov=step(abs(f),.36)*step(y,.70+hop)*step(.18,y);float d=distance(uCam,vW);if(max(bas,gov)*dolu<.5){if(y>.42)discard;c=mix(vec3(.55,.04,.05),vec3(.80),step(.5,fract(floor(id/9.)*.5)))*.8;}
  else{vec3 t=h<.35?vec3(.75,.04,.06):h<.55?vec3(.85):h<.7?vec3(.08,.18,.55):h<.82?vec3(.9,.6,.08):vec3(.10,.10,.14);c=bas>.5?mix(vec3(.80,.50,.34),vec3(.10,.06,.05),step(.84+hop,y)):t;}}
 else if(k==22.){vec2 q=vec2((vW.x+vW.z)*.42,vW.y*.6);float fr=step(.05,fract(q.x));vec3 r=reflect(-V,n);c=mix(vec3(.05,.07,.13),ufuk(r)*.8+vec3(.05,.06,.12),smoothstep(-.1,.5,r.y+.25))*(.7+.3*h21(floor(q)));c=mix(vec3(.25),c,fr);em=.75;sp=pow(max(dot(r,uSun),0.),60.)*2.;}
 else if(k==23.){vec2 u=vec2(vL.x-vS*300.,vW.y);u=vec2(u.x/4.,vUv.y);c=texture2D(tA,vec2((512.+clamp(u.x,.01,.99)*270.)/1024.,(640.+(1.-clamp(u.y,.01,.99))*180.)/1024.)).rgb;c*=.8+.3*sin(u.x*8.-uT*5.+vS*9.);}
 else if(k==7.){c=texture2D(tA,vec2(vUv.x*.5,(824.+(1.-vUv.y)*200.)/1024.)).rgb*1.2;em=1.;}
 else if(k==30.){float i=floor(vS*2.99);c=texture2D(tA,vec2((i+clamp(vUv.x,.01,.99))*170./1024.,(640.+(1.-vUv.y)*170.)/1024.)).rgb;}
 else if(k==31.){c=mix(vec3(.04),fract(vUv.y*2.)<.5?vec3(.75,.05,.06):vec3(.85),step(.12,fract(vUv.y*4.)));}
 else if(k==13.)sp=.2;
 float a=vC.g>vC.r*1.25&&vC.g>vC.b*1.5&&k<.5?1.:0.;c*=1.+a*(vS-.5)*.45;c.r*=1.+a*vS*.7;
 float l=dot(n,uSun);l=smoothstep(-.04,.05,l)*.62+smoothstep(.45,.55,l)*.38;float sh=golge(vW+n*(.35+a*1.3));l*=mix(sh,1.,a*.35);
 vec3 li=AMB*(.85+.35*n.y)+GUN*l;vec3 o=c*mix(li,vec3(1.),em);float rim=pow(1.-max(dot(n,V),0.),3.)*max(dot(-V,uSun),0.);o+=vec3(1.2,.55,.2)*rim*(.25+a*.5)*sh+vec3(1.4,.8,.4)*sp;
 gl_FragColor=vec4(sis(o,vW,1.),1.);}`;
  const oMat = d => mk(oVS, oFS, { side: THREE.DoubleSide, defines: d || {} }), mat = oMat(), matB = oMat({ BEZ: 1 }), matK = oMat({ KISI: 1 });
  const inst = (g, l, m, dyn, par) => { const r = Tokyo.inst(g, l, m || mat, dyn, par || cast); return r; };
  const uzak = []; // sis içinde seçilmeyecek kadar uzaktaki kümeler çizilmez
  const sect = (g, l, q, m, par, far) => { const b = {}; for (const o of l) { const k = Math.floor(o.x / q) + ':' + Math.floor(o.z / q); (b[k] = b[k] || []).push(o); } for (const k in b) { const o = inst(g, b[k], m, false, par); if (far) { let x = 0, z = 0; for (const e of b[k]) { x += e.x; z += e.z; } uzak.push({ o, x: x / b[k].length, z: z / b[k].length, d: far + q * .7 }); } } };
  const yuz = (a, x, z) => { const [, , i] = near(x, z), dx = TR.x[i] - x, dz = TR.z[i] - z, fx = Math.sin(a), fz = Math.cos(a); return fx * dx + fz * dz; };    // model önü (+z) piste mi bakıyor
  // tribünler: haritadaki dikdörtgene parça parça dizilir
  const oturt = (x, z, w, d, a) => { let m = -1e9; for (const u of [-.5, 0, .5]) for (const v of [-.5, .5]) m = Math.max(m, arazi(x + u * w * Math.cos(a) - v * d * Math.sin(a), z + u * w * Math.sin(a) + v * d * Math.cos(a))); return m; };
  { const A = [], B = []; for (const [x, z, w, d, a, t] of D.tribun) { let ry = -a; if (yuz(ry, x, z) < 0) ry += Math.PI; const mw = t ? 20 : 10, k = Math.max(1, Math.round(w / mw)), sx = w / k / mw; for (let i = 0; i < k; i++) { const u = ((i + .5) / k - .5) * w, px = x + u * Math.cos(a), pz = z + u * Math.sin(a); (t ? A : B).push({ x: px, y: oturt(px, pz, w / k, d, a) - .1, z: pz, ry, sx, sy: 1, sz: d / (t ? 33 : 20), s: t ? .92 : .25 + R() * .4 }); } }
    sect(model('tribun_ana'), A, 200); sect(model('tribun'), B, 400);
    // temel: eğimli arazide altı boş kalmasın
    const bx = new THREE.BoxGeometry(1, 1, 1).translate(0, -.5, 0), nn = bx.attributes.position.count; bx.setAttribute('aKP', new THREE.BufferAttribute(new Float32Array(nn * 2).fill(0).map((_, i) => i % 2 ? 0 : 10), 2)); bx.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(nn * 3).fill(1), 3));
    const T = [...A.map(o => ({ x: o.x, y: o.y + .1, z: o.z, ry: o.ry, sx: 20 * o.sx, sy: 9, sz: 33 * o.sz, c: [.42, .41, .42] })), ...B.map(o => ({ x: o.x, y: o.y + .1, z: o.z, ry: o.ry, sx: 10 * o.sx, sy: 9, sz: 20 * o.sz, c: [.42, .41, .42] }))]; sect(bx, T, 500);
    const kut = bx.clone().translate(0, 1, 0), K = []; for (const [x, z, w, d, a] of D.bina) { const y = oturt(x, z, w, d, a); K.push({ x, y: y - 3, z, ry: -a, sx: w, sy: 7, sz: d, c: hex('d9cfbd') }, { x, y: y + 4, z, ry: -a, sx: w + 1, sy: .4, sz: d + 1, c: hex('a8402f') }); }
    // pit binası: pist tarafındaki en uzun kenara garajlar, gerisi gerçek dış çizgi
    const P = D.pitBina; let bi = 1, bl = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), md = near((P[i][0] + P[i - 1][0]) / 2, (P[i][1] + P[i - 1][1]) / 2)[0]; if (l > 60 && l - md * 3 > bl) { bl = l - md * 3; bi = i; } }
    const [p, q] = [P[bi - 1], P[bi]], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]); let ry = -a; if (yuz(ry, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < 0) ry += Math.PI; const k = Math.round(len / 12), sx = len / k / 12, gx = -Math.sin(ry) * 11.5, gz = -Math.cos(ry) * 11.5, L = []; let my = -1e9; for (let i = 0; i <= k; i++) my = Math.max(my, near(lerp(p[0], q[0], i / k), lerp(p[1], q[1], i / k))[1]);
    for (let i = 0; i < k; i++) { const px = lerp(p[0], q[0], (i + .5) / k) + gx, pz = lerp(p[1], q[1], (i + .5) / k) + gz; L.push({ x: px, y: arazi(px, pz) + .05, z: pz, ry, sx, sy: 1, sz: 1, s: .5 }); K.push({ x: px, y: arazi(px, pz) - 6, z: pz, ry, sx: 12 * sx, sy: 6.1, sz: 24, c: [.42, .41, .42] }); } sect(model('pit'), L, 400);
    { const sh = new THREE.Shape(P.map(v => new THREE.Vector2(v[0], -v[1]))), g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2), n2 = g.attributes.position.count, nr = g.attributes.normal, kp = new Float32Array(n2 * 2), col = new Float32Array(n2 * 3); for (let i = 0; i < n2; i++) { kp[i * 2] = Math.abs(nr.getY(i)) > .5 ? 0 : 22; col.set(hex('d9d3c6'), i * 3); } g.setAttribute('aKP', new THREE.BufferAttribute(kp, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); if (!g.index) { g.setIndex([...Array(n2).keys()]); } inst(g, [{ x: 0, y: my - 4, z: 0, sx: 1, sy: 11.6, sz: 1 }]); }
    inst(model('kule_vip'), [0, 1].map(i => { const e = i ? q : p, o = i ? p : q, px = e[0] + (e[0] - o[0]) / len * 9 + gx, pz = e[1] + (e[1] - o[1]) / len * 9 + gz; return { x: px, y: arazi(px, pz) - .5, z: pz }; }));
    sect(kut, K, 500);
    // padok: tırlar
    const TT = []; for (let i = 0; i < 22; i++) { const u = (i + .5) / 22, px = lerp(p[0], q[0], u) + gx * 4.6, pz = lerp(p[1], q[1], u) + gz * 4.6; TT.push({ x: px, y: arazi(px, pz), z: pz, ry: ry + Math.PI / 2, c: hex(pick(['d8232f', '2456b8', 'f2b200', '1f8a4c', 'e9e4d8', '23262f'])) }); } inst(model('tir'), TT); }
  // otoparklar dolu
  { const l = [], cl = ['d8232f', 'e9e9ee', 'c9cdd6', '23262f', '2456b8', '8a92a2', 'f2b200', 'f4f1ea'].map(hex); for (const p of D.otopark) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i] / 10); x1 = Math.max(x1, p[i] / 10); z0 = Math.min(z0, p[i + 1] / 10); z1 = Math.max(z1, p[i + 1] / 10); } const inn = (x, z) => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[i] / 10, b = p[i + 1] / 10, c2 = p[j] / 10, d = p[j + 1] / 10; if ((b > z) !== (d > z) && x < (c2 - a) * (z - b) / (d - b) + a) r = !r; } return r; }; for (let z = z0 + 4; z < z1; z += 11) for (let x = x0 + 2; x < x1; x += 2.7) for (const o of [0, 5]) if (R() < .72 && l.length < 900 && inn(x, z + o)) l.push({ x, y: arazi(x, z + o) - .02, z: z + o, ry: Math.PI / 2, c: pick(cl) }); } sect(model('araba'), l, 260, mat, root, 380); }
  // ağaçlar: ormanlar sık, tepeler seyrek
  { const T = { cam: [], mese: [], selvi: [], cali: [] }, used = {}; const ok = (x, z, r) => { const k = Math.floor(x / 6) + ':' + Math.floor(z / 6); if (used[k] || zemin(x, z) === 'sert') return false; for (const q of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (zemin(x + q[0], z + q[1]) === 'sert') return false; const [d, , i] = near(x, z); if (d < 200) { const s = -Math.sin(TR.ang[i]) * (x - TR.x[i]) + Math.cos(TR.ang[i]) * (z - TR.z[i]) < 0 ? -1 : 1; if (d < TR.wl(i, s) + 9 + r) return false; } used[k] = 1; return true; };
    let cnt = 0; for (let t = 0; t < 40000 && cnt < 3000; t++) { const x = -1250 + R() * 2500, z = -1150 + R() * 2200, orm = zemin(x, z) === 'orman', cl = vnJ(x * .011, z * .011); if (!orm && (cl < .52 || R() < .2)) continue; if (!ok(x, z, 2.5)) continue; cnt++; const q = R(), n = orm ? (q < .75 ? 'cam' : 'mese') : q < .38 ? 'mese' : q < .62 ? 'cam' : q < .7 ? 'selvi' : 'cali'; T[n].push({ x, y: arazi(x, z) - .1, z, ry: R() * 6.28, sx: .8 + R() * .7, s: R() }); }
    for (const n in T) sect(model(n), T[n], 330, mat, cast, n === 'cali' ? 260 : 560); }
  function vnJ(x, y) { const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), j = Math.floor(y), u = smooth01(x - i), v = smooth01(y - j); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); }
  // hakem kulübeleri, bayraklar, dev ekranlar, tel önünde seyirciler
  { const face = (a, sg) => Math.atan2(Math.sin(a) * sg, -Math.cos(a) * sg), Hk = [], By = [], Ki = []; for (let s = 120, k = 0; s < N; s += 260, k++) { const sg = Math.abs(TR.curv[s]) > .002 ? (TR.curv[s] > 0 ? -1 : 1) : k % 2 ? 1 : -1, p = TR.pos(s, sg * (TR.wl(s, sg) + 3)); if (zemin(p.x, p.z) !== 'sert') Hk.push({ x: p.x, y: Math.max(arazi(p.x, p.z), p.y - .8), z: p.z, ry: face(p.a, sg) }); }
    for (let s = -300; s < 260; s += 28) { const i = TR.wrap(s), p = TR.pos(i, TR.wl(i, 1) + 2.2); By.push({ x: p.x, y: p.y - .2, z: p.z, ry: -1.35 }); }
    for (const [x, z, w, d, a, t] of D.tribun) if (!t) By.push({ x: x + Math.cos(a) * (w / 2 + 3), y: arazi(x + Math.cos(a) * (w / 2 + 3), z + Math.sin(a) * (w / 2 + 3)) - .2, z: z + Math.sin(a) * (w / 2 + 3), ry: -1.35 });
    for (let s = -160; s < 150; s += .9) { if (R() < .4) continue; const i = TR.wrap(s), p = TR.pos(i, TR.wl(i, 1) + 1.4 + R() * 1.8); Ki.push({ x: p.x, y: p.y - .1, z: p.z, ry: face(p.a, 1) + R() - .5, sx: .95 + R() * .2, c: hex(pick(['d8232f', 'f4f1ea', '2456b8', 'f2b200', '1f8a4c', 'ff5fae'])) }); }
    inst(model('hakem'), Hk); inst(model('bayrak'), By, matB); inst(Tokyo.model('kisi'), Ki, matK);
    inst(model('ekran'), [500, 1500, 2600, 3900].map(s => { let b = s, m = 0; for (let j = -200; j < 200; j += 4) { const i = TR.wrap(s + j); if (Math.abs(TR.curv[i]) > m) { m = Math.abs(TR.curv[i]); b = i; } } const sg = TR.curv[b] > 0 ? -1 : 1, p = TR.pos(b, sg * (TR.wl(b, sg) + 9)), g = TR.pos(TR.wrap(b - 90), 0); return { x: p.x, y: arazi(p.x, p.z) - .3, z: p.z, ry: Math.atan2(g.x - p.x, g.z - p.z) }; })); }

  // ---------- başlangıç takı ----------
  const lampM = [], gate = new THREE.Group(); { const p = TR.pos(1, 0); inst(model('tak'), [{ x: p.x, y: p.y, z: p.z, ry: -p.a, sx: 1, sy: 1, sz: (Math.max(TR.wl(1, -1), TR.wl(1, 1)) + 1.6) / 11 }]); gate.position.set(p.x, p.y, p.z); gate.rotation.y = -p.a; root.add(gate);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.5), new THREE.MeshBasicMaterial({ map: (() => { const t = tA.clone(); t.repeat.set(1, 80 / 1024); t.offset.set(0, 0); t.flipY = false; t.needsUpdate = true; return t; })() })); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); m.position.set(-.62, 8, 0); m.rotation.y = -Math.PI / 2; gate.add(m);
    const kutu = new THREE.Mesh(new THREE.BoxGeometry(.4, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0x0c0c14 })); kutu.position.set(-.3, 6.3, 0); gate.add(kutu); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.38, 16, 12), new THREE.MeshBasicMaterial({ color: 0x140408 })); l.position.set(-.45, 6.3, (k - 1) * 1.2); gate.add(l); lampM.push(l.material); } }
  function setStartLights(st) { lampM.forEach((m, k) => { if (st === 4) m.color.setRGB(.1, 3, .7); else if (k < st) m.color.setRGB(3.2, .1, .12); else m.color.setRGB(.05, .01, .02); }); }

  // ---------- pist kenarındaki eşyalar: koniler, köpük fren tabelaları, lastik kuleleri ----------
  const Props = (() => {
    const T = { koni: [[], .55, .3, 0], fren: [[], .7, .5, 0], lastik: [[], .6, .4, 1] }, face = (a, sg) => Math.atan2(Math.sin(a) * sg, -Math.cos(a) * sg), add = (t, s, lat, o) => { s = TR.wrap(s); const p = TR.pos(s, lat); T[t][0].push(Object.assign({ t, s, x: p.x, y: p.y, z: p.z, ry: face(p.a, lat > 0 ? 1 : -1) }, o)); };
    let last = -999; for (let i = 0; i < N; i++) { const cv2 = TR.curv[i], a = Math.abs(cv2); if (a > .012 && i % 5 === 0) { const sg = Math.sign(cv2); if (TR.wl(i, sg) > HW + 3.2 && i % 10 === 0) add('koni', i, sg * (HW + 1.9)); }
      if (a > .014 && i - last > 140) { let duz = true; for (let j = 40; j < 190; j += 10) if (Math.abs(TR.curv[TR.wrap(i - j)]) > .010) duz = false; if (duz) { const sg = cv2 > 0 ? -1 : 1; [150, 100, 50].forEach((m, k) => { const s = TR.wrap(i - m); if (TR.wl(s, sg) > HW + 3.4) add('fren', s, sg * (HW + 2.4), { sv: (k + .5) / 3, ry: Math.atan2(-Math.cos(TR.ang[Math.floor(s)]), -Math.sin(TR.ang[Math.floor(s)])) }); }); const s0 = TR.wrap(i + 12), so = cv2 > 0 ? 1 : -1; if (TR.wl(s0, so) > HW + 3.6) for (let k = 0; k < 5; k++) add('lastik', s0 + k * 1.1, so * (HW + 2.7)); } last = i; } }
    const say = (g, k) => { const n = g.attributes.position.count, kp = new Float32Array(n * 2); for (let i = 0; i < n; i++) kp[i * 2] = k; g.setAttribute('aKP', new THREE.BufferAttribute(kp, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.8), 3)); g.computeBoundingBox(); return g; };
    const mdl = t => t === 'koni' ? Tokyo.model('koni') : t === 'fren' ? say(new THREE.BoxGeometry(1.2, 1.2, .16).translate(0, .75, 0), 30) : say(new THREE.CylinderGeometry(.36, .36, 1.15, 12).translate(0, .575, 0), 31);
    return Tokyo.mkProps(T, mdl, (g, l, m, d) => inst(g, l, mat, d, root));
  })();

  // ---------- gökyüzü ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), mk('varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', `varying vec3 d;void main(){vec3 v=normalize(d);float y=v.y,a=max(dot(v,uSun),0.);vec3 uz=ufuk(v);
 vec3 c=mix(uz,vec3(.46,.22,.38),smoothstep(0.,.22,y));c=mix(c,vec3(.075,.11,.34),smoothstep(.12,.60,y));c+=vec3(1.1,.42,.12)*pow(a,9.)*.55;c+=vec3(1.4,.8,.4)*pow(a,140.)*.8;c=mix(c,vec3(5.,3.1,1.5),smoothstep(.99860,.99885,a));
 vec2 q=v.xz/(max(y,0.)+.16)*1.15+uT*.003,ls=normalize(uSun.xz)*.16;float n=vn(q)*.55+vn(q*2.6+3.)*.28+vn(q*6.5)*.17,n2=vn(q+ls)*.55+vn((q+ls)*2.6+3.)*.28+.085;
 float bl=smoothstep(.56,.62,n)*smoothstep(.02,.10,y)*smoothstep(.85,.40,y);vec3 bc=mix(vec3(.34,.21,.40),vec3(1.10,.50,.32),smoothstep(-.03,.10,n-n2));c=mix(c,bc,bl*.80);
 vec2 hd=normalize(v.xz+1e-5);float h1=.026+.030*vn(hd*4.+7.)+.005*vn(hd*30.),h2=.010+.022*vn(hd*8.+2.);c=mix(c,mix(uz,vec3(.24,.19,.40),.60),smoothstep(.0012,-.0012,y-h1));c=mix(c,mix(uz,vec3(.13,.17,.24),.66),smoothstep(.0012,-.0012,y-h2));
 gl_FragColor=vec4(c,1.);}`, { side: THREE.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 9; root.add(sky);

  // gölge haritasını bir kez çiz
  { const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2), sc = new THREE.Scene(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i += 10) { x0 = Math.min(x0, TR.x[i]); x1 = Math.max(x1, TR.x[i]); z0 = Math.min(z0, TR.z[i]); z1 = Math.max(z1, TR.z[i]); } const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = U.uSun.value; cam.position.set(cx + s.x * 2500, s.y * 2500, cz + s.z * 2500); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld(); let l = 1e9, r = -1e9, b = 1e9, t = -1e9, nr = 1e9, fr = -1e9; for (const X1 of [x0 - 75, x1 + 75]) for (const Y1 of [-15, 70]) for (const Z1 of [z0 - 75, z1 + 75]) { const v = V3(X1, Y1, Z1).applyMatrix4(cam.matrixWorldInverse); l = Math.min(l, v.x); r = Math.max(r, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y); nr = Math.min(nr, -v.z); fr = Math.max(fr, -v.z); } Object.assign(cam, { left: l, right: r, bottom: b, top: t, near: nr - 200, far: fr + 50 }); cam.updateProjectionMatrix(); shM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    root.visible = true; root.remove(cast); sc.add(cast); sc.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); const rd = Gfx.renderer; rd.setRenderTarget(shT); rd.clear(); rd.render(sc, cam); rd.setRenderTarget(null); sc.remove(cast); root.add(cast); root.visible = false; }

  let say2 = 0;
  return { root, Props, setStartLights, update(t, dt) { U.uT.value += dt; Props.step(dt); if (++say2 % 12 === 0) { const c = Gfx.camera.position, k = Gfx.level > 1 ? .6 : 1; for (const e of uzak) e.o.visible = Math.hypot(e.x - c.x, e.z - c.z) < e.d * k; } }, amb: (s, sd, o) => o.setRGB(.34, .22, .24) };
}

// Oyunun kullandığı sahne arayüzü: geçerli pistin sahnesine yönlendirir.
const City = { cur: Tokyo, inst: Tokyo.inst, NEON: Tokyo.NEON, V3: Tokyo.V3, model: Tokyo.model, mat: Tokyo.mat, update(t, dt) { this.cur.update(t, dt); }, setStartLights(s) { this.cur.setStartLights(s); }, amb(s, sd, o) { return this.cur.amb(s, sd, o); }, get Props() { return this.cur.Props; } };
const Pist = {
  id: 'tokyo', want: 'tokyo', sahne: { tokyo: Tokyo }, yuk: null,
  // pisti değiştirir; ilk seçilişte veriyi ve modelleri indirip sahneyi kurar. Bu arada başka pist istendiyse false döner.
  async use(id) {
    this.want = id;
    if (!this.sahne[id]) {
      await (this.yuk = this.yuk || (async () => {
        await Promise.all([new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/istanbul_veri.js?v=' + VERSION; s.onload = ok; s.onerror = () => no(new Error('veri inmedi')); document.head.appendChild(s); }), loadGLB('istanbul.glb').then(g => { GLB.istanbul = g; })]);
        await new Promise(r => setTimeout(r, 30));
        const T = istanbulTR(IPARK); PISTLER.ipark = { TR: T, Haz: { fans: [], fanAngle: () => 0, fanHit: () => null, T: { z: 0, len: 0, cross: [] }, trainX: () => null, trainWarn: () => false, trainHit: () => null } }; this.sahne.ipark = istanbulSahne(IPARK, T);
      })().catch(e => { this.yuk = null; throw e; }));
    }
    if (this.want !== id) return false;
    this.id = id; usePist(id); for (const k in this.sahne) this.sahne[k].root.visible = k === id; City.cur = this.sahne[id]; const day = id === 'ipark', U = Gfx.U, s = U.uSun.value; U.uDay.value = day ? 1 : 0; if (day) U.uShL.value.set(-s.x / s.y * .7, -1, -s.z / s.y * .7); else U.uShL.value.set(.28, -1, .18);
    document.body.classList.toggle('ipark', day); Game.setTrack(); return true;
  },
};
