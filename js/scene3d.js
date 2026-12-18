'use strict';
// Anime tarzı gece şehri: boyalı gökyüzü, cel-shading, mürekkep çizgileri, neon ve parlama.
const P3 = (x, y, h) => new THREE.Vector3(x * S, (h || 0) * S, y * S);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const GLOW = canvasTex(128, 128, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});
// anime tarzı sert kenarlı duman topu
const PUFF = canvasTex(128, 128, (c, w) => {
  c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.44, 0, 7); c.fill();
  c.fillStyle = 'rgba(150,160,220,.55)'; c.beginPath(); c.arc(w * 0.56, w * 0.58, w * 0.36, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.46, w * 0.45, w * 0.35, 0, 7); c.fill();
  c.strokeStyle = 'rgba(20,14,50,.9)'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, w / 2, w * 0.44, 0, 7); c.stroke();
});
// dört köşeli kıvılcım yıldızı
const STAR = canvasTex(64, 64, (c, w) => {
  c.fillStyle = '#fff'; c.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? w * 0.09 : w * 0.48, a = i * Math.PI / 4; c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); }
  c.fill();
});
function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({ map: GLOW, color, transparent: true, opacity: opacity == null ? 1 : opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}
function groundGlow(color, r, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), glowMat(color, opacity));
  m.rotation.x = -Math.PI / 2;
  return m;
}
// cel-shading: üç kademeli ışık
const GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const toon = (color, o) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: GRAD }, o));
// HDR renk: parlama efektine girer
const neon = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k || 1.8) });
const INK = new THREE.MeshBasicMaterial({ color: 0x0b0820, side: THREE.BackSide });
// mürekkep çizgisi: aynı geometrinin biraz büyütülmüş, içi dışına çevrilmiş kopyası
function ink(mesh, t) {
  t = t == null ? 0.035 : t;
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const sz = g.boundingBox.getSize(new THREE.Vector3()), c = g.boundingBox.getCenter(new THREE.Vector3());
  const o = new THREE.Mesh(g, INK);
  o.scale.set(1 + 2 * t / Math.max(sz.x, 0.01), 1 + 2 * t / Math.max(sz.y, 0.01), 1 + 2 * t / Math.max(sz.z, 0.01));
  o.position.set(-c.x * (o.scale.x - 1), -c.y * (o.scale.y - 1), -c.z * (o.scale.z - 1));
  o.userData.ink = true;
  mesh.add(o);
  return mesh;
}
function neonTex(text, color, w, h, vertical) {
  return canvasTex(w || 512, h || 128, (c, W, H) => {
    c.fillStyle = 'rgba(14,8,36,.95)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = color; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.shadowColor = color;
    const font = px => `800 ${px}px "Russo One", "Yu Gothic", "Meiryo", "Hiragino Sans", "Noto Sans JP", "Arial Black", sans-serif`;
    if (vertical) {
      const ch = [...text], cell = (H - 40) / ch.length;
      c.font = font(Math.round(Math.min(W * 0.62, cell * 0.86)));
      ch.forEach((s, i) => { c.shadowBlur = 22; c.fillText(s, W / 2, 20 + cell * (i + 0.5)); c.shadowBlur = 8; c.fillText(s, W / 2, 20 + cell * (i + 0.5)); });
    } else {
      c.font = font(Math.round(H * 0.5));
      c.shadowBlur = 24; c.fillText(text, W / 2, H / 2 + 4); c.shadowBlur = 10; c.fillText(text, W / 2, H / 2 + 4);
    }
  });
}

// ---------- Çizim yükünü azaltan yardımcılar ----------
// Sabit parçaları tek geometride birleştirir: çizim çağrısı sayısı düşer.
// Düz renkli malzemeler (cel boya, neon, mürekkep) rengi köşelere yazılarak ortak tek malzemede toplanır;
// dokulu olanlar kendi malzemesiyle birleşir. userData.dyn işaretli (hareket eden ya da rengi değişen)
// dalların altındakilere ve yarı saydam malzemelere dokunmaz.
// cell verilirse parçalar bölgelere göre gruplanır, böylece kameranın görmediği bölge yine çizilmez.
const VCMAT = {};
function vcMat(sig) {
  if (!VCMAT[sig]) VCMAT[sig] = sig === 'T' ? new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD, vertexColors: true })
    : new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: +sig[1] });
  return VCMAT[sig];
}
function matSig(m) {
  if (m.map || m.transparent || m.opacity !== 1 || m.alphaTest || m.polygonOffset || !m.depthWrite || !m.depthTest || !m.fog || m.vertexColors || m.wireframe) return null;
  if (m.isMeshToonMaterial) return m.gradientMap === GRAD && m.side === THREE.FrontSide && m.emissive.getHex() === 0 && !m.emissiveMap && !m.normalMap ? 'T' : null;
  if (m.isMeshBasicMaterial) return !m.envMap && !m.lightMap && !m.aoMap ? 'B' + m.side : null;
  return null;
}
function fuseMeshes(root, o) {
  o = o || {};
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), cell = o.cell || 0, maxVerts = o.maxVerts || 1e9;
  const skip = n => { for (let p = n; p && p !== root; p = p.parent) if (!p.visible || p.userData.dyn) return true; return false; };
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), M = new THREE.Matrix4();
  root.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m === root || m.userData.fused) return;
    const mat = m.material, g = m.geometry;
    if (Array.isArray(mat) || (mat.transparent && mat.blending !== THREE.AdditiveBlending)) return;
    if (!g.attributes.position || !g.attributes.normal || (mat.map && !g.attributes.uv) || g.attributes.position.count > maxVerts) return;
    if (m.children.some(c => !c.userData.ink) || skip(m)) return;
    const sig = matSig(mat);
    let key = (sig || mat.uuid) + '|' + m.renderOrder;
    if (cell) { v.setFromMatrixPosition(m.matrixWorld); key += '|' + Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell); }
    let grp = groups.get(key); if (!grp) groups.set(key, grp = { sig, list: [] });
    grp.list.push(m);
  });
  let made = 0;
  for (const { sig, list } of groups.values()) {
    // tek parça: dokunma (çizgisi ayrı gruba düşse de yerinde kalan anasına bağlı kalamaz, o yüzden çizgiler hep taşınır)
    if (list.length < 2 && !list[0].userData.ink) continue;
    let nv = 0, ni = 0;
    for (const m of list) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const uvOn = !sig && !!list[0].material.map;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = uvOn ? new Float32Array(nv * 2) : null, col = sig ? new Float32Array(nv * 3) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const m of list) {
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, i0 = io, c = m.material.color;
      M.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(M);
      for (let i = 0; i < n; i++) {
        const k = (vo + i) * 3;
        v.fromBufferAttribute(P, i).applyMatrix4(M); pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[k] = v.x; nor[k + 1] = v.y; nor[k + 2] = v.z;
        if (col) { col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
        if (uv) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo; else for (let i = 0; i < n; i++) idx[io++] = vo + i;
      if (M.determinant() < 0) for (let i = i0; i + 2 < io; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }   // aynalanmış parça: yüz yönünü düzelt
      vo += n;
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) G.setAttribute('color', new THREE.BufferAttribute(col, 3));
    G.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(G, sig ? vcMat(sig) : list[0].material);
    mesh.renderOrder = list[0].renderOrder; mesh.userData.fused = true; if (list[0].userData.ink) mesh.userData.ink = true;
    root.add(mesh); made++;
    for (const m of list) if (m.parent) m.parent.remove(m);
  }
  return made;
}
// Çoğaltılmış süsleri (ağaç, fener, direk...) bölgelere ayırır: kameranın bakmadığı bölgeler hiç çizilmez.
function chunkify(mesh, cell) {
  const buckets = new Map(), m = new THREE.Matrix4(), p = new THREE.Vector3(), col = new THREE.Color(), parts = [];
  mesh.updateMatrixWorld(true);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
    const key = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell);
    let ids = buckets.get(key); if (!ids) buckets.set(key, ids = []);
    ids.push(i);
  }
  if (buckets.size < 2) return [mesh];
  for (const ids of buckets.values()) {
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, ids.length);
    ids.forEach((id, j) => { mesh.getMatrixAt(id, m); part.setMatrixAt(j, m); if (mesh.instanceColor) { mesh.getColorAt(id, col); part.setColorAt(j, col); } });
    part.position.copy(mesh.position); part.quaternion.copy(mesh.quaternion); part.scale.copy(mesh.scale);
    part.renderOrder = mesh.renderOrder; Object.assign(part.userData, mesh.userData);
    part.instanceMatrix.needsUpdate = true; if (part.instanceColor) part.instanceColor.needsUpdate = true;
    part.computeBoundingSphere();
    mesh.parent.add(part); parts.push(part);
  }
  mesh.parent.remove(mesh);
  return parts;
}

