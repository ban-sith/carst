'use strict';
// Kart: 19 parçanın hepsi tek geometridedir, bir kart 3 çizimle basılır (gövde, mürekkep çizgisi, gölge).
// Köşe gölgelendiricisi gövdeyi büker, burar, ezer, şişirir; her parça ayrıca koparak kendi başına uçabilir.
const COLORS = ['#ff2e4d', '#ff8a1e', '#ffd21e', '#2bd96b', '#16c8e8', '#3a6bff', '#a04bff', '#ff5fc0', '#f4f1ea', '#23262f'];
const PLATES = [['beyaz', 'Beyaz', '#fbf6ea', '#15171f'], ['sari', 'Sarı', '#ffd93a', '#15171f'], ['siyah', 'Siyah', '#1b1e29', '#ffffff'], ['kirmizi', 'Kırmızı', '#d8203a', '#ffffff']];
const PATTERNS = [['duz', 'Düz'], ['serit', 'Şerit'], ['alev', 'Alev'], ['simsek', 'Şimşek'], ['dama', 'Dama'], ['yildiz', 'Yıldız'], ['goz', 'Göz']];
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function sanitizeProfile(p) {
  p = p && typeof p === 'object' ? p : {}; const name = String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Sürücü', has = (l, v, d) => l.some(x => x[0] === v) ? v : d;
  return { name, color: COLORS.includes(p.color) ? p.color : COLORS[0], helmet: COLORS.includes(p.helmet) ? p.helmet : COLORS[8], pattern: has(PATTERNS, p.pattern, 'serit'), horn: has(Snd.HORNS, p.horn, 'dut'),
    num: p.num !== '' && p.num != null && Number.isInteger(+p.num) && +p.num >= 0 && +p.num <= 99 ? +p.num : 1 + hashStr(name) % 98, plate: has(PLATES, p.plate, 'beyaz') };
}
// Kazada kartın alabileceği şekiller. d: [boy, yükseklik, en, şişme, yana bükülme, dikine bükülme, burulma, akordeon]
const FORMS = [
  { id: 'akordeon', ad: 'AKORDEON', d: [.50, 1.32, 1.10, 0, 0, 0, 0, 1] }, { id: 'muz', ad: 'MUZ', d: [1.05, 1, .92, 0, 1.0, .30, 0, .1] }, { id: 'pide', ad: 'PİDE', d: [1.28, .30, 1.42, 0, 0, 0, 0, 0] },
  { id: 'burgu', ad: 'BURGU', d: [1.05, 1, 1, 0, 0, .1, 1.35, 0] }, { id: 'balon', ad: 'BALON', d: [.92, 1.12, 1.0, 1.15, 0, 0, 0, 0] }, { id: 'kiyma', ad: 'KIYMA', d: [.80, .85, 1.12, 0, .3, .1, .5, .5] },
];
const Cars = (() => {
  const { scene, U, COMMON, hex } = Gfx, NP = 19, ND = 8, V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4;
  const nodes = GLB.kart.children.filter(o => /^p\d\d_/.test(o.name)), geo = Gfx.merge(nodes, n => +n.name.slice(1, 3)), PV = [], RAD = [];
  for (const n of nodes) { const i = +n.name.slice(1, 3), p = n.userData.pivot || [0, 0, 0], b = new THREE.Box3().setFromObject(n), s = b.getSize(new V3()); PV[i] = new V3(p[0], p[2], -p[1]); RAD[i] = clamp(Math.min(s.x, s.y, s.z) * .5 + .05, .07, .24); }
  RAD[15] = .24;
  const NAMES = ['şasi', 'burun', 'yan kasa', 'yan kasa', 'ön tampon', 'arka tampon', 'panel', 'motor', 'egzoz', 'koltuk', 'direksiyon', 'teker', 'teker', 'teker', 'teker'];

  const DEF = `uniform vec4 uA[${NP * 3}],uB[${NP * 3}],uDn[${ND}],uDd[${ND}],uSq,uBd;uniform vec3 uPv[4];
vec3 df(vec3 p){for(int i=0;i<${ND};i++){vec3 d=p-uDn[i].xyz;p+=uDd[i].xyz*exp(-dot(d,d)/(uDn[i].w*uDn[i].w+1e-4));}
 p.y-=.25;float a=uBd.z*p.x,c=cos(a),s=sin(a);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);
 float w=sin(p.x*17.)*uBd.w;p.y+=w*.045;p.z*=1.+w*.15;
 float q=length(p*vec3(.75,1.3,1.));p*=1.+uSq.w*exp(-q*q*1.5)*vec3(.55,1.,.8);p*=uSq.xyz;
 if(abs(uBd.x)>.01){float R=1./uBd.x,t=uBd.x*p.x,k=R-p.z;p.x=k*sin(t);p.z=R-k*cos(t);}
 if(abs(uBd.y)>.01){float R=1./uBd.y,t=uBd.y*p.x,k=R-p.y;p.x=k*sin(t);p.y=R-k*cos(t);}
 p.y+=.25;return p;}
vec3 mA(int i,vec3 p){return vec3(dot(uA[i].xyz,p)+uA[i].w,dot(uA[i+1].xyz,p)+uA[i+1].w,dot(uA[i+2].xyz,p)+uA[i+2].w);}
vec3 mB(int i,vec3 p){return vec3(dot(uB[i].xyz,p)+uB[i].w,dot(uB[i+1].xyz,p)+uB[i+1].w,dot(uB[i+2].xyz,p)+uB[i+2].w);}
vec3 rA(int i,vec3 p){return vec3(dot(uA[i].xyz,p),dot(uA[i+1].xyz,p),dot(uA[i+2].xyz,p));}
vec3 rB(int i,vec3 p){return vec3(dot(uB[i].xyz,p),dot(uB[i+1].xyz,p),dot(uB[i+2].xyz,p));}
void yer(out vec3 w,out vec3 n){int p=int(aKP.y+.5),j=p*3;vec3 a=mA(j,position);n=normalize(rA(j,normal));
 if(p>=11&&p<=14){vec3 v=uPv[p-11];w=a+df(v)-v;}
 else{vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),b=cross(n,t);w=df(a);n=normalize(cross(df(a+t*.012)-w,df(a+b*.012)-w));}
 w=mB(j,w);n=normalize(rB(j,n));}`;
  const VS = 'attribute vec3 aCol;attribute vec2 aKP;varying vec3 vN,vW,vC,vP;varying vec2 vUv;varying float vK;' + DEF + 'void main(){vec3 w,n;yer(w,n);vK=aKP.x;vC=aCol;vP=position;vUv=uv;vN=n;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
  const FS = COMMON + `uniform vec3 uPaint,uAcc,uHel,uL,uR,uSide;uniform vec4 uDn[${ND}],uDc[${ND}];uniform sampler2D tK;uniform float uBrake,uSlime,uGhost,uBoost,uHot;varying vec3 vN,vW,vC,vP;varying vec2 vUv;varying float vK;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(uCam-vW);float k=floor(vK+.5);vec3 c=vC;float gl=.25,em=0.;
 if(k==14.){c=uPaint;gl=1.;}else if(k==15.){c=uAcc;gl=.8;}else if(k==16.){c=mix(uPaint,vec3(.92),.08);float st=smoothstep(.012,.0,abs(abs(vP.z)-.075)-.012)*step(.45,vP.y);c=mix(c*.82,uAcc,st);gl=.1;}
 else if(k==17.){c=texture2D(tK,vec2(.5+vUv.x*.5,vUv.y)).rgb;gl=1.;}else if(k==18.){c=vec3(.03,.035,.07);gl=2.;}else if(k==19.){c=texture2D(tK,vec2(clamp(vUv.x,.01,.99)*.5,vUv.y)).rgb;gl=.4;}
 else if(k==20.){c=vec3(.5,.01,.03);em=.35+uBrake*3.;}else if(k==13.){c=mix(vec3(.62,.66,.76),vec3(1.4,.35,.08),uHot);gl=1.8;em=uHot*.7;}
 // darbe izleri: vuranın boyası ve çizikler
 float ks=step(k,16.5);for(int i=0;i<${ND};i++){if(uDc[i].a<.01)continue;vec3 d=vP-uDn[i].xyz;float r=length(d)/(uDn[i].w*1.15);if(r>1.)continue;float s=vn(vec2(d.x*9.+d.z*7.,d.y*70.+d.x*12.)+float(i)*7.),m=vn(vP.xy*22.+vP.z*17.);
  c=mix(c,uDc[i].rgb,smoothstep(.45,.6,s*(1.25-r))*uDc[i].a*ks);c=mix(c,vec3(.42,.45,.52),smoothstep(.60,.66,m*(1.2-r))*.85*ks);}
 float sl=smoothstep(.42,.48,vn(vP.xz*5.+vP.y*4.)*.8+vP.y*.25)*uSlime;c=mix(c,vec3(.25,1.,.08),sl);em=mix(em,.25,sl);
 vec3 sn=uDay>.5?uSun:normalize(vec3(-.35,.8,.45));float l=dot(n,sn);l=smoothstep(-.06,0.,l)*.5+smoothstep(.42,.48,l)*.5;float sd=dot(n,uSide);
 vec3 li=vec3(.17,.18,.34)+vec3(.60,.60,.80)*l+uR*smoothstep(.12,.2,sd)*.55+uL*smoothstep(.12,.2,-sd)*.55;
 if(uDay>.5)li=vec3(.32,.31,.48)+vec3(.80,.56,.35)*l+vec3(.10,.14,.08)*max(-n.y,0.);
 vec3 o=c*li;vec3 r=reflect(-V,n);float rs=dot(r,uSide);
 // sahte yansıma: gökyüzü çizgisi ve iki yandan neon
 o+=gl*(uR*smoothstep(.55,.62,rs)+uL*smoothstep(.55,.62,-rs))*.26*smoothstep(-.1,.2,r.y);o+=gl*vec3(.85,.88,1.)*smoothstep(.80,.84,dot(r,sn))*.38;
 float f=pow(1.-max(dot(n,V),0.),3.);o+=f*(uR*.35+uL*.35+vec3(.10,.08,.25))*.6;o+=c*em;
 o+=uBoost*f*vec3(.2,.9,1.6);o=mix(o,vec3(.6,.9,1.3),uGhost*(.25+.35*f)*(.5+.5*sin(uT*22.)));
 gl_FragColor=vec4(sis(o,vW,1.),1.);}`;
  const VO = 'attribute vec2 aKP;varying vec3 vW;uniform vec3 uCam;' + DEF + 'void main(){vec3 w,n;yer(w,n);float d=distance(w,uCam);w+=n*clamp(d*.0021,.006,.05);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
  const VG = 'attribute vec2 aKP;uniform vec3 uG,uGn,uShL;' + DEF + 'void main(){vec3 w,n;yer(w,n);vec3 L=uShL;w+=L*(dot(uG-w,uGn)/dot(L,uGn));w.y+=.035;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';

  function texture(p) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d'), pl = PLATES.find(x => x[0] === p.plate) || PLATES[0];
    c.fillStyle = pl[2]; c.fillRect(0, 0, 256, 256); c.fillStyle = pl[3]; c.font = '190px "Russo One","Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.num, 128, 142, 226); c.strokeStyle = pl[3]; c.lineWidth = 9; c.strokeRect(9, 9, 238, 238);
    c.save(); c.translate(256, 0); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); c.fillStyle = p.helmet; c.fillRect(0, 0, 256, 256); const a = p.color === p.helmet ? '#15171f' : p.color; c.fillStyle = a;
    if (p.pattern === 'serit') { c.fillRect(0, 96, 256, 26); c.fillRect(0, 134, 256, 9); c.fillRect(118, 0, 20, 90); c.fillRect(0, 0, 10, 90); c.fillRect(246, 0, 10, 90); }
    else if (p.pattern === 'alev') { for (let x = -8; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x - 4, 130, x + 18, 50); c.quadraticCurveTo(x + 16, 130, x + 32, 140); c.lineTo(x + 32, 256); c.fill(); } c.fillStyle = '#ffd21e'; for (let x = 0; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x + 4, 170, x + 14, 120); c.quadraticCurveTo(x + 14, 180, x + 26, 256); c.fill(); } }
    else if (p.pattern === 'simsek') { for (let x = 10; x < 256; x += 64) { c.beginPath(); c.moveTo(x + 24, 20); c.lineTo(x, 128); c.lineTo(x + 18, 122); c.lineTo(x + 6, 220); c.lineTo(x + 42, 96); c.lineTo(x + 22, 102); c.lineTo(x + 42, 20); c.fill(); } }
    else if (p.pattern === 'dama') { for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) if ((x + y) % 2) c.fillRect(x * 21.34, y * 32, 21.34, 32); }
    else if (p.pattern === 'yildiz') { for (let i = 0; i < 10; i++) { const x = 26 + (i % 5) * 51, y = i < 5 ? 70 : 170; c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 22, t = k * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } c.fill(); } }
    else if (p.pattern === 'goz') { for (const x of [30, 226]) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, 90, 26, 34, 0, 0, 7); c.fill(); c.fillStyle = '#15171f'; c.beginPath(); c.arc(x, 82, 13, 0, 7); c.fill(); } }
    c.restore(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function label(p) {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 72; const c = cv.getContext('2d'); c.font = '700 40px Rubik,sans-serif'; const w = Math.min(310, c.measureText(p.name).width + 44); c.fillStyle = 'rgba(10,8,26,.78)'; c.beginPath(); c.roundRect((320 - w) / 2, 8, w, 54, 14); c.fill(); c.fillStyle = p.color === '#23262f' ? '#fff' : p.color; c.fillRect((320 - w) / 2 + 14, 56, w - 28, 5); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.name, 160, 34, 280);
    const t = new THREE.CanvasTexture(cv), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(2.3, .52, 1); s.renderOrder = 20; return s;
  }
  const all = new Set(), NEUT = [1, 1, 1, 0, 0, 0, 0, 0], tM = new M4(), tN = new M4(), tP = new V3(), tP2 = new V3(), tQ = new Q(), tQ2 = new Q(), tS = new V3(), ONE = new V3(1, 1, 1), AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1), COL = new V3(-.788, .616, 0), eu = new THREE.Euler(), Lc = {};
  const rgb = h => new THREE.Color(h);          // sRGB -> doğrusal
  function make(profile) {
    const v4 = n => Array.from({ length: n }, () => new THREE.Vector4()), u = { uT: U.uT, uCam: U.uCam, uDay: U.uDay, uSun: U.uSun, uShL: U.uShL, uA: { value: v4(NP * 3) }, uB: { value: v4(NP * 3) }, uDn: { value: v4(ND) }, uDd: { value: v4(ND) }, uDc: { value: v4(ND) }, uSq: { value: new THREE.Vector4(1, 1, 1, 0) }, uBd: { value: new THREE.Vector4() }, uPv: { value: PV.slice(11, 15) },
      uPaint: { value: rgb(profile.color) }, uAcc: { value: rgb(profile.color === '#f4f1ea' ? '#23262f' : '#f4f1ea') }, uHel: { value: rgb(profile.helmet) }, uL: { value: new THREE.Color() }, uR: { value: new THREE.Color() }, uSide: { value: new V3(0, 0, 1) }, tK: { value: texture(profile) }, uBrake: { value: 0 }, uSlime: { value: 0 }, uGhost: { value: 0 }, uBoost: { value: 0 }, uHot: { value: 0 }, uG: { value: new V3() }, uGn: { value: new V3(0, 1, 0) } };
    const mk = (v, f, o) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: v, fragmentShader: f }, o))); m.frustumCulled = false; scene.add(m); return m; };
    const car = { profile, u, meshes: [mk(VS, FS, { side: THREE.DoubleSide }), mk(VO, COMMON + 'varying vec3 vW;void main(){gl_FragColor=vec4(sis(vec3(.012,.008,.03),vW,.8),1.);}', { side: THREE.BackSide }),
      mk(VG, 'void main(){gl_FragColor=vec4(0.,0.,.02,.55);}', { transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp, side: THREE.DoubleSide })],
      label: label(profile), root: new M4(), rq: new Q(), rp: new V3(), parts: [], cur: NEUT.slice(), tgt: NEUT.slice(), perm: NEUT.slice(), vel: new Array(8).fill(0), dn: 0, form: null, formT: 0, dmg: 0, spin: 0, hx: 0, hz: 0, hvx: 0, hvz: 0, lastV: 0, flail: 0, t: Math.random() * 9, eject: false, visible: true };
    for (let i = 0; i < NP; i++) car.parts.push({ i, on: true, lost: false, p: new V3(), q: new Q(), v: new V3(), w: new V3(), s: 0, back: 0, bt: 0, ox: 0, oy: 0, oz: 0, rx: 0, ry: 0, rz: 0, egg: 0, rat: 0 });
    scene.add(car.label); all.add(car); clean(car); return car;
  }
  function clean(car) {
    car.dmg = 0; car.dn = 0; car.form = null; car.formT = 0; car.eject = false; for (let i = 0; i < 8; i++) { car.cur[i] = car.tgt[i] = car.perm[i] = NEUT[i]; car.vel[i] = 0; } for (let i = 0; i < ND; i++) { car.u.uDn.value[i].set(0, -9, 0, .1); car.u.uDd.value[i].set(0, 0, 0, 0); car.u.uDc.value[i].set(0, 0, 0, 0); }
    for (const p of car.parts) Object.assign(p, { on: true, lost: false, back: 0, ox: 0, oy: 0, oz: 0, rx: 0, ry: 0, rz: 0, egg: 0, rat: 0 });
  }
  function remove(car) { for (const m of car.meshes) { scene.remove(m); m.material.dispose(); } scene.remove(car.label); car.label.material.map.dispose(); car.label.material.dispose(); car.u.tK.value.dispose(); all.delete(car); }
  function show(car, v) { car.visible = v; car.meshes.forEach(m => { m.visible = v; }); car.label.visible = v && car.showLabel; }

  // ---------- hasar ----------
  // Kart eksenindeki (lx ileri, lz sağ) noktaya darbe. Aynı tohum herkeste aynı sonucu verir.
  function hurt(car, o) {
    const R = rng(o.seed | 0), p = clamp(o.p, .05, 1), lx = clamp(o.lx, -1.15, 1.25), lz = clamp(o.lz, -.85, .85), i = car.dn++ % ND, L = Math.hypot(lx, lz * 1.35) || 1, nx = lx / L, nz = lz * 1.35 / L;
    car.u.uDn.value[i].set(lx, .16 + R() * .22, lz, .24 + p * .26); const dep = .10 + p * .30; car.u.uDd.value[i].set(-nx * dep, (R() - .35) * .14 * p, -nz * dep, 0); const c = o.color ? rgb(o.color) : null; car.u.uDc.value[i].set(c ? c.r : .03, c ? c.g : .03, c ? c.b : .04, 1);
    const T = car.perm; if (Math.abs(nx) > Math.abs(nz)) { T[0] = Math.max(.66, T[0] - .13 * p); T[1] = Math.min(1.22, T[1] + .06 * p); T[7] = Math.min(.8, T[7] + .32 * p); T[5] = clamp(T[5] + nx * .10 * p, -.3, .3); car.vel[0] -= 5.5 * p; car.vel[1] += 4 * p; car.vel[7] += 5 * p; }
    else { T[4] = clamp(T[4] - Math.sign(nz) * Math.sign(lx || 1) * .06 * p - Math.sign(nz) * .30 * p, -.8, .8); T[2] = Math.max(.72, T[2] - .08 * p); T[6] = clamp(T[6] + Math.sign(nz) * .16 * p, -.5, .5); car.vel[4] -= Math.sign(nz) * 9 * p; car.vel[2] -= 5 * p; car.vel[1] += 3 * p; car.vel[6] += Math.sign(nz) * 6 * p; }
    car.dmg += p; for (const q of car.parts) if (q.i > 0 && q.i < 11 && R() < p * .5) { q.rx += (R() - .5) * .35 * p; q.rz += (R() - .5) * .45 * p; q.rat = Math.min(1, q.rat + .5 * p); }
    if (p > .45) { const w = car.parts[lx > 0 ? (lz < 0 ? 11 : 12) : (lz < 0 ? 13 : 14)]; w.rx = clamp(w.rx + (lz < 0 ? 1 : -1) * (.18 + R() * .3) * p, -.55, .55); w.egg = Math.min(.24, w.egg + R() * .18 * p); }
    car.hvx += nx * 9 * p; car.hvz += nz * 9 * p;
    if (!car.form) for (let k = 0; k < 8; k++) car.tgt[k] = T[k];
  }
  // tek parça kopar; dünya hızıyla fırlat
  function detach(car, i, vx, vy, vz, sp, R) {
    const p = car.parts[i]; if (!p.on) return; p.on = false; p.back = 0; p.p.copy(PV[i]).applyMatrix4(car.root); p.q.copy(car.rq); p.v.set(vx, vy, vz); p.w.set((R() - .5) * sp, (R() - .5) * sp, (R() - .5) * sp); p.s = car.s || 0; p.rest = 0;
  }
  const LOSE = [5, 4, 2, 3, 6, 1, 8];
  // Büyük dağılma. o: {form, lx, lz, vx, vz, power, seed}
  function blow(car, o) {
    const R = rng((o.seed | 0) + 77), F = FORMS[o.form] || FORMS[0], sg = R() < .5 ? -1 : 1, pw = o.power || 1; car.form = F; car.formT = 0; hurt(car, { lx: o.lx, lz: o.lz, p: .75, seed: o.seed, color: o.color });
    for (let k = 0; k < 8; k++) { car.tgt[k] = F.d[k] * ((k === 4 || k === 6) ? sg : 1); car.vel[k] += (car.tgt[k] - car.cur[k]) * 14; }
    const L = Math.hypot(o.lx, o.lz) || 1, c = Math.cos(car.a), s = Math.sin(car.a), wx = (c * o.lx - s * o.lz) / L, wz = (s * o.lx + c * o.lz) / L, keep = F.id === 'kiyma' ? 0 : F.id === 'balon' ? .55 : .36;
    // gövde panelleri çoğunlukla üstünde kalır ki komik şekil okunsun
    for (let i = 1; i < 15; i++) if (R() > (keep && (i < 4 || i === 6 || i === 9) ? .84 : keep)) { const pv = PV[i], ox = c * pv.x - s * pv.z, oz = s * pv.x + c * pv.z, e = (3 + R() * 5.5) * pw; detach(car, i, o.vx * (.55 + R() * .6) + ox * e - wx * R() * 3.5, 3.5 + R() * 6.5 * pw, o.vz * (.55 + R() * .6) + oz * e - wz * R() * 3.5, i > 10 ? 9 : 17, R); }
    // sürücü koltuktan fırlar, kolları çırpınır
    detach(car, 15, o.vx * .9 - wx * 2, 7.5 + R() * 3.5 * pw, o.vz * .9 - wz * 2, 11, R); car.eject = true; car.headOff = F.id === 'kiyma' || R() < .3; if (car.headOff) detach(car, 16, o.vx * .8 + (R() - .5) * 5, 9 + R() * 4, o.vz * .8 + (R() - .5) * 5, 16, R);
    // bazı parçalar yarış sonuna kadar yolda kalır
    const n = 1 + (R() < .5); let k = 0; for (const i of LOSE) { if (k >= n) break; const p = car.parts[i]; if (!p.lost && !p.on && car.parts.filter(q => q.lost).length < 5) { p.lost = true; k++; } }
    for (const q of car.parts) { if (q.i > 0 && q.i < 11) { q.ox = clamp(q.ox + (R() - .5) * .10, -.12, .12); q.oy = clamp(q.oy + R() * .05, 0, .1); q.rx = clamp(q.rx + (R() - .5) * .5, -.5, .5); q.ry = clamp(q.ry + (R() - .5) * .5, -.5, .5); q.rz = clamp(q.rz + (R() - .5) * .4, -.4, .4); q.rat = Math.min(1, q.rat + .35); } if (q.i > 10 && q.i < 15) { q.egg = Math.min(.26, q.egg + R() * .14); q.rx = clamp(q.rx + (R() - .5) * .5, -.5, .5); } }
    return F;
  }
  // parçalar mıknatıs gibi geri gelir
  function gather(car, dur) { for (const p of car.parts) if (!p.on && !p.lost && !p.back) { p.back = 1; p.bt = 0; p.bd = (dur || .5) * (.6 + .4 * Math.random()); p.sp = p.p.clone(); p.sq = p.q.clone(); } }
  function whole(car) {
    for (const p of car.parts) if (!p.lost) { p.on = true; p.back = 0; } car.eject = false; car.headOff = false;
    if (car.form) { const F = car.form.d; car.form = null; car.relax = 1; for (let k = 0; k < 8; k++) { const dv = car.tgt[k] - NEUT[k]; car.perm[k] = NEUT[k] + clamp((car.perm[k] - NEUT[k]) * .7 + dv * .38, k === 1 ? -.28 : -.36, .55); car.tgt[k] = car.perm[k]; } }
    car.vel[1] += 7; car.vel[0] -= 4;
  }
  // yoldaki kopmuş parçaya çarpınca savur
  function kick(x, y, z, r, vx, vz) { let hit = false; for (const car of all) for (const p of car.parts) if (!p.on && !p.back && p.i !== 15) { const dx = p.p.x - x, dz = p.p.z - z; if (dx * dx + dz * dz < (r + RAD[p.i]) ** 2 && Math.abs(p.p.y - y) < 1) { p.v.set(vx * 1.05 + dx * 4, 3 + Math.random() * 3.5, vz * 1.05 + dz * 4); p.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); p.rest = 0; hit = true; } } return hit; }
  function stepPart(car, p, dt) {
    if (p.back) { p.bt += dt; const t = clamp(p.bt / p.bd, 0, 1), e = t * t * (3 - 2 * t); tP.copy(PV[p.i]).applyMatrix4(car.root); p.p.lerpVectors(p.sp, tP, e); p.p.y += Math.sin(Math.PI * e) * 1.1; p.q.slerpQuaternions(p.sq, car.rq, e); if (t >= 1 && !p.done) { p.on = true; p.back = 0; car.vel[1] -= 1.6; if (car.onClick) car.onClick(p.i); } return; }
    if (p.rest > .6) return; const r = RAD[p.i], wheel = p.i > 10 && p.i < 15; p.v.y -= 19 * dt; p.p.addScaledVector(p.v, dt); const w = p.w.length(); if (w > .01) { tQ.setFromAxisAngle(tP.copy(p.w).divideScalar(w), w * dt); p.q.premultiply(tQ); }
    TR.loc(p.p.x, p.p.z, p.s, null, Lc); p.s = Lc.s; const al = Math.abs(Lc.lat), wl = TR.wl(Lc.s, Lc.lat < 0 ? -1 : 1), inn = al < wl + .9; if (inn && al > wl - r && p.p.y < Lc.y + 1.15) { const sg = Math.sign(Lc.lat), nx = -Math.sin(Lc.a) * sg, nz = Math.cos(Lc.a) * sg, vn = p.v.x * nx + p.v.z * nz; if (vn > 0) { p.v.x -= nx * vn * 1.65; p.v.z -= nz * vn * 1.65; } p.p.x -= nx * (al - wl + r); p.p.z -= nz * (al - wl + r); }
    const gy = TR.gy(Lc, p.p.x, p.p.z) + r; if (p.p.y < gy) { p.p.y = gy; const hit = -p.v.y; if (hit > 1.6) { p.v.y = hit * (wheel ? .56 : p.i === 15 ? .34 : .42); p.w.multiplyScalar(.75); if (hit > 4 && car.onBounce) car.onBounce(p, hit); } else p.v.y = 0; const f = Math.exp(-(wheel ? .7 : 2.6) * dt), g = Math.exp(-(wheel ? .8 : 5) * dt); p.v.x *= f; p.v.z *= f; p.w.multiplyScalar(g); if (wheel) { const sp = Math.hypot(p.v.x, p.v.z); p.w.x = lerp(p.w.x, p.v.z / r * .5, .1); p.w.z = lerp(p.w.z, -p.v.x / r * .5, .1); if (sp < .4) p.rest += dt; } else if (p.v.lengthSq() < .1) p.rest += dt; }
  }
  const setRow = (arr, i, m) => { const e = m.elements; arr[i].set(e[0], e[4], e[8], e[12]); arr[i + 1].set(e[1], e[5], e[9], e[13]); arr[i + 2].set(e[2], e[6], e[10], e[14]); };
  // st: {x,y,z,a,pitch,roll,speed,steer,lean,gas,brake,slime,ghost,boost,s,gy,slope,lift}
  const cL = new THREE.Color();
  function pose(car, st, dt) {
    const u = car.u; car.t += dt; car.a = st.a; car.s = st.s; eu.set(st.roll || 0, -st.a, (st.pitch || 0) + (st.slopeA || 0), 'YZX'); car.rq.setFromEuler(eu); car.rp.set(st.x, st.y, st.z); car.root.compose(car.rp, car.rq, ONE);
    // jöle yayı: hedef şekle doğru sallanarak gider
    if (car.form) car.formT += dt; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let q = 0; q < n; q++) for (let k = 0; k < 8; k++) { car.vel[k] += ((car.tgt[k] - car.cur[k]) * 190 - car.vel[k] * 7.5) * h; car.cur[k] += car.vel[k] * h; }
    const C = car.cur; u.uSq.value.set(clamp(C[0], .35, 1.6), clamp(C[1], .22, 1.7), clamp(C[2], .5, 1.7), clamp(C[3], -.4, 1.6)); u.uBd.value.set(clamp(C[4], -1.3, 1.3), clamp(C[5], -.8, .8), clamp(C[6], -1.8, 1.8), clamp(C[7], -1.2, 1.4));
    car.spin -= st.speed * dt / .195; const acc = dt > 0 ? clamp((st.speed - car.lastV) / dt, -40, 40) : 0; car.lastV = st.speed;
    // kafası sallanan sürücü
    car.hvx += ((-acc * .006 - car.hx) * 130 - car.hvx * 6) * dt; car.hvz += ((-(st.lean || 0) * .10 - car.hz) * 130 - car.hvz * 6) * dt; car.hx = clamp(car.hx + car.hvx * dt, -.7, .7); car.hz = clamp(car.hz + car.hvz * dt, -.7, .7);
    const steer = st.steer || 0, vib = Math.min(1, Math.abs(st.speed) / 20);
    for (const p of car.parts) {
      const i = p.i; let pv = PV[i]; tQ.identity(); tP.copy(pv); tS.set(1, 1, 1);
      if (i > 10 && i < 15) { if (i < 13) tQ.multiply(tQ2.setFromAxisAngle(AY, -steer * .46)); if (p.rx) tQ.multiply(tQ2.setFromAxisAngle(AX, p.rx)); tQ.multiply(tQ2.setFromAxisAngle(AZ, p.on ? car.spin * (i < 13 ? 1.05 : .95) + i : 0)); tS.set(1 + p.egg, 1 - p.egg, 1); if (p.on && st.lift && i === (st.lift > 0 ? 14 : 13)) tP.y += Math.abs(st.lift) * .02; if (p.egg && p.on) tP.y += Math.sin(car.spin * 2) * p.egg * .18; }
      else if (i === 10) tQ.setFromAxisAngle(COL, -steer * 1.7); else if (i === 9) { eu.set(p.on ? -(st.lean || 0) * .035 : 0, 0, 0); tQ.setFromEuler(eu); tP.copy(PV[15]); pv = tP2.copy(PV[15]); }   // koltuk sürücüyle birlikte yatar, ayrı sallanmaz
      else if (i > 0 && i < 10) { eu.set(p.rx, p.ry, p.rz); tQ.setFromEuler(eu); const j = p.rat * vib * .05; tP.set(pv.x + p.ox + Math.sin(car.t * 47 + i) * j * .5, pv.y + p.oy + Math.sin(car.t * 61 + i * 2) * j, pv.z + p.oz); if (p.rat) tQ.multiply(tQ2.setFromAxisAngle(AX, Math.sin(car.t * 38 + i * 3) * j * 1.6)); }
      else if (i > 14) { const fl = car.eject ? 1 : 0; if (i === 15) { eu.set(-(st.lean || 0) * .035, 0, 0); tQ.setFromEuler(eu); } else if (i === 16) { eu.set(car.hz + (fl ? Math.sin(car.t * 19) * .4 : 0), -steer * .30 + (st.look || 0), car.hx); tQ.setFromEuler(eu); tP.y += Math.abs(car.hx) * .05; } else { const sd = i === 17 ? -1 : 1; if (fl) eu.set(sd * Math.sin(car.t * 24 + i) * 1.3, 0, 1.4 + Math.sin(car.t * 21 + i * 2) * 1.2); else if (st.wave && i === 18) eu.set(.35, 0, 1.7 + Math.sin(car.t * 9) * .35); else eu.set(0, 0, sd * steer * .22); tQ.setFromEuler(eu); } }
      tM.compose(tP, tQ, tS); tN.makeTranslation(-pv.x, -pv.y, -pv.z); tM.multiply(tN); setRow(u.uA.value, i * 3, tM);
      if (!p.on) stepPart(car, p, dt); const src = car.eject && (i === 17 || i === 18 || (i === 16 && !car.headOff)) ? car.parts[15] : p; if (src.on) setRow(u.uB.value, i * 3, car.root); else { const v = PV[src.i]; tM.compose(src.p, src.q, ONE).multiply(tN.makeTranslation(-v.x, -v.y, -v.z)); setRow(u.uB.value, i * 3, tM); }
    }
    u.uBrake.value = st.brake ? 1 : 0; u.uSlime.value += ((st.slime ? 1 : 0) - u.uSlime.value) * Math.min(1, dt * 9); u.uGhost.value = st.ghost ? 1 : 0; u.uBoost.value += ((st.boost ? 1 : 0) - u.uBoost.value) * Math.min(1, dt * 8); u.uHot.value += ((st.boost ? 1 : st.gas ? .12 : 0) - u.uHot.value) * Math.min(1, dt * 3);
    const i = TR.wrap(Math.floor(st.s || 0)), a = TR.ang[i], q = Math.min(1, dt * 7 + .02); u.uSide.value.set(-Math.sin(a), 0, Math.cos(a)); const lim = c => { const m = Math.max(c.r, c.g, c.b, 1e-3); if (m > 1.5) c.multiplyScalar(1.5 / m); return c; }; u.uL.value.lerp(lim(City.amb(i, -1, cL)), q); u.uR.value.lerp(lim(City.amb(i, 1, cL)), q);
    u.uG.value.set(st.x, st.gy == null ? st.y : st.gy, st.z); const sl = st.slope || 0; u.uGn.value.set(-Math.cos(a) * sl, 1, -Math.sin(a) * sl).normalize();
    if (car.showLabel) { const d = Gfx.camera.position.distanceTo(car.rp); car.label.visible = car.visible && d > 5 && d < 90; car.label.position.set(st.x, st.y + 1.75 + d * .012, st.z); const k = Math.max(1, d / 13); car.label.scale.set(2.3 * k, .52 * k, 1); }
    const far = Gfx.camera.position.distanceToSquared(car.rp); car.meshes[1].visible = car.visible && far < 3600; car.meshes[2].visible = car.visible && far < 8100;
  }
  return { make, remove, clean, hurt, blow, gather, whole, kick, pose, show, FORMS, NAMES, PV, all };
})();
