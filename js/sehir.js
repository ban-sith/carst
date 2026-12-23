'use strict';
// Tokyo: gökyüzü, yol, bariyerler, binalar, tabelalar, tünel, tren, pervaneler ve devrilen sokak eşyaları.
const Tokyo = (() => {
  const scene = new THREE.Group(); Gfx.scene.add(scene);
  const { U, COMMON, model, hex } = Gfx, R = rng(4242), Z = TR.Z, N = TR.n;
  const NEON = ['ff2a7f', '17d4ff', '8b46ff', 'ffa51e', '2dffa0', 'ff4038', 'ff5fd0', '3f7bff'].map(hex);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), pick = a => a[(R() * a.length) | 0];

  // ---------- tabela dokusu ----------
  const atlas = (() => {
    const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
    const F = (s, w = '') => `${w} ${s}px "Dela Gothic One","Yu Gothic UI","Meiryo","Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif`;
    const neon = (t, x, y, s, col, mw) => { c.font = F(s); c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = col; c.shadowBlur = 22; c.fillStyle = col; c.fillText(t, x, y, mw); c.shadowBlur = 8; c.fillStyle = '#fff'; c.globalAlpha = .75; c.fillText(t, x, y, mw); c.globalAlpha = 1; c.shadowBlur = 0; };
    const C = ['#ff2a7f', '#17d4ff', '#ffa51e', '#2dffa0', '#ff4038', '#b07bff', '#ffe14a', '#ff5fd0'];
    const solid = ['#d8143c', '#0d5bd0', '#f2b200', '#0f9a56', '#7a22c9', '#e85a10', '#101426', '#f4f1e8'];
    ['ラーメン一番', 'カラオケ館', 'パチンコ 777', '居酒屋 とら', 'コンビニ 24時', 'カート祭り', '回転寿司', 'ゲームセンター', '焼肉ホルモン', '東京カートGP', '薬 くすり', 'たこ焼き', 'ビリヤード', '喫茶 ネオン', 'ドーナツ!', 'タイヤ交換'].forEach((t, i) => {
      const x = (i % 4) * 512, y = (i >> 2) * 128, dark = i % 3 === 0; c.fillStyle = dark ? '#0b0d18' : solid[(i * 5) % 7]; c.fillRect(x, y, 512, 128);
      if (dark) { neon(t, x + 256, y + 68, 72, C[i % 8], 470); c.strokeStyle = C[(i + 3) % 8]; c.lineWidth = 7; c.strokeRect(x + 10, y + 10, 492, 108); }
      else { c.fillStyle = '#fff'; c.font = F(74); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 256, y + 68, 470); c.fillStyle = C[(i + 2) % 8]; c.fillRect(x, y + 116, 512, 12); c.fillRect(x, y, 512, 8); }
    });
    ['ラーメン', 'カラオケ', '居酒屋', '寿司', 'ホテル', 'バー月光', '焼鳥', 'パチンコ', '麻雀', 'カレー', '銭湯', 'ゲーム', '漫画喫茶', '酒場', '薬局', 'カート'].forEach((t, i) => {
      const x = i * 128, y = 512, dark = i % 2 === 0; c.fillStyle = dark ? '#0a0b16' : solid[(i * 3) % 7]; c.fillRect(x, y, 128, 512); const L = [...t], h = 470 / L.length, s = Math.min(104, h * .95);
      L.forEach((q, k) => { const yy = y + 24 + h * (k + .5); q = q === 'ー' ? '|' : q; if (dark) neon(q, x + 64, yy, s, C[(i >> 1) % 8]); else { c.fillStyle = i % 4 === 1 ? '#fff' : '#ffef9a'; c.font = F(s); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q, x + 64, yy); } });
      c.strokeStyle = dark ? C[(i + 3) % 8] : '#fff'; c.lineWidth = 6; c.strokeRect(x + 6, y + 6, 116, 500);
    });
    // dev ekranlar
    [['CARST', 'カート祭り', '#ff2a7f', '#2a0a6a'], ['GO! GO!', '最速は誰だ', '#17d4ff', '#0a2a7a'], ['ÇARP!', 'ぶつかれ!!', '#ffd21e', '#c01848'], ['DRIFT', 'ドリフト王', '#2dffa0', '#30106a']].forEach(([a, b, c1, c2], i) => {
      const x = i * 512, y = 1024, g = c.createLinearGradient(x, y, x + 512, y + 320); g.addColorStop(0, c2); g.addColorStop(1, c1); c.fillStyle = g; c.fillRect(x, y, 512, 320); c.save(); c.beginPath(); c.rect(x, y, 512, 320); c.clip(); c.globalAlpha = .22; c.fillStyle = '#fff'; for (let k = 0; k < 18; k++) { c.beginPath(); c.moveTo(x + 256, y + 160); c.arc(x + 256, y + 160, 420, k * .349, k * .349 + .17); c.fill(); } c.globalAlpha = 1; c.restore();
      c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '118px "Russo One",sans-serif'; c.lineWidth = 18; c.strokeStyle = '#140a28'; c.strokeText(a, x + 256, y + 122, 480); c.fillStyle = '#fff'; c.fillText(a, x + 256, y + 122, 480); c.font = F(64); c.lineWidth = 14; c.strokeText(b, x + 256, y + 238, 480); c.fillStyle = '#ffe14a'; c.fillText(b, x + 256, y + 238, 480);
    });
    [['営業中', '#fff', '#d8143c'], ['神', '#ffd04a', '#1a1c28'], ['激安', '#ffe14a', '#d8143c'], ['生ビール', '#fff', '#e08a00'], ['占い', '#fff', '#7a22c9'], ['定食', '#201010', '#f4f1e8'], ['占', '#fff', '#0d5bd0'], ['止', '#fff', '#d8143c']].forEach(([t, f, b], i) => { const x = i * 256, y = 1344; c.fillStyle = b; c.fillRect(x, y, 256, 256); const L = [...t]; c.fillStyle = f; c.font = F(L.length > 2 ? 78 : L.length > 1 ? 112 : 190); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 128, y + 134, 240); });
    for (let i = 0; i < 2; i++) { const x = i * 256, y = 1600; c.fillStyle = '#e8f4ff'; c.fillRect(x, y, 256, 448); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const xx = x + 14 + k * 39, yy = y + 14 + r * 108; c.fillStyle = C[(r * 3 + k * 5 + i) % 8]; c.beginPath(); c.roundRect(xx, yy + 12, 28, 66, 8); c.fill(); c.fillStyle = '#fff'; c.fillRect(xx, yy + 36, 28, 14); c.fillStyle = '#c8202e'; c.fillRect(xx, yy + 84, 28, 8); } }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t;
  })();

  // ---------- şehir malzemesi ----------
  const VS = `attribute vec3 aCol;attribute vec2 aKP;attribute vec4 iTint;varying vec3 vN,vW,vC,vL,vLN,vT;varying vec2 vUv;varying float vK,vS;
#ifdef KALABALIK
uniform float uT;
#endif
void main(){vK=aKP.x;vC=aCol;vUv=uv;vL=position;vLN=normal;vT=iTint.rgb;vS=iTint.a;vec4 p=vec4(position,1.);
#ifdef KALABALIK
p.y+=abs(sin(uT*(4.+vS*3.)+vS*40.))*.16*step(.2,position.y+.5);p.x+=sin(uT*3.+vS*30.)*.05*position.y;
#endif
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w=M*p;vW=w.xyz;vN=mat3(M)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const FS = COMMON + `uniform sampler2D tA;uniform float uTrainA,uTrainB;varying vec3 vN,vW,vC,vL,vLN,vT;varying vec2 vUv;varying float vK,vS;
vec3 atl(float col,float cols,float w,float h,float y,vec2 f){f=clamp(f,.01,.99);return texture2D(tA,vec2((col+f.x)*w,1.-(y+(1.-f.y)*h)/2048.)).rgb;}
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(uCam-vW);float k=floor(vK+.5);vec3 c=vC;float fk=1.;
 vec3 glow=mix(vec3(1.,.16,.5),vec3(.08,.55,1.),smoothstep(.35,.65,vn(vW.xz*.045)));float low=exp(-max(vW.y,0.)*.13);
 vec2 f=vec2(fract(vUv.x),vUv.y);float si=floor(vUv.x);
 if(k<.5||k==10.||k==13.){if(k==10.)c=vT*.75+.04;if(k==13.)c=vec3(.6,.65,.75);
  float l=dot(n,normalize(vec3(-.35,.8,.45)));l=smoothstep(-.05,.02,l)*.5+smoothstep(.45,.52,l)*.5;
  float side=max(0.,dot(n,normalize(vec3(.6,-.25,.5))))*.5+.5;
  if(uDay>.5){float q=smoothstep(-.05,.05,dot(n,uSun));c*=vec3(.34,.33,.52)+vec3(1.25,.86,.52)*q;gl_FragColor=vec4(sis(c,vW,1.),1.);return;}
  c=c*(vec3(.16,.17,.38)+vec3(.55,.58,.95)*l*.62+glow*low*side*.95);
  c+=pow(1.-max(dot(n,V),0.),3.)*glow*.16*low;
  if(k==13.)c+=smoothstep(.55,.6,dot(n,normalize(V+vec3(.2,1.,.3))))*.6;
 }else if(k==1.){c=vC*1.9;fk=.55;}
 else if(k==2.){float fl=step(.06,vS)+step(.5,fract(sin(floor(uT*9.+vS*70.))*43.))*.8;c=vT*2.1*min(fl,1.);fk=.5;}
 else if(k==3.){vec2 q=vec2(abs(vLN.x)>.6?vL.z:vL.x,vL.y);vec2 sz=vec2(1.55,2.05);
#ifdef UZAK
  q=vec2(abs(n.x)>.6?vW.z:vW.x,vW.y);sz=vec2(2.6,3.2);
#endif
  q/=sz;vec2 id=floor(q),g=fract(q);float r=h21(id+floor(vS*913.)),r2=h21(id*1.7+floor(vS*517.)+7.);
  float fr=smoothstep(.08,.1,g.x)*smoothstep(.92,.9,g.x)*smoothstep(.16,.18,g.y)*smoothstep(.88,.86,g.y);
  float lit=step(.60-.22*step(.5,h11(id.y+vS*99.)),r);
  vec3 in_=mix(vec3(1.,.66,.30),vec3(.45,.82,1.),step(.68,r2));in_=mix(in_,vec3(1.,.35,.65),step(.93,r2));
  float cur=.55+.45*smoothstep(.1,.9,g.y)-.35*step(.6,r2)*step(g.x,.4);
  vec3 dk=mix(vec3(.035,.045,.11),glow*.20,low*.8)+pow(1.-max(dot(n,V),0.),2.)*vec3(.10,.07,.22);
  c=mix(vec3(.05,.055,.12)+glow*low*.10,mix(dk,in_*cur*.82,lit*(.55+.45*r2)),fr);
 }else if(k==4.){float u=vL.x+vL.z*.6;float cell=floor(u/1.9),gx=fract(u/1.9);float r=h11(cell+vS*50.);
  vec3 w=mix(vec3(1.,.72,.38),mix(vec3(.8,.92,1.),vec3(1.,.4,.7),step(.82,r)),step(.5,h11(vS*77.)));
  float fr=smoothstep(.03,.05,gx)*smoothstep(.97,.95,gx);float sh=.55+.45*smoothstep(0.,2.8,vL.y);
  float it=step(.45,vn(vec2(u*6.+cell*9.,floor(vL.y*3.)*3.7)))*step(vL.y,1.9)*.5;c=w*(sh-it*.5)*.62*fr+vec3(.02,.02,.05);fk=.8;}
 else if(k==5.){float i=mod(si+floor(vS*16.)+0.,16.);c=atl(mod(i,4.),4.,.25,128.,floor(i/4.)*128.,f)*1.55;fk=.6;}
 else if(k==6.){float i=mod(si*3.+floor(vS*31.),16.);c=atl(i,16.,.0625,512.,512.,f);float fl=step(.10,fract(vS*7.+si*.37))+step(.55,fract(sin(floor(uT*8.)+vS*70.)*43.));c*=1.6*min(1.,.25+fl);fk=.6;}
 else if(k==7.){float t=uT*.22+vS*4.;float i=mod(floor(t),4.),j=mod(i+1.,4.);float m=smoothstep(.0,.06,fract(t));vec2 g=f;g.x=fract(g.x+(1.-m)*.2);c=mix(atl(mod(i+3.,4.),4.,.25,320.,1024.,f),atl(i,4.,.25,320.,1024.,g),step(f.x,m*1.01));
  vec2 px=fract(vUv*vec2(150.,90.));c*=1.35*(.78+.22*smoothstep(0.,.3,px.x)*smoothstep(0.,.3,px.y));fk=.5;}
 else if(k==8.){c=atl(step(.5,vS),2.,.125,448.,1600.,f)*1.25;}
 else if(k==9.){float i=si>.5?1.:mod(floor(vS*37.),2.)<.5?2.+mod(floor(vS*61.),4.):0.;c=atl(i,8.,.125,256.,1344.,f)*1.1;}
 else if(k==11.||k==12.){float on=(vS<.5?uTrainA:uTrainB)*step(.5,fract(uT*1.6+(k==12.?.5:0.)));c=mix(vec3(.12,.01,.02),vec3(3.,.12,.1),on);}
 gl_FragColor=vec4(sis(c,vW,fk),1.);}`;
  const uni = { uT: U.uT, uCam: U.uCam, uDay: U.uDay, uSun: U.uSun, tA: { value: atlas }, uTrainA: U.uTrainA, uTrainB: U.uTrainB };
  const mk = d => new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FS, defines: d || {}, side: THREE.DoubleSide });
  const mat = mk(), matFar = mk({ UZAK: 1 }), matCrowd = mk({ KALABALIK: 1 });
  // kopyalı çizim: liste [{x,y,z,ry,sx,sy,sz,c,s}]
  const D = new THREE.Object3D();
  function inst(geo, list, m, dyn, parent) {
    if (!list.length) return null; const g = geo.clone(), t = new Float32Array(list.length * 4), im = new THREE.InstancedMesh(g, m || mat, list.length);
    list.forEach((o, i) => { D.position.set(o.x, o.y || 0, o.z); D.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); D.scale.set(o.sx || 1, o.sy || o.sx || 1, o.sz || o.sx || 1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); t.set(o.c || pick(NEON), i * 4); t[i * 4 + 3] = o.s == null ? R() : o.s; });
    g.setAttribute('iTint', new THREE.InstancedBufferAttribute(t, 4)); if (dyn) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; } else im.computeBoundingSphere(); (parent || scene).add(im); return im;
  }
  // büyük listeleri bölgelere ayır: görünmeyen bölge çizilmez
  function sectors(geo, list, m) { const b = {}; for (const o of list) { const k = Math.floor(o.x / 95) + ':' + Math.floor(o.z / 95); (b[k] = b[k] || []).push(o); } for (const k in b) inst(geo, b[k], m); }

  // ---------- neon ışığının yola düşen haritası: her metre ve iki yan için renk ----------
  const LW = 8, light = new Float32Array(N * LW * 4);
  function addLight(s, lat, c, pw, rad) { rad = rad || 7; for (let d = -rad * 2; d <= rad * 2; d++) { const i = TR.wrap(Math.round(s) + d), g = Math.exp(-d * d / (rad * rad)) * pw; for (let j = 0; j < LW; j++) { const l = -WALL + (j + .5) * 2 * WALL / LW, q = g * Math.exp(-((l - lat) ** 2) / 34), o = (i * LW + j) * 4; light[o] += c[0] * q; light[o + 1] += c[1] * q; light[o + 2] += c[2] * q; } } }
  const amb = (s, side, o) => { const i = TR.wrap(Math.round(s)) * LW, a = side < 0 ? 0 : LW - 2; o.setRGB((light[(i + a) * 4] + light[(i + a + 1) * 4]) / 2, (light[(i + a) * 4 + 1] + light[(i + a + 1) * 4 + 1]) / 2, (light[(i + a) * 4 + 2] + light[(i + a + 1) * 4 + 2]) / 2); return o; };

  // ---------- binalar ----------
  const B = [0, 1, 2, 3, 4, 5].map(i => ({ g: model('b' + i), l: [] })); B.forEach(b => { const bb = b.g.boundingBox; b.w = Math.min(14.6, bb.max.x - bb.min.x); b.d = bb.max.z - bb.min.z; });
  const used = [], free = (x, z, r) => used.every(u => (u[0] - x) ** 2 + (u[1] - z) ** 2 > (u[2] + r) ** 2);
  const railOk = (z, r) => Math.abs(z - Haz.T.z) > 3 + r;
  const zone = s => TR.within(s, Z.alley) ? 'alley' : TR.within(s, Z.park) ? 'park' : TR.within(s, Z.tunnel) ? 'tunnel' : TR.within(s, Z.over) ? 'over' : 'city';
  // simgeler önce yer kapar
  const land = [];
  const put = (name, px, pz, sc, ry, r) => { land.push([name, px, pz, sc, ry]); used.push([px, pz, r]); };
  put('kule', 112, 62, .92, .3, 15); put('pagoda', 152, 246, 1, .2, 9);
  { const p = TR.pos(TR.at(128, 0), -16); put('kedi', p.x, p.z, 1.15, Math.atan2(-Math.sin(p.a) * 1 - Math.cos(p.a) * .5, Math.cos(p.a) - Math.sin(p.a) * .5), 5); }
  for (const side of [-1, 1]) for (let s = 0; s < N;) {
    const z = zone(s), p0 = TR.pos(s, 0); if (z === 'park' || z === 'tunnel' || p0.y > 1.6) { s += 6; continue; }
    const opts = z === 'alley' ? [0, 3, 0, 4, 3] : [0, 1, 2, 4, 5, 1, 0], ti = pick(opts), b = B[ti], hw = b.w / 2, gap = z === 'alley' ? 9.6 : 12.2; let ok = false;
    const p = TR.pos(s + hw, side * gap), dx = -Math.sin(p.a) * side, dz = Math.cos(p.a) * side, ry = Math.atan2(-dx, -dz);
    ok = railOk(p.z + dz * b.d / 2, 7); const tx = Math.cos(ry), tz = -Math.sin(ry);
    for (const u of [-1, -.5, 0, .5, 1]) for (const v of [0, .5, 1]) if (ok && TR.dist(p.x + tx * hw * u + dx * b.d * v, p.z + tz * hw * u + dz * b.d * v) < gap - 1) ok = false;
    const cx = p.x + dx * b.d / 2, cz = p.z + dz * b.d / 2; if (ok && !free(cx, cz, Math.max(4.2, hw * .86))) ok = false;
    if (!ok) { s += 3; continue; }
    const c = pick(NEON); b.l.push({ x: p.x, z: p.z, ry, c, sy: ti === 2 ? .8 + R() * .7 : .9 + R() * .3 }); used.push([cx, cz, Math.max(4.2, hw * .86)]);
    addLight(s + hw, side * 9, c, z === 'alley' ? .85 : .55, 6); addLight(s + hw + 2, side * 8, pick(NEON), .35, 4); s += b.w * (Math.abs(TR.curv[TR.wrap(Math.round(s))]) > .02 ? .8 : 1) + .4 + R() * 1.2;
  }
  B.forEach(b => sectors(b.g, b.l));
  // arka plandaki kuleler
  { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), n = g.attributes.position.count, nn = g.attributes.normal, kp = new Float32Array(n * 2), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { kp[i * 2] = Math.abs(nn.getY(i)) > .5 ? 0 : 3; col.set([.03, .035, .08], i * 3); } g.setAttribute('aKP', new THREE.BufferAttribute(kp, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    const l = []; for (let k = 0; k < 2600 && l.length < 330; k++) { const x = -330 + R() * 830, z = -330 + R() * 860, w = 12 + R() * 14, far = TR.dist(x, z); if (far < w * .72 + 21 || !railOk(z, w * .7) || !free(x, z, w * .72)) continue; used.push([x, z, w * .72]); l.push({ x, z, sx: w, sz: 12 + R() * 14, sy: 14 + R() * R() * 70 + Math.min(40, far * .22) }); } sectors(g, l, matFar); }

  for (const [name, x, z, sc, ry] of land) inst(model(name), [{ x, z, ry, sx: sc }]);
  const armG = model('kedikol'), kediL = land.find(l => l[0] === 'kedi'), arm = inst(armG, [{ x: 0, z: 0 }]); arm.frustumCulled = false;
  { const p = TR.pos(TR.at(128, 0), -9); addLight(p ? TR.at(128, 0) : 0, -8, NEON[3], 1.1, 9); }

  // ---------- yol ----------
  const strip = (cols, f, from, to) => { // f(i, c) -> [x,y,z, a,b,c,d]
    const len = from == null ? N : TR.wrap(to - from), P = [], A = [], I = []; for (let q = 0; q <= len; q++) { const i = from == null ? q % N : TR.wrap(from + q); for (let c = 0; c < cols; c++) { const v = f(i, c, q); P.push(v[0], v[1], v[2]); A.push(v[3], v[4], v[5], v[6]); } if (q < len) for (let c = 0; c < cols - 1; c++) { const a = q * cols + c, b = a + cols; I.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const tL = new THREE.DataTexture(light, LW, N, THREE.RGBAFormat, THREE.FloatType); tL.wrapT = THREE.RepeatWrapping;
  const sVS = 'attribute vec4 aD;varying vec4 vD;varying vec3 vW,vN;void main(){vD=aD;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}';
  const roadMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: sVS, uniforms: { uT: U.uT, uCam: U.uCam, tL: { value: tL }, uRefl: U.uRefl, uPrevVP: U.uPrevVP, uReflOn: U.uReflOn },
    fragmentShader: COMMON + `uniform sampler2D tL,uRefl;uniform mat4 uPrevVP;uniform float uReflOn;varying vec4 vD;varying vec3 vW,vN;