const City = (() => {
  const canvas = document.getElementById('game');
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
  // Kalite: 'auto' kare süresini ölçer, oyun takılıyorsa kademeyi kendiliğinden düşürür.
  // Kademe 0 en güzel (parlama, keskin), 4 en hızlı (parlama yok, düşük çözünürlük, az parça).
  const LEVEL_OF = { high: 0, low: 2, min: 4 }, MODES = ['auto', 'high', 'low', 'min'];
  let quality = 'auto', level = IS_TOUCH ? 2 : 0, levelDirty = true;
  try {
    const q = localStorage.getItem('carst3d-gfx2'); if (MODES.includes(q)) quality = q;
    // otomatikte her açılışta bir kademe yukarıdan dene: geçici bir yavaşlık kalıcı olmasın
    if (quality === 'auto') level = Math.max(level, Math.min(4, (+localStorage.getItem('carst3d-auto') || 0) - 1)); else level = LEVEL_OF[quality];
  } catch (e) {}
  // kenar yumuşatma en baştan seçilir: en hızlı kademelerde kapalı açılır
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: level < 3, powerPreference: 'high-performance' });
  // Tarayıcının kullandığı ekran kartı: yazılımla çiziyorsa ya da zayıf bir tümleşik kartsa baştan sade başla
  const gpuName = (() => { try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (x) { return ''; } })();
  const softwareGpu = /swiftshader|basic render|llvmpipe|software/i.test(gpuName);
  if (quality === 'auto') {
    if (softwareGpu) level = 4;
    else if (/Intel.*(HD|UHD) Graphics|Mali|Adreno|PowerVR/i.test(gpuName)) level = Math.max(level, 2);
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const FOG = 0x3a2a78;
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.Fog(FOG, 50, 210);
  const camera = new THREE.PerspectiveCamera(66, 1, 0.1, 700);

  // ---------- Parlama (bloom) ----------
  let composer = null;
  function buildComposer() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new PP.EffectComposer(renderer, rt);
    composer.addPass(new PP.RenderPass(scene, camera));
    composer.addPass(new PP.UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 1.0));
    composer.addPass(new PP.OutputPass());
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = window.devicePixelRatio || 1, pr = [Math.min(dpr, 1.5), Math.min(dpr, 1), Math.min(dpr, 1), 0.75, 0.6][level];
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (level <= 1) {
      if (!composer && !noBloom) { try { buildComposer(); } catch (e) { composer = null; noBloom = true; } }
      if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
    }
  }
  let noBloom = false, onLevel = null;
  function setLevel(l) {
    level = Math.max(0, Math.min(4, l)); levelDirty = true; skip = 40; fAcc = fN = fBad = 0;
    resize();
    if (onLevel) onLevel();
  }
  function setQuality(q) {
    quality = MODES.includes(q) ? q : 'auto';
    base = null; locked = false;
    try { localStorage.setItem('carst3d-gfx2', quality); } catch (e) {}
    setLevel(quality === 'auto' ? Math.min(level, IS_TOUCH ? 2 : 0) : LEVEL_OF[quality]);
  }
  // Kare süresi ölçümü: ~3 saniyelik iki ölçüm üst üste kötüyse kademe kademe düş, işe yarayan kademede kal.
  // Hiçbir kademe kare hızını düzeltmediyse (tarayıcı kareyi sabitlemiş ya da sorun görüntüde değil) baştaki kademeye dön ve bırak.
  let fT = performance.now(), fAcc = 0, fN = 0, fBad = 0, skip = 120, base = null, locked = false;
  const saveAuto = () => { try { localStorage.setItem('carst3d-auto', level); } catch (e) {} };
  const nextDown = () => level === 0 && (window.devicePixelRatio || 1) <= 1 ? 2 : level + 1;    // 1. kademe yalnızca keskin ekranlarda fark eder
  function measure() {
    const now = performance.now(), d = now - fT; fT = now;
    if (quality !== 'auto' || locked || d > 400 || document.hidden) return;           // arka plandaki sekme ölçülmez
    if (skip > 0) { skip--; return; }
    fAcc += d; fN++;
    if (fN < 90) return;
    const avg = fAcc / fN; fAcc = fN = 0;
    if (base) {
      if (avg <= base.avg * 0.88) { base = null; saveAuto(); }
      else if (level >= 4) { locked = true; const l = base.level; base = null; setLevel(l); saveAuto(); return; }
      else { setLevel(nextDown()); return; }
    }
    if (level >= 4) return;
    if (avg <= 18.5) { fBad = 0; return; }                                       // hedef: en az 60 kare/sn
    if (++fBad < 2 && avg < 45) return;
    base = { level, avg }; setLevel(nextDown());
  }
  function render() {
    if (levelDirty && typeof Cars !== 'undefined' && typeof Fx !== 'undefined') {
      levelDirty = false;
      Cars.setLevel(level); Fx.setScale([1, 1, 0.8, 0.6, 0.45][level]);
      petals.visible = level < 4;
      for (const p of lodParts) p.visible = level < p.userData.lodHide;
    }
    measure();
    renderer.info.reset();                                   // sayaçlar kare başına tutulur (F3 göstergesi için)
    if (level <= 1 && composer) composer.render(); else renderer.render(scene, camera);
  }

  // ---------- Işık ----------
  scene.add(new THREE.HemisphereLight(0xa9b4ff, 0x6a3d8a, 2.3));
  const moonL = new THREE.DirectionalLight(0xd6dcff, 2.0); moonL.position.set(-60, 110, -90); scene.add(moonL);
  const rim = new THREE.DirectionalLight(0xff7ab0, 0.9); rim.position.set(80, 20, 60); scene.add(rim);

  // ---------- Gökyüzü ----------
  const CX = WORLD.w * S / 2, CZ = WORLD.h * S / 2;
  const skyTex = canvasTex(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h / 2);
    g.addColorStop(0, '#070a2e'); g.addColorStop(0.45, '#1c1766'); g.addColorStop(0.74, '#5a2a96'); g.addColorStop(0.9, '#c2468f'); g.addColorStop(0.97, '#ff8a6a'); g.addColorStop(1, '#ffd08a');
    c.fillStyle = g; c.fillRect(0, 0, w, h / 2);
    c.fillStyle = '#3a2a78'; c.fillRect(0, h / 2, w, h / 2);
    const R = rng(3);
    for (let i = 0; i < 900; i++) {
      const y = R() * h * 0.42, s = R() < 0.06 ? 3 : R() < 0.3 ? 2 : 1;
      c.fillStyle = `rgba(${R() < 0.2 ? '255,200,230' : '255,255,255'},${0.35 + R() * 0.65})`;
      c.fillRect(R() * w, y, s, s);
      if (s === 3) { const x = R() * w; c.fillRect(x - 4, y + 1, 11, 1); c.fillRect(x + 1, y - 4, 1, 11); }
    }
    // samanyolu
    c.save(); c.translate(w * 0.62, h * 0.16); c.rotate(-0.5);
    const mg = c.createLinearGradient(0, -70, 0, 70); mg.addColorStop(0, 'rgba(150,130,255,0)'); mg.addColorStop(0.5, 'rgba(180,150,255,.22)'); mg.addColorStop(1, 'rgba(150,130,255,0)');
    c.fillStyle = mg; c.fillRect(-520, -70, 1040, 140); c.restore();
    // anime bulutları: mor gövde, alttan pembe ışık
    for (let k = 0; k < 16; k++) {
      const cx = R() * w, cy = h * (0.3 + R() * 0.16), len = 120 + R() * 260, th = 12 + R() * 20;
      for (let j = 0; j < 9; j++) {
        const px = cx + (j / 8 - 0.5) * len, r = th * (0.6 + R() * 0.8) * (1 - Math.abs(j / 8 - 0.5) * 1.2);
        c.fillStyle = '#ff8fb8'; c.beginPath(); c.ellipse(px, cy + 5, r * 2.2, r * 0.8, 0, 0, 7); c.fill();
        c.fillStyle = '#4a2f8f'; c.beginPath(); c.ellipse(px, cy, r * 2.2, r * 0.8, 0, 0, 7); c.fill();
        c.fillStyle = '#3a2580'; c.beginPath(); c.ellipse(px - 6, cy - r * 0.3, r * 1.7, r * 0.55, 0, 0, 7); c.fill();
      }
    }
  });
  const skyGeo = new THREE.SphereGeometry(450, 48, 24);
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: skyTex }));
  sky.position.set(CX, 0, CZ); sky.renderOrder = -3; scene.add(sky);
  // ıslak asfalttaki yansıma için gökyüzünden ortam haritası
  try {
    const es = new THREE.Scene(); es.add(new THREE.Mesh(skyGeo, sky.material));
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(es).texture; pm.dispose();
  } catch (e) {}
  // uzak şehir ve dağ silueti
  const ringTex = canvasTex(4096, 256, (c, w, h) => {
    const R = rng(14);
    c.fillStyle = '#5a3f9c'; c.beginPath(); c.moveTo(w * 0.5, h); c.lineTo(w * 0.585, h * 0.22); c.quadraticCurveTo(w * 0.6, h * 0.12, w * 0.615, h * 0.22); c.lineTo(w * 0.7, h); c.fill();
    c.fillStyle = '#e6dcff'; c.beginPath(); c.moveTo(w * 0.576, h * 0.3); c.lineTo(w * 0.585, h * 0.22); c.quadraticCurveTo(w * 0.6, h * 0.12, w * 0.615, h * 0.22); c.lineTo(w * 0.624, h * 0.3); c.lineTo(w * 0.612, h * 0.26); c.lineTo(w * 0.6, h * 0.32); c.lineTo(w * 0.588, h * 0.26); c.fill();
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = layer ? '#1d1450' : '#33227a';
      for (let x = 0; x < w;) {
        const bw = 18 + R() * 50, bh = h * (layer ? 0.18 + R() * 0.3 : 0.3 + R() * 0.4);
        c.fillRect(x, h - bh, bw, bh);
        if (R() < 0.25) c.fillRect(x + bw / 2 - 1, h - bh - 14, 2, 14);
        if (layer) for (let wy = h - bh + 5; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (R() < 0.3) { c.fillStyle = R() < 0.7 ? '#ffd98a' : '#8fe8ff'; c.fillRect(wx, wy, 3, 4); c.fillStyle = '#1d1450'; }
        x += bw + (R() < 0.2 ? 8 : 0);
      }
    }
  });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(400, 400, 80, 64, 1, true), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  ring.position.set(CX, 38, CZ); ring.renderOrder = -2; scene.add(ring);
  // dev anime ayı
  const moonTex = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.46, 0, 7); c.fill();
    c.fillStyle = 'rgba(214,196,255,.55)';
    [[0.38, 0.4, 0.1], [0.62, 0.56, 0.14], [0.52, 0.3, 0.06], [0.36, 0.66, 0.07], [0.7, 0.34, 0.05]].forEach(([x, y, r]) => { c.beginPath(); c.arc(w * x, w * y, w * r, 0, 7); c.fill(); });
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color(0xffffff).multiplyScalar(1.25), fog: false, depthWrite: false }));
  moon.scale.set(70, 70, 1); moon.position.set(CX - 190, 170, CZ - 300); moon.renderOrder = -2; scene.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xbfb0ff, fog: false, depthWrite: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending }));
  halo.scale.set(210, 210, 1); halo.position.copy(moon.position); halo.renderOrder = -2; scene.add(halo);
  // kayan yıldız
  const shoot = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.7), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }),
    color: new THREE.Color(0xffffff).multiplyScalar(2), transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  shoot.visible = false; shoot.renderOrder = -1; scene.add(shoot);

  // ---------- Zemin ----------
  const groundTex = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#2b2d5c'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#3a3d75'; c.lineWidth = 3;
    for (let i = 0; i <= w; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
    const R = rng(9); for (let i = 0; i < 500; i++) { c.fillStyle = R() < 0.5 ? 'rgba(10,8,40,.25)' : 'rgba(255,255,255,.05)'; c.fillRect(R() * w, R() * w, 3, 3); }
  }, true);
  groundTex.repeat.set(160, 160);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(CX, -0.02, CZ); scene.add(ground);

  // ---------- Yol: kerbler, çizgiler, su birikintileri ----------
  const n = TR.n, RV = 16;
  const roadTex = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = '#3a3e6b'; c.fillRect(0, 0, w, h);
    const R = rng(5);
    for (let i = 0; i < 5000; i++) { c.fillStyle = R() < 0.5 ? 'rgba(10,8,40,.22)' : 'rgba(255,255,255,.05)'; c.fillRect(R() * w, R() * h, 2, 2); }
    const rg = c.createLinearGradient(0, 0, w, 0); rg.addColorStop(0.2, 'rgba(12,10,40,0)'); rg.addColorStop(0.5, 'rgba(12,10,40,.3)'); rg.addColorStop(0.8, 'rgba(12,10,40,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (const x of [0, w - 22]) { c.fillStyle = (y / 64) % 2 ? '#f4f4ff' : '#ff3d6a'; c.fillRect(x, y, 22, 64); c.strokeStyle = '#0b0820'; c.lineWidth = 2; c.strokeRect(x, y, 22, 64); }
    c.fillStyle = '#f4f4ff'; c.fillRect(24, 0, 5, h); c.fillRect(w - 29, 0, 5, h);
    c.fillStyle = '#ffe156'; for (let y = 0; y < h; y += 256) c.fillRect(w / 2 - 3, y, 6, 128);
  }, true);
  const roadRough = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = '#787878'; c.fillRect(0, 0, w, h);
    const R = rng(31);
    for (let i = 0; i < 9; i++) {
      const x = 40 + R() * (w - 80), y = R() * h, rx = 20 + R() * 40, ry = 30 + R() * 90;
      const g = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); g.addColorStop(0, '#0c0c0c'); g.addColorStop(0.7, '#101010'); g.addColorStop(1, 'rgba(120,120,120,0)');
      c.save(); c.translate(x, y); c.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); c.translate(-x, -y); c.fillStyle = g; c.fillRect(x - 150, y - 150, 300, 300); c.restore();
    }
  }, true);
  roadRough.colorSpace = THREE.NoColorSpace;
  function ribbon(offA, offB, hgt, vScale) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const j = i % n, [nx, ny] = TR.nrm(j);
      pos.push((TR.x[j] + nx * offA) * S, hgt * S, (TR.y[j] + ny * offA) * S, (TR.x[j] + nx * offB) * S, hgt * S, (TR.y[j] + ny * offB) * S);
      const v = i * TR.step * S / vScale;
      uv.push(0, v, 1, v);
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  scene.add(new THREE.Mesh(ribbon(HW, -HW, 0.4, RV), new THREE.MeshStandardMaterial({ map: roadTex, roughnessMap: roadRough, roughness: 1, metalness: 0, envMapIntensity: 1.5 })));

  // ---------- Lastik bariyerler ----------
  // süsler pervanelere ve pistin başka bir kolunun içine denk gelmesin
  const nearFan = (x, y, m) => World.fans.some(f => Math.hypot(f.x - x, f.y - y) < f.hub + m);
  const fanIdx = (i, m) => World.fans.some(f => Math.abs(wrapIdx(((i % n) + n) % n - f.i)) < m);
  const clear = (x, y, m) => TR.nearest(x, y).d >= HW + m;
  const tireTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#0b0820'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2c2954'; c.fillRect(0, 0, w, 7);
    for (let col = 0; col < 2; col++) for (let row = 0; row < 2; row++) {
      const x = col * 64 + 3, y = 8 + row * 60;
      c.fillStyle = '#1d1b3a'; c.beginPath(); c.roundRect(x, y, 58, 56, 16); c.fill();
      c.fillStyle = (col + row) % 2 ? '#ff3d6a' : '#f4f4ff'; c.beginPath(); c.roundRect(x + 5, y + 10, 48, 36, 12); c.fill();
      c.fillStyle = 'rgba(11,8,32,.35)'; c.fillRect(x + 8, y + 31, 42, 12);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 12, y + 14, 26, 4);
    }
  }, true);
  const tireMat = toon(0xffffff, { map: tireTex, side: THREE.DoubleSide });
  function wall(side) {
    const a = HW + 4, b = HW + 17, H = 15, pos = [], uv = [], idx = [];
    let vi = 0;
    for (let i = 0; i < n; i++) {
      const q = [];
      for (const j of [i, (i + 1) % n]) { const [nx, ny] = TR.nrm(j); q.push([TR.x[j] + nx * side * a, TR.y[j] + ny * side * a], [TR.x[j] + nx * side * b, TR.y[j] + ny * side * b]); }
      const u1 = i * TR.step * S / 1.3, u2 = (i + 1) * TR.step * S / 1.3;
      const quads = [
        [[q[0], 0, u1, 0], [q[2], 0, u2, 0], [q[0], H, u1, 0.94], [q[2], H, u2, 0.94]],
        [[q[0], H, u1, 0.96], [q[2], H, u2, 0.96], [q[1], H, u1, 1], [q[3], H, u2, 1]],
        [[q[1], H, u1, 0.94], [q[3], H, u2, 0.94], [q[1], 0, u1, 0], [q[3], 0, u2, 0]],
      ];
      for (const qd of quads) {
        for (const [p, hh, uu, vv] of qd) { pos.push(p[0] * S, hh * S, p[1] * S); uv.push(uu, vv); }
        idx.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3); vi += 4;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, tireMat);
  }
  scene.add(wall(1), wall(-1));

  // ---------- Başlangıç: dama çizgisi, ızgara, ışıklı tak ----------
  const flashers = [];
  const checker = canvasTex(64, 512, (c, w, h) => { for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { c.fillStyle = ((x + y) / 32) % 2 ? '#0b0820' : '#fff'; c.fillRect(x, y, 32, 32); } });
  const startLine = new THREE.Mesh(new THREE.PlaneGeometry(1.25, (HW - 12) * 2 * S), new THREE.MeshBasicMaterial({ map: checker }));
  startLine.rotation.x = -Math.PI / 2; startLine.rotation.z = -TR.ang[0];
  startLine.position.copy(P3(TR.x[0], TR.y[0], 0.7)); scene.add(startLine);
  const slotMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ff });
  for (let s = 0; s < 8; s++) {
    const row = Math.floor(s / 2), col = s % 2, i = (n - Math.round((60 + row * 75 - 28) / TR.step)) % n, [nx, ny] = TR.nrm(i), off = (col ? 1 : -1) * 42;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.9), slotMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = -TR.ang[i]; m.position.copy(P3(TR.x[i] + nx * off, TR.y[i] + ny * off, 0.7)); scene.add(m);
  }
  const startLights = [];
  {
    const g = new THREE.Group(), pm = toon(0x3a3566), w = (HW + 24) * S;
    for (const sd of [-1, 1]) { const p = ink(new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.4, 0.5), pm), 0.05); p.position.set(0, 3.7, sd * w); g.add(p); }
    const beam = ink(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, w * 2 + 0.5), pm), 0.05); beam.position.y = 7.6; g.add(beam);
    const signM = new THREE.MeshBasicMaterial({ map: neonTex('CARST', '#ff2e88', 1024, 128), color: new THREE.Color(0xffffff).multiplyScalar(1.5) });
    for (const sd of [-1, 1]) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, 1.45), signM); sign.position.set(sd * 0.37, 7.6, 0); sign.rotation.y = sd * Math.PI / 2; g.add(sign); }
    // yarış ışıkları (tak'ın arka yüzünde, sürücülere bakar)
    const off = new THREE.MeshBasicMaterial({ color: 0x24183a });
    for (let k = 0; k < 4; k++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), off.clone()); l.position.set(-0.6, 6.2, (k - 1.5) * 1.2); l.userData.dyn = true; g.add(l); startLights.push(l);
    }
    const lb = ink(new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 5.4), toon(0x15102e)), 0.04); lb.position.set(-0.42, 6.2, 0); g.add(lb);
    g.position.copy(P3(TR.x[26], TR.y[26])); g.rotation.y = -TR.ang[26];
    scene.add(g);
  }
  // k: 0 sönük, 1..3 kırmızılar yanar, 4 yeşil
  function setStartLights(k) {
    startLights.forEach((l, i) => {
      const c = k === 4 ? 0x2bff88 : (k > 0 && i < k + (k === 3 ? 1 : 0)) ? 0xff2030 : 0x24183a;
      l.material.color.set(c); if (c !== 0x24183a) l.material.color.multiplyScalar(2.2);
    });
  }

  // ---------- Elektrik direkleri, sokak lambaları ve teller ----------
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v4 = new THREE.Vector3();
  {
    const idxs = [];
    for (let i = 12; i < n - 10; i += 34) { const [nx, ny] = TR.nrm(i), px = TR.x[i] - nx * (HW + 34), py = TR.y[i] - ny * (HW + 34); if (clear(px, py, 26) && !nearFan(px, py, 80)) idxs.push(i); }
    const N = idxs.length, PH = 8.2;
    const poleG = new THREE.BoxGeometry(0.26, PH, 0.26); poleG.translate(0, PH / 2, 0);
    const poles = new THREE.InstancedMesh(poleG, toon(0x4a3a5c), N);
    const barG = new THREE.BoxGeometry(0.16, 0.16, 2.2), bars = new THREE.InstancedMesh(barG, toon(0x4a3a5c), N);
    const armG = new THREE.BoxGeometry(2.6, 0.12, 0.12), arms = new THREE.InstancedMesh(armG, toon(0x4a3a5c), N);
    const headG = new THREE.BoxGeometry(0.9, 0.2, 0.42), heads = new THREE.InstancedMesh(headG, neon(0xffe2b0, 2.2), N);
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), glowMat(0xffc27a, 0.42), N);
    const wires = [], tops = [];
    idxs.forEach((i, k) => {
      const [nx, ny] = TR.nrm(i), sd = -1, ox = nx * sd, oy = ny * sd;
      const px = TR.x[i] + ox * (HW + 34), py = TR.y[i] + oy * (HW + 34), yaw = -Math.atan2(oy, ox);
      m4.makeTranslation(px * S, 0, py * S); poles.setMatrixAt(k, m4);
      e4.set(0, yaw, 0); q4.setFromEuler(e4);
      m4.compose(v4.set(px * S, PH - 0.5, py * S), q4, one); bars.setMatrixAt(k, m4);
      m4.compose(v4.set((px - ox * 26) * S, 6.2, (py - oy * 26) * S), q4, one); arms.setMatrixAt(k, m4);
      m4.compose(v4.set((px - ox * 50) * S, 6.1, (py - oy * 50) * S), q4, one); heads.setMatrixAt(k, m4);
      m4.makeTranslation((px - ox * 70) * S, 0.06, (py - oy * 70) * S); pools.setMatrixAt(k, m4);
      const tx = -oy, ty = ox;
      tops.push([[px + tx * 20, py + ty * 20], [px - tx * 20, py - ty * 20], i]);
    });
    for (let k = 0; k < N; k++) {
      const a = tops[k], b = tops[(k + 1) % N];
      if (Math.abs(wrapIdx(b[2] - a[2])) > 40) continue;
      for (let wv = 0; wv < 2; wv++) {
        // uçları çaprazlamamak için yakın olanı eşle
        const p = a[wv], q = Math.hypot(b[0][0] - p[0], b[0][1] - p[1]) < Math.hypot(b[1][0] - p[0], b[1][1] - p[1]) ? b[0] : b[1];
        for (let sI = 0; sI < 8; sI++) {
          const t1 = sI / 8, t2 = (sI + 1) / 8, sag = t => (PH - 0.45) - 1.0 * (1 - (2 * t - 1) ** 2);
          wires.push((p[0] + (q[0] - p[0]) * t1) * S, sag(t1), (p[1] + (q[1] - p[1]) * t1) * S, (p[0] + (q[0] - p[0]) * t2) * S, sag(t2), (p[1] + (q[1] - p[1]) * t2) * S);
        }
      }
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    scene.add(poles, bars, arms, heads, pools, new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x0b0820 })));
  }

  // ---------- Binalar ----------
  const lit = [];
  const winDraw = emissive => (c, w, h) => {
    c.fillStyle = emissive ? '#000' : '#c9cdf2'; c.fillRect(0, 0, w, h);
    const R = rng(11), cols = ['#ffdf9a', '#ffdf9a', '#ffefc8', '#8fe8ff', '#ff9fd6', '#ffdf9a'];
    for (let y = 8; y < h - 8; y += 32) for (let x = 8; x < w - 8; x += 32) {
      const on = R() < 0.36, col = cols[(R() * cols.length) | 0], curtain = R() < 0.3;
      if (!emissive) { c.fillStyle = '#0b0820'; c.fillRect(x + 2, y + 4, 22, 24); }
      c.fillStyle = on ? col : (emissive ? '#000' : '#252a5c'); c.fillRect(x + 4, y + 6, 18, 20);
      if (on && curtain) { c.fillStyle = emissive ? 'rgba(0,0,0,.5)' : 'rgba(60,40,90,.5)'; c.fillRect(x + 4, y + 6, 7, 20); }
      if (!emissive) { c.fillStyle = '#0b0820'; c.fillRect(x + 12, y + 6, 2, 20); }
    }
    c.fillStyle = emissive ? '#000' : '#c9cdf2'; c.fillRect(0, 0, 6, 6);
  };
  const winTex = canvasTex(256, 256, winDraw(false), true), winEmi = canvasTex(256, 256, winDraw(true), true);
  const roofs = [];
  {
    const R = rng(21), pos = [], uv = [], nor = [], col = [], idx = [];
    const PAL = [0x4a4fa0, 0x5c4aa6, 0x3d5c9e, 0x6c4a92, 0x44529c, 0x3a4488, 0x7a4f8f].map(h => new THREE.Color(h));
    let vi = 0;
    for (let gx = -900; gx < WORLD.w + 900; gx += 270) for (let gy = -900; gy < WORLD.h + 900; gy += 270) {
      const x = gx + R() * 70, y = gy + R() * 70, w = 140 + R() * 110, d = 140 + R() * 110;
      const nr = TR.nearest(x, y);
      if (nr.d < HW + 75 + Math.max(w, d) * 0.72) continue;
      const outer = x < 0 || y < 0 || x > WORLD.w || y > WORLD.h;
      const h = (outer ? 300 : 150) + R() * (outer ? 700 : 380), c0 = PAL[(R() * PAL.length) | 0];
      const X0 = (x - w / 2) * S, X1 = (x + w / 2) * S, Z0 = (y - d / 2) * S, Z1 = (y + d / 2) * S, Y1 = h * S;
      const faces = [
        [[X1, 0, Z0], [X1, 0, Z1], [X1, Y1, Z0], [X1, Y1, Z1], [1, 0, 0], d, 0.8],
        [[X0, 0, Z1], [X0, 0, Z0], [X0, Y1, Z1], [X0, Y1, Z0], [-1, 0, 0], d, 1],
        [[X1, 0, Z1], [X0, 0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], [0, 0, 1], w, 0.9],
        [[X0, 0, Z0], [X1, 0, Z0], [X0, Y1, Z0], [X1, Y1, Z0], [0, 0, -1], w, 1.05],
        [[X0, Y1, Z0], [X1, Y1, Z0], [X0, Y1, Z1], [X1, Y1, Z1], [0, 1, 0], 0, 0.55],
      ];
      const uo = Math.floor(R() * 8) / 8, vo = Math.floor(R() * 8) / 8;
      for (const [a, b, c2, d2, nn, fw, sh] of faces) {
        pos.push(...a, ...b, ...c2, ...d2);
        for (let k = 0; k < 4; k++) { nor.push(...nn); col.push(c0.r * sh, c0.g * sh, c0.b * sh); }
        if (fw) { const u = Math.round(fw / 160 * 8) / 8, v = Math.round(h / 160 * 8) / 8; uv.push(uo, vo, uo + u, vo, uo, vo + v, uo + u, vo + v); }
        else uv.push(0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005);
        idx.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3); vi += 4;
      }
      roofs.push({ x, y, h, w, d, near: nr.d });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: winTex, vertexColors: true, side: THREE.DoubleSide })));
    // pencerelerin ışığı ayrı bir katman: sadece yanan pencereler parlar
    const glowWin = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: winEmi, color: new THREE.Color(0xffffff).multiplyScalar(1.5), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
    scene.add(glowWin);
    // çatı: su deposu, anten, kırmızı uyarı ışığı
    const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 10), toon(0x6a5a9a), roofs.length);
    const ants = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 6, 0.12), toon(0x2a2050), roofs.length);
    const pts = [];
    roofs.forEach((r, k) => {
      m4.makeTranslation((r.x + r.w * 0.2) * S, r.h * S + 1.1, (r.y - r.d * 0.15) * S); tanks.setMatrixAt(k, m4);
      m4.makeTranslation((r.x - r.w * 0.25) * S, r.h * S + 3, (r.y + r.d * 0.2) * S); ants.setMatrixAt(k, m4);
      pts.push((r.x - r.w * 0.25) * S, r.h * S + 6.2, (r.y + r.d * 0.2) * S);
    });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const beacons = new THREE.Points(pg, new THREE.PointsMaterial({ map: GLOW, color: new THREE.Color(0xff2040).multiplyScalar(2.5), size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(tanks, ants, beacons);
    flashers.push(t => { beacons.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2)); });
  }

  // ---------- Neon tabelalar (yatay Türkçe, dikey Japonca) ----------
  const SIGNS = [['KEBAP 24', '#ffb000'], ['ラーメン', '#ff2e88', 1], ['OTO TAMİR', '#00e5ff'], ['ドリフト', '#2bff88', 1], ['GECE KULÜBÜ', '#ff2e88'], ['ケバブ', '#ffb000', 1], ['PİDE', '#ffb000'], ['カート', '#00e5ff', 1], ['OTOPARK', '#b14cff'], ['夜市', '#ff4d4d', 1], ['ÇİĞ KÖFTE', '#2bff88'], ['ゲーム', '#b14cff', 1], ['BİLARDO', '#00e5ff'], ['GARAJ', '#ff4d4d']];
  SIGNS.forEach(([text, col, vert], k) => {
    const i = Math.floor((k + 0.35) / SIGNS.length * n);
    if (i < 30) return;
    const [nx, ny] = TR.nrm(i), ok = d => clear(TR.x[i] + nx * d * (HW + 58), TR.y[i] + ny * d * (HW + 58), 50) && !nearFan(TR.x[i] + nx * d * (HW + 58), TR.y[i] + ny * d * (HW + 58), 120);
    const sd = ok(1) ? 1 : ok(-1) ? -1 : 0;
    if (!sd) return;
    const px = TR.x[i] + nx * sd * (HW + 58), py = TR.y[i] + ny * sd * (HW + 58);
    const g = new THREE.Group(), hdr = new THREE.Color(0xffffff).multiplyScalar(1.45), pm = toon(0x3a3566);
    if (vert) {
      const hh = [...text].length * 1.35 + 0.5;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, hh), new THREE.MeshBasicMaterial({ map: neonTex(text, col, 128, Math.round(hh / 1.7 * 128), true), color: hdr, side: THREE.DoubleSide }));
      board.position.y = 2.6 + hh / 2; g.add(board);
      const p = ink(new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6 + hh, 0.22), pm), 0.04); p.position.set(-1.0, (2.6 + hh) / 2, 0); g.add(p);
    } else {
      const wd = Math.max(5, text.length * 0.9);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(wd, 2), new THREE.MeshBasicMaterial({ map: neonTex(text, col, 128 * Math.ceil(wd), 128), color: hdr, side: THREE.DoubleSide }));
      board.position.y = 5.4; g.add(board);
      for (const o of [-wd / 3, wd / 3]) { const p = ink(new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.5, 0.2), pm), 0.04); p.position.set(o, 2.25, 0); g.add(p); }
    }
    g.position.set(px * S, 0, py * S);
    g.rotation.y = Math.atan2(-nx * sd, -ny * sd) + (vert ? 0.5 : 0);
    scene.add(g);
    const pool = groundGlow(col, 7, 0.3);
    pool.position.copy(P3(TR.x[i] + nx * sd * (HW - 35), TR.y[i] + ny * sd * (HW - 35), 1.2)); scene.add(pool);
  });

  // ---------- Sakura ağaçları ve uçuşan yapraklar ----------
  {
    const R = rng(77), trees = [];
    for (let i = 6; i < n; i += 13) for (const sd of [1, -1]) {
      if (R() < 0.25) continue;
      const [nx, ny] = TR.nrm(i), off = HW + 52 + R() * 22;
      const x = TR.x[i] + nx * sd * off, y = TR.y[i] + ny * sd * off;
      if (TR.nearest(x, y).d < HW + 46 || nearFan(x, y, 150)) continue;
      if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 70)) continue;
      trees.push({ x, y, s: 0.8 + R() * 0.5, r: R() * 6 });
    }
    const N = trees.length, BL = [[0, 3.5, 0, 1.45], [1.0, 3.0, 0.3, 1.05], [-0.9, 3.1, -0.4, 1.0], [0.1, 3.2, 1.0, 0.95], [-0.2, 4.3, -0.2, 0.9]];
    const trunkG = new THREE.CylinderGeometry(0.14, 0.24, 2.6, 7); trunkG.translate(0, 1.3, 0);
    const trunks = new THREE.InstancedMesh(trunkG, toon(0x5c3550), N);
    const blobG = new THREE.IcosahedronGeometry(1, 1);
    const blobs = new THREE.InstancedMesh(blobG, toon(0xffffff), N * BL.length);
    const inks = new THREE.InstancedMesh(blobG, INK, N * BL.length);
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), glowMat(0xff8fc6, 0.2), N);
    const PINK = [0xffb3d6, 0xff9cc8, 0xffc9e2, 0xff8fbd].map(h => new THREE.Color(h));
    trees.forEach((t, k) => {
      e4.set(0, t.r, 0); q4.setFromEuler(e4);
      m4.compose(v4.set(t.x * S, 0, t.y * S), q4, new THREE.Vector3(t.s, t.s, t.s)); trunks.setMatrixAt(k, m4);
      m4.makeTranslation(t.x * S, 0.07, t.y * S); pools.setMatrixAt(k, m4);
      BL.forEach(([bx, by, bz, br], j) => {
        const c = Math.cos(t.r), s2 = Math.sin(t.r), wx = t.x * S + (bx * c + bz * s2) * t.s, wz = t.y * S + (-bx * s2 + bz * c) * t.s, rr = br * t.s;
        m4.compose(v4.set(wx, by * t.s, wz), q4, new THREE.Vector3(rr, rr * 0.85, rr)); blobs.setMatrixAt(k * BL.length + j, m4);
        blobs.setColorAt(k * BL.length + j, PINK[(k + j) % PINK.length]);
        m4.compose(v4.set(wx, by * t.s, wz), q4, new THREE.Vector3(rr + 0.07, rr * 0.85 + 0.07, rr + 0.07)); inks.setMatrixAt(k * BL.length + j, m4);
      });
    });
    inks.userData.lodHide = 3;                                // en hızlı kademelerde ağaçların mürekkep çizgisi çizilmez
    scene.add(trunks, inks, blobs, pools);
  }
  const PETALS = 240, petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.11), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb3d6).multiplyScalar(1.15), side: THREE.DoubleSide }), PETALS);
  petals.frustumCulled = false; scene.add(petals);
  const pet = []; { const R = rng(5); for (let i = 0; i < PETALS; i++) pet.push({ x: R() * 50, y: R() * 12, z: R() * 50, s: 0.7 + R() * 0.9, p: R() * 6.28, f: 0.6 + R() * 1.2 }); }
  const wrap = (v, m) => ((v % m) + m) % m;

  // ---------- Fener dizileri ----------
  {
    const idxs = [];
    for (let i = 44; i < n - 30; i += 52) if (!fanIdx(i, 16)) idxs.push(i);
    const K = 7, lan = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 8, 6), neon(0xff6a3a, 1.9), idxs.length * K);
    const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.86, 8), toon(0x2a1838), idxs.length * K);
    const poleG = new THREE.CylinderGeometry(0.09, 0.11, 5.9, 6); poleG.translate(0, 2.95, 0);
    const poles = new THREE.InstancedMesh(poleG, toon(0x4a3a5c), idxs.length * 2), wire = [];
    idxs.forEach((i, k) => {
      const [nx, ny] = TR.nrm(i), ax = TR.x[i] + nx * (HW + 23), ay = TR.y[i] + ny * (HW + 23), bx = TR.x[i] - nx * (HW + 23), by = TR.y[i] - ny * (HW + 23);
      m4.makeTranslation(ax * S, 0, ay * S); poles.setMatrixAt(k * 2, m4);
      m4.makeTranslation(bx * S, 0, by * S); poles.setMatrixAt(k * 2 + 1, m4);
      const pt = t => [(ax + (bx - ax) * t) * S, 5.8 - 1.2 * (1 - (2 * t - 1) ** 2), (ay + (by - ay) * t) * S];
      for (let s = 0; s < 12; s++) wire.push(...pt(s / 12), ...pt((s + 1) / 12));
      for (let j = 0; j < K; j++) {
        const [x, y, z] = pt((j + 0.5) / K);
        m4.compose(v4.set(x, y - 0.42, z), q4.identity(), new THREE.Vector3(1, 1.12, 1)); lan.setMatrixAt(k * K + j, m4);
        m4.makeTranslation(x, y - 0.42, z); caps.setMatrixAt(k * K + j, m4);
      }
      const pool = groundGlow(0xff7a4a, 8, 0.24); pool.position.copy(P3(TR.x[i], TR.y[i], 1.2)); scene.add(pool);
    });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    scene.add(caps, lan, poles, new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x0b0820 })));
  }

  // ---------- Otomatlar ----------
  {
    const front = canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = '#eef6ff'; c.fillRect(0, 0, w, h);
      const cols = ['#ff3d6a', '#ffe156', '#2bff88', '#00e5ff', '#b14cff', '#ff9f1c'];
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { c.fillStyle = cols[(r * 3 + k) % cols.length]; c.fillRect(12 + k * 27, 16 + r * 38, 20, 28); c.strokeStyle = '#0b0820'; c.lineWidth = 2; c.strokeRect(12 + k * 27, 16 + r * 38, 20, 28); }
      c.fillStyle = '#0b0820'; c.fillRect(12, 176, 104, 6); c.fillRect(30, 200, 68, 36);
      c.strokeStyle = '#0b0820'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    });
    const bodies = [0xff3d6a, 0x3d6aff, 0xf4f4ff];
    for (let k = 0; k < 9; k++) {
      const i = Math.floor((k + 0.7) / 9 * n);
      const [nx, ny] = TR.nrm(i), g = new THREE.Group();
      if (!clear(TR.x[i] + nx * (HW + 30), TR.y[i] + ny * (HW + 30), 24) || nearFan(TR.x[i] + nx * (HW + 30), TR.y[i] + ny * (HW + 30), 90)) continue;
      const body = ink(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.9, 1.0), toon(bodies[k % 3])), 0.045); body.position.y = 0.95; g.add(body);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.7), new THREE.MeshBasicMaterial({ map: front, color: new THREE.Color(0xffffff).multiplyScalar(1.25) }));
      f.position.set(0.41, 0.98, 0); f.rotation.y = Math.PI / 2; g.add(f);
      const pool = groundGlow(0xbfe8ff, 3.2, 0.4); pool.position.set(2.2, 0.07, 0); g.add(pool);
      g.position.copy(P3(TR.x[i] + nx * (HW + 30), TR.y[i] + ny * (HW + 30)));
      g.rotation.y = -Math.atan2(-ny, -nx);
      scene.add(g);
    }
  }

  // ---------- Dönen pervaneler ----------
  const hazard = canvasTex(256, 64, (c, w, h) => { for (let x = -h; x < w; x += 64) { c.fillStyle = '#ffe156'; c.fillRect(0, 0, w, h); } c.fillStyle = '#0b0820'; for (let x = -h; x < w + h; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 32 + h, 0); c.lineTo(x + h, 0); c.fill(); } }, true);
  const fanMeshes = World.fans.map(f => {
    const g = new THREE.Group(), R = f.R * S, hub = f.hub * S;
    const base = ink(new THREE.Mesh(new THREE.CylinderGeometry(hub, hub * 1.25, 1.0, 16), toon(0xffffff, { map: hazard })), 0.05); base.position.y = 0.5; g.add(base);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(hub * 0.6, 12, 8), neon(0xff2030, 2.2)); cap.position.y = 1.05; g.add(cap);
    cap.userData.dyn = true;                                  // yanıp söner
    const rotor = new THREE.Group(); rotor.position.y = 0.62; g.add(rotor);
    rotor.userData.dyn = true;                                // döner: sahneyle birleşmez, kendi içinde birleşir
    const bladeG = new THREE.BoxGeometry(R - hub * 0.5, 0.09, 0.62); bladeG.translate((R + hub * 0.5) / 2, 0, 0);
    const edgeG = new THREE.BoxGeometry(R - hub, 0.11, 0.09); edgeG.translate((R + hub) / 2, 0, 0);
    const steel = toon(0xdfe6ff), hot = neon(0xff5a1a, 2.0);
    for (let b = 0; b < f.blades; b++) {
      const bl = new THREE.Group(); bl.rotation.y = -b * Math.PI * 2 / f.blades;
      bl.add(ink(new THREE.Mesh(bladeG, steel), 0.035));
      const e = new THREE.Mesh(edgeG, hot); e.position.z = (f.w > 0 ? 1 : -1) * 0.3; bl.add(e);
      rotor.add(bl);
    }
    // hızlı dönenlerde bulanık disk, yerde tehlike halkası
    const fast = Math.min(1, Math.abs(f.w) / 4.4);
    const blur = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.10 * fast, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    blur.position.y = 0.62; g.add(blur);
    const ringM = new THREE.Mesh(new THREE.RingGeometry(R - 0.12, R + 0.06, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2030).multiplyScalar(1.7), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    ringM.position.y = 0.05; g.add(ringM);
    const pool = groundGlow(0xff3030, R * 1.15, 0.22); pool.position.y = 0.06; g.add(pool);
    fuseMeshes(rotor);
    g.position.copy(P3(f.x, f.y, 0)); scene.add(g);
    return { rotor, cap, ringM };
  });
  flashers.push(t => {
    const on = Math.floor(t * 5) % 2;
    World.fans.forEach((f, i) => { const m = fanMeshes[i]; m.rotor.rotation.y = -World.fanAngle(f, t); m.cap.visible = !!on; m.ringM.material.opacity = 0.6 + 0.3 * Math.sin(t * 6 + i); });
  });

  let shootT = 4;
  function update(t, dt) {
    flashers.forEach(f => f(t));
    // yapraklar kameranın etrafında döner durur
    const cx = camera.position.x, cz = camera.position.z, now = performance.now() / 1000;
    for (let i = 0; i < PETALS; i++) {
      const p = pet[i];
      const x = cx - 25 + wrap(p.x + Math.sin(now * p.f + p.p) * 1.5 + now * 0.8 - cx, 50);
      const y = wrap(p.y - now * p.s, 12) + 0.1;
      const z = cz - 25 + wrap(p.z + Math.cos(now * p.f * 0.7 + p.p) * 1.5 - cz, 50);
      e4.set(now * p.f * 2 + p.p, now * p.f + p.p, p.p); q4.setFromEuler(e4);
      m4.compose(v4.set(x, y, z), q4, one); petals.setMatrixAt(i, m4);
    }
    petals.instanceMatrix.needsUpdate = true;
    // kayan yıldız
    shootT -= dt || 0.016;
    if (shootT < 0) { shootT = 6 + Math.random() * 8; shoot.userData.t = 0; shoot.userData.a = Math.random() * Math.PI * 2; shoot.userData.h = 150 + Math.random() * 120; }
    if (shoot.userData.t != null && shoot.userData.t < 0.9) {
      const u = shoot.userData.t += dt || 0.016, a = shoot.userData.a + u * 0.35;
      shoot.visible = true;
      shoot.position.set(CX + Math.cos(a) * 380, shoot.userData.h - u * 70, CZ + Math.sin(a) * 380);
      shoot.lookAt(camera.position); shoot.rotateZ(-0.45);
      shoot.material.opacity = Math.sin(Math.min(1, u / 0.9) * Math.PI);
    } else shoot.visible = false;
    sky.position.x = camera.position.x * 0.2 + CX * 0.8; sky.position.z = camera.position.z * 0.2 + CZ * 0.8;
  }
  // ---------- Çizim yükünü azalt: sabit parçaları birleştir, çoğaltılmış süsleri bölgelere ayır ----------
  const lodParts = [];
  {
    fuseMeshes(scene, { cell: 64, maxVerts: 5000 });           // büyük tek parçalar (yol, zemin) zaten tek çizim
    const inst = [];
    scene.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
    for (const o of inst) {
      const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3 * o.count;
      // yalnızca ağır olanlar bölünür: hafifleri bölmek çizim sayısını boşuna artırır
      const parts = o.frustumCulled && tris >= 8000 ? chunkify(o, 70) : [o];
      if (o.userData.lodHide) for (const p of parts) lodParts.push(p);
    }
  }
  resize();
  addEventListener('resize', resize);
  return { renderer, scene, camera, update, render, resize, setQuality, setLevel, setStartLights, MODES, gpuName, softwareGpu, get quality() { return quality; }, get level() { return level; }, set onLevel(f) { onLevel = f; } };
})();
