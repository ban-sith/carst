'use strict';
// Gerçek yarış kartı modeli (cel-shading), hasar, komple dağılma ve geri toplanma, parçacıklar, fren izleri.
const COLORS = ['#ff2e63', '#ff9f1c', '#ffe156', '#2bff88', '#00e5ff', '#3d5afe', '#b14cff', '#f2f2f2', '#2b2e3b'];
// plaka: [kimlik, ad, zemin, yazı]
const PLATES = [['beyaz', 'Beyaz', '#f4f4ff', '#0b0820'], ['sari', 'Sarı', '#ffe156', '#0b0820'], ['siyah', 'Siyah', '#15102e', '#f4f4ff'], ['kirmizi', 'Kırmızı', '#ff3d6a', '#f4f4ff']];
const PATTERNS = [['duz', 'Düz'], ['serit', 'Şerit'], ['alev', 'Alev'], ['simsek', 'Şimşek'], ['dama', 'Dama'], ['yildiz', 'Yıldız']];

function sanitizeProfile(p) {
  p = p && typeof p === 'object' ? p : {};
  const name = String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Sürücü';
  return {
    name,
    color: COLORS.includes(p.color) ? p.color : COLORS[0],
    helmet: COLORS.includes(p.helmet) ? p.helmet : COLORS[7],
    pattern: PATTERNS.some(x => x[0] === p.pattern) ? p.pattern : 'serit',
    horn: Snd.HORNS.some(h => h[0] === p.horn) ? p.horn : 'dut',
    num: p.num !== '' && p.num != null && Number.isInteger(+p.num) && +p.num >= 0 && +p.num <= 99 ? +p.num : 1 + hashStr(name) % 98,
    plate: PLATES.some(x => x[0] === p.plate) ? p.plate : 'beyaz',
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function darker(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; }

const helmetTexCache = {};
function helmetTex(p) {
  const key = p.helmet + p.pattern + p.color;
  if (helmetTexCache[key]) return helmetTexCache[key];
  const t = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = p.helmet; c.fillRect(0, 0, w, h);
    const acc = p.color === p.helmet ? '#0b0820' : p.color;
    c.fillStyle = acc; c.strokeStyle = acc;
    switch (p.pattern) {
      case 'serit': c.fillRect(0, h * 0.36, w, h * 0.14); c.fillRect(0, h * 0.56, w, h * 0.05); break;
      case 'alev':
        for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + 6, h * 0.5, x + 16, h * 0.25); c.quadraticCurveTo(x + 18, h * 0.6, x + 32, h); c.fill(); }
        c.fillStyle = '#ffe156'; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x + 8, h); c.quadraticCurveTo(x + 12, h * 0.7, x + 16, h * 0.55); c.quadraticCurveTo(x + 18, h * 0.8, x + 26, h); c.fill(); }
        break;
      case 'simsek':
        for (let x = 0; x < w; x += 128) { c.beginPath(); c.moveTo(x + 50, 0); c.lineTo(x + 30, h * 0.55); c.lineTo(x + 55, h * 0.5); c.lineTo(x + 35, h); c.lineTo(x + 75, h * 0.4); c.lineTo(x + 50, h * 0.45); c.lineTo(x + 70, 0); c.fill(); }
        break;
      case 'dama': for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) if (((x + y) / 16) % 2) c.fillRect(x, y, 16, 16); break;
      case 'yildiz':
        for (let k = 0; k < 10; k++) { const cx = (k * 53) % w, cy = 20 + (k * 37) % (h - 40); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.fill(); }
        break;
    }
  });
  helmetTexCache[key] = t;
  return t;
}
function nameTex(name, color) {
  return canvasTex(256, 64, (c, w, h) => {
    c.font = '800 34px "Russo One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = Math.min(w - 8, c.measureText(name).width + 28);
    c.fillStyle = '#0b0820'; c.beginPath(); c.roundRect((w - tw) / 2, 8, tw, h - 16, 20); c.fill();
    c.strokeStyle = color; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fff'; c.fillText(name, w / 2, h / 2 + 2);
  });
}
const numTexCache = {};
function numTex(nr, plate) {
  const key = nr + '|' + plate, pl = PLATES.find(x => x[0] === plate) || PLATES[0];
  if (!numTexCache[key]) numTexCache[key] = canvasTex(128, 128, (c, w) => {
    c.fillStyle = pl[2]; c.beginPath(); c.arc(w / 2, w / 2, w * 0.46, 0, 7); c.fill();
    c.strokeStyle = '#0b0820'; c.lineWidth = 8; c.stroke();
    c.fillStyle = pl[3]; c.font = '800 ' + (String(nr).length > 1 ? 66 : 78) + 'px "Russo One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(nr), w / 2, w / 2 + 6);
  });
  return numTexCache[key];
}

