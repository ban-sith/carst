'use strict';
// ============================================================================
// Carst — Yeni Stilize Kart, Sürücü, Hasar & Parçacık Motoru (0'dan yazıldı)
// Kontur disiplini: yumuşak boyalı alp vadisinde SADECE kartlar, sürücüler ve
// efektler keskin koyu mürekkep konturlu! Futbol oyunundaki gibi sıcak zemin
// halkası + snowboard'daki gibi parlayan sprey/toz kıvılcımları + çizgi film
// hasar detayları (yara bandı, çatlak vizör, dönen yıldızlar) + yumuşak izler.
// ============================================================================

const COLORS = ['#e84a2f', '#ff941f', '#f4c63d', '#2ebf6b', '#1fa9c9', '#3862d9', '#9b52e0', '#f7f2e8', '#2a303d'];
const PLATES = [
  ['beyaz', 'Beyaz', '#fbf6ea', '#241e1a'],
  ['sari', 'Sarı', '#f7d14a', '#241e1a'],
  ['siyah', 'Siyah', '#232833', '#fbf6ea'],
  ['kirmizi', 'Kırmızı', '#d43f2c', '#fbf6ea'],
];
const PATTERNS = [
  ['duz', 'Düz'],
  ['serit', 'Şerit'],
  ['alev', 'Alev'],
  ['simsek', 'Şimşek'],
  ['dama', 'Dama'],
  ['yildiz', 'Yıldız'],
];

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function sanitizeProfile(p) {
  p = p && typeof p === 'object' ? p : {};
  const name = String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Sürücü';
  return {
    name,
    color: COLORS.includes(p.color) ? p.color : COLORS[0],
    helmet: COLORS.includes(p.helmet) ? p.helmet : COLORS[7],
    pattern: PATTERNS.some(x => x[0] === p.pattern) ? p.pattern : 'serit',
    horn: (typeof Snd !== 'undefined' && Snd.HORNS.some(h => h[0] === p.horn)) ? p.horn : 'dut',
    num: p.num !== '' && p.num != null && Number.isInteger(+p.num) && +p.num >= 0 && +p.num <= 99 ? +p.num : 1 + hashStr(name) % 98,
    plate: PLATES.some(x => x[0] === p.plate) ? p.plate : 'beyaz',
  };
}

const helmetTexCache = {};
function helmetTex(p) {
  const key = p.helmet + p.pattern + p.color;
  if (helmetTexCache[key]) return helmetTexCache[key];
  return (helmetTexCache[key] = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = p.helmet; c.fillRect(0, 0, w, h);
    const acc = p.color === p.helmet ? '#241e1a' : p.color;
    c.fillStyle = acc; c.strokeStyle = acc;
    if (p.pattern === 'serit') {
      c.fillRect(0, h * 0.34, w, h * 0.14);
      c.fillRect(0, h * 0.54, w, h * 0.06);
    } else if (p.pattern === 'alev') {
      for (let x = 0; x < w; x += 32) {
        c.beginPath(); c.moveTo(x, h);
        c.quadraticCurveTo(x + 6, h * 0.45, x + 16, h * 0.18);
        c.quadraticCurveTo(x + 20, h * 0.58, x + 32, h); c.fill();
      }
    } else if (p.pattern === 'simsek') {
      for (let x = 0; x < w; x += 128) {
        c.beginPath(); c.moveTo(x + 50, 0); c.lineTo(x + 30, h * 0.55); c.lineTo(x + 55, h * 0.5);
        c.lineTo(x + 35, h); c.lineTo(x + 75, h * 0.4); c.lineTo(x + 50, h * 0.45); c.lineTo(x + 70, 0); c.fill();
      }
    } else if (p.pattern === 'dama') {
      for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) if (((x + y) / 16) % 2) c.fillRect(x, y, 16, 16);
    } else if (p.pattern === 'yildiz') {
      for (let k = 0; k < 10; k++) {
        const cx = (k * 53) % w, cy = 20 + (k * 37) % (h - 40);
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 5 : 12, a = i * Math.PI / 5 - Math.PI / 2;
          c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        c.fill();
      }
    }
  }));
}