float ln(float d,float w){float a=fwidth(d);return 1.-smoothstep(w-a,w+a,abs(d));}
void main(){float s=vD.x,lat=vD.y,cv=vD.z,ex=vD.w,al=abs(lat);vec2 tan2=vec2(cos(0.),0.);
 float g=vn(vW.xz*9.),big=vn(vW.xz*.35),wet=smoothstep(.36,.62,vn(vW.xz*.16+3.)*.7+big*.3);
 vec3 c=vec3(.040,.043,.066)*(.8+.4*g);c*=1.-.25*exp(-pow(al-2.1+sin(s*.05),2.)*1.4);
 float paint=max(ln(al-5.55,.09),ln(lat,.07)*step(.5,fract(s/7.)));
 // yaya geçidi ve başlangıç çizgisi
 float zb=step(abs(s-26.),2.6)*step(.5,fract(lat*.75))*step(al,5.3);paint=max(paint,zb);
 c=mix(c,vec3(.62,.64,.72),paint*(.72+.28*g));
 float ds0=min(s,${N.toFixed(1)}-s);if(ds0<1.1){float q=mod(floor(lat*1.4)+floor((s>600.?s-${N.toFixed(1)}:s)*1.4+10.),2.);c=mix(vec3(.02),vec3(.85),q);}
 // virajın iç kerbi ve dış taraf
 float kr=smoothstep(.022,.03,abs(cv))*step(5.0,al)*step(al,6.25)*step(0.,cv*lat);c=mix(c,mix(vec3(.75,.05,.09),vec3(.8,.82,.88),step(.5,fract(s/2.4))),kr);
 float wk=smoothstep(6.02,6.06,al);c=mix(c,vec3(.10,.10,.15)*(.8+.4*step(.06,fract(s*.8))*step(.08,fract(al*1.2))),wk*(1.-kr));
 // rampa: kayan oklar
 if(ex>.01){float a=step(.5,fract(s*.42-al*.42-uT*1.6));c=mix(vec3(.05,.05,.09),mix(vec3(1.9,.45,.05),vec3(1.9,1.2,.1),ex),a*step(al,5.6));wet=0.;}
 if(ex<-.5){float a=step(.5,fract(lat*.8+vW.y*.8));c=mix(vec3(.02),vec3(1.2,.75,.05),a);wet=0.;}
 vec2 lu=vec2((lat+${WALL})/${2 * WALL},(s+.5)/${N.toFixed(1)});vec3 L=texture2D(tL,lu).rgb;
 vec3 V=normalize(uCam-vW),n=normalize(vN);if(n.y<0.)n=-n;float nd=1./(1.+distance(uCam,vW)*.05);vec3 nn=normalize(n+vec3(vn(vW.xz*2.3)-.5,0.,vn(vW.zx*2.1+9.)-.5)*mix(.075,.016,wet)*nd);
 float fr=pow(1.-max(dot(V,n),0.),4.);float rf=mix(.16,.62,wet)*(.32+.68*fr)*(1.-wk*.7)*(1.-kr*.6);
 c=c*(vec3(.55,.6,1.05)+L*2.2)+L*.028;
 // yansıma: ışını yolun iki yanındaki cephe düzlemine kadar götür, önceki karede oraya bak
 vec3 r=reflect(-V,nn);vec2 lt=vec2(-sin(vD.x*0.),0.);vec3 rl=vec3(0.);
 float hd=length(r.xz)+1e-4;float t=clamp(11./(hd*(.25+abs(fract(big*3.)-.5)*.2)),6.,60.);vec3 hp=vW+r*t;vec4 cp=uPrevVP*vec4(hp,1.);vec2 uv=cp.xy/cp.w*.5+.5;
 float in_=step(0.,cp.w)*smoothstep(0.,.08,uv.x)*smoothstep(1.,.92,uv.x)*smoothstep(1.,.85,uv.y)*uReflOn;
 rl=mix(L*.55+vec3(.03,.02,.07),min(texture2D(uRefl,clamp(uv,.01,.99)).rgb,vec3(2.2)),in_);
 c+=rl*rf*1.25;
 gl_FragColor=vec4(sis(c,vW,1.),1.);}` });
  const inRamp = i => i >= Z.ramp[0] && i <= Z.ramp[1] ? (i - Z.ramp[0]) / 12 : 0;
  const LAT = [-WALL - .1, -3, 3, WALL + .1];
  const roadG = strip(4, (i, c, q) => { const p = TR.pos(i, LAT[c]); return [p.x, p.y + .02, p.z, q, LAT[c], TR.curv[i], inRamp(i)]; }); roadG.computeBoundingSphere();
  { const a = roadG.attributes.aD, i = Z.ramp[1] + 1; for (let c = 0; c < 4; c++) a.setW(i * 4 + c, 0); }
  const road = new THREE.Mesh(roadG, roadMat); scene.add(road);
  // yer
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2).translate(80, -.12, 110), new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uCam: U.uCam }, vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: COMMON + 'varying vec3 vW;void main(){vec2 q=vW.xz;float t=smoothstep(.03,.0,min(fract(q.x*.5),fract(q.y*.5)));vec3 c=vec3(.045,.045,.085)*(.8+.4*vn(q*2.))*(1.-.3*t);c+=mix(vec3(.10,.012,.05),vec3(.01,.05,.10),smoothstep(.35,.65,vn(q*.045)))*.6;gl_FragColor=vec4(sis(c,vW,1.),1.);}' })); scene.add(ground);

  // ---------- bariyerler, üst geçit yanları, tünel ----------
  const barMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: sVS, uniforms: { uT: U.uT, uCam: U.uCam, tL: { value: tL } }, fragmentShader: COMMON + `uniform sampler2D tL;varying vec4 vD;varying vec3 vW,vN;