const Cars = (() => {
  const scene = City.scene;
  const ROAD_Y = 0.4 * S;                                   // yol yüzeyinin yüksekliği (sahnedeki yol şeridiyle aynı)
  const M = {
    dark: toon(0x2a2748), metal: toon(0xa6acd6), tire: toon(0x1c1a34), seat: toon(0x3a3566), glove: toon(0x15102e),
    white: toon(0xf4f4ff), engine: toon(0x7d84b0), chrome: toon(0xdfe3ff), red: toon(0xff3d6a), visor: toon(0x15102e),
  };
  const SLIME = toon(0x7dff3a, { emissive: 0x2a8a00, transparent: true, opacity: 0.95 });
  const box = (w, h, d, mat, x, y, z, t) => { const m = ink(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), t); m.position.set(x, y, z); return m; };
  const cyl = (r1, r2, len, mat, axis, x, y, z, seg, t) => {
    const g = new THREE.CylinderGeometry(r1, r2, len, seg || 10);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    const m = ink(new THREE.Mesh(g, mat), t); m.position.set(x, y, z); return m;
  };
  // ince detaylar mürekkep çizgisi olmadan eklenir: üçgen sayısı ve çizim sayısı artmaz (parçanın içinde birleşirler)
  const bx = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const cy = (r, len, mat, axis, x, y, z, seg) => {
    const g = new THREE.CylinderGeometry(r, r, len, seg || 8);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m;
  };
  const HEADL = neon(0xfff0c4, 2.0), TM = {}, tm = hex => TM[hex] || (TM[hex] = toon(hex));
  // kartın altındaki renkli ışık ile farların yola vuran ışığı tek geometride, bütün kartlarda tek malzeme
  const UNDER = new THREE.MeshBasicMaterial({ map: GLOW, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  function underGeo(hex) {
    const a = new THREE.Color(hex).multiplyScalar(0.45), b = new THREE.Color(0xfff0c4).multiplyScalar(0.42), pos = [], col = [], uv = [], idx = [];
    [[-1.8, 1.8, 1.3, a], [0.7, 6.6, 1.9, b]].forEach(([x0, x1, hz, c], q) => {
      pos.push(x0, 0, -hz, x1, 0, -hz, x1, 0, hz, x0, 0, hz); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4, q * 4 + 3, q * 4 + 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const grp = (x, y, z, ...kids) => { const g = new THREE.Group(); g.position.set(x, y, z); kids.forEach(k => g.add(k)); return g; };

  function make(id, profile, target) {
    const p = profile, R = rng(hashStr(id + p.name));
    const PAINT = toon(p.color), PAINT2 = toon(darker(p.color, 0.62)), SUIT = toon(darker(p.color, 0.8));
    const root = new THREE.Group(), tilt = new THREE.Group(), kart = new THREE.Group(), driver = new THREE.Group();
    // sürücü gövdesinin ortasından döner: kazada takla atabilsin
    const dpiv = new THREE.Group(); dpiv.position.set(-0.22, 0.55, 0); driver.position.set(0.22, -0.55, 0); dpiv.add(driver);
    root.add(tilt); tilt.add(kart, dpiv);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: GLOW, color: 0x0b0820, transparent: true, opacity: 0.75, depthWrite: false }));
    shadow.position.y = ROAD_Y + 0.006; shadow.material.polygonOffset = true; shadow.material.polygonOffsetFactor = -2; shadow.material.polygonOffsetUnits = -2; root.add(shadow);
    const under = new THREE.Mesh(underGeo(p.color), UNDER);
    under.position.y = ROAD_Y + 0.01; root.add(under);

    kart.matrixAutoUpdate = false;                              // şasi ezilince matrisi elle kurulur (bkz. shapeKart)
    const pieces = {};
    const add = (key, node) => { kart.add(node); pieces[key] = node; return node; };
    // şasi: taban sacı, boru çerçeve, akslar
    add('floor', grp(0, 0, 0,
      box(1.3, 0.04, 0.6, M.dark, 0.05, 0.15, 0, 0.025),
      cyl(0.035, 0.035, 1.75, M.metal, 'x', 0.05, 0.17, 0.34, 6, 0.02), cyl(0.035, 0.035, 1.75, M.metal, 'x', 0.05, 0.17, -0.34, 6, 0.02),
      cyl(0.03, 0.03, 1.05, M.metal, 'z', 0.82, 0.2, 0, 6, 0.02), cyl(0.035, 0.035, 1.22, M.metal, 'z', -0.62, 0.235, 0, 6, 0.02),
      // pedallar, topuk sacı, arka dişli, yatak kelepçeleri, fren kaliperi
      bx(0.03, 0.15, 0.1, M.metal, 0.63, 0.25, -0.15), bx(0.03, 0.15, 0.1, M.metal, 0.63, 0.25, 0.15), bx(0.32, 0.012, 0.46, M.metal, 0.44, 0.176, 0),
      cy(0.115, 0.022, M.dark, 'z', -0.62, 0.235, 0.25, 12), bx(0.08, 0.12, 0.05, M.red, -0.62, 0.235, 0.35), bx(0.08, 0.12, 0.05, M.red, -0.62, 0.235, -0.35),
      bx(0.08, 0.1, 0.07, M.red, -0.55, 0.32, -0.22)));
    // fren diski: sert frende kızarır (rengi değiştiği için birleşmez)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.018, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x565c8a }));
    disc.position.set(-0.62, 0.235, -0.22); disc.userData.dyn = true; pieces.floor.add(disc);
    const nose = add('nose', grp(0.98, 0.3, 0, box(0.48, 0.2, 0.6, PAINT, 0, 0, 0), box(0.3, 0.03, 0.2, M.white, 0.02, 0.105, 0, 0.01),
      bx(0.04, 0.07, 0.13, HEADL, 0.245, -0.015, -0.19), bx(0.04, 0.07, 0.13, HEADL, 0.245, -0.015, 0.19),              // farlar
      bx(0.4, 0.022, 0.05, PAINT2, 0, 0.102, -0.22), bx(0.4, 0.022, 0.05, PAINT2, 0, 0.102, 0.22), bx(0.03, 0.1, 0.3, M.dark, 0.243, -0.03, 0)));
    nose.rotation.z = -0.16;
    add('fbumper', grp(1.25, 0.2, 0, box(0.15, 0.13, 1.3, PAINT2, 0, 0, 0), box(0.2, 0.1, 0.1, PAINT2, -0.1, 0, 0.6), box(0.2, 0.1, 0.1, PAINT2, -0.1, 0, -0.6),
      bx(0.02, 0.06, 0.34, M.white, 0.078, 0.01, 0), bx(0.16, 0.14, 0.05, M.dark, 0, 0, 0.66), bx(0.16, 0.14, 0.05, M.dark, 0, 0, -0.66)));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: numTex(p.num, p.plate), transparent: true }));
    plate.position.set(0.032, 0.02, 0); plate.rotation.y = Math.PI / 2;
    const nassau = add('nassau', grp(0.54, 0.6, 0, box(0.05, 0.44, 0.46, PAINT, 0, 0, 0), plate, bx(0.056, 0.05, 0.47, PAINT2, 0, 0.2, 0), bx(0.056, 0.03, 0.47, M.white, 0, -0.2, 0)));
    nassau.rotation.z = 0.42;
    const seatBack = box(0.07, 0.48, 0.42, M.seat, -0.24, 0.24, 0); seatBack.rotation.z = 0.22;
    // arkadan gelenler görsün diye koltuğun arkasında da numara
    const plateB = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), plate.material); plateB.position.set(-0.042, 0.02, 0); plateB.rotation.y = -Math.PI / 2; seatBack.add(plateB);
    add('seat', grp(-0.24, 0.22, 0, box(0.42, 0.07, 0.42, M.seat, 0, 0, 0), seatBack, box(0.3, 0.2, 0.05, M.seat, -0.06, 0.1, 0.22), box(0.3, 0.2, 0.05, M.seat, -0.06, 0.1, -0.22),
      cy(0.016, 0.34, M.metal, 'y', -0.33, 0.12, 0.2, 5), cy(0.016, 0.34, M.metal, 'y', -0.33, 0.12, -0.2, 5)));
    add('podL', grp(0.1, 0.27, -0.5, box(0.82, 0.17, 0.24, PAINT, 0, 0, 0), box(0.5, 0.03, 0.1, M.white, 0, 0.09, 0, 0.01),
      bx(0.66, 0.05, 0.012, PAINT2, 0, -0.01, -0.123), bx(0.16, 0.07, 0.014, M.white, 0.2, 0.0, -0.123), bx(0.03, 0.12, 0.2, M.dark, 0.412, 0, 0)));
    add('podR', grp(0.1, 0.27, 0.5, box(0.82, 0.17, 0.24, PAINT, 0, 0, 0), box(0.5, 0.03, 0.1, M.white, 0, 0.09, 0, 0.01),
      bx(0.66, 0.05, 0.012, PAINT2, 0, -0.01, 0.123), bx(0.16, 0.07, 0.014, M.white, 0.2, 0.0, 0.123), bx(0.03, 0.12, 0.2, M.dark, 0.412, 0, 0)));
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.16), neon(0xff2030, 2.2)); tail.position.set(-0.06, 0.02, 0);
    add('rbumper', grp(-0.98, 0.3, 0, box(0.1, 0.1, 1.25, M.dark, 0, 0, 0), tail, bx(0.12, 0.13, 0.12, PAINT2, 0, 0, 0.6), bx(0.12, 0.13, 0.12, PAINT2, 0, 0, -0.6)));
    add('engine', grp(-0.3, 0.2, 0.36, box(0.3, 0.26, 0.24, M.engine, 0, 0.14, 0), cyl(0.09, 0.09, 0.2, M.chrome, 'y', 0.03, 0.36, 0, 8, 0.02), cyl(0.085, 0.085, 0.16, M.red, 'x', 0.25, 0.2, 0, 8, 0.02),
      // soğutma kanatları, buji, çalıştırma kapağı, zincir muhafazası
      bx(0.23, 0.014, 0.23, M.metal, 0.03, 0.31, 0), bx(0.23, 0.014, 0.23, M.metal, 0.03, 0.35, 0), bx(0.23, 0.014, 0.23, M.metal, 0.03, 0.39, 0), bx(0.23, 0.014, 0.23, M.metal, 0.03, 0.43, 0),
      cy(0.02, 0.07, M.white, 'y', 0.03, 0.495, 0, 5), cy(0.085, 0.03, M.dark, 'z', -0.02, 0.14, 0.132, 10), bx(0.4, 0.05, 0.07, M.red, -0.17, 0.12, -0.11)));
    add('exhaust', grp(-0.72, 0.34, 0.45, cyl(0.07, 0.05, 0.55, M.chrome, 'x', 0, 0, 0, 8, 0.02), cy(0.088, 0.2, M.dark, 'x', 0.02, 0, 0, 8), cy(0.042, 0.06, M.dark, 'x', -0.3, 0, 0, 6)));
    add('tank', grp(0.3, 0.25, 0, box(0.2, 0.12, 0.22, M.white, 0, 0, 0, 0.02), cy(0.035, 0.03, M.red, 'y', 0.02, 0.072, 0, 6)));
    // tekerlekler: önler küçük, arkalar geniş slick
    const wheels = [];
    [['wFL', 0.82, -0.56, 0.2, 0.18, 1], ['wFR', 0.82, 0.56, 0.2, 0.18, 1], ['wRL', -0.62, -0.6, 0.235, 0.3, 0], ['wRR', -0.62, 0.6, 0.235, 0.3, 0]].forEach(([key, x, z, r, w, front]) => {
      const steer = new THREE.Group(); steer.position.set(x, r, z);
      const spin = new THREE.Group(); steer.add(spin);
      spin.add(cyl(r, r, w, M.tire, 'z', 0, 0, 0, 14, 0.03), cyl(r * 0.58, r * 0.58, w + 0.02, PAINT, 'z', 0, 0, 0, 8, 0), box(r * 1.05, 0.05, w + 0.04, M.white, 0, 0, 0, 0), cy(r * 0.68, w + 0.01, M.chrome, 'z', 0, 0, 0, 10));
      const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(0xff6a1a).multiplyScalar(1.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      fire.scale.set(0.9, 1.3, 1); fire.position.y = 0.3; fire.visible = false; steer.add(fire);
      add(key, steer);
      wheels.push({ key, steer, spin, front, fire, baseZ: z });
    });

    // sürücü: dağılmada bile yerinde kalır
    // tulum: kemer, omuzluk, boyunluk ve kask desenine uyan süsler
    const ACC = { serit: 0xf4f4ff, alev: 0xff9f1c, simsek: 0xffe156, dama: 0xf4f4ff, yildiz: 0xffe156 }[p.pattern], AM = ACC == null ? PAINT2 : tm(ACC);
    const tk = [box(0.26, 0.48, 0.38, SUIT, 0, 0, 0), bx(0.27, 0.06, 0.39, M.glove, 0, -0.2, 0), bx(0.2, 0.09, 0.46, PAINT2, -0.01, 0.215, 0), bx(0.19, 0.06, 0.26, M.dark, 0, 0.275, 0)];
    if (ACC != null) tk.push(bx(0.02, 0.1, 0.3, AM, -0.132, 0.15, 0));                               // sırtta, koltuğun üstünden görünen şerit
    if (p.pattern === 'serit') tk.push(bx(0.02, 0.36, 0.08, AM, 0.132, 0.02, 0), bx(0.2, 0.36, 0.012, AM, 0, 0.02, 0.192), bx(0.2, 0.36, 0.012, AM, 0, 0.02, -0.192));
    else if (p.pattern === 'alev') tk.push(bx(0.02, 0.12, 0.3, AM, 0.132, -0.1, 0), bx(0.022, 0.1, 0.1, tm(0xffe156), 0.133, 0, -0.08), bx(0.022, 0.14, 0.1, tm(0xffe156), 0.133, 0.02, 0.06));
    else if (p.pattern === 'simsek') { const z = bx(0.02, 0.4, 0.07, AM, 0.132, 0.02, 0); z.rotation.x = 0.5; tk.push(z); }
    else if (p.pattern === 'dama') { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) tk.push(bx(0.02, 0.08, 0.08, (a + b) % 2 ? M.glove : M.white, 0.132, 0.1 - a * 0.08, -0.08 + b * 0.08)); }
    else if (p.pattern === 'yildiz') { const z = bx(0.02, 0.16, 0.16, AM, 0.132, 0.04, 0); z.rotation.x = Math.PI / 4; tk.push(z); }
    const torso = grp(-0.3, 0.62, 0, ...tk); torso.rotation.z = 0.2;
    const leg = z => grp(0.1, 0.36, z, box(0.56, 0.13, 0.14, SUIT, 0, 0, 0), bx(0.13, 0.14, 0.15, PAINT2, 0.03, 0.002, 0), bx(0.26, 0.012, 0.05, AM, 0.14, 0.068, 0));
    const legL = leg(-0.15), legR = leg(0.15);
    legL.rotation.z = legR.rotation.z = 0.14;
    const footL = box(0.1, 0.2, 0.12, M.glove, 0.4, 0.42, -0.15), footR = box(0.1, 0.2, 0.12, M.glove, 0.4, 0.42, 0.15);
    const soles = [bx(0.11, 0.03, 0.125, M.white, 0.4, 0.312, -0.15), bx(0.11, 0.03, 0.125, M.white, 0.4, 0.312, 0.15)];
    const arm = z => grp(-0.03, 0.77, z, box(0.46, 0.09, 0.09, SUIT, 0, 0, 0), bx(0.07, 0.1, 0.1, M.white, 0.17, 0, 0), bx(0.11, 0.1, 0.1, PAINT2, -0.09, 0, 0), bx(0.2, 0.012, 0.05, AM, 0.03, 0.047, 0));
    const armL = arm(-0.19), armR = arm(0.19);
    armL.rotation.set(0, -0.12, -0.08); armR.rotation.set(0, 0.12, -0.08);
    const swPivot = new THREE.Group(); swPivot.position.set(0.21, 0.75, 0); swPivot.rotation.z = -0.9;
    const sw = new THREE.Group();
    const ringM = ink(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 16).rotateY(Math.PI / 2), M.glove), 0.015);
    sw.add(ringM, box(0.03, 0.04, 0.28, M.metal, 0, 0, 0, 0.01), box(0.03, 0.14, 0.04, M.metal, 0, -0.07, 0, 0.01),
      box(0.08, 0.08, 0.08, M.glove, 0, 0.03, -0.15, 0.01), box(0.08, 0.08, 0.08, M.glove, 0, 0.03, 0.15, 0.01));
    swPivot.add(sw, cyl(0.022, 0.022, 0.5, M.metal, 'x', 0.26, 0, 0, 6, 0.012));
    const helmetPivot = new THREE.Group(); helmetPivot.position.set(-0.33, 1.04, 0);
    const helmetLean = new THREE.Group(); helmetPivot.add(helmetLean);
    const hm = ink(new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), toon(0xffffff, { map: helmetTex(p) })), 0.022);
    hm.rotation.y = Math.PI / 2;
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 8, -Math.PI / 2.5, Math.PI / 1.25, Math.PI / 3.1, Math.PI / 3.6), M.visor);
    visor.rotation.y = Math.PI / 2; visor.scale.setScalar(1.07);
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(0.2, 0.05, -0.06); shine.rotation.y = Math.PI / 2 - 0.3;
    // kask: tepe yüzgeci, çene havalığı, arka kanat
    helmetLean.add(hm, visor, shine, bx(0.24, 0.05, 0.03, PAINT, -0.03, 0.2, 0), bx(0.05, 0.07, 0.17, M.dark, 0.18, -0.1, 0), bx(0.05, 0.03, 0.2, PAINT2, -0.2, 0.03, 0));
    const slime = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 7), SLIME); slime.scale.set(1.2, 0.5, 1.15); slime.position.set(-0.3, 1.2, 0); slime.visible = false;
    const slime2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), SLIME); slime2.position.set(0.3, -0.4, 0.2); slime.add(slime2);
    driver.add(torso, legL, legR, footL, footR, ...soles, armL, armR, swPivot, helmetPivot, slime);
    // Çizim çağrılarını azalt: her parçanın içindeki kutular malzemeye göre tek geometride birleşir.
    // Kol, bacak, direksiyon ve kask hareket ettiği için kendi başlarına kalır.
    [armL, armR, legL, legR, swPivot, helmetPivot].forEach(m => { m.userData.dyn = true; });
    [armL, armR, legL, legR, helmetLean].forEach(g => fuseMeshes(g));
    for (const key in pieces) if (key[0] !== 'w') fuseMeshes(pieces[key]);
    wheels.forEach(w => fuseMeshes(w.spin));
    fuseMeshes(sw); fuseMeshes(driver);
    // (renkler köşelere yazıldığı için her parça artık boya + çizgi olarak iki çizimdir)

    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(p.name, p.color), depthTest: false, transparent: true }));
    label.scale.set(2.6, 0.65, 1); label.position.y = 2.0; label.renderOrder = 10; root.add(label);

    // hasar için başlangıç durumu ve rastgele bükülme yönleri
    const bend = ['nose', 'fbumper', 'nassau', 'seat', 'podL', 'podR', 'rbumper', 'engine', 'exhaust', 'tank', 'floor'].map(k => ({ k, m: pieces[k] }));
    bend.push({ k: 'helmet', m: helmetPivot });
    const deform = bend.map(({ k, m }) => ({ k, m, p0: m.position.clone(), r0: m.rotation.clone(), rx: R() * 2 - 1, ry: R() * 2 - 1, rz: R() * 2 - 1 }));
    const camberW = (R() * 4) | 0, toeW = (camberW + 1 + ((R() * 3) | 0)) % 4;

    const sg = new THREE.BufferGeometry(), si = [];
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SCAR_N * 12), 3)); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SCAR_N * 12), 3)); sg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(SCAR_N * 8), 2));
    for (let q = 0; q < SCAR_N; q++) si.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    sg.setIndex(si); sg.setDrawRange(0, 0); sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, 0.3, 0), 1.9);
    const scarMesh = new THREE.Mesh(sg, SCAR_M); scarMesh.visible = false; scarMesh.renderOrder = 1; kart.add(scarMesh);
    (target || scene).add(root);
    const limbs = [armL, armR, legL, legR].map(m => ({ m, r0: m.rotation.clone() }));
    const car = { id, root, tilt, kart, driver, dpiv, limbs, shadow, under, pieces, wheels, slime, label, sw, helmetLean, deform, camberW, toeW, paint: PAINT,
      dmg: 0, mask: 0, dents: 0, detached: {}, exploded: false, spin: 0, tum: 0, tdir: R() < 0.5 ? -1 : 1, limp: false, inks: [], inkOn: true, boing: 0, disc, heat: 0, heatShown: 0, pSp: 0, scars: [], scarMesh, scarMask: -1, scarQ: 0 };
    root.traverse(o => { if (o.userData.ink) car.inks.push(o); });
    car.setDamage = d => setDamage(car, d);
    return car;
  }

  // ---------- İzler: her darbe kartın üstünde kendi izini bırakır ----------
  // Vuranın boyası, çizik, pervane kesiği ve yanığı, bariyerin lastik izi. İz tam darbenin geldiği yerde, o parçanın
  // üstünde durur: parça eğilince onunla eğilir, koparsa onunla gider. Yarış sonunda iki kart asla aynı görünmez.
  // Kart başına tek çizim; izsiz kartta hiç çizim yok.
  const SCAR_N = 24, SCAR_PARTS = ['nose', 'fbumper', 'podL', 'podR', 'rbumper', 'seat'];
  const SCAR_TEX = canvasTex(512, 64, c => {
    const R = rng(4242);
    const cell = (k, f) => { c.save(); c.beginPath(); c.rect(k * 64 + 2, 2, 60, 60); c.clip(); c.translate(k * 64, 0); f(); c.restore(); };
    // 0-1 boya lekesi (beyaz çizilir: rengi vuran karttan gelir)
    for (let k = 0; k < 2; k++) cell(k, () => {
      c.fillStyle = '#fff';
      for (let i = 0; i < 9; i++) { const y = 10 + R() * 44, x = 6 + R() * 18, w = 18 + R() * 30, h = 3 + R() * 7; c.globalAlpha = 0.75 + R() * 0.25; c.beginPath(); c.roundRect(x, y - h / 2, Math.min(w, 58 - x), h, h / 2); c.fill(); }
      c.globalAlpha = 0.95; c.beginPath(); c.ellipse(22 + R() * 16, 32, 13, 9, 0, 0, 7); c.fill();
    });
    // 2-3 çizik
    for (let k = 2; k < 4; k++) cell(k, () => {
      c.strokeStyle = '#fff'; c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const y = 8 + R() * 48, a = (R() - 0.5) * (k === 3 ? 1.6 : 0.35), l = 16 + R() * 34, x = 6 + R() * (52 - l);
        c.globalAlpha = 0.6 + R() * 0.4; c.lineWidth = 0.8 + R() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, Math.max(4, Math.min(60, y + Math.sin(a) * l))); c.stroke();
      }
    });
    // 4 pervane kesiği: koyu yarık, parlak metal kenar, kızgın alt kenar
    cell(4, () => {
      c.fillStyle = '#0b0820'; c.beginPath(); c.moveTo(6, 40);
      for (let x = 6; x <= 58; x += 6) c.lineTo(x, 34 - (x - 6) * 0.25 - R() * 5 - Math.sin((x - 6) / 52 * Math.PI) * 5);
      for (let x = 58; x >= 6; x -= 6) c.lineTo(x, 37 - (x - 6) * 0.25 + R() * 4 + Math.sin((x - 6) / 52 * Math.PI) * 4);
      c.fill();
      c.strokeStyle = '#c9d0ff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(8, 32); c.lineTo(56, 20); c.stroke();
      c.strokeStyle = '#ff7a1a'; c.globalAlpha = 0.85; c.lineWidth = 1.6; c.beginPath(); c.moveTo(10, 44); c.lineTo(56, 32); c.stroke();
    });
    // 5 yanık isi
    cell(5, () => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 28); g.addColorStop(0, 'rgba(8,6,20,.95)'); g.addColorStop(0.5, 'rgba(20,12,24,.75)'); g.addColorStop(0.8, 'rgba(70,34,20,.35)'); g.addColorStop(1, 'rgba(70,34,20,0)'); c.fillStyle = g; c.fillRect(2, 2, 60, 60); });
    // 6-7 bariyerin lastik izi
    for (let k = 6; k < 8; k++) cell(k, () => {
      c.fillStyle = '#0b0820';
      for (let i = 0; i < 7; i++) { const y = 10 + R() * 44, x = 4 + R() * 10, w = 30 + R() * 26, h = 2.5 + R() * 5; c.globalAlpha = 0.55 + R() * 0.4; c.beginPath(); c.roundRect(x, y - h / 2, Math.min(w, 60 - x), h, h / 2); c.fill(); }
    });
  });
  const SCAR_M = new THREE.MeshBasicMaterial({ map: SCAR_TEX, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // yüzey: [parça, merkez, u ekseni, u yarı boyu, v ekseni, v yarı boyu, normal] (parçanın kendi ekseninde)
  const PANELS = {
    F: [['nose', [0, 0.128, 0], [0, 0, 1], 0.28, [1, 0, 0], 0.22, [0, 1, 0]], ['fbumper', [0.092, 0, 0], [0, 0, 1], 0.6, [0, 1, 0], 0.062, [1, 0, 0]]],
    L: [['podL', [0, 0.114, 0], [1, 0, 0], 0.4, [0, 0, 1], 0.115, [0, 1, 0]], ['podL', [0, 0, -0.134], [1, 0, 0], 0.4, [0, 1, 0], 0.082, [0, 0, -1]]],
    R: [['podR', [0, 0.114, 0], [1, 0, 0], 0.4, [0, 0, 1], 0.115, [0, 1, 0]], ['podR', [0, 0, 0.134], [1, 0, 0], 0.4, [0, 1, 0], 0.082, [0, 0, 1]]],
    B: [['rbumper', [-0.084, 0, 0], [0, 0, 1], 0.52, [0, 1, 0], 0.05, [-1, 0, 0]], ['seat', [-0.2747, 0.2323, 0], [0, 0, 1], 0.2, [-0.218, 0.976, 0], 0.23, [-0.976, -0.218, 0]]],
  };
  // lx, lz: darbenin kartın kendi eksenindeki yeri (ileri, sağ). type: 0 boya, 1 çizik, 2 kesik, 3 yanık, 4 lastik izi
  function scar(car, lx, lz, type, colHex, seed) {
    const zone = Math.abs(lz) / 0.62 > Math.abs(lx - 0.15) / 1.15 ? (lz < 0 ? 'L' : 'R') : (lx > 0.15 ? 'F' : 'B');
    const r1 = (seed % 16) / 15, r2 = ((seed >> 4) % 16) / 15, along = zone === 'L' || zone === 'R' ? (lx - 0.1) / 0.4 : lz / 0.6;
    if (car.scars.length >= SCAR_N) car.scars.shift();
    car.scars.push({ zone, pi: seed & 1, u: Math.max(-1, Math.min(1, along + (r1 - 0.5) * 0.3)), v: r2 * 2 - 1, cell: [0, 2, 4, 5, 6][type] + (type === 2 || type === 3 ? 0 : (seed >> 1) & 1),
      col: type === 0 ? colHex : type === 1 ? 0xd9ddff : 0xffffff, size: [0.19, 0.16, 0.2, 0.19, 0.2][type] * (0.8 + r2 * 0.4), flip: (seed >> 2) & 1 });
    car.scarMask = -1;
  }
  const _sp = new THREE.Vector3(), _scol = new THREE.Color();
  function drawScars(car) {
    const g = car.scarMesh.geometry, P = g.attributes.position.array, C = g.attributes.color.array, U = g.attributes.uv.array;
    let q = 0;
    for (const s of car.scars) {
      const list = PANELS[s.zone];
      let pn = list[s.pi];
      if (car.detached[pn[0]]) { pn = list[1 - s.pi]; if (car.detached[pn[0]]) continue; }    // parça koptuysa izi de onunla gitti
      const piece = car.pieces[pn[0]];
      if (!piece.visible) continue;
      piece.updateMatrix();
      const c0 = pn[1], ua = pn[2], hu = pn[3], va = pn[4], hv = pn[5], na = pn[6];
      const hw = Math.min(s.size, hu), hh = Math.min(s.size * 0.62, hv), cu = s.u * (hu - hw), cv = s.v * (hv - hh), lift = 0.0015 + q * 0.0002;
      const u0 = (s.cell + (s.flip ? 1 : 0)) / 8, u1 = (s.cell + (s.flip ? 0 : 1)) / 8;
      _scol.setHex(s.col);
      for (let k = 0; k < 4; k++) {
        const du = (k === 0 || k === 3 ? -hw : hw) + cu, dv = (k < 2 ? -hh : hh) + cv, o = q * 4 + k;
        _sp.set(c0[0] + ua[0] * du + va[0] * dv + na[0] * lift, c0[1] + ua[1] * du + va[1] * dv + na[1] * lift, c0[2] + ua[2] * du + va[2] * dv + na[2] * lift).applyMatrix4(piece.matrix);
        P[o * 3] = _sp.x; P[o * 3 + 1] = _sp.y; P[o * 3 + 2] = _sp.z;
        C[o * 3] = _scol.r * 0.9; C[o * 3 + 1] = _scol.g * 0.9; C[o * 3 + 2] = _scol.b * 0.9;
        U[o * 2] = k === 0 || k === 3 ? u0 : u1; U[o * 2 + 1] = k < 2 ? 0 : 1;
      }
      q++;
    }
    g.setDrawRange(0, q * 6); car.scarQ = q;
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.uv.needsUpdate = true;
  }

  // Hasar: her sert darbede, çarpmanın geldiği yöne en yakın parça kopar ve o taraf ezilir.
  // Sol ön teker en son gider. Durum tek sayıya sığar (hasar | kopanlar | ezikler) ve ağdan öyle gider.
  const PARTS = ['fbumper', 'podL', 'nassau', 'podR', 'rbumper', 'nose', 'exhaust', 'tank', 'wFL'];
  const PPOS = { fbumper: [1.25, 0], podL: [0.1, -0.5], nassau: [0.54, 0], podR: [0.1, 0.5], rbumper: [-0.98, 0], nose: [0.98, 0], exhaust: [-0.72, 0.45], tank: [0.3, 0], wFL: [0.82, -0.56] };
  const MAXDMG = 12;
  function pickPart(car, d, dir) {
    let best = -1, bs = -1e9;
    for (let i = 0; i < PARTS.length; i++) {
      if (car.mask & (1 << i)) continue;
      const k = PARTS[i];
      if (k === 'wFL') { if (d < 10) continue; } else if (d > 8) continue;
      const p = PPOS[k], sc = dir ? p[0] * dir[0] + p[1] * dir[1] - i * 0.01 : -i;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }
  // dir: kartın kendi ekseninde darbenin geldiği yön [ileri, sağ]; bilinmiyorsa null
  function hit(car, d, dir) {
    const i = pickPart(car, d, dir);
    let mask = car.mask, dents = car.dents;
    if (i >= 0) mask |= 1 << i;
    if (dir) {
      const sh = zoneOf(dir);
      if (sh >= 0 && ((dents >> sh) & 3) < 3) dents += 1 << sh;
    }
    car.boing = 1;
    return apply(car, d, mask, dents);
  }
  // darbenin geldiği taraf: ön 0, sol 2, sağ 4, arka 6 (ezik bitlerinin yeri)
  const zoneOf = dir => Math.abs(dir[0]) >= Math.abs(dir[1]) ? (dir[0] > 0 ? 0 : 6) : (dir[1] < 0 ? 2 : 4);
  // Wreckfest tadı: parça kopmasa da her tokuşmada kart o taraftan ezilir. Ezik bir kademe arttıysa true döner.
  function dent(car, dir) {
    const sh = zoneOf(dir);
    if (((car.dents >> sh) & 3) >= 3) { car.boing = Math.max(car.boing || 0, 0.6); return false; }
    car.boing = 1;
    apply(car, car.dmg, car.mask, car.dents + (1 << sh));
    return true;
  }
  // Şasinin tamamı eğilir: yandan yiyen kart paralelkenara, önden ya da arkadan yiyen akordeona döner.
  // boing: darbeden sonra kısa süre jöle gibi titreme.
  const _km = new THREE.Matrix4();
  function shapeKart(car) {
    const d = car.dents, eF = (d & 3) / 3, eL = ((d >> 2) & 3) / 3, eR = ((d >> 4) & 3) / 3, eB = ((d >> 6) & 3) / 3;
    const b = car.boing > 0 ? Math.sin(car.boing * 22) * car.boing * 0.11 : 0;
    const sx = (1 - 0.13 * eF - 0.1 * eB) * (1 - b), sy = (1 + 0.1 * (eF + eB) + 0.05 * (eL + eR)) * (1 + b * 1.3), sz = (1 - 0.1 * (eL + eR)) * (1 - b * 0.5);
    const shear = 0.3 * (eL - eR) * car.tdir + 0.12 * (eF - eB) * car.tdir;       // x, z ile kayar: bir yan öne, bir yan geriye
    const skew = 0.16 * (eR - eL);                                                // z, x ile kayar: burun bir yana döner
    _km.set(sx, 0, shear, 0.06 * (eB - eF),
            0, sy, 0, 0,
            skew, 0, sz, 0,
            0, 0, 0, 1);
    car.kart.matrix.copy(_km); car.kart.matrixWorldNeedsUpdate = true;
  }
  const pack = car => car.dmg | (car.mask << 4) | (car.dents << 13);
  const setState = (car, pk) => { if (((pk >> 13) & 255) !== car.dents) car.boing = 1; return apply(car, Math.min(MAXDMG, pk & 15), (pk >> 4) & 511, (pk >> 13) & 255); };
  function setDamage(car, d) { let gone = []; for (let x = car.dmg + 1; x <= d; x++) gone = gone.concat(hit(car, x, null)); return gone; }
  function apply(car, d, mask, dents) {
    const gone = [];
    for (let i = 0; i < PARTS.length; i++) {
      const k = PARTS[i];
      if ((mask & (1 << i)) && !car.detached[k]) { car.detached[k] = true; if (car.pieces[k].visible) gone.push(car.pieces[k]); car.pieces[k].visible = false; }
    }
    car.dmg = d; car.mask = mask; car.dents = dents; car.scarMask = -1;
    const e = Math.min(1, d / 9), eF = Math.max(e * 0.3, (dents & 3) / 3), eL = Math.max(e * 0.3, ((dents >> 2) & 3) / 3), eR = Math.max(e * 0.3, ((dents >> 4) & 3) / 3), eB = ((dents >> 6) & 3) / 3;
    for (const f of car.deform) {
      const m = f.m, amp = f.k === 'floor' ? 0.1 : f.k === 'helmet' ? 0.4 : f.k === 'seat' ? 0.25 : f.k === 'engine' ? 0.3 : 0.6;
      m.rotation.set(f.r0.x + f.rx * amp * e, f.r0.y + f.ry * amp * e, f.r0.z + f.rz * amp * e);
      m.position.set(f.p0.x + f.ry * 0.07 * e, f.p0.y + Math.abs(f.rz) * 0.05 * e, f.p0.z + f.rx * 0.07 * e);
      if (f.k === 'nose') { m.scale.set(1 - 0.45 * eF, 1 + 0.4 * eF, 1 + 0.15 * eF); m.position.x -= 0.16 * eF; m.rotation.z += 0.55 * eF; m.rotation.y += 0.3 * (eL - eR); }
      if (f.k === 'fbumper') { m.scale.set(1, 1 + 0.25 * eF, 1 - 0.18 * eF); m.position.x -= 0.1 * eF; m.rotation.y += 0.32 * (eL - eR) + 0.2 * eF * f.rx; m.rotation.x += 0.3 * eF * f.ry; }
      if (f.k === 'nassau') { m.rotation.z -= 0.5 * eF; m.rotation.x += 0.35 * (eL - eR); m.position.x -= 0.08 * eF; }
      if (f.k === 'podL') { m.scale.set(1 - 0.2 * eL, 1 + 0.35 * eL, 1 - 0.3 * eL); m.position.z += 0.07 * eL; m.rotation.y += 0.3 * eL; m.rotation.x -= 0.3 * eL; }
      if (f.k === 'podR') { m.scale.set(1 - 0.2 * eR, 1 + 0.35 * eR, 1 - 0.3 * eR); m.position.z -= 0.07 * eR; m.rotation.y -= 0.3 * eR; m.rotation.x += 0.3 * eR; }
      // arkadan yiyen: tampon yukarı katlanır, egzoz baca gibi dikilir, motor yan yatar, koltuk öne itilir
      if (f.k === 'rbumper') { m.scale.set(1, 1 + 0.35 * eB, 1 - 0.15 * eB); m.position.x += 0.13 * eB; m.position.y += 0.07 * eB; m.rotation.z -= 0.55 * eB; m.rotation.y += 0.25 * eB * f.rx; }
      if (f.k === 'exhaust') { m.rotation.z += 0.95 * eB; m.position.y += 0.1 * eB; }
      if (f.k === 'engine') { m.rotation.x += 0.3 * eB * (f.rx > 0 ? 1 : -1); m.position.y += 0.05 * eB; m.position.x += 0.06 * eB; }
      if (f.k === 'seat') { m.rotation.z += 0.16 * eB - 0.1 * eF; }
      if (f.k === 'floor') m.scale.set(1, 1, 1 + 0.06 * e);
    }
    car.wheels.forEach((w, i) => {
      // i: 0 sol ön, 1 sağ ön, 2 sol arka, 3 sağ arka. Ezilen taraftaki tekerler içe yatar, öndekiler içe ya da dışa basar.
      const side = i % 2 ? eR : eL, end = i < 2 ? eF : eB;
      w.camber = (i === car.camberW ? 0.5 * e : i === car.toeW ? -0.28 * e : 0.12 * e * (i % 2 ? 1 : -1)) + 0.42 * side + (i < 2 ? 0 : 0.3 * eB);
      w.toe = (i === car.toeW ? 0.4 * e : 0) + (i < 2 ? 0.3 * eF * (i ? 1 : -1) * car.tdir : 0);
      w.wobble = Math.max(e > 0.4 ? (i === car.camberW ? 0.16 : 0.06) * e : 0, 0.13 * Math.max(side, end));
    });
    shapeKart(car);
    return gone;
  }

  // ---------- Kopan ve dağılan parçalar ----------
  // Parçalar bariyerlerden seker, yerde sürünüp takla atar; tekerler kendi başına yuvarlanıp gider.
  // Kopan parçalar bir süre yolda kalır: üstünden geçen kart onları tekmeler.
  const debris = [];
  let maxDebris = 220, junkScale = 1, inkDist = 60;
  const WALL0 = HW - 6;
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _q2 = new THREE.Quaternion();
  const rnd = () => Math.random() - 0.5;
  function push(d) {
    debris.push(d);
    while (debris.length > maxDebris) { const x = debris.shift(); scene.remove(x.m); if (x.temp && x.car) finish(x); }
  }
  function spawn(node, vel, o) {
    node.updateWorldMatrix(true, true);
    node.getWorldPosition(_v); node.getWorldQuaternion(_q); node.getWorldScale(_s);
    const wasVisible = node.visible; node.visible = true;
    const c = node.clone(true); node.visible = wasVisible;
    c.traverse(ch => { if (ch.isSprite) ch.visible = false; });
    c.position.copy(_v); c.quaternion.copy(_q); c.scale.copy(_s);
    scene.add(c);
    const k = o.burst || 1, wheel = !!o.wheel;
    // parça, kartın ortasından dışarı doğru fırlar
    let ox = 0, oz = 0;
    if (o.car) { ox = _v.x - o.car.root.position.x; oz = _v.z - o.car.root.position.z; const l = Math.hypot(ox, oz) || 1; ox = ox / l * 3.2; oz = oz / l * 3.2; }
    push(Object.assign({
      m: c, vx: vel.x * 0.9 + ox + rnd() * 6 * k, vy: (3.5 + Math.random() * 5.5) * k, vz: vel.z * 0.9 + oz + rnd() * 6 * k,
      ax: rnd() * 16, ay: rnd() * 12, az: rnd() * 16, life: 0, sc: _s.clone(), wheel, rad: wheel ? 0.22 : 0.12, rest: wheel ? 0.62 : 0.4, kcd: 0, rollA: 0, curve: rnd() * 0.5,
    }, o));
  }
  function finish(d) { const src = d.car.pieces[d.key]; if (src) src.visible = !d.car.detached[d.key]; }
  function detach(node, vel) { spawn(node, vel, {}); }
  // kazada etrafa saçılan ufak kırıklar: kaporta kıymıkları ve cıvatalar
  const SHARD = new THREE.BoxGeometry(1, 1, 1), BOLT = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6);
  function junk(car, vel, n) {
    n = Math.round(n * junkScale);
    const P = car.root.position;
    for (let i = 0; i < n; i++) {
      const bolt = Math.random() < 0.3;
      const m = new THREE.Mesh(bolt ? BOLT : SHARD, bolt ? M.metal : Math.random() < 0.65 ? car.paint : M.dark);
      if (!bolt) m.scale.set(0.1 + Math.random() * 0.24, 0.03 + Math.random() * 0.04, 0.07 + Math.random() * 0.16);
      m.position.set(P.x + rnd() * 1.2, 0.3 + Math.random() * 0.6, P.z + rnd() * 1.2);
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      scene.add(m);
      push({ m, vx: vel.x * 0.75 + rnd() * 12, vy: 3 + Math.random() * 7, vz: vel.z * 0.75 + rnd() * 12, ax: rnd() * 22, ay: rnd() * 16, az: rnd() * 22,
        life: Math.random() * 2, sc: m.scale.clone(), wheel: false, rad: 0.05, rest: 0.45, kcd: 0, rollA: 0, curve: 0 });
    }
  }
  // tam dağılma: sürücü ve direksiyon dışında her şey etrafa saçılır
  function explode(car, vel) {
    if (car.exploded) return;
    car.exploded = true;
    for (const key in car.pieces) {
      if (car.detached[key]) continue;
      const node = car.pieces[key];
      if (!node.visible) continue;
      spawn(node, vel, { car, key, temp: true, wheel: key[0] === 'w', burst: 1.15 });
      node.visible = false;
    }
  }
  // parçalar sırayla uçup yerine oturur
  function reassemble(car) {
    if (!car.exploded) return 0;
    car.exploded = false;
    let i = 0;
    for (const d of debris) if (d.car === car && d.temp && !d.ret) { d.ret = true; d.rt = -i * 0.04; i++; }
    return i;
  }
  // (x, y) noktasındaki kart yerdeki parçalara çarptı mı? Çarptıysa parçalar savrulur.
  function kick(x, y, r, vx, vy) {
    const X = x * S, Z = y * S, R2 = (r * S + 0.3) ** 2, VX = vx * S, VZ = vy * S;
    let any = false;
    for (const d of debris) {
      if (d.ret || d.kcd > 0 || d.life < 0.5) continue;
      const p = d.m.position;
      if (p.y > 0.9) continue;
      const dx = p.x - X, dz = p.z - Z, q = dx * dx + dz * dz;
      if (q > R2) continue;
      const l = Math.sqrt(q) || 1;
      d.vx = VX * 1.15 + dx / l * 3.5; d.vz = VZ * 1.15 + dz / l * 3.5; d.vy = 2.5 + Math.random() * 3.5;
      d.ax = rnd() * 18; d.ay = rnd() * 12; d.az = rnd() * 18; d.kcd = 0.4; d.out = false;
      any = true;
    }
    return any;
  }
  function stepDebris(dt) {
    if (!(dt > 0)) return;
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i], m = d.m, p = m.position;
      d.life += dt; d.kcd -= dt;
      if (d.ret) {
        d.rt += dt * 2.8;
        if (d.rt > 0) {
          const src = d.car.pieces[d.key];
          if (!d.p0) { d.p0 = p.clone(); d.q0 = m.quaternion.clone(); }
          src.getWorldPosition(_v); src.getWorldQuaternion(_q);
          const u = Math.min(1, d.rt), e = u * u * (3 - 2 * u);
          p.lerpVectors(d.p0, _v, e); p.y += Math.sin(u * Math.PI) * 1.4;
          m.quaternion.slerpQuaternions(d.q0, _q, e);
          if (u >= 1) {
            scene.remove(m); debris.splice(i, 1); finish(d);
            Fx.emit('spark', _v, 3, { speed: 2, up: 1, size: 0.25, grow: -0.5, life: 0.3 });
            Snd.play('pop', 0.8);
          }
          continue;
        }
      }
      d.vy -= 25 * dt;
      p.x += d.vx * dt; p.y += d.vy * dt; p.z += d.vz * dt;
      const sp2 = d.vx * d.vx + d.vz * d.vz, sp = Math.sqrt(sp2);
      // bariyerlerden sek (bariyerin üstünden aşan parça dışarıda kalır)
      if (!d.out && sp2 > 0.05) {
        const nr = d.ti == null ? TR.nearest(p.x / S, p.z / S) : TR.nearestAt(p.x / S, p.z / S, d.ti);
        d.ti = nr.i;
        const WALL = WALL0 + TR.extAt(nr.i, p.x / S, p.z / S);
        if (nr.d > WALL) {
          if (p.y > 2.2) d.out = true;
          else {
            const nx = (p.x / S - nr.x) / nr.d, nz = (p.z / S - nr.y) / nr.d, vn = d.vx * nx + d.vz * nz;
            p.x = (nr.x + nx * WALL) * S; p.z = (nr.y + nz * WALL) * S;
            if (vn > 0) { d.vx -= nx * vn * 1.55; d.vz -= nz * vn * 1.55; d.ay = -d.ay; d.curve = -d.curve; if (vn > 5) Fx.sparks(p, 2); }
          }
        }
      }
      if (p.y <= d.rad + ROAD_Y) {
        p.y = d.rad + ROAD_Y;
        if (d.vy < -2.5) {
          d.vy *= -d.rest; d.vx *= 0.8; d.vz *= 0.8; d.ax *= 0.7; d.az *= 0.7;
          if (d.vy > 3) Fx.sparks(p, 2);
        } else if (d.wheel) {
          d.vy = 0; d.ax = d.ay = d.az = 0;
          if (sp > 0.7) {
            // teker dik durup yuvarlanır, hafif kavis çizer
            const f = Math.exp(-0.32 * dt), ca = Math.cos(d.curve * dt), sa = Math.sin(d.curve * dt), vx = d.vx;
            d.vx = (vx * ca - d.vz * sa) * f; d.vz = (vx * sa + d.vz * ca) * f;
            d.rollA += sp * dt / d.rad;
            _q2.setFromEuler(_e.set(0, Math.atan2(-d.vz, d.vx), -d.rollA));
            m.quaternion.slerp(_q2, Math.min(1, dt * 12));
          } else {
            // durunca yan yatar
            d.vx = d.vz = 0;
            _e.setFromQuaternion(m.quaternion, 'YXZ');
            _q2.setFromEuler(_e.set(Math.PI / 2, _e.y, 0, 'YXZ')); _e.order = 'XYZ';
            m.quaternion.slerp(_q2, Math.min(1, dt * 7));
            p.y = 0.12;
          }
        } else {
          d.vy = 0;
          const f = Math.exp(-2.4 * dt); d.vx *= f; d.vz *= f;
          if (sp > 1) {
            // sürünürken takla atar, arada zıplar
            const g = Math.exp(-1.6 * dt); d.ax *= g; d.ay *= g; d.az *= g;
            if (sp > 5 && Math.random() < dt * 4) d.vy = 1.5 + Math.random() * 2.5;
          } else {
            // durunca dümdüz yatar
            d.ax = d.ay = d.az = 0; d.vx *= f; d.vz *= f;
            _e.setFromQuaternion(m.quaternion, 'YXZ');
            const flip = Math.abs(_e.x) > Math.PI / 2 ? Math.PI : 0;
            _q2.setFromEuler(_e.set(flip, _e.y, 0, 'YXZ')); _e.order = 'XYZ';
            m.quaternion.slerp(_q2, Math.min(1, dt * 8));
          }
        }
      }
      if (d.ax || d.ay || d.az) { m.rotation.x += d.ax * dt; m.rotation.y += d.ay * dt; m.rotation.z += d.az * dt; }
      if (!d.temp) {
        if (d.life > 9) m.scale.copy(d.sc).multiplyScalar(Math.max(0.01, 1 - (d.life - 9) / 1.5));
        if (d.life > 10.5) { scene.remove(m); debris.splice(i, 1); }
      } else if (d.life > 6 && !d.ret) { scene.remove(m); debris.splice(i, 1); finish(d); }
    }
  }
  // zayıf bilgisayarlarda uzak kartların mürekkep çizgileri çizilmez
  function lod(car, cam) {
    const dx = car.root.position.x - cam.x, dz = car.root.position.z - cam.z, on = dx * dx + dz * dz < inkDist * inkDist;
    if (on !== car.inkOn) { car.inkOn = on; for (const o of car.inks) o.visible = on; }
  }
  function setLevel(l) {
    maxDebris = [220, 220, 170, 120, 80][l] || 80; junkScale = [1, 1, 0.8, 0.6, 0.4][l] || 0.4; inkDist = [70, 70, 45, 28, 14][l] || 14;
  }

  // ---------- Her kare ----------
  function pose(car, o) {
    const now = performance.now(), sp01 = Math.min(1, Math.abs(o.speed) / 450), lean = o.lean || 0;
    car.root.position.set(o.x * S, 0, o.y * S);
    car.root.rotation.y = -o.a;
    let rx = o.roll - Math.max(-0.07, Math.min(0.07, lean * 0.03)), rz = o.pitch, y = o.h * S;
    // kerbin üstündeki taraf kalkar, kart tırtıklarda titrer
    car.kerbV = (car.kerbV || 0) + ((o.kerb || 0) - (car.kerbV || 0)) * Math.min(1, (o.dt || 0.016) * 14);
    if (!car.exploded && Math.abs(car.kerbV) > 0.01) { rx -= car.kerbV * 0.062; y += Math.abs(Math.sin(car.spin * 6)) * 0.012 * Math.abs(car.kerbV); }
    // kaza: sürücü taklalar atarak savrulur, kolu bacağı sallanır; toparlanırken dik duruşa döner
    const dp = car.dpiv;
    if (car.exploded && !o.settle) {
      const gs = o.gs == null ? Math.abs(o.speed) : o.gs, rate = (0.3 + Math.min(1, gs / 380)) * (o.h > 3 ? 9.5 : 7);
      car.tum += o.dt; car.limp = true;
      dp.rotation.z -= rate * o.dt; dp.rotation.x += rate * 0.4 * car.tdir * o.dt;
      const t = car.tum * 16;
      car.limbs.forEach((L, i) => {
        const arm = i < 2, ph = i * 1.9;
        L.m.rotation.set(L.r0.x + Math.sin(t * 0.8 + ph) * (arm ? 0.35 : 0.25), L.r0.y + Math.cos(t * 0.7 + ph) * (arm ? 0.4 : 0.3), L.r0.z + Math.sin(t + ph) * (arm ? 0.45 : 0.85));
      });
      car.helmetLean.rotation.z = Math.sin(t * 1.3) * 0.35;
    } else if (car.limp) {
      const k = Math.min(1, (o.dt || 0.016) * 14), TAU = Math.PI * 2;
      const tz = Math.round(dp.rotation.z / TAU) * TAU, tx = Math.round(dp.rotation.x / TAU) * TAU;
      dp.rotation.z += (tz - dp.rotation.z) * k; dp.rotation.x += (tx - dp.rotation.x) * k;
      for (const L of car.limbs) L.m.rotation.set(L.m.rotation.x + (L.r0.x - L.m.rotation.x) * k, L.m.rotation.y + (L.r0.y - L.m.rotation.y) * k, L.m.rotation.z + (L.r0.z - L.m.rotation.z) * k);
      car.helmetLean.rotation.z *= 1 - k;
      if (Math.abs(dp.rotation.z - tz) + Math.abs(dp.rotation.x - tx) < 0.03) {
        dp.rotation.set(0, 0, 0); car.helmetLean.rotation.z = 0; car.limp = false; car.tum = 0;
        for (const L of car.limbs) L.m.rotation.copy(L.r0);
      }
    }
    if (car.exploded) { if (o.h < 3) y -= 0.08; }
    else {
      if (car.detached.wFL) { rx -= 0.08; rz -= 0.06; }
      y += Math.sin(now / 23) * 0.004 * (0.4 + sp01);                       // motor titreşimi
      if (car.dmg > 3) rx += Math.sin(now / 45) * 0.02 * Math.min(1, car.dmg / 9) * sp01;
    }
    // Tekerlekler yolun üstünde dursun: kart yana ya da öne yatınca en alttaki lastiğin dış kenarı yola değecek kadar kalkar.
    if (!car.exploded) {
      const sx = Math.sin(rx), cz = Math.sin(rz) * Math.cos(rx);
      const low = Math.min(0.82 * cz - 0.65 * sx, 0.82 * cz + 0.65 * sx, -0.62 * cz - 0.75 * sx, -0.62 * cz + 0.75 * sx);
      if (low < 0) y -= low;
    }
    if (car.boing > 0) { car.boing = Math.max(0, car.boing - (o.dt || 0.016) * 2.6); shapeKart(car); }
    // izler: parçalar kaybolup geri geldikçe ya da eğildikçe yeniden yerleştirilir
    if (car.scars.length) {
      let mask = car.exploded ? 0 : 1;
      if (mask) for (let i = 0; i < SCAR_PARTS.length; i++) if (car.pieces[SCAR_PARTS[i]].visible) mask |= 2 << i;
      if (mask !== car.scarMask) { car.scarMask = mask; drawScars(car); }
      car.scarMesh.visible = car.scarQ > 0 && !car.exploded;
    }
    // fren diski: hız sertçe düşerken ısınır, kızarır; sonra soğur
    if (o.dt > 0) {
      const acc = (o.speed - car.pSp) / o.dt; car.pSp = o.speed;
      car.heat = Math.max(0, Math.min(1, car.heat + (acc < -260 && o.speed > 60 && o.h < 2 ? 2.4 : -0.6) * o.dt));
      if (Math.abs(car.heat - car.heatShown) > 0.02) { const h = car.heatShown = car.heat; car.disc.material.color.setRGB(0.09 + h * 2.6, 0.1 + h * 0.75, 0.25 - h * 0.15); }
    }
    car.tilt.position.y = y + ROAD_Y;
    car.tilt.rotation.set(rx, 0, rz, 'YXZ');
    car.spin += o.speed * S * o.dt;
    car.wheels.forEach(w => {
      const r = w.front ? 0.2 : 0.235;
      w.spin.rotation.z = -car.spin / r;
      w.steer.rotation.set((w.camber || 0) * Math.sign(w.baseZ) + (w.wobble ? Math.sin(car.spin / r) * w.wobble : 0), (w.front ? -(o.steer || 0) * 0.45 : 0) + (w.toe || 0), 0);
      w.fire.visible = !!o.fire && !car.exploded;
      if (o.fire) { const f = 1 + Math.random() * 0.4; w.fire.scale.set(0.9 * f, 1.4 * f, 1); }
    });
    car.sw.rotation.x = (o.steer || 0) * 1.5;
    car.helmetLean.rotation.x = Math.max(-0.4, Math.min(0.4, -lean * 0.13 + (o.steer || 0) * 0.12));
    car.slime.visible = !!o.slimed;
    car.under.visible = !car.exploded;
    car.shadow.material.opacity = o.h > 4 ? Math.max(0.2, 0.75 - o.h * 0.004) : 0.75;
    car.label.visible = !!o.showLabel;
    car.root.visible = o.alpha > 0.5 || Math.floor(now / 90) % 2 === 0;
  }
  function remove(car) {
    if (car.root.parent) car.root.parent.remove(car.root);
    for (let i = debris.length - 1; i >= 0; i--) if (debris[i].car === car) { scene.remove(debris[i].m); debris.splice(i, 1); }
  }

  return { make, detach, explode, reassemble, junk, kick, hit, dent, scar, pack, setState, lod, setLevel, stepDebris, pose, remove, MAXDMG };
})();

