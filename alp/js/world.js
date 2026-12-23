'use strict';
// ============================================================================
// Carst — Güneşli Alp Köyü & Şelale Vadisi Görsel Motoru (0'dan yazıldı)
// 3 referansın sentezi:
//   1. Sinematik karlı alp dağları, GLSL eğim/kar shader'ı, katmanlı yükseklik
//      sisi (aerial perspective), altın güneş halesi ve sıcak-soğuk kontrast
//   2. Güneşli İtalyan köyü evleri, dev boyalı Ghibli kümülüs bulutları,
//      kır çiçekli çayır, flama/bayraklar ve yaşayan köy atmosferi
//   3. Turkuaz şelale/nehir, yüzen balık gölgeleri, nilüferler, guaj kümeli
//      yeşil & sonbahar turuncusu ağaçlar, çapraz güneş huzmeleri (god rays)
//   + Kontur disiplini: çevre yumuşak/boyalı, SADECE araç/tehlike konturlu!
// ============================================================================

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
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,244,210,0.52)');
  g.addColorStop(1, 'rgba(255,244,210,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});

const PUFF = canvasTex(128, 128, (c, w) => {
  c.fillStyle = '#fffdf7';
  c.beginPath(); c.arc(w * 0.5, w * 0.5, w * 0.36, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(182, 206, 224, 0.38)';
  c.beginPath(); c.arc(w * 0.56, w * 0.58, w * 0.28, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(w * 0.44, w * 0.43, w * 0.26, 0, Math.PI * 2); c.fill();
});

const TOON_GRAD = (() => {
  const d = new Uint8Array([140, 140, 140, 255, 205, 205, 205, 255, 245, 245, 245, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const INK_MAT = new THREE.MeshBasicMaterial({ color: 0x1e222e, side: THREE.BackSide });

function toon(color, opts) {
  return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: TOON_GRAD }, opts || {}));
}

function ink(mesh, thickness) {
  const o = new THREE.Mesh(mesh.geometry, INK_MAT);
  o.scale.setScalar(1 + (thickness || 0.045));
  o.castShadow = o.receiveShadow = false;
  mesh.add(o);
  return mesh;
}

// ---------- Güneşli Alp Köyü & Şelale Vadisi Sahnesi ----------
const City = (() => {
  const cv = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'WebGL';
  const softwareGpu = /swiftshader|llvmpipe|software|mesa offscreen/i.test(gpuName);

  const scene = new THREE.Scene();
  const FOG_COL = new THREE.Color(0xb8d7ef);
  scene.background = FOG_COL.clone();
  scene.fog = new THREE.FogExp2(0xb8d7ef, 0.00056);

  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, 4200);
  camera.position.set(0, 14, -22);

  // Pist merkezi ve boyutu
  const CX = (WORLD.w * 0.5) * S;
  const CZ = (WORLD.h * 0.5) * S;
  const SPAN = Math.max(WORLD.w, WORLD.h) * S;
  const n = TR.n;

  // Güneş yönü: sol üstten vuran sıcak altın ışık (snowboard + Ghibli atmosferi!)
  const SUN_DIR = new THREE.Vector3(-0.62, 0.44, 0.65).normalize();

  // ---------- Işıklandırma (Sıcak Altın Güneş ↔ Serin Gök Mavisi Gölge) ----------
  const hemi = new THREE.HemisphereLight(0xbce0ff, 0x76985e, 1.32);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe7bc, 2.15);
  sun.position.set(CX + SUN_DIR.x * 160, SUN_DIR.y * 160, CZ + SUN_DIR.z * 160);
  sun.castShadow = true;
  sun.shadow.mapSize.set(softwareGpu ? 512 : 2048, softwareGpu ? 512 : 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 360;
  const sBox = 56;
  sun.shadow.camera.left = -sBox;
  sun.shadow.camera.right = sBox;
  sun.shadow.camera.top = sBox;
  sun.shadow.camera.bottom = -sBox;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  // Karşıdan serin gök mavisi dolgu (gölgeler çamurlaşmasın!)
  const fill = new THREE.DirectionalLight(0x9ed0f8, 0.96);
  fill.position.set(CX - SUN_DIR.x * 120, 65, CZ - SUN_DIR.z * 120);
  scene.add(fill);

  // ---------- Kalite Yönetimi & Post-Processing ----------
  const MODES = ['auto', 'high', 'mid', 'low'];
  let quality = 'auto', level = softwareGpu ? 2 : 0, onLevel = () => {};
  try {
    const q = localStorage.getItem('carst-gfx');
    if (MODES.includes(q)) quality = q;
  } catch (e) {}

  let composer = null, bloomPass = null, cinemaPass = null;
  let fxBlur = 0, fxChroma = 0;
  const camFwd = new THREE.Vector3();

  // Temiz sinematik shader: güneş halesi (volumetric scatter) + hız bulanıklığı + çizgi film hız çizgileri + yumuşak vinyet
  // SIFIR gürültü/karıncalanma!
  const CINEMA_SHADER = {
    uniforms: {
      tDiffuse: { value: null },
      uBlur: { value: 0 },
      uChroma: { value: 0 },
      uTime: { value: 0 },
      uSunScreen: { value: new THREE.Vector2(0.25, 0.72) },
      uSunVis: { value: 0.4 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uBlur, uChroma, uTime, uSunVis;
      uniform vec2 uSunScreen;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float d = length(c);
        vec3 col;
        if (uBlur > 0.015) {
          vec2 dir = c * uBlur * 0.028;
          vec3 acc = texture2D(tDiffuse, vUv).rgb * 0.36;
          acc += texture2D(tDiffuse, vUv - dir * 0.5).rgb * 0.24;
          acc += texture2D(tDiffuse, vUv - dir * 1.0).rgb * 0.18;
          acc += texture2D(tDiffuse, vUv - dir * 1.6).rgb * 0.12;
          acc += texture2D(tDiffuse, vUv - dir * 2.2).rgb * 0.10;
          col = acc;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }
        if (uChroma > 0.01) {
          float ca = uChroma * 0.008 * d;
          col.r = texture2D(tDiffuse, vUv + c * ca).r;
          col.b = texture2D(tDiffuse, vUv - c * ca).b;
        }
        // Sıcak güneş halesi (snowboard referansındaki atmosferik parlama)
        float sunDist = length((vUv - uSunScreen) * vec2(1.45, 1.0));
        float halo = pow(max(0.0, 1.0 - sunDist * 0.85), 2.8) * uSunVis;
        col += vec3(1.0, 0.82, 0.52) * halo * 0.26;
        // Turbo sırasında temiz anime hız çizgileri
        if (uBlur > 0.25) {
          float ang = atan(c.y, c.x);
          float streak = pow(max(0.0, sin(ang * 28.0 + uTime * 34.0) * sin(ang * 11.0 - uTime * 19.0)), 6.0);
          float edge = smoothstep(0.28, 0.65, d);
          col = mix(col, vec3(1.0, 0.98, 0.92), streak * edge * (uBlur - 0.25) * 0.42);
        }
        // Çok hafif sıcak kenar vinyeti + zarif kontrast
        float vig = smoothstep(0.95, 0.42, d);
        col *= mix(0.88, 1.0, vig);
        col = mix(col, col * vec3(1.03, 1.01, 0.97), 0.22);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };

  function setupComposer() {
    if (!window.PP || level >= 2) { composer = null; return; }
    composer = new PP.EffectComposer(renderer);
    composer.addPass(new PP.RenderPass(scene, camera));
    bloomPass = new PP.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.14, 0.55, 1.08);
    composer.addPass(bloomPass);
    cinemaPass = new PP.ShaderPass(CINEMA_SHADER);
    composer.addPass(cinemaPass);
    composer.addPass(new PP.OutputPass());
  }

  function applyLevel() {
    const pr = Math.min(devicePixelRatio || 1, level === 0 ? 1.75 : level === 1 ? 1.25 : 1.0);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = level <= 1;
    renderer.setSize(innerWidth, innerHeight, false);
    if (composer) composer.setSize(innerWidth, innerHeight);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    applyLevel();
    if (composer) composer.setSize(innerWidth, innerHeight);
  }

  function setQuality(q) {
    if (!MODES.includes(q)) return;
    quality = q;
    try { localStorage.setItem('carst-gfx', q); } catch (e) {}
    level = q === 'high' ? 0 : q === 'mid' ? 1 : q === 'low' ? 2 : (softwareGpu ? 2 : 0);
    setupComposer(); applyLevel(); onLevel(level);
  }
  function setLevel(lv) {
    const next = Math.max(0, Math.min(4, lv | 0));
    if (next === level) return;
    level = next; setupComposer(); applyLevel(); onLevel(level);
  }
  function setFx(blur, chroma) {
    if (blur != null) fxBlur = Math.max(fxBlur, blur);
    if (chroma != null) fxChroma = Math.max(fxChroma, chroma);
  }
  function setHeadlight(x, y, a) {
    const wx = x * S, wz = y * S;
    sun.target.position.set(wx, 0, wz);
    sun.position.set(wx + SUN_DIR.x * 160, SUN_DIR.y * 160, wz + SUN_DIR.z * 160);
    sun.target.updateMatrixWorld();
  }

  setupComposer();
  applyLevel();

  // ---------- 1. Gökyüzü Kubbesi (GLSL: Altın Ufuk ↔ Akdeniz Mavisi + Güneş Halesi) ----------
  const skyGeo = new THREE.SphereGeometry(2800, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; }
        return s;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        // Sıcak altın-krem ufuk → canlı Ghibli mavisi → derin Akdeniz mavisi
        vec3 horizon = vec3(0.76, 0.87, 0.96);
        vec3 midSky = vec3(0.24, 0.54, 0.88);
        vec3 zenith = vec3(0.08, 0.27, 0.64);
        vec3 col = mix(horizon, midSky, pow(h, 0.42));
        col = mix(col, zenith, pow(h, 1.32));
        // Güneş yönünde sıcak altın-şeftali atmosferik dağılma
        float mu = max(dot(d, normalize(uSunDir)), 0.0);
        vec3 warmHorizon = vec3(1.0, 0.85, 0.62);
        col = mix(col, warmHorizon, pow(mu, 2.2) * (1.0 - h * 0.65) * 0.78);
        // Yumuşak bulut izleri (yüksek irtifa)
        if (d.y > 0.06) {
          vec2 uv = d.xz / (d.y + 0.16) * 0.9 + vec2(uTime * 0.004, 0.0);
          float cl = smoothstep(0.54, 0.80, fbm(uv));
          vec3 clCol = mix(vec3(0.95, 0.96, 0.99), vec3(1.0, 0.91, 0.74), pow(mu, 2.0));
          col = mix(col, clCol, cl * 0.34 * smoothstep(0.06, 0.25, d.y));
        }
        // Güneş diski ve geniş altın hale
        float halo = pow(mu, 8.0) * 0.48 + pow(mu, 64.0) * 0.9;
        float disc = smoothstep(0.9985, 0.9994, mu) * 2.2;
        col += vec3(1.0, 0.89, 0.64) * halo + vec3(1.0, 0.96, 0.86) * disc;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // ---------- 2. Dev Boyalı Ghibli Kümülüs Bulutları (Futbol Oyunu Referansı) ----------
  const cloudTex = canvasTex(512, 256, (c, w, h) => {
    const puffs = [
      [110, 175, 58], [168, 150, 74], [242, 118, 92], [318, 138, 78], [385, 168, 60],
      [206, 178, 68], [292, 176, 68], [142, 190, 48], [356, 190, 50],
    ];
    // Alt serin gri-mavi gölge katmanı
    for (const [x, y, r] of puffs) {
      const g = c.createRadialGradient(x, y + 10, r * 0.15, x, y + 10, r);
      g.addColorStop(0, 'rgba(136, 160, 192, 0.92)');
      g.addColorStop(0.75, 'rgba(154, 178, 206, 0.72)');
      g.addColorStop(1, 'rgba(154, 178, 206, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y + 10, r, 0, Math.PI * 2); c.fill();
    }
    // Orta yumuşak beyaz-krem hacim
    for (const [x, y, r] of puffs) {
      const g = c.createRadialGradient(x - r * 0.18, y - r * 0.12, r * 0.1, x, y, r * 0.92);
      g.addColorStop(0, 'rgba(255, 252, 244, 0.98)');
      g.addColorStop(0.68, 'rgba(244, 242, 236, 0.85)');
      g.addColorStop(1, 'rgba(244, 242, 236, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.92, 0, Math.PI * 2); c.fill();
    }
    // Üst sıcak güneş-altın fırça vurgusu
    for (const [x, y, r] of puffs.slice(1, 4)) {
      const g = c.createRadialGradient(x - r * 0.25, y - r * 0.36, 4, x - r * 0.15, y - r * 0.25, r * 0.68);
      g.addColorStop(0, 'rgba(255, 242, 202, 0.92)');
      g.addColorStop(1, 'rgba(255, 242, 202, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(x - r * 0.15, y - r * 0.25, r * 0.68, 0, Math.PI * 2); c.fill();
    }
  });
  const clouds = [];
  {
    const rc = rng(101);
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.98, depthWrite: false, fog: false });
    const count = 20;
    const baseR = SPAN * 0.72 + 520;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rc() - 0.5) * 0.16;
      const dist = baseR + rc() * 190;
      const sp = new THREE.Sprite(cloudMat);
      const scale = 340 + rc() * 240;
      sp.scale.set(scale * 2.25, scale * 1.15, 1);
      sp.position.set(CX + Math.cos(ang) * dist, 185 + rc() * 145, CZ + Math.sin(ang) * dist);
      scene.add(sp);
      clouds.push({ sp, ang, dist, y: sp.position.y, spd: 0.002 + rc() * 0.0025 });
    }
  }

  // ---------- 3. Gökyüzünde Süzülen Kuşlar (Yaşayan Dünya) ----------
  const birdGeo = (() => {
    const g = new THREE.BufferGeometry();
    const v = new Float32Array([
      0, 0, 0.35,   -1.3, 0.32, -0.25,   -0.25, 0, -0.2,
      0, 0, 0.35,    0.25, 0, -0.2,       1.3, 0.32, -0.25,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  })();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x263240, side: THREE.DoubleSide });
  const birds = [];
  {
    const rb = rng(202);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(birdGeo, birdMat);
      const r = 110 + rb() * 280, a = rb() * Math.PI * 2, y = 48 + rb() * 55;
      m.scale.setScalar(1.2 + rb() * 1.1);
      scene.add(m);
      birds.push({ m, r, a, y, spd: 0.045 + rb() * 0.035, ph: rb() * 10 });
    }
  }

  // ---------- 4. Devasa Karlı & Kayalı Alp Dağları (Özel GLSL Shader: Snowboard Referansı) ----------
  // Eğime göre otomatik kaya/çayır/kar geçişi + ridged noise + katmanlı yükseklik sisi!
  {
    const INNER_R = Math.max(SPAN * 0.56, 360);
    const OUTER_R = INNER_R + 1280;
    const radSeg = 180, ringSeg = 42;
    const mGeo = new THREE.RingGeometry(INNER_R, OUTER_R, radSeg, ringSeg);
    mGeo.rotateX(-Math.PI / 2);
    const pos = mGeo.attributes.position;

    const h2 = (x, z) => {
      const s1 = Math.sin(x * 0.0081 + 1.2) * Math.cos(z * 0.0073 - 0.7);
      const s2 = Math.sin(x * 0.017 - z * 0.014 + 2.3);
      const s3 = Math.cos(x * 0.033 + z * 0.029 - 1.5);
      const r1 = 1.0 - Math.abs(Math.sin(x * 0.0062 + z * 0.0054));
      const r2 = 1.0 - Math.abs(Math.cos(x * 0.014 - z * 0.012 + 0.8));
      return r1 * r1 * 0.65 + r2 * r2 * 0.35 + (s1 * 0.32 + s2 * 0.18 + s3 * 0.09);
    };

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), lz = pos.getZ(i);
      const d = Math.hypot(lx, lz);
      const t = Math.max(0, Math.min(1, (d - INNER_R) / (OUTER_R - INNER_R)));
      const rise = Math.pow(t, 0.72) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.76);
      const baseH = h2(lx, lz);
      const ridgeBoost = Math.pow(t, 1.18) * 380;
      const peak = Math.max(0, (rise * 290 + ridgeBoost) * (0.58 + 0.82 * baseH));
      const y = -8 + peak + t * 75;
      pos.setY(i, y);
    }
    mGeo.computeVertexNormals();

    const mMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: SUN_DIR.clone() },
        uFogCol: { value: FOG_COL.clone() },
        uSunCol: { value: new THREE.Color(1.0, 0.88, 0.66) },
      },
      vertexShader: `
        varying vec3 vWorld;
        varying vec3 vNorm;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vNorm = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uFogCol;
        uniform vec3 uSunCol;
        varying vec3 vWorld;
        varying vec3 vNorm;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.05; a *= 0.5; }
          return s;
        }
        void main() {
          vec3 N = normalize(vNorm);
          float h = vWorld.y;
          float n1 = fbm(vWorld.xz * 0.018);
          float n2 = fbm(vWorld.xz * 0.055 + 3.1);
          // Eğime göre otomatik malzeme: dik = mavi-gri kaya, etek = yemyeşil çayır/orman, yüksek & yatık = kar!
          float slope = N.y + (n2 - 0.5) * 0.14;
          vec3 meadow = mix(vec3(0.32, 0.49, 0.24), vec3(0.46, 0.58, 0.28), n1);
          vec3 forest = mix(vec3(0.16, 0.30, 0.22), vec3(0.24, 0.38, 0.25), n2);
          vec3 rock = mix(vec3(0.23, 0.27, 0.35), vec3(0.40, 0.39, 0.43), n1 * 0.7 + n2 * 0.3);
          vec3 snow = mix(vec3(0.84, 0.90, 0.97), vec3(0.99, 0.98, 0.95), n2);

          vec3 base = mix(meadow, forest, smoothstep(14.0, 62.0, h + n1 * 18.0));
          float rockMask = 1.0 - smoothstep(0.56, 0.76, slope);
          base = mix(base, rock, rockMask);
          // Yüksek zirveler + yatık yüzeylerde kar birikimi (snowboard referansı!)
          float snowAlt = smoothstep(112.0, 178.0, h + (n1 - 0.5) * 48.0);
          float snowSlope = smoothstep(0.44, 0.72, slope);
          base = mix(base, snow, clamp(snowAlt * snowSlope * 1.15, 0.0, 1.0));

          // Sıcak altın güneş ↔ serin buz mavisi gölge
          float ndl = dot(N, normalize(uSunDir));
          float diff = smoothstep(-0.22, 0.85, ndl);
          // Çok hafif boyalı küme yumuşatması
          diff = mix(diff, floor(diff * 4.0 + 0.5) / 4.0, 0.22);
          vec3 lit = base * (vec3(0.42, 0.54, 0.74) + uSunCol * diff * 0.92);

          // Kar parıltısı / rim
          vec3 V = normalize(cameraPosition - vWorld);
          float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(-V, normalize(uSunDir)), 0.0);
          lit += uSunCol * rim * 0.28;

          // Katmanlı yükseklik sisi — zirveler keskin ve heybetli, etekler yumuşak mavi pus!
          float dist = length(cameraPosition - vWorld);
          float distFog = 1.0 - exp(-dist * 0.00022);
          float heightFog = exp(-max(0.0, h - 14.0) * 0.025) * 0.42 * smoothstep(260.0, 1200.0, dist);
          float fogAmt = clamp(distFog * 0.48 + heightFog, 0.0, 0.56);
          // Güneş yönünde sis altınlaşır!
          float sunGlow = pow(max(dot(normalize(vWorld - cameraPosition), normalize(uSunDir)), 0.0), 4.0);
          vec3 fCol = mix(uFogCol, vec3(0.99, 0.90, 0.74), sunGlow * 0.58);
          vec3 finalCol = mix(lit, fCol, fogAmt);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });
    const mountains = new THREE.Mesh(mGeo, mMat);
    mountains.position.set(CX, 0, CZ);
    scene.add(mountains);
  }

  // ---------- 5. Elle Boyanmış Çayır Zemini (Kır Çiçekleri + Silik İzometrik Izgara) ----------
  const grassTex = canvasTex(512, 512, (c, w, h) => {
    const r = rng(404);
    c.fillStyle = '#6da048'; c.fillRect(0, 0, w, h);
    // Geniş güneş benekli boyalı çim kümeleri
    for (let i = 0; i < 42; i++) {
      const x = r() * w, y = r() * h, rad = 38 + r() * 75;
      const g = c.createRadialGradient(x, y, 4, x, y, rad);
      const col = r() > 0.45 ? 'rgba(138, 188, 72, 0.36)' : 'rgba(66, 114, 52, 0.30)';
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { c.beginPath(); c.arc(x + ox, y + oy, rad, 0, Math.PI * 2); c.fill(); }
    }
    // Yumuşak fırça ot darbeleri
    c.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
      const x = r() * w, y = r() * h, len = 6 + r() * 14;
      c.strokeStyle = r() > 0.5 ? 'rgba(164, 208, 92, 0.38)' : 'rgba(54, 96, 44, 0.34)';
      c.lineWidth = 2 + r() * 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y - len); c.stroke();
    }
    // İzometrik referanstaki çok silik boyalı ızgara çizgileri
    c.strokeStyle = 'rgba(235, 245, 195, 0.14)';
    c.lineWidth = 2;
    for (let x = 0; x <= w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    // Minik kır çiçekleri (beyaz papatya, sarı düğünçiçeği, kırmızı gelincik)
    for (let i = 0; i < 36; i++) {
      const x = r() * w, y = r() * h, rr = r();
      c.fillStyle = rr > 0.72 ? '#fffaf0' : rr > 0.38 ? '#ffe166' : '#e65b4c';
      c.beginPath(); c.arc(x, y, 2 + r() * 2.2, 0, Math.PI * 2); c.fill();
    }
  }, true);
  grassTex.repeat.set(68, 68);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(SPAN * 4.4, SPAN * 4.4).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: grassTex })
  );
  ground.position.set(CX, -0.06, CZ);
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- 6. Yol (Güneş Gören Boyalı Alp Asfaltı — SIFIR Karıncalanma!) ----------
  const roadTex = canvasTex(512, 512, (c, w, h) => {
    const r = rng(707);
    // Sıcak güneş gören yumuşak kayrak-taş asfalt
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#5a6168');
    bg.addColorStop(0.5, '#666c72');
    bg.addColorStop(1, '#5a6168');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);

    // Uzun, pürüzsüz boyalı fırça şeritleri (asla 1px gürültü yok!)
    for (let i = 0; i < 56; i++) {
      const y = r() * h, lw = 10 + r() * 28;
      c.fillStyle = r() > 0.5 ? 'rgba(235, 228, 212, 0.055)' : 'rgba(42, 46, 54, 0.075)';
      c.fillRect(0, y, w, lw);
    }
    // Yumuşak güneşten parlayan lastik izi yolu
    c.fillStyle = 'rgba(255, 248, 232, 0.06)';
    c.fillRect(0, h * 0.24, w, h * 0.14);
    c.fillRect(0, h * 0.62, w, h * 0.14);

    // Kenar bordür & sıcak krem çizgiler
    c.fillStyle = '#d6c8ad'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
    c.fillStyle = '#f8f2e2'; c.fillRect(0, 18, w, 12); c.fillRect(0, h - 30, w, 12);

    // Kesik altın-krem orta çizgi
    c.fillStyle = '#f4d37e';
    for (let x = 24; x < w; x += 128) c.fillRect(x, h / 2 - 7, 72, 14);
  }, true);
  roadTex.anisotropy = 16;

  // Pist şeridi geometrisi
  {
    const pos = [], uv = [], idx = [];
    let vi = 0, sAcc = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [n1x, n1y] = TR.nrm(i), [n2x, n2y] = TR.nrm(j);
      const u1 = sAcc / 16;
      const segL = Math.hypot(TR.x[j] - TR.x[i], TR.y[j] - TR.y[i]) * S;
      sAcc += segL;
      const u2 = sAcc / 16;
      const p0 = [TR.x[i] + n1x * HW, TR.y[i] + n1y * HW];
      const p1 = [TR.x[i] - n1x * HW, TR.y[i] - n1y * HW];
      const p2 = [TR.x[j] + n2x * HW, TR.y[j] + n2y * HW];
      const p3 = [TR.x[j] - n2x * HW, TR.y[j] - n2y * HW];
      pos.push(
        p0[0] * S, 0.015, p0[1] * S,
        p1[0] * S, 0.015, p1[1] * S,
        p2[0] * S, 0.015, p2[1] * S,
        p3[0] * S, 0.015, p3[1] * S
      );
      uv.push(u1, 0, u1, 1, u2, 0, u2, 1);
      idx.push(vi, vi + 2, vi + 1, vi + 2, vi + 3, vi + 1);
      vi += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const roadMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.72, metalness: 0.04 }));
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
  }

  // Kaçış alanları (sıcak altın-bej çakıl / kum)
  {
    const gravelTex = canvasTex(256, 256, (c, w, h) => {
      const r = rng(808);
      c.fillStyle = '#d7be92'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(248, 232, 198, 0.35)' : 'rgba(164, 134, 92, 0.28)';
        c.beginPath(); c.arc(r() * w, r() * h, 8 + r() * 20, 0, Math.PI * 2); c.fill();
      }
    }, true);
    const gravelMat = new THREE.MeshLambertMaterial({ map: gravelTex });
    for (const side of [1, -1]) {
      const pos = [], uv = [], idx = []; let vi = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const e1 = TR.ext(i, side), e2 = TR.ext(j, side);
        if (e1 <= 0 && e2 <= 0) continue;
        const [n1x, n1y] = TR.nrm(i), [n2x, n2y] = TR.nrm(j);
        const p0 = [TR.x[i] + n1x * side * HW, TR.y[i] + n1y * side * HW];
        const p1 = [TR.x[i] + n1x * side * (HW + e1 + 10), TR.y[i] + n1y * side * (HW + e1 + 10)];
        const p2 = [TR.x[j] + n2x * side * HW, TR.y[j] + n2y * side * HW];
        const p3 = [TR.x[j] + n2x * side * (HW + e2 + 10), TR.y[j] + n2y * side * (HW + e2 + 10)];
        pos.push(p0[0] * S, 0.005, p0[1] * S, p1[0] * S, 0.005, p1[1] * S, p2[0] * S, 0.005, p2[1] * S, p3[0] * S, 0.005, p3[1] * S);
        uv.push(i * 0.1, 0, i * 0.1, 1, j * 0.1, 0, j * 0.1, 1);
        if (side > 0) idx.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3);
        else idx.push(vi, vi + 2, vi + 1, vi + 2, vi + 3, vi + 1);
        vi += 4;
      }
      if (vi > 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, gravelMat); m.receiveShadow = true; scene.add(m);
      }
    }
  }

  // Terrakotta-kırmızı & krem kabartmalı viraj kerb'leri
  {
    const pos = [], col = [], idx = []; let vi = 0;
    const cRed = new THREE.Color(0xc9422e), cCream = new THREE.Color(0xf7efe0);
    for (let i = 0; i < n; i++) {
      const k = TR.kerb[i]; if (!k) continue;
      const side = k === 1 ? 1 : -1;
      const j = (i + 1) % n;
      const [n1x, n1y] = TR.nrm(i), [n2x, n2y] = TR.nrm(j);
      const c = (Math.floor(i / 2) % 2) ? cRed : cCream;
      const rIn = HW - 10, rOut = HW + 8, hK = 0.09;
      const a0 = [TR.x[i] + n1x * side * rIn, TR.y[i] + n1y * side * rIn];
      const a1 = [TR.x[i] + n1x * side * rOut, TR.y[i] + n1y * side * rOut];
      const b0 = [TR.x[j] + n2x * side * rIn, TR.y[j] + n2y * side * rIn];
      const b1 = [TR.x[j] + n2x * side * rOut, TR.y[j] + n2y * side * rOut];
      pos.push(a0[0] * S, hK, a0[1] * S, a1[0] * S, hK, a1[1] * S, b0[0] * S, hK, b0[1] * S, b1[0] * S, hK, b1[1] * S);
      for (let t = 0; t < 4; t++) col.push(c.r, c.g, c.b);
      if (side > 0) idx.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3);
      else idx.push(vi, vi + 2, vi + 1, vi + 2, vi + 3, vi + 1);
      vi += 4;
    }
    if (vi > 0) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.receiveShadow = true; scene.add(m);
    }
  }

  // ---------- 7. Alçak Ahşap & Boyalı Kırmızı-Krem Dağ Korkulukları ----------
  // Manzarayı, köyü ve dağları asla kapatmayan sıcak, ferah bariyer!
  const railTex = canvasTex(256, 64, (c, w, h) => {
    // Alt koyu ahşap şerit + üst kırmızı-krem boyalı yarış şeridi
    c.fillStyle = '#5c3c24'; c.fillRect(0, h - 14, w, 14);
    for (let x = 0; x < w; x += 64) {
      c.fillStyle = (x / 64) % 2 ? '#faf3e4' : '#c94330';
      c.fillRect(x, 6, 64, 24);
    }
    // Şerit alt gölge + üst sıcak güneş çizgisi
    c.fillStyle = 'rgba(255,250,235,0.45)'; c.fillRect(0, 6, w, 5);
    c.fillStyle = 'rgba(30,20,14,0.28)'; c.fillRect(0, 26, w, 4);
  }, true);
  const railMat = new THREE.MeshLambertMaterial({ map: railTex, side: THREE.DoubleSide });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x6b472b });

  {
    const postMatrices = [];
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(1, 1, 1);
    for (const side of [1, -1]) {
      const a = HW + 8, H = 13, pos = [], uv = [], idx = []; let vi = 0;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n;
        const [n1x, n1y] = TR.nrm(i), [n2x, n2y] = TR.nrm(j);
        const e1 = TR.ext(i, side), e2 = TR.ext(j, side);
        const p0 = [TR.x[i] + n1x * side * (a + e1), TR.y[i] + n1y * side * (a + e1)];
        const p1 = [TR.x[j] + n2x * side * (a + e2), TR.y[j] + n2y * side * (a + e2)];
        const u1 = i * TR.step * S / 5.0, u2 = (i + 2) * TR.step * S / 5.0;
        pos.push(
          p0[0] * S, 0.25, p0[1] * S,
          p1[0] * S, 0.25, p1[1] * S,
          p0[0] * S, H * S + 0.16, p0[1] * S,
          p1[0] * S, H * S + 0.16, p1[1] * S
        );
        uv.push(u1, 1, u2, 1, u1, 0, u2, 0);
        idx.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3);
        vi += 4;
        if (i % 6 === 0) {
          m4.compose(v4.set(p0[0] * S, (H * S + 0.22) * 0.5, p0[1] * S), q4, s4);
          postMatrices.push(m4.clone());
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, railMat);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
    }
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.96, 0.18), postMat, postMatrices.length);
    postMatrices.forEach((mt, i) => posts.setMatrixAt(i, mt));
    posts.instanceMatrix.needsUpdate = true;
    posts.castShadow = true;
    scene.add(posts);
  }

  // ---------- 8. Başlangıç Kemeri, Bitiş Çizgisi, Flamalar & Yarış Işıkları ----------
  const checker = canvasTex(64, 512, (c, w, h) => {
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
      c.fillStyle = ((x + y) / 32) % 2 ? '#232833' : '#fbf4e6';
      c.fillRect(x, y, 32, 32);
    }
  });
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, (HW - 12) * 2 * S),
    new THREE.MeshBasicMaterial({ map: checker })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -TR.ang[0];
  startLine.position.copy(P3(TR.x[0], TR.y[0], 0.55));
  scene.add(startLine);

  const startLights = [];
  {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6e4729 });
    const stone = new THREE.MeshLambertMaterial({ color: 0xd9cbb6 });
    const terra = new THREE.MeshLambertMaterial({ color: 0xc4432f });
    const w = (HW + 40) * S;

    for (const sd of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), stone);
      base.position.set(0, 0.75, sd * w); base.castShadow = true; g.add(base);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 4.9, 10), wood);
      pillar.position.set(0, 3.9, sd * w); pillar.castShadow = true; g.add(pillar);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.64, w * 2 + 2.2), wood);
    beam.position.set(0, 6.2, 0); beam.castShadow = true; g.add(beam);
    for (const sd of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, w * 2 + 2.8), terra);
      slope.position.set(sd * 0.65, 6.72, 0); slope.rotation.z = -sd * 0.34; slope.castShadow = true; g.add(slope);
    }
    // Krem kâğıt tabela (futbol oyunundaki el çizimi UI ile birebir aynı kimlik!)
    const signTex = canvasTex(1024, 160, (c, W, H) => {
      c.fillStyle = '#fbf3de'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#332418'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
      c.fillStyle = '#c94330'; c.fillRect(28, 28, 24, H - 56); c.fillRect(W - 52, 28, 24, H - 56);
      c.fillStyle = '#2a221c'; c.font = '800 92px "Russo One", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('CARST', W / 2, H / 2 + 5);
    });
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    for (const sd of [-1, 1]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.02, 1.24), signMat);
      s.position.set(sd * 0.44, 6.18, 0); s.rotation.y = sd * Math.PI / 2; g.add(s);
    }
    // Şenlikli flama bayrakları (kırmızı/altın/turkuaz/krem)
    const fCols = [0xc94330, 0xf2c14e, 0x3ba9b5, 0xfaf3e4];
    for (let k = -6; k <= 6; k++) {
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.68, 3), new THREE.MeshLambertMaterial({ color: fCols[(k + 12) % 4] }));
      flag.rotation.z = Math.PI; flag.position.set(0.55, 5.55 - Math.cos(k * 0.25) * 0.1, k * 0.92);
      g.add(flag);
    }
    // Yarış başlangıç ışıkları
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.05, 4.8), new THREE.MeshLambertMaterial({ color: 0x262930 }));
    lb.position.set(-0.5, 4.95, 0); g.add(lb);
    for (let k = 0; k < 4; k++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3b3532 }));
      l.position.set(-0.7, 4.95, (k - 1.5) * 1.12);
      g.add(l); startLights.push(l);
    }
    // Kemer başlangıç çizgisinin hemen önünde olsun ki yarışa başlarken bütünü kadrajda parlasın!
    const archIdx = 22 % n;
    g.position.copy(P3(TR.x[archIdx], TR.y[archIdx], 0));
    g.rotation.y = -TR.ang[archIdx];
    scene.add(g);
  }
  function setStartLights(stage) {
    for (let i = 0; i < 4; i++) {
      const m = startLights[i].material;
      if (stage === 0) m.color.setHex(0x3b3532);
      else if (stage === 4) m.color.setHex(0x2cd46b);
      else m.color.setHex(i < stage ? 0xf23d2f : 0x3b3532);
    }
  }

  // ---------- 9. Güvenli Mesafe Kontrolü (Hiçbir obje piste değmez!) ----------
  function clearOfTrack(wx, wz, minClearPx) {
    const px = wx / S, py = wz / S;
    const hit = TR.nearest(px, py);
    return hit.d > minClearPx + TR.extAt(hit.i, px, py);
  }

  // ---------- 10. Turkuaz Nehir / Gölet, Yüzen Balık Gölgeleri & Köpüklü Şelale ----------
  // En geniş açık güvenli alanı bulur ve oraya şelaleli göleti yerleştirir!
  let waterUniforms = null, waterfallUniforms = null;
  const godRays = [];
  {
    let best = { x: CX + 40, z: CZ, d: 0 };
    const rFind = rng(555);
    for (let k = 0; k < 260; k++) {
      const x = (0.14 + rFind() * 0.72) * WORLD.w;
      const y = (0.14 + rFind() * 0.72) * WORLD.h;
      const h = TR.nearest(x, y);
      if (h.d > best.d) best = { x: x * S, z: y * S, d: h.d };
    }
    if (best.d > 260) {
      const pondR = Math.min(best.d * S * 0.62, 76);
      const wx = best.x, wz = best.z;

      waterUniforms = { uTime: { value: 0 }, uSunDir: { value: SUN_DIR.clone() } };
      const waterMat = new THREE.ShaderMaterial({
        uniforms: waterUniforms,
        transparent: true,
        vertexShader: `
          varying vec2 vUv; varying vec3 vWorld;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uSunDir;
          varying vec2 vUv; varying vec3 vWorld;
          float wave(vec2 p) { return sin(p.x * 0.35 + uTime * 1.4) * cos(p.y * 0.28 - uTime * 1.1); }
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0) discard;
            float w = wave(vWorld.xz * 1.2) * 0.5 + wave(vWorld.xz * 2.4 + 2.1) * 0.5;
            // Turkuaz → derin camgöbeği geçiş (şelale referansı!)
            vec3 shallow = vec3(0.42, 0.80, 0.84);
            vec3 deep = vec3(0.14, 0.49, 0.62);
            vec3 col = mix(deep, shallow, smoothstep(0.15, 0.92, r));
            // Güneş parlaması & hareketli ışık ağları (caustics)
            float caustic = smoothstep(0.32, 0.88, w * 0.5 + 0.5);
            col += vec3(0.55, 0.85, 0.88) * caustic * 0.22;
            // Kıyı köpüğü!
            float foam = smoothstep(0.84, 0.97, r + w * 0.05);
            col = mix(col, vec3(0.95, 0.98, 1.0), foam * 0.85);
            // Yüzen küçük balık gölgeleri (izometrik sahnedeki detay!)
            for (int i = 0; i < 6; i++) {
              float fi = float(i);
              float ang = uTime * (0.22 + fi * 0.03) + fi * 1.15;
              vec2 fp = vec2(cos(ang) * (0.25 + fi * 0.08), sin(ang * 0.8) * (0.22 + fi * 0.07));
              vec2 d = p - fp;
              float fish = smoothstep(0.055, 0.015, length(vec2(d.x * 0.65, d.y * 1.9)));
              col = mix(col, vec3(0.06, 0.20, 0.26), fish * 0.48);
            }
            float alpha = smoothstep(1.0, 0.93, r) * 0.92;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      const pond = new THREE.Mesh(new THREE.CircleGeometry(pondR, 48).rotateX(-Math.PI / 2), waterMat);
      pond.position.set(wx, 0.04, wz);
      scene.add(pond);

      // Nilüfer yaprakları
      const padMat = new THREE.MeshLambertMaterial({ color: 0x6ea84c });
      const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffe4ec });
      const rp = rng(666);
      for (let i = 0; i < 18; i++) {
        const ang = rp() * Math.PI * 2, rad = (0.18 + rp() * 0.65) * pondR;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.9 + rp() * 1.1, 14, 0.25, Math.PI * 1.85).rotateX(-Math.PI / 2), padMat);
        pad.position.set(wx + Math.cos(ang) * rad, 0.08, wz + Math.sin(ang) * rad);
        scene.add(pad);
        if (rp() > 0.68) {
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), flowerMat);
          fl.position.set(pad.position.x + 0.1, 0.18, pad.position.z);
          scene.add(fl);
        }
      }

      // Köpüklü Şelale & Kayalık Falez!
      const cliffDir = Math.atan2(CZ - wz, CX - wx) + Math.PI;
      const cx = wx + Math.cos(cliffDir) * (pondR * 0.92);
      const cz = wz + Math.sin(cliffDir) * (pondR * 0.92);
      const cliffG = new THREE.Group();
      const rockMat = new THREE.MeshLambertMaterial({ color: 0x766454, flatShading: true });
      const topGrass = new THREE.MeshLambertMaterial({ color: 0x6ea447 });
      const cliffMain = new THREE.Mesh(new THREE.BoxGeometry(28, 18, 14), rockMat);
      cliffMain.position.set(0, 9, 0); cliffMain.castShadow = true; cliffMain.receiveShadow = true; cliffG.add(cliffMain);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(28.8, 1.8, 14.8), topGrass);
      cap.position.set(0, 18.2, 0); cliffG.add(cap);
      // Yan kaya kütleleri
      for (const sd of [-1, 1]) {
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 0), rockMat);
        cr.scale.set(1.1, 1.6, 0.9); cr.position.set(sd * 15, 7, 1.5); cliffG.add(cr);
      }
      // Akan dikey şelale shader'ı!
      waterfallUniforms = { uTime: { value: 0 } };
      const wfMat = new THREE.ShaderMaterial({
        uniforms: waterfallUniforms,
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main() {
            float s1 = sin(vUv.x * 26.0) * 0.5 + 0.5;
            float s2 = sin(vUv.x * 42.0 + 1.4) * 0.5 + 0.5;
            float flow = fract(vUv.y * 2.5 + uTime * 1.45);
            float foam = smoothstep(0.55, 0.95, s1 * 0.6 + sin((vUv.y + uTime * 1.1) * 18.0) * 0.25 + 0.25);
            vec3 water = mix(vec3(0.28, 0.72, 0.84), vec3(0.95, 0.99, 1.0), foam * 0.85 + smoothstep(0.0, 0.22, 1.0 - vUv.y) * 0.55);
            water = mix(water, vec3(1.0), smoothstep(0.18, 0.0, vUv.y) * 0.9);
            float edge = smoothstep(0.0, 0.09, vUv.x) * smoothstep(1.0, 0.91, vUv.x);
            gl_FragColor = vec4(water, edge * (0.86 + 0.14 * s2));
          }
        `,
      });
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 18.2), wfMat);
      fall.position.set(0, 9.1, 7.25);
      cliffG.add(fall);
      // Şelale dibi beyaz köpük bulutu
      for (let k = -3; k <= 3; k++) {
        const fm = new THREE.Mesh(new THREE.SphereGeometry(1.7 + Math.abs(k % 2) * 0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85 }));
        fm.scale.set(1.4, 0.6, 1.1);
        fm.position.set(k * 1.9, 0.55, 8.2 + Math.sin(k * 1.7) * 0.8);
        cliffG.add(fm);
      }
      cliffG.position.set(cx, 0, cz);
      cliffG.lookAt(wx, 0, wz);
      scene.add(cliffG);

      // Çapraz altın güneş huzmeleri (god rays!)
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xfff3d4, transparent: true, opacity: 0.12,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(7 + i * 2, 48), rayMat);
        ray.position.set(wx + (i - 1.5) * 14, 21, wz + (i % 2 ? -6 : 6));
        ray.rotation.z = -0.45; ray.rotation.y = 0.6;
        scene.add(ray);
        godRays.push(ray);
      }
    }
  }

  // ---------- 11. Guaj / Cel Boya Kümeli Ağaçlar (Yeşil Yaz + Sonbahar Turuncu/Sarı) ----------
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b472b });
  const leafPalettes = [
    [0x2f5e2c, 0x568d3a, 0x9ac448], // yemyeşil yaz ağacı (şelale referansı!)
    [0x3c6b2d, 0x6ca13f, 0xb6d658], // güneşli limon yeşili
    [0x9c3f1e, 0xd86b25, 0xf5ab3d], // sonbahar turuncusu (müthiş sıcak kontrast!)
    [0xb2541d, 0xe88928, 0xf7cf56], // altın sarısı sonbahar
  ];
  const leafMats = leafPalettes.map(p => p.map(c => new THREE.MeshLambertMaterial({ color: c })));

  function makePainterlyTree(palIdx, scale) {
    const g = new THREE.Group();
    const mats = leafMats[palIdx];
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 3.6, 7), trunkMat);
    trunk.position.y = 1.8; trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);
    // Koyu taban gölge yaprak kümesi → orta gövde → güneş gören sıcak tepe kümeleri!
    const clusters = [
      [0, 3.8, 0, 2.2, 0],
      [-1.3, 4.1, 0.7, 1.55, 0], [1.25, 4.0, -0.7, 1.55, 0],
      [-0.7, 5.0, -0.8, 1.85, 1], [0.9, 5.2, 0.85, 1.8, 1],
      [0.05, 5.9, -0.1, 1.7, 2], [-1.0, 5.4, 0.35, 1.25, 2], [0.8, 5.8, -0.35, 1.15, 2],
    ];
    for (const [x, y, z, r, mIdx] of clusters) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mats[mIdx]);
      m.position.set(x, y, z);
      m.scale.set(1.08, 0.88, 1.05);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }
    g.scale.setScalar(scale);
    return g;
  }

  // ---------- 12. Akdeniz / İtalyan Dağ Köyü Evleri (Futbol Oyunu Referansı!) ----------
  const wallColors = [0xf6ebd4, 0xf2d3a8, 0xead8c3, 0xecc4b2, 0xdfe4d8];
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xc84d31 });
  const shutterMat = new THREE.MeshLambertMaterial({ color: 0x3f6b58 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x314559 });
  const awningTex = canvasTex(128, 32, (c, w, h) => {
    for (let x = 0; x < w; x += 16) { c.fillStyle = (x / 16) % 2 ? '#faf3e4' : '#c93a2b'; c.fillRect(x, 0, 16, h); }
  });
  const awningMat = new THREE.MeshLambertMaterial({ map: awningTex, side: THREE.DoubleSide });

  function makeVillageHouse(wallIdx, scale, hasAwning) {
    const g = new THREE.Group();
    const w = 6.2, h = 5.4, d = 5.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: wallColors[wallIdx % wallColors.length] }));
    body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true; g.add(body);
    // İki eğimli terrakotta kiremit çatı (düzgün üçgen sırt!)
    const rL = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.38, d * 0.74), roofMat);
    rL.position.set(0, h + 0.78, -d * 0.27); rL.rotation.x = -0.52; rL.castShadow = true; g.add(rL);
    const rR = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.38, d * 0.74), roofMat);
    rR.position.set(0, h + 0.78, d * 0.27); rR.rotation.x = 0.52; rR.castShadow = true; g.add(rR);
    // Üçgen alınlık duvar (çatı altındaki boşluğu kapatır)
    const gable = new THREE.Mesh(new THREE.ConeGeometry(d * 0.54, 1.68, 4), new THREE.MeshLambertMaterial({ color: wallColors[wallIdx % wallColors.length] }));
    gable.scale.set(w / (d * 0.76), 1, 0.96); gable.rotation.y = Math.PI / 4; gable.position.set(0, h + 0.65, 0);
    g.add(gable);
    // Baca
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), new THREE.MeshLambertMaterial({ color: 0xe3d4be }));
    ch.position.set(w * 0.28, h + 1.45, -d * 0.18); g.add(ch);
    // Pencereler ve panjurlar
    for (const wx of [-1.7, 1.7]) {
      for (const wy of [2.1, 4.0]) {
        if (wy === 2.1 && wx === -1.7 && hasAwning) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.15), winMat);
        win.position.set(wx, wy, d * 0.5 + 0.03); g.add(win);
        for (const sd of [-1, 1]) {
          const sh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.2, 0.08), shutterMat);
          sh.position.set(wx + sd * 0.7, wy, d * 0.5 + 0.05); g.add(sh);
        }
      }
    }
    // Kırmızı-beyaz çizgili tente (futbol oyunundaki o meşhur kafe detayı!)
    if (hasAwning) {
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, 1.9), awningMat);
      aw.position.set(0, 2.45, d * 0.5 + 0.82); aw.rotation.x = -1.05; g.add(aw);
    }
    g.scale.setScalar(scale);
    return g;
  }

  // ---------- 13. Başlangıç Kenarında Seyirciler & Piknik Örtüsü (Yaşayan Hikaye!) ----------
  function addSpectatorPicnic() {
    const r = rng(919);
    const shirtCols = [0xd64538, 0x3a8fb7, 0xf2be42, 0x5d994e, 0xe87d3e];
    for (const side of [1, -1]) {
      const idx = 18;
      const [nx, ny] = TR.nrm(idx);
      const bx = (TR.x[idx] + nx * side * (HW + 58)) * S;
      const bz = (TR.y[idx] + ny * side * (HW + 58)) * S;
      if (!clearOfTrack(bx, bz, HW + 40)) continue;
      // Kırmızı çizgili piknik örtüsü
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: side > 0 ? 0xc84539 : 0x3f849c }));
      mat.position.set(bx, 0.02, bz); mat.rotation.y = -TR.ang[idx]; scene.add(mat);
      // 3 şirin oturan seyirci
      for (let k = -1; k <= 1; k++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 4, 8), new THREE.MeshLambertMaterial({ color: shirtCols[(k + 3 + (side > 0 ? 0 : 2)) % shirtCols.length] }));
        body.position.y = 0.52; body.castShadow = true; g.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf4cfa8 }));
        head.position.y = 1.05; head.castShadow = true; g.add(head);
        const ox = k * 0.95;
        g.position.set(bx + Math.cos(-TR.ang[idx]) * ox + (r() - 0.5) * 0.3, 0, bz - Math.sin(-TR.ang[idx]) * ox + (r() - 0.5) * 0.3);
        g.lookAt(TR.x[idx] * S, 0.6, TR.y[idx] * S);
        scene.add(g);
      }
    }
  }
  addSpectatorPicnic();

  // Köy evleri ve ağaçları pist boyunca güvenli noktalara yerleştir!
  {
    const rd = rng(1212);
    // Köy evleri (başlangıç kadrajını temiz tut, her ~140 segmentte bir)
    let houseCount = 0;
    for (let i = 46; i < n - 30 && houseCount < 26; i += Math.max(120, Math.floor(n / 22))) {
      const side = rd() > 0.5 ? 1 : -1;
      const [nx, ny] = TR.nrm(i);
      const dist = HW + TR.ext(i, side) + 210 + rd() * 140;
      const wx = (TR.x[i] + nx * side * dist) * S;
      const wz = (TR.y[i] + ny * side * dist) * S;
      if (!clearOfTrack(wx, wz, HW + 160)) continue;
      const h = makeVillageHouse(houseCount, 1.35 + rd() * 0.65, rd() > 0.42);
      h.position.set(wx, 0, wz);
      h.lookAt(TR.x[i] * S, 0, TR.y[i] * S);
      scene.add(h);
      houseCount++;
    }

    // Boyalı kümeli ağaçlar (yeşil + sonbahar turuncusu/sarısı)
    let treeCount = 0;
    const targetTrees = Math.min(130, Math.floor(n * 0.045));
    for (let tries = 0; tries < 950 && treeCount < targetTrees; tries++) {
      const i = Math.floor(rd() * n);
      if (i < 22 || i > n - 24) continue;
      const side = rd() > 0.5 ? 1 : -1;
      const [nx, ny] = TR.nrm(i);
      const dist = HW + TR.ext(i, side) + 110 + rd() * 320;
      const wx = (TR.x[i] + nx * side * dist) * S;
      const wz = (TR.y[i] + ny * side * dist) * S;
      if (!clearOfTrack(wx, wz, HW + 88)) continue;
      const pal = rd() < 0.58 ? (rd() < 0.5 ? 0 : 1) : (rd() < 0.55 ? 2 : 3);
      const t = makePainterlyTree(pal, 0.95 + rd() * 1.15);
      t.position.set(wx, 0, wz);
      t.rotation.y = rd() * Math.PI * 2;
      scene.add(t);
      treeCount++;
    }

    // Viraj uyarı okları (ahşap direkli sade kırmızı-krem tabelalar)
    const chevTex = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#fbf3de'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#332418'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#c93a2b';
      c.beginPath(); c.moveTo(30, 18); c.lineTo(96, 64); c.lineTo(30, 110); c.lineTo(54, 64); c.closePath(); c.fill();
    });
    const chevMat = new THREE.MeshBasicMaterial({ map: chevTex, side: THREE.DoubleSide });
    for (let i = 0; i < n; i += 24) {
      if (Math.abs(TR.bend[i]) < 190) continue;
      const side = TR.bend[i] > 0 ? -1 : 1;
      const [nx, ny] = TR.nrm(i);
      const off = HW + TR.ext(i, side) + 18;
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6), postMat);
      post.position.y = 1.1; g.add(post);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), chevMat);
      plate.position.y = 2.05;
      plate.rotation.y = side > 0 ? 0 : Math.PI;
      g.add(plate);
      g.position.copy(P3(TR.x[i] + nx * side * off, TR.y[i] + ny * side * off, 0));
      g.rotation.y = -TR.ang[i] - Math.PI / 2;
      scene.add(g);
    }
  }

  // ---------- 14. Tehlike Pervaneleri (Konturlu Mercan-Kırmızı & Krem Alp Çarkları) ----------
  const fanMeshes = World.fans.map(f => {
    const g = new THREE.Group();
    const hub = ink(new THREE.Mesh(new THREE.CylinderGeometry(f.hub * S, f.hub * S * 1.1, 1.05, 14), toon(0x2d3340)), 0.05);
    hub.position.y = 0.52; hub.castShadow = true; g.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(f.hub * S * 0.55, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf54e3d }));
    cap.position.y = 1.1; g.add(cap);
    const rotor = new THREE.Group(); rotor.position.y = 0.58;
    const bladeGeo = new THREE.BoxGeometry(f.R * S, 0.24, 0.52);
    for (let b = 0; b < f.blades; b++) {
      const holder = new THREE.Group();
      holder.rotation.y = (b / f.blades) * Math.PI * 2;
      const blade = ink(new THREE.Mesh(bladeGeo, toon(b % 2 ? 0xd94432 : 0xfaf2e1)), 0.05);
      blade.position.x = f.R * S * 0.5;
      blade.castShadow = true;
      holder.add(blade);
      rotor.add(holder);
    }
    g.add(rotor);
    g.position.set(f.x * S, 0, f.y * S);
    scene.add(g);
    return { g, rotor, cap };
  });

  // ---------- 15. Havada Süzülen Güneş Tozu & Minik Çiçek Yaprakları ----------
  const PETALS = 150;
  const petGeo = new THREE.PlaneGeometry(0.18, 0.14);
  const petMat = new THREE.MeshBasicMaterial({ color: 0xfff6dd, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
  const petals = new THREE.InstancedMesh(petGeo, petMat, PETALS);
  const pet = [];
  {
    const rp = rng(1414);
    for (let i = 0; i < PETALS; i++) {
      pet.push({ x: rp() * 52, y: rp() * 14, z: rp() * 52, s: 0.45 + rp() * 0.65, f: 0.9 + rp() * 1.4, p: rp() * 6.28 });
    }
  }
  petals.frustumCulled = false;
  scene.add(petals);

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const wrap = (v, m) => ((v % m) + m) % m;
  const sunVec = new THREE.Vector3();

  function update(t, dt) {
    const d = dt || 0.016;
    const tm = (performance.now() / 1000) % 900;
    skyMat.uniforms.uTime.value = tm;
    if (waterUniforms) waterUniforms.uTime.value = tm;
    if (waterfallUniforms) waterfallUniforms.uTime.value = tm;

    // Bulutların yavaş kayışı
    for (const cl of clouds) {
      cl.ang += cl.spd * d;
      cl.sp.position.set(CX + Math.cos(cl.ang) * cl.dist, cl.y, CZ + Math.sin(cl.ang) * cl.dist);
    }

    // Kuşların süzülüşü
    for (const b of birds) {
      b.a += b.spd * d;
      b.m.position.set(CX + Math.cos(b.a) * b.r, b.y + Math.sin(tm * 1.4 + b.ph) * 2.5, CZ + Math.sin(b.a) * b.r);
      b.m.rotation.y = -b.a;
      b.m.rotation.z = Math.sin(tm * 7.5 + b.ph) * 0.22;
    }

    // Pervaneler
    const on = Math.floor(t * 5) % 2;
    World.fans.forEach((f, i) => {
      const m = fanMeshes[i];
      m.rotor.rotation.y = -World.fanAngle(f, t);
      m.cap.visible = !!on;
    });

    // Güneş huzmeleri hafif nefes alsın
    godRays.forEach((r, i) => { r.material.opacity = 0.09 + Math.sin(tm * 0.8 + i) * 0.03; });

    // Kameranın etrafında yüzen polen/yaprak tozları
    const cx = camera.position.x, cz = camera.position.z;
    for (let i = 0; i < PETALS; i++) {
      const p = pet[i];
      const x = cx - 26 + wrap(p.x + Math.sin(tm * p.f + p.p) * 1.8 + tm * 0.9 - cx, 52);
      const y = wrap(p.y - tm * p.s, 14) + 0.15;
      const z = cz - 26 + wrap(p.z + Math.cos(tm * p.f * 0.7 + p.p) * 1.8 - cz, 52);
      e4.set(tm * p.f * 1.8 + p.p, tm * p.f + p.p, p.p);
      q4.setFromEuler(e4);
      m4.compose(v4.set(x, y, z), q4, one);
      petals.setMatrixAt(i, m4);
    }
    petals.instanceMatrix.needsUpdate = true;

    sky.position.copy(camera.position);
  }

  function render() {
    if (cinemaPass) {
      // Güneşin ekrandaki konumunu hesapla → gerçek yönlü güneş halesi!
      camera.getWorldDirection(camFwd);
      const dotSun = camFwd.dot(SUN_DIR);
      cinemaPass.uniforms.uSunVis.value = Math.max(0, (dotSun + 0.15) / 1.15);
      sunVec.copy(camera.position).addScaledVector(SUN_DIR, 1000).project(camera);
      cinemaPass.uniforms.uSunScreen.value.set(sunVec.x * 0.5 + 0.5, sunVec.y * 0.5 + 0.5);
      cinemaPass.uniforms.uBlur.value = fxBlur;
      cinemaPass.uniforms.uChroma.value = fxChroma;
      cinemaPass.uniforms.uTime.value = (performance.now() / 1000) % 900;
      fxBlur = Math.max(0, fxBlur - 0.045);
      fxChroma = Math.max(0, fxChroma - 0.06);
    }
    renderer.info.reset();
    if (level <= 1 && composer) composer.render();
    else renderer.render(scene, camera);
  }

  resize();
  addEventListener('resize', resize);

  return {
    renderer, scene, camera, update, render, resize,
    setQuality, setLevel, setStartLights, setFx, setHeadlight,
    MODES, gpuName, softwareGpu,
    get quality() { return quality; },
    get level() { return level; },
    set onLevel(f) { onLevel = f; },
  };
})();