void main(){float s=vD.x,h=vD.y,sd=vD.z,ty=vD.w;vec3 L=texture2D(tL,vec2(sd>0.?.85:.15,(s+.5)/${N.toFixed(1)})).rgb;vec3 V=normalize(uCam-vW);
 vec3 c;float fk=1.;
 if(ty<.5){c=vec3(.20,.21,.32)*(.75+.25*step(.04,fract(s/3.)));float st=step(.5,fract(s/2.6-h*.35));c=mix(c,mix(vec3(.55,.04,.08),vec3(.62,.64,.72),st),step(.18,h)*step(h,.52));c*=vec3(.5,.55,.95)+L*1.6;
  float nb=smoothstep(.72,.75,h)*smoothstep(.90,.87,h);vec3 nc=normalize(L+vec3(.05,.03,.09));c=mix(c,nc*2.1*(.85+.15*sin(s*.4-uT*5.)),nb);}
 else if(ty<1.5){c=vec3(.13,.135,.22)*(.8+.3*vn(vec2(s*.6,vW.y*1.5)))*(.75+.25*step(.02,fract(s/9.)));c*=1.+exp(-vW.y*.3)*1.2;}
 else if(ty<2.5){float u=h;c=vec3(.22,.2,.3)*(.8+.2*step(.05,fract(s/2.))*step(.05,fract(u*14.)));float bar=smoothstep(.42,.5,fract(s/9.))*smoothstep(1.,.92,fract(s/9.));
  float ring=step(fract(s/13.),.045);vec3 rc=mix(vec3(1.,.1,.5),vec3(.05,.7,1.),step(.5,fract(floor(s/13.)*.5)));float lamp=bar*smoothstep(.035,.03,abs(abs(u-.5)-.13));
  c*=vec3(1.,.62,.3)*.9+rc*exp(-abs(fract(s/13.)-.02)*9.)*1.6;c=mix(c,vec3(2.4,1.7,.9),lamp);c=mix(c,rc*2.4*(.7+.3*sin(uT*4.-s*.2)),ring);fk=.6;}
 else {c=mix(vec3(.05,.13,.07),vec3(.13,.09,.07),step(vD.y,.0))*(.7+.6*vn(vW.xz*1.7+vW.y));c*=vec3(.6,.65,1.)+L*1.2;}
 gl_FragColor=vec4(sis(c,vW,fk),1.);}` });
  const railCut = i => Haz.T.cross.some(c => Math.abs(TR.ds(i, c.i)) < 3.2);
  for (const sd of [-1, 1]) {
    const seg = (a, b) => scene.add(new THREE.Mesh(strip(4, (i, c) => { const p = TR.pos(i, sd * (WALL + (c < 2 ? 0 : .28))), h = c === 0 || c === 3 ? 0 : .95; return [p.x, p.y + h, p.z, i, h, sd, 0]; }, a, b), barMat));
    const [a, b] = Haz.T.cross.map(c => c.i); for (const [q, w] of [[a + 4, b - 4], [b + 4, a - 4]]) { const L = TR.wrap(w - q), k = Math.ceil(L / 170); for (let j = 0; j < k; j++) seg(TR.wrap(q + Math.round(L * j / k)), TR.wrap(q + Math.round(L * (j + 1) / k))); }
    // yüksek yolun yanı: köprüde tabliye, parkta toprak set
    let from = null; for (let i = 0; i <= N; i++) { const up = i < N && TR.y[i] > .12; if (up && from == null) from = i; if (!up && from != null) { const a0 = from; from = null; const len = i - a0; if (len < 2) continue;
      const park = TR.within((a0 + i) >> 1, Z.park), g = strip(3, (j, c) => { const deck = !park && TR.y[j] > 4.6, e = park ? [WALL + .28, WALL + 3.5 + TR.y[j] * 1.6, WALL + 3.5 + TR.y[j] * 1.6] : [WALL + .3, WALL + .3, deck ? 0 : WALL + .3], p = TR.pos(j, sd * e[c]), yy = c === 0 ? p.y : park ? -.1 : deck ? p.y - 1.3 : -.1; return [p.x, yy, p.z, j, park ? 1 : 0, sd, park ? 3 : 1]; }, a0, i); scene.add(new THREE.Mesh(g, barMat)); } }
  }
  { const p = [], g = new THREE.BoxGeometry(2.2, 1, 1.6).translate(0, .5, 0); const kp = new Float32Array(g.attributes.position.count * 2), col = new Float32Array(g.attributes.position.count * 3).fill(.17); g.setAttribute('aKP', new THREE.BufferAttribute(kp, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    for (let s = Z.over[0]; s < Z.tunnel[0] - 20; s += 15) for (const l of [-4.5, 4.5]) { const q = TR.pos(s, l); if (q.y < 4) continue; let ok = true; for (let i = 0; i < N; i += 2) if (TR.y[i] < 3 && Math.hypot(TR.x[i] - q.x, TR.z[i] - q.z) < WALL + 1.6) { ok = false; break; } if (ok) p.push({ x: q.x, z: q.z, ry: -q.a, sy: q.y - .8, sx: 1, sz: 1 }); } inst(g, p); }
  { const [a, b] = Z.tunnel, g = strip(15, (i, c) => { const u = c / 14, t = Math.PI * u, lx = -Math.cos(t) * 8.4, p = TR.pos(i, lx), h = Math.pow(Math.sin(t), .55) * 6.1; return [p.x, p.y + h - .05, p.z, i, u, 0, 2]; }, a, b); scene.add(new THREE.Mesh(g, barMat));
    for (let s = a; s < b; s += 13) addLight(s, 0, NEON[(s / 13 | 0) % 2], .8, 4); for (let s = a; s < b; s += 5) addLight(s, 0, NEON[3], .3, 5);
    // tünel ağızlarında ışıklı çerçeve
    for (const s of [a, b]) { const pts = []; for (let k = 0; k <= 20; k++) { const t = Math.PI * k / 20, p = TR.pos(s, -Math.cos(t) * 8.5); pts.push(V3(p.x, p.y + Math.pow(Math.sin(t), .55) * 6.2, p.z)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .22, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(.2, 1.9, 2.6) })); scene.add(m); } }

  // ---------- sokak süsleri ----------
  const L = { lamba: [], direk: [], fener: [], torii: [], sakura0: [], sakura1: [], kisi: [], otomatD: [], daruma: [], gecit: [] };
  const face = (a, side) => Math.atan2(Math.sin(a) * side, -Math.cos(a) * side);
  for (let s = 8, k = 0; s < N; s += 22, k++) { const z = zone(s); if (z === 'tunnel' || z === 'park' || railCut(s) || TR.within(s, [Z.ramp[0] - 4, Z.ramp[1] + 4])) continue; const sd = k % 2 ? 1 : -1, p = TR.pos(s, sd * 7.75), c = pick(NEON); if (TR.within(s, [15, 45]) || (p.y < 3 && Math.abs(TR.ds(s, Z.over[0] + 171)) < 12)) continue; L.lamba.push({ x: p.x, y: p.y, z: p.z, ry: face(p.a, sd), c }); addLight(s, sd * 4.5, hex('ffd9a0'), .55, 5); }
  const wires = [];
  for (let s = Z.alley[0], k = 0; s < Z.alley[1]; s += 9, k++) { // ara sokak: karşıdan karşıya fener dizileri
    const a = TR.pos(s, -8.6), b = TR.pos(s + (k % 2 ? 3 : -3), 8.6), h = 6.4 + (k % 3) * .5; let q = null; for (let t = 0; t <= 8; t++) { const u = t / 8, y = h - Math.sin(Math.PI * u) * 1.1, p = V3(lerp(a.x, b.x, u), y, lerp(a.z, b.z, u)); if (q) wires.push(q, p); q = p; if (t > 0 && t < 8 && k % 2 === 0) L.fener.push({ x: p.x, y: y - .62, z: p.z, sx: .85 }); } addLight(s, 0, hex('ff5a30'), .35, 5);
    if (k % 3 === 0) { const p = TR.pos(s + 4, (k % 2 ? 1 : -1) * 8.3); L.direk.push({ x: p.x, z: p.z, ry: -p.a }); }
  }
  for (let i = 1; i < L.direk.length; i++) { const a = L.direk[i - 1], b = L.direk[i]; for (const o of [-.8, .8]) { let q = null; for (let t = 0; t <= 6; t++) { const u = t / 6, p = V3(lerp(a.x, b.x, u) + o, 8.5 - Math.sin(Math.PI * u) * .7, lerp(a.z, b.z, u) + o * .3); if (q) wires.push(q, p); q = p; } } }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wires), new THREE.LineBasicMaterial({ color: 0x07070f })));
  for (let s = Z.park[0] + 6, k = 0; s < Z.park[1] - 4; s += 13, k++) { const p = TR.pos(s, 0); if (k % 2 === 0) L.torii.push({ x: p.x, y: p.y - .15, z: p.z, ry: -p.a + Math.PI / 2, sx: 1.02 });
    for (const sd of [-1, 1]) { const q = TR.pos(s + 6 + R() * 4, sd * (10.5 + R() * 3)); if (railOk(q.z, 3) && TR.dist(q.x, q.z) > 9.3) L['sakura' + (R() * 2 | 0)].push({ x: q.x, y: Math.max(0, q.y - 1.5), z: q.z, ry: R() * 6, sx: 1.05 + R() * .5 }); const w = TR.pos(s + 2, sd * 7.9); L.fener.push({ x: w.x, y: w.y + 1.6, z: w.z, sx: .8 }); addLight(s + 2, sd * 7, hex('ff5a30'), .75, 4); addLight(s + 8, sd * 6, hex('ff7fb0'), .4, 5); } }
  for (let k = 0; k < 420; k++) { const x = 40 + R() * 220, z = 232 + R() * 110; if (TR.dist(x, z) < 12 || !railOk(z, 3) || !free(x, z, 3.5)) continue; used.push([x, z, 2.4]); L['sakura' + (R() * 2 | 0)].push({ x, z, ry: R() * 6, sx: 1 + R() * .8 }); }
  // seyirciler: başlangıç meydanında şemsiyeli kalabalık
  for (let s = -46; s < 74; s += .85) for (const sd of [-1, 1]) { if (R() < .28 || (TR.within(TR.wrap(s), [20, 40]) )) continue; const p = TR.pos(s, sd * (8.5 + R() * 2.4)); L.kisi.push({ x: p.x, z: p.z, ry: face(p.a, sd) + (R() - .5), sx: .92 + R() * .2 }); }
  for (const s of [Z.jump + 26, Z.jump + 30, Z.jump + 34, Z.jump + 22]) for (const sd of [-1, 1]) for (let q = 0; q < 6; q++) { const p = TR.pos(s + q * .7, sd * (8.4 + R() * 2)); L.kisi.push({ x: p.x, z: p.z, ry: face(p.a, sd) }); }
  for (let k = 0; k < 7; k++) { const p = TR.pos(TR.at(172, 356) - 24 + k * 8, (k % 2 ? 1 : -1) * 9.4); L.daruma.push({ x: p.x, y: p.y - .4, z: p.z, ry: face(p.a, k % 2 ? 1 : -1), sx: .9 }); }
  Haz.T.cross.forEach((c, k) => { for (const sd of [-1, 1]) { const p = TR.pos(c.i - sd * 5, sd * 7.9); L.gecit.push({ x: p.x, y: p.y, z: p.z, ry: Math.atan2(-Math.cos(p.a) * 1, -Math.sin(p.a) * 1) + (sd > 0 ? 0 : Math.PI), s: k ? .9 : .1 }); } });
  for (const k of ['lamba', 'direk', 'fener', 'torii', 'sakura0', 'sakura1', 'daruma']) sectors(model(k), L[k]);
  inst(model('gecit'), L.gecit); sectors(model('kisi'), L.kisi, matCrowd);
  // ray hattı
  { const g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.position.count; g.setAttribute('aKP', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.3), 3)); const l = [-.75, .75].map(o => ({ x: 120, y: .03, z: Haz.T.z + o, sx: 760, sy: .13, sz: .12 })); inst(g, l).frustumCulled = false; const g2 = g.clone(); g2.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.07), 3)); inst(g2, [{ x: 120, y: -.09, z: Haz.T.z, sx: 760, sy: .12, sz: 3.4 }]).frustumCulled = false; }

  // ---------- başlangıç takı ve ışıkları ----------
  const lampM = [], gate = new THREE.Group();
  { const p = TR.pos(1, 0), G = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); gate.add(m); return m; };
    gate.position.set(p.x, p.y, p.z); gate.rotation.y = -p.a; for (const s of [-1, 1]) { G(.5, 7, .5, [.05, .05, .1], 0, 3.5, s * 8.1); G(.1, 6.6, .12, [2.4, .25, 1.1], -.28, 3.5, s * 8.1); }
    G(.7, 1.9, 16.5, [.03, .03, .07], 0, 6.6, 0); for (const y of [5.72, 7.5]) G(.1, .1, 16.4, [.2, 1.7, 2.4], -.4, y, 0);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 112; const c = cv.getContext('2d'); c.fillStyle = '#0a0a16'; c.fillRect(0, 0, 1024, 112); c.font = '84px "Russo One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('CARST', 512, 60); c.font = '56px "Dela Gothic One","Yu Gothic UI",sans-serif'; c.fillStyle = '#ff4f9a'; c.fillText('東京カート', 190, 60, 300); c.fillText('祭りだ!', 834, 60, 300);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.5), new THREE.MeshBasicMaterial({ map: t })); m.material.color.setScalar(1.5); m.position.set(-.37, 6.62, 0); m.rotation.y = -Math.PI / 2; gate.add(m);
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 12), new THREE.MeshBasicMaterial({ color: 0x140408 })); l.position.set(-.35, 5.1, (k - 1) * 1.1); gate.add(l); lampM.push(l.material); } G(.3, .95, 3.6, [.03, .03, .06], 0, 5.1, 0); scene.add(gate); }
  function setStartLights(st) { lampM.forEach((m, k) => { if (st === 4) m.color.setRGB(.1, 3, .7); else if (k < st) m.color.setRGB(3.2, .1, .12); else m.color.setRGB(.05, .01, .02); }); }

  // ---------- pervaneler ----------
  const fansV = (() => {
    const F = Haz.fans, c = NEON[3]; inst(model('pervane_ayak'), F.map(f => ({ x: f.x, y: f.y, z: f.z, sx: f.R < 2 ? .8 : 1.05, sy: 1 }))); F.forEach(f => addLight(f.s, f.lat, hex('ffb020'), .5, 3));
    const hub = inst(model('pervane_gobek'), F.map(f => ({ x: f.x, y: f.y, z: f.z })), null, true), n = F.reduce((a, f) => a + f.blades, 0), bl = inst(model('pervane_kanat'), Array.from({ length: n }, () => ({ x: 0, z: 0 })), null, true);
    return t => { let q = 0; F.forEach((f, i) => { const a = Haz.fanAngle(f, t); D.rotation.set(0, -a, 0); D.position.set(f.x, f.y, f.z); D.scale.set(1.1, 1, 1.1); D.updateMatrix(); hub.setMatrixAt(i, D.matrix); for (let b = 0; b < f.blades; b++) { D.rotation.y = -(a + b * Math.PI * 2 / f.blades); D.scale.set(f.R, 1.15, Math.min(1.6, f.R * .5)); D.updateMatrix(); bl.setMatrixAt(q++, D.matrix); } }); hub.instanceMatrix.needsUpdate = bl.instanceMatrix.needsUpdate = true; };
  })();
  // ---------- tren ----------
  const train = inst(model('tren'), [0, 1, 2].map(k => ({ x: k * 19, z: 0, ry: Math.PI, c: NEON[4] })), null, true);

  // ---------- gökyüzü ve sakura yaprakları ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: U.uT, uCam: U.uCam }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: COMMON + `varying vec3 d;void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(vec3(.115,.045,.20),vec3(.012,.016,.07),smoothstep(-.02,.55,y));c+=vec3(.20,.045,.16)*exp(-max(y,0.)*11.);
 vec2 q=vec2(atan(v.z,v.x),y);vec2 st=v.xz/(abs(y)+.25)*70.;float s=h21(floor(st));c+=step(.9965,s)*smoothstep(.5,.1,length(fract(st)-.5))*(.5+.5*sin(uT*2.+s*900.))*smoothstep(.08,.3,y);
 vec3 m=normalize(vec3(.72,.36,.30));float a=dot(v,m);float ml=smoothstep(.9945,.9952,a);float cr=vn(v.xy*42.)*.6+vn(v.zy*90.)*.4;c=mix(c,vec3(.95,.86,.72)*(.62+.4*smoothstep(.35,.6,cr)),ml);c+=vec3(.5,.36,.55)*pow(max(a,0.),90.)*.2;
 float cl=vn(vec2(q.x*3.+uT*.004,y*13.))*.6+vn(vec2(q.x*8.-uT*.006,y*30.))*.4;c=mix(c,vec3(.19,.09,.28),smoothstep(.52,.78,cl)*smoothstep(.02,.14,y)*smoothstep(.62,.2,y)*.75);
 float az=q.x;float f1=.115*exp(-pow((az+2.2)*3.1,2.))*1.25;f1=min(f1,.112+vn(vec2(az*60.,1.))*.006);if(y<f1){c=mix(vec3(.10,.06,.21),vec3(.62,.6,.85),smoothstep(.078,.084,y+vn(vec2(az*40.,2.))*.016-.008));}
 float b=floor(az*34.);float hh=.018+.07*pow(h11(b+3.),2.2)+.03*vn(vec2(az*4.,3.));if(y<hh){vec2 w=vec2(fract(az*34.)*6.,y*230.);float l=step(.62,h21(floor(w)+b*7.))*step(.25,fract(w.x))*step(.35,fract(w.y));c=mix(vec3(.045,.03,.12),mix(vec3(1.,.62,.3),vec3(.4,.7,1.),h11(b)),l*.55);}
 gl_FragColor=vec4(c,1.);}` })); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = R(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pt = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, uCam: U.uCam }, vertexShader: 'uniform float uT;uniform vec3 uCam;varying float r;void main(){vec3 b=vec3(44.,16.,44.);r=position.x;vec3 q=position*b+vec3(sin(uT*.7+position.y*40.)*1.5+uT*1.1,-uT*(1.+position.x),cos(uT*.6+position.z*30.)*1.5);q=mod(q-uCam,b)-b*.5+uCam;vec4 v=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(13.,(5.+r*4.)*12./max(1.,-v.z));}', fragmentShader: 'uniform float uT;varying float r;void main(){vec2 p=gl_PointCoord-.5;float a=uT*2.*(r-.3)+r*30.;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;p.x*=1.7+sin(uT*3.+r*50.);if(dot(p,p)>.2)discard;gl_FragColor=vec4(vec3(.95,.42,.60)*(.6+.4*r),.9);}' })); pt.frustumCulled = false; scene.add(pt); }

  // T: {tür: [liste, yükseklik, yarıçap, ağırlık]}. İki pist de kullanır.
  function mkProps(T, mdl, ins) {
    const all = []; for (const t in T) { const g = mdl(t), b = g.boundingBox, l = T[t][0]; if (t === 'koni') b.getSize(new THREE.Vector3()); const cy = (b.max.y + b.min.y) / 2; g.translate(0, -cy, t === 'otomat' ? -.4 : 0); const im = ins(g, l.map(o => ({ x: o.x, y: o.y + (o.up || 0) + cy, z: o.z, ry: o.ry, c: o.c, s: o.sv })), null, true); l.forEach((o, i) => { o.im = im; o.k = i; o.cy = cy; o.r = T[t][2]; o.hv = T[t][3]; o.hx = o.x; o.hy = o.y + (o.up || 0) + cy; o.hz = o.z; o.y = o.hy; o.q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), o.ry); o.hq = o.q.clone(); o.on = 0; all.push(o); }); }
    const act = new Set(), dq = new THREE.Quaternion(), one = V3(1, 1, 1), M = new THREE.Matrix4(), P = V3(), Lc = {};
    const wr = o => { M.compose(P.set(o.x, o.y, o.z), o.q, one); o.im.setMatrixAt(o.k, M); o.im.instanceMatrix.needsUpdate = true; };
    function kick(o, vx, vy, vz) { o.on = 1; o.t = 0; o.vx = vx; o.vy = vy; o.vz = vz; o.wx = (Math.random() - .5) * 14; o.wy = (Math.random() - .5) * 10; o.wz = (Math.random() - .5) * 14; act.add(o); }
    // kart (x,y,z) yarıçapıyla çarpışma; çarpılan eşyaları döndürür
    function hit(x, y, z, vx, vz, r) { let out = null; const sp = Math.hypot(vx, vz); if (sp < 1.5) return null; for (const o of all) { const dx = o.x - x, dz = o.z - z; if (dx > 3 || dx < -3 || dz > 3 || dz < -3 || Math.abs(o.y - o.cy - y) > 1.6 || (o.on && o.t < .25)) continue; const d = Math.hypot(dx, dz); if (d > r + o.r) continue; const k = o.hv === 3 ? .55 : .95, j = (Math.random() - .5) * .5; kick(o, vx * k + dx / (d || 1) * 3 - vz * j * .4, (o.hv === 3 ? 3.4 : 3.5 + Math.random() * 3.5) + sp * .09, vz * k + dz / (d || 1) * 3 + vx * j * .4); (out = out || []).push(o); } return out; }
    // etrafa patlama dalgası
    function blast(x, y, z, r, pw) { for (const o of all) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d < r && Math.abs(o.y - y) < 3) kick(o, dx / (d || 1) * pw * (1 - d / r), 3 + Math.random() * 4, dz / (d || 1) * pw * (1 - d / r)); } }
    function step(dt) { for (const o of act) { o.t += dt; if (o.t > 14) { o.x = o.hx; o.y = o.hy; o.z = o.hz; o.q.copy(o.hq); o.on = 0; act.delete(o); wr(o); continue; } if (o.sl) { continue; }
      o.vy -= 21 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const w = Math.hypot(o.wx, o.wy, o.wz); if (w > .01) { dq.setFromAxisAngle(P.set(o.wx / w, o.wy / w, o.wz / w), w * dt); o.q.premultiply(dq); }
      TR.loc(o.x, o.z, o.s, null, Lc); o.s = Lc.s; const al = Math.abs(Lc.lat); const wl = TR.wl(Lc.s, Lc.lat < 0 ? -1 : 1); if (al > wl - o.r && al < wl + 1 && o.y - Lc.y < 1.1) { const sg = Math.sign(Lc.lat), nx = -Math.sin(Lc.a) * sg, nz = Math.cos(Lc.a) * sg, vn = o.vx * nx + o.vz * nz; if (vn > 0) { o.vx -= nx * vn * 1.6; o.vz -= nz * vn * 1.6; } o.x -= nx * (al - wl + o.r); o.z -= nz * (al - wl + o.r); }
      const gy = TR.gy(Lc, o.x, o.z) + o.r * .9; if (o.y < gy) { o.y = gy; if (o.vy < -2) { o.vy *= -.42; o.wx *= .7; o.wz *= .7; } else { o.vy = 0; } const f = Math.exp(-3.5 * dt); o.vx *= f; o.vz *= f; const g = Math.exp(-5 * dt); o.wx *= g; o.wy *= g; o.wz *= g; } wr(o); } }
    const reset = () => { for (const o of act) { o.x = o.hx; o.y = o.hy; o.z = o.hz; o.q.copy(o.hq); o.on = 0; wr(o); } act.clear(); };
    return { hit, blast, step, reset, all };
  }
  // ---------- devrilen eşyalar: çarpınca uçar, seker, bir süre sonra yerine döner ----------
  const Props = (() => {
    const T = { koni: [[], .55, .3, 0], cop: [[], .5, .32, 1], koli: [[], .45, .36, 0], ayaklitabela: [[], .55, .36, 1], otomat: [[], .95, .6, 3] };
    const add = (t, s, lat, o) => { const p = TR.pos(s, lat); if (railCut(s)) return; T[t][0].push(Object.assign({ t, s, x: p.x, y: p.y, z: p.z, ry: face(p.a, lat > 0 ? 1 : -1) }, o)); };
    for (let i = 0; i < N; i += 1) { const c = TR.curv[i]; if (Math.abs(c) > .033 && i % 4 === 0 && zone(i) !== 'tunnel') add('koni', i, -Math.sign(c) * 6.35); }
    for (let s = Z.alley[0] + 5; s < Z.alley[1]; s += 5.5) { const sd = R() < .5 ? -1 : 1, k = R(); if (k < .3) { add('koli', s, sd * 6.3); add('koli', s + .75, sd * 6.35); add('koli', s + .36, sd * 6.32, { up: .5 }); } else if (k < .55) add('cop', s, sd * 6.4); else if (k < .8) add('ayaklitabela', s, sd * 6.2); else add('otomat', s, sd * 6.55, { c: pick([NEON[5], NEON[7], NEON[1]]) }); }
    for (const s of [30, 60, 95, 190, 380, 400, 560]) { add('ayaklitabela', s, 6.2); add('cop', s + 14, -6.3); add('otomat', s + 24, -6.55, { c: pick([NEON[5], NEON[7]]) }); }
    // caddede yolun ortasına yığılmış koliler: içinden geçmek serbest ve eğlenceli
    for (const s of [Z.jump - 44, TR.at(75, -94)]) for (let a = 0; a < 4; a++) for (let u = 0; u < 4 - a; u++) add('koli', s, (u - (3 - a) / 2) * .68 + (s < 600 ? 2.6 : -2.4), { up: a * .51 });
    return mkProps(T, model, inst);
  })();
  tL.needsUpdate = true; tL.magFilter = THREE.LinearFilter; tL.minFilter = THREE.LinearFilter; if (!Gfx.renderer.extensions.has('OES_texture_float_linear')) { tL.magFilter = tL.minFilter = THREE.NearestFilter; }

  // ---------- her kare ----------
  function update(t, dt) {
    U.uT.value += dt; fansV(t); Props.step(dt); const X = Haz.trainX(t); train.visible = X != null; if (X != null) { train.position.set(X + 9, .05, Haz.T.z); }
    U.uTrainA.value = Haz.trainWarn(t, 0) ? 1 : 0; U.uTrainB.value = Haz.trainWarn(t, 1) ? 1 : 0;
    const [, kx, kz, ks, kr] = kediL; arm.position.set(kx, 0, kz); arm.rotation.y = kr; arm.scale.setScalar(ks); D.position.set(1.75, 3.2, .2); D.rotation.set(Math.sin(U.uT.value * 3.2) * .38, 0, 0); D.scale.setScalar(1); D.updateMatrix(); arm.setMatrixAt(0, D.matrix); arm.instanceMatrix.needsUpdate = true;
  }
  return { root: scene, update, setStartLights, amb, Props, NEON, V3, inst, model, mat, mkProps };
})();