// ---------- Parçacıklar ----------
// Bütün parçacıklar tek geometride durur ve tek çizimde çıkar: ekranda kaç tane olursa olsun yükü aynıdır.
// Toplamalı (ışık) ve örtücü (duman) parçacıklar aynı çizimde karışabilsin diye renk önceden alfa ile çarpılır.
const Fx = (() => {
  const scene = City.scene, MAX = 720, live = [], free = [];
  const HDR = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  // doku atlası: ışık topu | duman | yıldız | çizgi
  const ATLAS = canvasTex(512, 128, c => {
    c.drawImage(GLOW.image, 0, 0, 128, 128); c.drawImage(PUFF.image, 128, 0, 128, 128); c.drawImage(STAR.image, 264, 8, 112, 112);
    c.translate(448, 64); c.scale(1, 0.16);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 60); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-62, -380, 124, 760);
  });
  // st: hız yönünde uzama (kıvılcım ve hız çizgileri iz bırakır gibi görünür)
  const TYPES = {
    smoke: { color: HDR(0x8a8ab8, 1), cell: 1, add: 0, op: 0.7, st: 0 },
    tire: { color: HDR(0xf4f4ff, 1), cell: 1, add: 0, op: 0.8, st: 0 },
    spark: { color: HDR(0xffc04a, 2.2), cell: 2, add: 1, op: 1, st: 0.1 },
    slime: { color: HDR(0x7dff3a, 1.5), cell: 0, add: 1, op: 0.9, st: 0 },
    water: { color: HDR(0xbfe8ff, 1), cell: 1, add: 0, op: 0.85, st: 0 },
    fire: { color: HDR(0xff6a1a, 1.1), cell: 0, add: 1, op: 0.7, st: 0 },
    boom: { color: HDR(0xffe9a0, 1.3), cell: 0, add: 1, op: 0.8, st: 0 },
    mist: { color: HDR(0xdcebff, 1), cell: 0, add: 0, op: 0.2, st: 0 },
    streak: { color: HDR(0xcfeaff, 1.5), cell: 3, add: 1, op: 0.7, st: 0.22 },
  };
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const aPos = attr('iPos', 3), aPar = attr('iPar', 4), aCol = attr('iCol', 4), aVel = attr('iVel', 4);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { map: { value: ATLAS }, uFog: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) } },
    vertexShader: `
      attribute vec3 iPos; attribute vec4 iPar; attribute vec4 iCol; attribute vec4 iVel;
      uniform vec2 uFog;
      varying vec2 vUv; varying vec4 vCol; varying float vAdd;
      void main() {
        vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        float c = cos(iPar.y), s = sin(iPar.y);
        vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iPar.x;
        if (iVel.w > 0.0) {
          vec2 vv = (modelViewMatrix * vec4(iVel.xyz, 0.0)).xy;
          float l = length(vv);
          if (l > 0.01) { vec2 d = vv / l; q = d * (position.x * iPar.x * (1.0 + l * iVel.w)) + vec2(-d.y, d.x) * (position.y * iPar.x); }
        }
        mv.xy += q;
        gl_Position = projectionMatrix * mv;
        vUv = vec2((iPar.z + uv.x) * 0.25, uv.y);
        vCol = vec4(iCol.rgb, iCol.a * (1.0 - smoothstep(uFog.x, uFog.y, -mv.z)));
        vAdd = iPar.w;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 vUv; varying vec4 vCol; varying float vAdd;
      void main() {
        vec4 t = texture2D(map, vUv);
        float a = t.a * vCol.a;
        vec4 col = linearToOutputTexel(vec4(t.rgb * vCol.rgb, 1.0));
        gl_FragColor = vec4(col.rgb * a, a * (1.0 - vAdd));
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; scene.add(mesh);
  const tmpC = new THREE.Color();
  let fxScale = 1;
  function emit(type, pos, n, o) {
    o = o || {};
    const T = TYPES[type];
    if (fxScale < 1) { n *= fxScale; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); }
    for (let i = 0; i < n; i++) {
      const p = live.length >= MAX ? live.shift() : free.pop() || {};
      const sd = o.spread == null ? 0.4 : o.spread, sp = o.speed == null ? 3 : o.speed;
      const c = o.color ? tmpC.setHex(o.color).multiplyScalar(2) : T.color;
      p.T = T; p.r = c.r; p.g2 = c.g; p.b = c.b; p.rot = T.st || o.st ? 0 : Math.random() * 6.28; p.st = o.st == null ? T.st : o.st;
      p.x = pos.x + (Math.random() - 0.5) * sd; p.y = pos.y + (Math.random() - 0.5) * sd; p.z = pos.z + (Math.random() - 0.5) * sd;
      p.life = 0; p.max = (o.life || 0.8) * (0.7 + Math.random() * 0.6);
      p.vx = (o.vx || 0) + (Math.random() - 0.5) * sp * 2; p.vy = (o.vy || 0) + Math.random() * sp * (o.up == null ? 1 : o.up); p.vz = (o.vz || 0) + (Math.random() - 0.5) * sp * 2;
      p.size = (o.size || 0.6) * (0.7 + Math.random() * 0.6); p.grow = o.grow == null ? 1 : o.grow; p.g = o.g == null ? 0 : o.g;
      live.push(p);
    }
  }
  function step(dt) {
    const P = aPos.array, A = aPar.array, C = aCol.array, V = aVel.array;
    let n = 0;
    for (let i = 0; i < live.length; i++) {
      const p = live[i];
      p.life += dt;
      if (p.life >= p.max) { free.push(p); continue; }
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy = Math.abs(p.vy) * 0.3; }
      const k = p.life / p.max, T = p.T, n3 = n * 3, n4 = n * 4;
      live[n] = p;
      P[n3] = p.x; P[n3 + 1] = p.y; P[n3 + 2] = p.z;
      A[n4] = Math.max(0.01, p.size * (1 + p.grow * k)); A[n4 + 1] = p.rot; A[n4 + 2] = T.cell; A[n4 + 3] = T.add;
      // anime dumanı: sona kadar opak kalır, sonra hızla söner
      C[n4] = p.r; C[n4 + 1] = p.g2; C[n4 + 2] = p.b; C[n4 + 3] = T.add ? T.op * (1 - k) : T.op * Math.min(1, (1 - k) * 3);
      V[n4] = p.vx; V[n4 + 1] = p.vy; V[n4 + 2] = p.vz; V[n4 + 3] = p.st;
      n++;
    }
    live.length = n; geo.instanceCount = n; mesh.visible = n > 0;
    if (n) aPos.needsUpdate = aPar.needsUpdate = aCol.needsUpdate = aVel.needsUpdate = true;
  }
  // manga ses yazıları: GÜM! ÇAT!
  const onoTex = {}, onos = [];
  function ono(pos, text, color) {
    const key = text + (color || '');
    if (!onoTex[key]) onoTex[key] = canvasTex(512, 256, (c, w, h) => {
      c.translate(w / 2, h / 2); c.rotate(-0.12);
      c.font = 'italic 800 150px "Russo One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.strokeStyle = '#0b0820'; c.lineWidth = 26; c.strokeText(text, 0, 0);
      c.fillStyle = '#ff2e88'; c.fillText(text, 7, 7);
      c.fillStyle = color || '#ffe156'; c.fillText(text, 0, 0);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: onoTex[key], depthTest: false, transparent: true }));
    s.position.copy(pos); s.renderOrder = 12; scene.add(s);
    onos.push({ s, t: 0, rot: (Math.random() - 0.5) * 0.4 });
  }
  function stepOno(dt) {
    for (let i = onos.length - 1; i >= 0; i--) {
      const o = onos[i]; o.t += dt;
      const p = Math.min(1, o.t * 9), k = p * (1.25 - 0.25 * p) * (1 + Math.sin(o.t * 40) * 0.03);
      o.s.scale.set(6 * k, 3 * k, 1); o.s.material.rotation = o.rot;
      o.s.position.y += dt * 0.8;
      o.s.material.opacity = o.t > 0.6 ? Math.max(0, 1 - (o.t - 0.6) * 4) : 1;
      if (o.t > 0.85) { scene.remove(o.s); o.s.material.dispose(); onos.splice(i, 1); }
    }
  }
  function clear() { live.length = 0; geo.instanceCount = 0; mesh.visible = false; for (const o of onos) { scene.remove(o.s); o.s.material.dispose(); } onos.length = 0; }
  return {
    emit, ono, clear, get count() { return live.length; },
    setScale(k) { fxScale = k; },
    step(dt) { step(dt); stepOno(dt); },
    sparks(pos, n) { emit('spark', pos, n, { speed: 6, up: 1.5, g: 20, size: 0.4, grow: -0.6, life: 0.5 }); },
    boom(pos) {
      emit('boom', pos, 8, { speed: 4, up: 1.2, size: 1.4, grow: 1.4, life: 0.3 });
      emit('smoke', pos, 9, { speed: 5, up: 0.8, size: 0.6, grow: 1.4, life: 0.7 });
      emit('spark', pos, 26, { speed: 10, up: 1.6, g: 22, size: 0.5, grow: -0.6, life: 0.8 });
    },
  };
})();

// ---------- Fren / kayma izleri ----------
const Skids = (() => {
  const N = 1200, geo = new THREE.PlaneGeometry(0.25, 0.5).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b0820, transparent: true, opacity: 0.6, depthWrite: false }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, zero);
  mesh.frustumCulled = false;
  City.scene.add(mesh);
  let k = 0;
  return {
    add(x, z, yaw) {
      e.set(0, yaw + Math.PI / 2, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, 0.05, z), q, sc);
      mesh.setMatrixAt(k, m); k = (k + 1) % N;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
})();