function nameTex(name, color) {
  // Krem kâğıt etiket + el yazısı hissi (futbol oyunundaki UI ile aynı dil!)
  return canvasTex(256, 64, (c, w, h) => {
    c.font = '800 32px "Rubik", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = Math.min(w - 10, c.measureText(name).width + 32);
    c.fillStyle = '#241e1a';
    c.beginPath(); c.roundRect((w - tw) / 2 + 2, 11, tw, h - 18, 12); c.fill();
    c.fillStyle = '#fbf4e2';
    c.beginPath(); c.roundRect((w - tw) / 2, 8, tw, h - 18, 12); c.fill();
    c.strokeStyle = color; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#241e1a'; c.fillText(name, w / 2, h / 2 - 1);
  });
}

const numTexCache = {};
function numTex(nr, plate) {
  const key = nr + '|' + plate, pl = PLATES.find(x => x[0] === plate) || PLATES[0];
  if (!numTexCache[key]) numTexCache[key] = canvasTex(128, 128, (c, w) => {
    c.fillStyle = pl[2]; c.beginPath(); c.arc(w / 2, w / 2, w * 0.45, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#241e1a'; c.lineWidth = 8; c.stroke();
    c.fillStyle = pl[3]; c.font = '800 58px "Russo One", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(nr), w / 2, w / 2 + 3);
  });
  return numTexCache[key];
}

const starTex = canvasTex(64, 64, (c, w) => {
  c.translate(w / 2, w / 2);
  c.fillStyle = '#f8d24a'; c.strokeStyle = '#241e1a'; c.lineWidth = 4;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 9 : 22, a = i * Math.PI / 5 - Math.PI / 2;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath(); c.fill(); c.stroke();
});

const ringTex = canvasTex(128, 128, (c, w) => {
  // Yumuşak zemin gölgesi + zarif sıcak halka (oyun içi net okunabilirlik)
  const g = c.createRadialGradient(w / 2, w / 2, 18, w / 2, w / 2, w * 0.48);
  g.addColorStop(0, 'rgba(26, 32, 42, 0.36)');
  g.addColorStop(0.68, 'rgba(26, 32, 42, 0.16)');
  g.addColorStop(0.84, 'rgba(252, 224, 112, 0.72)');
  g.addColorStop(0.92, 'rgba(252, 224, 112, 0.0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});

const Cars = (() => {
  const MAXDMG = 10;
  const debris = [];
  const paintCache = {};

  function bodyPaint(hex) {
    if (!paintCache[hex]) {
      paintCache[hex] = new THREE.MeshPhysicalMaterial({
        color: hex, roughness: 0.36, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.38,
      });
    }
    return paintCache[hex];
  }

  const darkMat = new THREE.MeshLambertMaterial({ color: 0x2a2f3b });
  const rubberMat = new THREE.MeshLambertMaterial({ color: 0x23262e });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf4e8ce, metalness: 0.65, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, metalness: 0.85, roughness: 0.18 });
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x3b2d24 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x1d2633, roughness: 0.1, metalness: 0.75, clearcoat: 1.0 });
  const scarfMat = new THREE.MeshLambertMaterial({ color: 0xd93829, side: THREE.DoubleSide });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xf5cca0 });
  const bandageMat = new THREE.MeshLambertMaterial({ color: 0xfbf4e4 });

  // Aerodinamik burun gövdesi (ExtrudeGeometry)
  const noseGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.85, 0.24);
    sh.lineTo(0.85, 0.24);
    sh.quadraticCurveTo(1.26, 0.22, 1.32, 0.08);
    sh.lineTo(1.28, -0.02);
    sh.lineTo(-0.85, -0.02);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
    g.center();
    return g;
  })();

  const sidePodGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.62, 0.26);
    sh.lineTo(0.55, 0.22);
    sh.quadraticCurveTo(0.72, 0.14, 0.68, 0);
    sh.lineTo(-0.66, 0);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    g.center();
    return g;
  })();

  function makeWheel(r, w) {
    const wg = new THREE.Group();
    const tire = ink(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateX(Math.PI / 2), rubberMat), 0.06);
    tire.castShadow = true; wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10).rotateX(Math.PI / 2), rimMat);
    wg.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.18, w + 0.05, 8).rotateX(Math.PI / 2), chromeMat);
    wg.add(hub);
    return wg;
  }

  function make(id, profile, targetScene) {
    const sc = targetScene || City.scene;
    const p = sanitizeProfile(profile);
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const paint = bodyPaint(p.color);
    const parts = []; // kopabilir parçalar
    const addPart = (mesh, homePos, name) => {
      mesh.userData.homePos = mesh.position.clone();
      mesh.userData.homeRot = mesh.rotation.clone();
      mesh.userData.name = name || 'part';
      mesh.userData.detached = false;
      mesh.userData.sceneRef = sc;
      mesh.castShadow = true;
      parts.push(mesh);
      body.add(mesh);
      return mesh;
    };

    // Zemin gölgesi + futbol oyunundaki gibi sıcak okunabilir halka
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 2.35).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false }));
    contact.position.set(0.12, 0.04, 0);
    root.add(contact);

    // Ana şasi tabanı
    const chassis = ink(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 0.96), darkMat), 0.04);
    chassis.position.set(0.05, 0.28, 0);
    chassis.castShadow = true;
    body.add(chassis);

    // Aerodinamik kıvrımlı gövde / burun
    const nose = ink(new THREE.Mesh(noseGeo, paint), 0.038);
    nose.position.set(0.18, 0.44, 0);
    addPart(nose, nose.position, 'nose');

    // Ön tampon (KL=23.5 -> ~1.18..1.32)
    const fbumper = ink(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.38), darkMat), 0.045);
    fbumper.position.set(1.20, 0.28, 0);
    addPart(fbumper, fbumper.position, 'fbumper');

    // Arka tampon
    const rbumper = ink(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.38), darkMat), 0.045);
    rbumper.position.set(-0.92, 0.28, 0);
    addPart(rbumper, rbumper.position, 'rbumper');

    // Yan pod'lar
    for (const sd of [-1, 1]) {
      const pod = ink(new THREE.Mesh(sidePodGeo, paint), 0.042);
      pod.position.set(0.0, 0.36, sd * 0.62);
      addPart(pod, pod.position, sd > 0 ? 'podL' : 'podR');
    }

    // Arka rüzgarlık (spoiler)
    const wing = new THREE.Group();
    const wBarL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.08), chromeMat); wBarL.position.set(0, -0.2, -0.36); wing.add(wBarL);
    const wBarR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.08), chromeMat); wBarR.position.set(0, -0.2, 0.36); wing.add(wBarR);
    const wBlade = ink(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 1.38), paint), 0.045); wing.add(wBlade);
    for (const sd of [-1, 1]) {
      const end = ink(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.06), darkMat), 0.05);
      end.position.set(0, 0.02, sd * 0.7); wing.add(end);
    }
    wing.position.set(-0.88, 0.86, 0);
    addPart(wing, wing.position, 'wing');

    // Ön ve arka numara plakaları
    const nMat = new THREE.MeshBasicMaterial({ map: numTex(p.num, p.plate) });
    const plateMesh = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), nMat);
    plateMesh.position.set(-0.78, 0.56, 0); plateMesh.rotation.y = -Math.PI / 2;
    body.add(plateMesh);
    const plateTop = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), nMat);
    plateTop.position.set(0.68, 0.61, 0); plateTop.rotation.x = -Math.PI / 2 + 0.36; plateTop.rotation.z = -Math.PI / 2;
    body.add(plateTop);

    // Koltuk & egzoz
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.48), seatMat);
    seat.position.set(-0.18, 0.56, 0); seat.castShadow = true; body.add(seat);
    const exhaust = ink(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.52, 10).rotateZ(Math.PI / 2), chromeMat), 0.05);
    exhaust.position.set(-0.84, 0.42, 0.28); body.add(exhaust);

    // Tekerlekler (4 adet, önler direksiyonla döner, arkalar kalın!)
    const wheelDefs = [
      { n: 'fl', x: 0.72, y: 0.24, z: -0.68, r: 0.24, w: 0.24, front: true },
      { n: 'fr', x: 0.72, y: 0.24, z: 0.68, r: 0.24, w: 0.24, front: true },
      { n: 'rl', x: -0.62, y: 0.28, z: -0.72, r: 0.28, w: 0.32, front: false },
      { n: 'rr', x: -0.62, y: 0.28, z: 0.72, r: 0.28, w: 0.32, front: false },
    ];
    const wheels = [];
    const wheelMap = {};
    for (const wd of wheelDefs) {
      const holder = new THREE.Group();
      holder.position.set(wd.x, wd.y, wd.z);
      const wm = makeWheel(wd.r, wd.w);
      holder.add(wm);
      holder.userData.homePos = holder.position.clone();
      holder.userData.homeRot = holder.rotation.clone();
      holder.userData.name = wd.n;
      holder.userData.detached = false;
      holder.userData.sceneRef = sc;
      body.add(holder);
      wheels.push({ holder, mesh: wm, front: wd.front, r: wd.r });
      wheelMap[wd.n] = holder;
      parts.push(holder);
    }

    // Sürücü & dalgalanan kırmızı eşarp!
    const driver = new THREE.Group();
    driver.position.set(-0.14, 0.62, 0);
    body.add(driver);

    const torso = ink(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.24, 4, 10), paint), 0.045);
    torso.position.y = 0.24; torso.castShadow = true; driver.add(torso);

    const headG = new THREE.Group();
    headG.position.set(0, 0.56, 0);
    driver.add(headG);

    const helmetM = new THREE.MeshPhysicalMaterial({ map: helmetTex(p), roughness: 0.2, metalness: 0.1, clearcoat: 0.9 });
    const helmet = ink(new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), helmetM), 0.045);
    helmet.castShadow = true; headG.add(helmet);

    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.286, 14, 10, -0.78, 1.56, Math.PI * 0.34, Math.PI * 0.28), visorMat);
    visor.rotation.y = Math.PI;
    headG.add(visor);

    // Kaza sonrası sevimli çizgi film yara bandı!
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), bandageMat);
    band1.position.set(0.26, 0.12, 0.1); band1.rotation.z = 0.4; band1.rotation.y = -0.3; band1.visible = false;
    headG.add(band1);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), bandageMat);
    band2.position.set(0.24, -0.08, -0.14); band2.rotation.z = -0.5; band2.rotation.y = 0.5; band2.visible = false;
    headG.add(band2);

    // Dönen çizgi film baş dönmesi yıldızları
    const dizzyG = new THREE.Group();
    dizzyG.position.set(0, 0.46, 0); dizzyG.visible = false;
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true }));
      const a = (i / 4) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      sp.scale.setScalar(0.26);
      dizzyG.add(sp);
    }
    headG.add(dizzyG);

    // Dalgalanan kırmızı eşarp! (düz -X yönünde arkaya doğru uzanır, dikilmez!)
    const scarfSegs = [];
    let parentS = driver;
    for (let i = 0; i < 4; i++) {
      const sg = new THREE.Group();
      sg.position.set(i === 0 ? -0.18 : -0.22, i === 0 ? 0.36 : 0, 0);
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12).rotateX(-Math.PI / 2), scarfMat);
      sm.position.set(-0.11, 0, 0);
      sg.add(sm);
      parentS.add(sg);
      scarfSegs.push(sg);
      parentS = sg;
    }

    // İsim etiketi (krem kâğıt bant)
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(p.name, p.color), depthTest: false, transparent: true }));
    label.position.set(0, 2.25, 0);
    label.scale.set(2.4, 0.6, 1);
    label.renderOrder = 10;
    root.add(label);

    sc.add(root);

    const car = {
      id, profile: p, root, body, driver, headG, label, wheels, wheelMap, parts,
      scarfSegs, band1, band2, dizzyG,
      dmg: 0, joltT: 0, joltA: 0, spinPos: 0, waveT: Math.random() * 10, sceneRef: sc,
      setDamage(d) {
        car.dmg = Math.max(0, Math.min(MAXDMG, d | 0));
        band1.visible = car.dmg >= 2;
        band2.visible = car.dmg >= 5;
      },
      get detached() {
        return {
          fl: !!wheelMap.fl.userData.detached,
          fr: !!wheelMap.fr.userData.detached,
          rl: !!wheelMap.rl.userData.detached,
          rr: !!wheelMap.rr.userData.detached,
        };
      },
    };
    return car;
  }

  function remove(car) {
    if (!car) return;
    if (car.root.parent) car.root.parent.remove(car.root);
  }

  function pose(car, st) {
    const dt = st.dt || 0.016;
    car.root.position.set(st.x * S, (st.h || 0) * S, st.y * S);
    car.root.rotation.y = -st.a;
    car.root.visible = st.alpha !== 0;

    // Sarsıntı / darbe jolt'u
    let jx = 0, jy = 0;
    if (car.joltT > 0) {
      car.joltT = Math.max(0, car.joltT - dt);
      const k = car.joltT * car.joltA;
      jx = Math.sin(car.joltT * 58) * k * 0.08;
      jy = Math.cos(car.joltT * 46) * k * 0.06;
    }
    car.body.position.set(jx, jy, 0);
    car.body.rotation.set(st.roll || 0, 0, -(st.pitch || 0));

    // Tekerlek dönüşü & direksiyon
    car.spinPos += (st.speed || 0) * S * dt * 2.2;
    for (const w of car.wheels) {
      if (w.holder.userData.detached) continue;
      if (w.front) w.holder.rotation.y = -(st.steer || 0) * 0.55;
      w.mesh.rotation.z = -car.spinPos;
    }

    // Sürücü vücut ve kafa eğimi
    car.driver.rotation.x = (st.lean || 0) * 0.28;
    car.headG.rotation.y = -(st.steer || 0) * 0.35;

    // Dalgalanan kırmızı eşarp! (düşük hızda hafif aşağı sarkar, yüksek hızda arkaya düz dalgalanır)
    const spd = Math.min(1.5, Math.abs(st.gs || st.speed || 0) / 360);
    car.waveT += dt * (4 + spd * 18);
    car.scarfSegs.forEach((sg, i) => {
      sg.rotation.z = (1 - Math.min(1, spd)) * 0.24 + Math.sin(car.waveT - i * 0.7) * (0.08 + spd * 0.14);
      sg.rotation.y = -(st.steer || 0) * 0.18 + Math.cos(car.waveT * 0.8 - i) * 0.12;
    });

    // Baş dönmesi yıldızları
    const dz = (st.dizzy || 0) > 0;
    car.dizzyG.visible = dz;
    if (dz) car.dizzyG.rotation.y += dt * 5.2;

    if (st.showLabel !== undefined) car.label.visible = !!st.showLabel;
  }

  function jolt(car, amount) {
    car.joltT = 0.22;
    car.joltA = Math.max(car.joltA || 0, amount || 0.7);
  }

  function detach(mesh, vel) {
    if (!mesh || mesh.userData.detached) return;
    mesh.userData.detached = true;
    const sc = mesh.userData.sceneRef || City.scene;
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    mesh.getWorldPosition(wp); mesh.getWorldQuaternion(wq); mesh.getWorldScale(ws);
    if (mesh.parent) mesh.parent.remove(mesh);
    const clone = mesh.clone();
    clone.position.copy(wp); clone.quaternion.copy(wq); clone.scale.copy(ws);
    sc.add(clone);
    mesh.visible = false;
    const vx = (vel ? vel.x : 0) + (Math.random() - 0.5) * 8;
    const vy = (vel ? vel.y : 3) + 3.5 + Math.random() * 5;
    const vz = (vel ? vel.z : 0) + (Math.random() - 0.5) * 8;
    debris.push({ m: clone, vx, vy, vz, rx: (Math.random() - 0.5) * 14, ry: (Math.random() - 0.5) * 14, rz: (Math.random() - 0.5) * 14, t: 0, sc });
  }

  function hit(car, dmg, dir) {
    car.setDamage(dmg);
    jolt(car, 0.9);
    const out = [];
    if (dmg >= 3 && !car.parts[0].userData.detached) out.push(car.parts.find(p => p.userData.name === 'wing'));
    if (dmg >= 5 && !car.wheelMap.fl.userData.detached) out.push(car.wheelMap.fl);
    if (dmg >= 7 && !car.wheelMap.rr.userData.detached) out.push(car.wheelMap.rr);
    if (dmg >= 8 && !car.parts.find(p => p.userData.name === 'fbumper').userData.detached) out.push(car.parts.find(p => p.userData.name === 'fbumper'));
    return out.filter(Boolean);
  }

  function explode(car, vel, dir, scale) {
    jolt(car, 1.4);
    const sc = scale || 1;
    const bv = vel || new THREE.Vector3();
    for (const p of car.parts) {
      if (!p.userData.detached && Math.random() < 0.7) {
        detach(p, new THREE.Vector3(bv.x + (Math.random() - 0.5) * 12 * sc, 5 + Math.random() * 6 * sc, bv.z + (Math.random() - 0.5) * 12 * sc));
      }
    }
  }

  function junk(car, vel, count) {
    const sc = car.sceneRef || City.scene;
    const wp = new THREE.Vector3(); car.root.getWorldPosition(wp);
    const col = new THREE.Color(car.profile.color);
    const n = count || 5;
    for (let i = 0; i < n; i++) {
      const m = ink(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.14, 0), new THREE.MeshLambertMaterial({ color: i % 2 ? col : 0x383e4a })), 0.06);
      m.position.set(wp.x + (Math.random() - 0.5) * 1.2, wp.y + 0.6 + Math.random() * 0.6, wp.z + (Math.random() - 0.5) * 1.2);
      sc.add(m);
      debris.push({
        m,
        vx: (vel ? vel.x : 0) + (Math.random() - 0.5) * 14,
        vy: 4 + Math.random() * 7,
        vz: (vel ? vel.z : 0) + (Math.random() - 0.5) * 14,
        rx: (Math.random() - 0.5) * 16, ry: (Math.random() - 0.5) * 16, rz: (Math.random() - 0.5) * 16,
        t: 0, sc,
      });
    }
  }

  function reassemble(car) {
    car.setDamage(0);
    for (const p of car.parts) {
      p.userData.detached = false;
      p.visible = true;
      p.position.copy(p.userData.homePos);
      p.rotation.copy(p.userData.homeRot);
    }
  }

  function stepDebris(dt) {
    if (!dt) return;
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.t += dt;
      d.vy -= 22 * dt;
      d.m.position.x += d.vx * dt;
      d.m.position.y += d.vy * dt;
      d.m.position.z += d.vz * dt;
      d.m.rotation.x += d.rx * dt;
      d.m.rotation.y += d.ry * dt;
      d.m.rotation.z += d.rz * dt;
      if (d.m.position.y < 0.14) {
        d.m.position.y = 0.14;
        d.vy = Math.abs(d.vy) * 0.38;
        d.vx *= 0.72; d.vz *= 0.72;
      }
      if (d.t > 2.6) d.m.scale.multiplyScalar(Math.max(0.01, 1 - dt * 3));
      if (d.t > 3.2) { d.sc.remove(d.m); debris.splice(i, 1); }
    }
  }

  return {
    MAXDMG, make, remove, pose, jolt, hit, detach, explode, junk, reassemble, stepDebris,
    dent() { return false; },
    scar() {},
    kick() {},
    lod() {},
    setState() {},
    pack() { return 0; },
  };
})();

