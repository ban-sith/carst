'use strict';
// Çizim motoru: ana sahne bir ara görüntüye çizilir, parlama (bloom) eklenir, renk ayarıyla ekrana basılır.
// Bir önceki karenin küçültülmüş hali ıslak yolda yansıma olarak kullanılır.
const Gfx = (() => {
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: 'high-performance' });
  renderer.autoClear = false; renderer.info.autoReset = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .15, 900);
  let gpuName = '';
  try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) {}
  const softwareGpu = /swiftshader|software|basic render|llvmpipe/i.test(gpuName);

  // ---------- ortak uniform'lar ve gölgelendirici parçaları ----------
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uRefl: { value: null }, uPrevVP: { value: new THREE.Matrix4() }, uReflOn: { value: 1 }, uTrainA: { value: 0 }, uTrainB: { value: 0 }, uDay: { value: 0 }, uSun: { value: new THREE.Vector3(-.80, .34, .35).normalize() }, uShL: { value: new THREE.Vector3(.28, -1, .18) } };
  const COMMON = `
uniform float uT,uDay; uniform vec3 uCam,uSun;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 ufuk(vec3 v){float a=max(dot(normalize(v.xz+1e-4),normalize(uSun.xz)),0.);return mix(vec3(.40,.27,.42),vec3(1.05,.50,.22),a*a*a);}
vec3 sis(vec3 c,vec3 wp,float k){float d=distance(wp,uCam);if(uDay>.5)return mix(c,ufuk(wp-uCam),(1.-exp(-pow(d*.00072,1.5)))*k);
 float f=(1.-exp(-d*d*.000016))*k;
 vec3 fc=mix(vec3(.105,.045,.19),vec3(.022,.024,.095),clamp((wp.y-uCam.y)/70.+.05,0.,1.));return mix(c,fc,f);}
`;
  // ---------- modeli tek geometriye çevir ----------
  const KIND = { win: 3, shop: 4, sh: 5, sv: 6, screen: 7, vend: 8, sq: 9, ni: 2, ni2: 10, blinkA: 11, blinkB: 12, chrome: 13, paint: 14, acc: 15, suit: 16, helmet: 17, visor: 18, plate: 19, brake: 20, koltuk: 21, cam_: 22, bez: 23 };
  const lin = c => c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const hex = h => [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  function merge(nodes, partOf) {
    let nv = 0, ni = 0; const ms = [];
    nodes.forEach((node, p) => { node.updateMatrixWorld(true); node.traverse(o => { if (o.isMesh) { ms.push([o, partOf ? partOf(node) : p]); nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } }); });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), kp = new Float32Array(nv * 2), idx = new Uint32Array(ni);
    let v = 0, q = 0; const t = new THREE.Vector3();
    for (const [o, part] of ms) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, m = o.material.name.replace(/\.\d+$/, ''), pre = m.slice(0, 2);
      const kind = pre === 't_' ? 0 : pre === 'n_' ? 1 : KIND[m] || 0, c = pre === 't_' || pre === 'n_' ? hex(m.slice(2)) : [1, 1, 1];
      for (let i = 0; i < P.count; i++) {
        t.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.set([t.x, t.y, t.z], (v + i) * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], (v + i) * 3);
        if (T) uv.set([T.getX(i), 1 - T.getY(i)], (v + i) * 2);          // glTF'de v ters
        col.set(c, (v + i) * 3); kp.set([kind, part], (v + i) * 2);
      }
      for (let i = 0; i < g.index.count; i++) idx[q++] = g.index.getX(i) + v;
      v += P.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aKP', new THREE.BufferAttribute(kp, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  const model = name => merge([GLB.sehir.getObjectByName(name)]);

  // ---------- görüntü zinciri ----------
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (frag, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + frag, depthTest: false, depthWrite: false });
  const mDown = pass('uniform sampler2D t;uniform vec2 p;void main(){vec4 c=texture2D(t,v+p*vec2(-1,-1))+texture2D(t,v+p*vec2(1,-1))+texture2D(t,v+p*vec2(-1,1))+texture2D(t,v+p*vec2(1,1));gl_FragColor=vec4(min(c.rgb*.25,vec3(6.)),1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
  const mBright = pass('uniform sampler2D t;uniform float uDay;void main(){vec3 c=texture2D(t,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75+uDay*.55,1.6+uDay*1.2,l),1.);}', { t: { value: null }, uDay: U.uDay });
  const mBlur = pass('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() } });
  const mFinal = pass(`uniform sampler2D t,b1,b2,b3;uniform float blur,chroma,flash,uT,bl,warp;
void main(){vec2 c=v-.5;float r2=dot(c,c);vec2 u=v;vec3 o;
 if(blur>.01||chroma>.01){o=vec3(0.);float w=smoothstep(.02,.4,r2);for(int i=0;i<6;i++){float k=float(i)/5.;vec2 q=.5+c*(1.-blur*.10*w*k);float s=chroma*.02*sqrt(r2);o+=vec3(texture2D(t,q+c*s).r,texture2D(t,q).g,texture2D(t,q-c*s).b);}o/=6.;}else o=texture2D(t,u).rgb;
 o+=(texture2D(b1,v).rgb*.42+texture2D(b2,v).rgb*.45+texture2D(b3,v).rgb*.42)*bl;
 o*=1.-r2*.55;o=o*1.08;o=(o*(2.51*o+.03))/(o*(2.43*o+.59)+.14);o=mix(o,o*o*(3.-2.*o),.25);
 float g=dot(o,vec3(.3,.6,.1));o=mix(vec3(g),o,1.14);o=pow(max(o,0.),vec3(1./2.2));
 o+=flash;o+=(fract(sin(dot(v+fract(uT),vec2(12.98,78.23)))*43758.5)-.5)*.012;gl_FragColor=vec4(o,1.);}`,
    { t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, blur: { value: 0 }, chroma: { value: 0 }, flash: { value: 0 }, uT: U.uT, bl: { value: 1 }, warp: { value: 0 } });
  const rt = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o));
  let T = {}, W = 1, H = 1;
  // kademeler: çözünürlük, kenar yumuşatma örneği, parlama
  const LV = [{ s: 1, dpr: 1.5, aa: 4, bloom: 1 }, { s: 1, dpr: 1, aa: 4, bloom: 1 }, { s: .85, dpr: 1, aa: 2, bloom: 1 }, { s: .7, dpr: 1, aa: 0, bloom: 1 }, { s: .55, dpr: 1, aa: 0, bloom: 0 }];
  const MODES = ['auto', 'high', 'low', 'min'];
  let quality = 'auto', level = 0, floorLv = 0;
  try { const q = localStorage.getItem('carst4-gfx'); if (MODES.includes(q)) quality = q; } catch (e) {}
  const start = () => quality === 'high' ? 0 : quality === 'low' ? 3 : quality === 'min' ? 4 : softwareGpu ? 4 : /intel|mali|adreno|apple gpu|radeon\(tm\) graphics/i.test(gpuName) ? 2 : 0;
  function resize() {
    const q = LV[level], pr = Math.min(devicePixelRatio || 1, q.dpr) * q.s; W = Math.max(2, Math.round(innerWidth * pr)); H = Math.max(2, Math.round(innerHeight * pr));
    renderer.setSize(W, H, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    for (const k in T) T[k].dispose();
    T = { main: rt(W, H, { depthBuffer: true, stencilBuffer: true, samples: q.aa }), q4: rt(W / 4, H / 4), a: rt(W / 4, H / 4), b: rt(W / 4, H / 4), c: rt(W / 8, H / 8), d: rt(W / 8, H / 8), e: rt(W / 16, H / 16), f: rt(W / 16, H / 16) };
    renderer.properties.get(T.main).__ignoreDepthValues = true; // derinlik/stencil çözümü gereksiz ve çok pahalı (1080p'de ~9 ms)
    U.uRefl.value = T.q4.texture;
  }
  function setLevel(l) { l = clamp(l, 0, LV.length - 1); if (l !== level) { level = l; resize(); if (api.onLevel) api.onLevel(); } }
  function setQuality(q) { quality = q; try { localStorage.setItem('carst4-gfx', q); } catch (e) {} probe = null; setLevel(start()); }
  // otomatik kalite: kare süresi uzarsa bir kademe düşür; düşürmek işe yaramadıysa (ekran zaten yavaşsa) geri al ve bırak
  let acc = 0, cnt = 0, probe = null, hold = 3, locked = false;
  function watch(dt) {
    if (quality !== 'auto' || locked || document.hidden) return;
    if (dt > .2) return; if (hold > 0) { hold -= dt; return; }
    acc += dt; cnt++; if (acc < 2) return;
    const ms = acc / cnt * 1000; acc = cnt = 0;
    if (probe) { if (ms > probe.ms * .93) { locked = true; setLevel(probe.lv); } probe = null; hold = 1; return; }
    if (ms > 18.5 && level < LV.length - 1) { probe = { ms, lv: level }; setLevel(level + (ms > 30 ? 2 : 1)); hold = 1; }
  }
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  const blur = (src, a, b) => { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(1 / a.width, 0); run(mBlur, a); mBlur.uniforms.t.value = a.texture; mBlur.uniforms.d.value.set(0, 1 / a.height); run(mBlur, b); };
  const down = (src, to) => { mDown.uniforms.t.value = src.texture; mDown.uniforms.p.value.set(.5 / to.width * .5, .5 / to.height * .5); run(mDown, to); };
  const fx = { blur: 0, chroma: 0, flash: 0 };
  const vp = new THREE.Matrix4();
  function render() {
    renderer.info.reset(); camera.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    renderer.setRenderTarget(T.main); renderer.clear(); renderer.render(scene, camera);
    U.uPrevVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const f = mFinal.uniforms, on = LV[level].bloom; down(T.main, T.q4);
    if (on) { mBright.uniforms.t.value = T.q4.texture; run(mBright, T.a); blur(T.a, T.b, T.a); down(T.a, T.c); blur(T.c, T.d, T.c); down(T.c, T.e); blur(T.e, T.f, T.e); }
    f.t.value = T.main.texture; f.b1.value = T.a.texture; f.b2.value = T.c.texture; f.b3.value = T.e.texture; f.bl.value = on; f.blur.value = fx.blur; f.chroma.value = fx.chroma; f.flash.value = fx.flash;
    run(mFinal, null);
  }
  const api = { renderer, scene, camera, U, COMMON, merge, model, hex, MODES, gpuName, softwareGpu, fx, render, watch, setQuality, setLevel, get quality() { return quality; }, get level() { return level; }, get size() { return [W, H]; }, onLevel: null };
  level = start(); resize(); addEventListener('resize', resize);
  return api;
})();