// ---------- Güneşli Parçacık & Sprey / Çizgi Roman Efekt Motoru ----------
const Fx = (() => {
  const { scene } = City;
  const MAX = 1100;
  const TYPES = {
    spark:  { cell: 0, add: 1, op: 1.0,  col: 0xffe27a },
    fire:   { cell: 1, add: 1, op: 0.95, col: 0xff8b2e },
    smoke:  { cell: 2, add: 0, op: 0.65, col: 0xf0eadc },
    tire:   { cell: 2, add: 0, op: 0.52, col: 0xf7f2e8 },
    mist:   { cell: 2, add: 0, op: 0.48, col: 0xffffff },
    slime:  { cell: 2, add: 0, op: 0.92, col: 0x4bc948 },
    boom:   { cell: 1, add: 1, op: 1.0,  col: 0xffc842 },
    streak: { cell: 0, add: 1, op: 0.82, col: 0xfff8e2 },
  };

  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.attributes.position = quad.attributes.position;
  geo.attributes.uv = quad.attributes.uv;
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  const aPar = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  aPos.setUsage(THREE.DynamicDrawUsage);
  aPar.setUsage(THREE.DynamicDrawUsage);
  aCol.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', aPos);
  geo.setAttribute('aPar', aPar);
  geo.setAttribute('aCol', aCol);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tPuff: { value: PUFF }, tGlow: { value: GLOW } },
    vertexShader: `
      attribute vec3 aPos; attribute vec4 aPar; attribute vec4 aCol;
      varying vec2 vUv; varying vec4 vCol; varying float vCell;
      void main() {
        vUv = uv; vCol = aCol; vCell = aPar.z;
        float s = aPar.x, r = aPar.y, cr = cos(r), sr = sin(r);
        vec2 p = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr) * s;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aPos + right * p.x + up * p.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tPuff; uniform sampler2D tGlow;
      varying vec2 vUv; varying vec4 vCol; varying float vCell;
      void main() {
        vec4 tex = vCell < 1.5 ? texture2D(tGlow, vUv) : texture2D(tPuff, vUv);
        float a = tex.a * vCol.a;
        if (a < 0.02) discard;
        gl_FragColor = vec4(tex.rgb * vCol.rgb, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false;
  scene.add(mesh);

  const live = [], free = [], onos = [], rings = [];
  const RING_GEO = new THREE.RingGeometry(0.76, 1.0, 32).rotateX(-Math.PI / 2);
  const onoTex = {};
  const tmpC = new THREE.Color();

  function emit(type, pos, count, opts) {
    const T = TYPES[type] || TYPES.smoke;
    const o = opts || {};
    tmpC.setHex(o.color != null ? o.color : T.col);
    const n = count || 1;
    for (let i = 0; i < n; i++) {
      if (live.length >= MAX) break;
      const p = free.pop() || {};
      const ang = Math.random() * Math.PI * 2;
      const sp = (o.speed || 2) * (0.4 + Math.random() * 0.75);
      p.T = T; p.x = pos.x; p.y = pos.y; p.z = pos.z;
      p.vx = (o.vx || 0) + Math.cos(ang) * sp;
      p.vy = (o.up || 0.8) + Math.random() * (o.speed || 1) * 0.5;
      p.vz = (o.vz || 0) + Math.sin(ang) * sp;
      p.g = o.g != null ? o.g : (type === 'smoke' || type === 'tire' || type === 'mist' ? -0.6 : 0);
      p.size = o.size || 0.5;
      p.grow = o.grow || 0;
      p.life = 0;
      p.max = (o.life || 0.5) * (0.75 + Math.random() * 0.45);
      p.rot = Math.random() * Math.PI * 2;
      p.r = tmpC.r; p.g2 = tmpC.g; p.b = tmpC.b;
      live.push(p);
    }
  }

  function ring(pos, color, maxR) {
    const m = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({
      color: color || 0xf4c63d, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide,
    }));
    m.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
    m.scale.setScalar(0.3); m.renderOrder = 5;
    scene.add(m);
    rings.push({ m, t: 0, maxR: maxR || 4.8 });
  }

  // Futbol oyunundaki "PASS!" gibi krem-sarı çizgi roman balonlu ses efekti!
  function ono(pos, text, color) {
    if (!onoTex[text]) onoTex[text] = canvasTex(512, 256, (c, w, h) => {
      c.translate(w / 2, h / 2); c.rotate(-0.08);
      c.font = 'italic 800 132px "Russo One", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.strokeStyle = '#241e1a'; c.lineWidth = 28; c.strokeText(text, 0, 0);
      c.fillStyle = '#c94330'; c.fillText(text, 7, 7);
      c.fillStyle = color || '#fae26e'; c.fillText(text, 0, 0);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: onoTex[text], depthTest: false, transparent: true }));
    s.position.copy(pos); s.renderOrder = 14; scene.add(s);
    onos.push({ s, t: 0, rot: (Math.random() - 0.5) * 0.28 });
  }

  function step(dt) {
    const P = aPos.array, A = aPar.array, C = aCol.array; let n = 0;
    for (let i = 0; i < live.length; i++) {
      const p = live[i]; p.life += dt;
      if (p.life >= p.max) { free.push(p); continue; }
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.06) { p.y = 0.06; p.vy = Math.abs(p.vy) * 0.28; }
      const k = p.life / p.max;
      live[n] = p;
      P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z;
      A[n * 4] = Math.max(0.01, p.size * (1 + p.grow * k));
      A[n * 4 + 1] = p.rot; A[n * 4 + 2] = p.T.cell; A[n * 4 + 3] = p.T.add;
      C[n * 4] = p.r; C[n * 4 + 1] = p.g2; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.T.op * (1 - k);
      n++;
    }
    live.length = n; geo.instanceCount = n; mesh.visible = n > 0;
    if (n) aPos.needsUpdate = aPar.needsUpdate = aCol.needsUpdate = true;

    for (let i = onos.length - 1; i >= 0; i--) {
      const o = onos[i]; o.t += dt;
      const k = Math.min(1, o.t * 9);
      o.s.scale.set(5.6 * k, 2.8 * k, 1);
      o.s.material.rotation = o.rot;
      o.s.position.y += dt * 0.9;
      o.s.material.opacity = o.t > 0.58 ? Math.max(0, 1 - (o.t - 0.58) * 3.8) : 1;
      if (o.t > 0.85) { scene.remove(o.s); o.s.material.dispose(); onos.splice(i, 1); }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += dt;
      const u = Math.min(1, r.t / 0.42);
      r.m.scale.setScalar(0.3 + (1 - (1 - u) * (1 - u)) * r.maxR);
      r.m.material.opacity = (1 - u) * 0.85;
      if (u >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
    }
  }

  function clear() {
    live.length = 0; geo.instanceCount = 0; mesh.visible = false;
    onos.forEach(o => scene.remove(o.s)); onos.length = 0;
    rings.forEach(r => scene.remove(r.m)); rings.length = 0;
  }

  return {
    emit, ono, ring, clear, setScale() {}, step, get count() { return live.length; },
    sparks(pos, n) { emit('spark', pos, n, { speed: 6, up: 1.8, g: 20, size: 0.38, grow: -0.55, life: 0.46 }); },
    boom(pos) {
      ring(pos, 0xc94330, 4.8);
      emit('boom', pos, 8, { speed: 4, up: 1.2, size: 1.35, grow: 1.3, life: 0.32 });
      emit('smoke', pos, 10, { speed: 5, up: 1.0, size: 0.72, grow: 1.6, life: 0.75 });
      emit('spark', pos, 24, { speed: 10, up: 2.0, g: 22, size: 0.46, grow: -0.55, life: 0.72 });
    },
  };
})();

// ---------- Yumuşak Sepya / Koyu Lastik Drift İzleri (Merdiven Yapmaz!) ----------
const Skids = (() => {
  const N = 1400, geo = new THREE.PlaneGeometry(0.72, 0.24).rotateX(-Math.PI / 2);
  const brushTex = canvasTex(64, 32, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.58)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.save(); c.translate(w / 2, h / 2); c.scale(1, h / w); c.translate(-w / 2, -h / 2);
    c.fillStyle = g; c.fillRect(0, 0, w, w); c.restore();
  });
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({
    map: brushTex, color: 0x3b2c22, transparent: true, opacity: 0.56, depthWrite: false,
  }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, zero);
  mesh.frustumCulled = false; City.scene.add(mesh);
  let k = 0;
  return {
    add(x, z, yaw) {
      e.set(0, yaw, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, 0.048, z), q, sc);
      mesh.setMatrixAt(k, m);
      k = (k + 1) % N;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
})();
