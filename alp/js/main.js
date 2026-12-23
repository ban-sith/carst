'use strict';
// Menü, bekleme odası, sonuç ekranı ve hepsini birbirine bağlayan kod.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let screen = 'menu', myReady = false, lastRoster = null;

  // ---------- 3D önizleme ve küçük resimler ----------
  const Pv = (() => {
    const cv = $('preview');
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(0xc5def0);
    sc.add(new THREE.HemisphereLight(0xbbe0fa, 0x6f8c4a, 1.35));
    const k1 = new THREE.DirectionalLight(0xffe7bc, 2.3); k1.position.set(-4, 6, 4); sc.add(k1);
    const k2 = new THREE.DirectionalLight(0x8ec4f0, 0.85); k2.position.set(5, 3, -4); sc.add(k2);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x74a34c }));
    sc.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.38, 2.55, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc94330 }));
    ring.position.y = 0.015; sc.add(ring);
    const cam = new THREE.PerspectiveCamera(32, cv.width / cv.height, 0.1, 100);
    cam.position.set(3.7, 2.1, 3.7); cam.lookAt(0, 0.6, 0);
    let car = null, key = '';
    function use(p, dmg) {
      const k = JSON.stringify(p) + '|' + (dmg || 0);
      if (k === key) return;
      if (car) Cars.remove(car);
      car = Cars.make('pv' + (dmg || 0), p, sc); car.label.visible = false;
      if (dmg) car.setDamage(dmg);
      key = k;
    }
    function draw(p, ang, dmg) {
      use(p, dmg);
      Cars.pose(car, { x: 0, y: 0, a: ang, h: 0, pitch: 0, roll: 0, speed: 0, steer: Math.sin(ang * 2.2) * 0.6, lean: 0, slimed: false, fire: false, alpha: 1, dt: 0, showLabel: false });
      r.render(sc, cam);
    }
    const cache = {};
    function thumb(p, dmg) {
      const k = JSON.stringify(p) + '|' + (dmg || 0);
      if (!cache[k]) { draw(p, 0.5, dmg); cache[k] = cv.toDataURL('image/jpeg', 0.85); }
      return cache[k];
    }
    return { draw, thumb };
  })();

  // ---------- Profil ----------
  let prof;
  try { prof = JSON.parse(localStorage.getItem('carst3d-profile') || 'null'); } catch (e) { prof = null; }
  const rawName = prof && typeof prof.name === 'string' ? prof.name : '';
  prof = sanitizeProfile(prof || { color: COLORS[(Math.random() * 7) | 0], helmet: COLORS[7] });
  prof.name = rawName.slice(0, 12);
  const saveProf = () => { try { localStorage.setItem('carst3d-profile', JSON.stringify(prof)); } catch (e) {} };

  const sw = c => `<button class="sw" data-v="${c}" style="background:${c}" aria-label="Renk ${c}"></button>`;
  $('colors').innerHTML = COLORS.map(sw).join('');
  $('helmets').innerHTML = COLORS.map(sw).join('');
  $('patterns').innerHTML = PATTERNS.map(([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`).join('');
  $('horns').innerHTML = Snd.HORNS.map(([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`).join('');
  $('tracks').innerHTML = TRACKS.map(t => `<button class="chip${t.id === TRACK.id ? ' on' : ''}" data-t="${t.id}" title="${t.len} · ${t.dur}">${t.name} <small>(${t.dur})</small></button>`).join('');
  $('tracks').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.t === TRACK.id) return;
    const u = new URL(location.href); u.searchParams.set('pist', b.dataset.t); location.href = u.toString();
  });
  $('plates').innerHTML = PLATES.map(([id, n, bg]) => `<button class="sw" data-v="${id}" style="background:${bg}" aria-label="Plaka ${n}" title="${n}"></button>`).join('');
  $('name').value = prof.name;
  $('num').value = prof.num;
  const FIELDS = [['colors', 'color'], ['helmets', 'helmet'], ['patterns', 'pattern'], ['horns', 'horn'], ['plates', 'plate']];
  function mark() {
    FIELDS.forEach(([el, key]) => $(el).querySelectorAll('button').forEach(b => { const on = b.dataset.v === prof[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
  }
  FIELDS.forEach(([el, key]) => $(el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    Snd.ensure();
    prof[key] = b.dataset.v; mark(); saveProf();
    if (key === 'horn') Snd.horn(prof.horn); else Snd.play('click');
  }));
  $('name').addEventListener('input', () => { prof.name = $('name').value.slice(0, 12); saveProf(); $('menuMsg').textContent = ''; });
  $('num').addEventListener('input', () => {
    const v = $('num').value.replace(/\D/g, '').slice(0, 2);
    if (v !== $('num').value) $('num').value = v;
    if (v !== '') { prof.num = +v; saveProf(); }
  });
  $('num').addEventListener('blur', () => { $('num').value = prof.num; });
  mark();

  (function loop(now) {
    requestAnimationFrame(loop);
    if (screen !== 'menu') return;
    Pv.draw(Object.assign({}, prof, { name: prof.name.trim() || 'Sürücü' }), now / 1600, 0);
  })(performance.now());

  // ---------- Ekranlar ----------
  function show(name) {
    screen = name;
    ['menu', 'lobby', 'results'].forEach(s => $(s).classList.toggle('hidden', s !== name));
  }
  let toastT = 0;
  function toast(text) {
    const t = $('toast'); t.textContent = text; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
  }
  function profileForPlay() {
    if (!prof.name.trim()) { $('menuMsg').textContent = 'Önce ismini yaz.'; $('name').focus(); return null; }
    return sanitizeProfile(prof);
  }
  const busy = on => ['bHost', 'bJoin', 'bSolo'].forEach(id => { $(id).disabled = on; });

  $('bHost').addEventListener('click', () => {
    Snd.ensure();
    const p = profileForPlay(); if (!p) return;
    busy(true); $('menuMsg').textContent = ''; toast('Oda kuruluyor...');
    Room.host(p, err => { busy(false); if (err) { $('menuMsg').textContent = err; return; } myReady = true; show('lobby'); });
  });
  const doJoin = () => {
    Snd.ensure();
    const p = profileForPlay(); if (!p) return;
    const code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) { $('menuMsg').textContent = 'Oda kodunu yaz (örneğin TURBO42).'; $('code').focus(); return; }
    busy(true); $('menuMsg').textContent = ''; toast('Odaya bağlanılıyor...');
    Room.join(code, p, err => { busy(false); if (err) { $('menuMsg').textContent = err; return; } myReady = false; show('lobby'); });
  };
  $('bJoin').addEventListener('click', doJoin);
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter') doJoin(); });
  $('bSolo').addEventListener('click', () => {
    Snd.ensure();
    const p = profileForPlay(); if (!p) return;
    Room.practice(p); myReady = true; show('lobby');
  });

  // ---------- Bekleme odası ----------
  $('lapBtns').innerHTML = [1, 3, 5].map(n => `<button class="chip" data-n="${n}">${n} tur</button>`).join('');
  $('lapBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { Room.setLaps(+b.dataset.n); Snd.play('click'); } });
  $('bReady').addEventListener('click', () => { myReady = !myReady; Room.send({ t: 'ready', v: myReady }); Snd.play('click'); });
  $('bStart').addEventListener('click', () => { Snd.ensure(); Room.startRace(); });
  $('bLeave').addEventListener('click', leave);
  $('bCopy').addEventListener('click', () => {
    const c = Room.code, link = location.origin + location.pathname + '?pist=' + TRACK.id + '#' + c;
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('Davet bağlantısı kopyalandı'), () => toast('Kod: ' + c));
    else toast('Kod: ' + c);
  });

  function renderLobby(m) {
    lastRoster = m;
    $('roomCode').textContent = m.solo ? 'Antrenman' : (m.code || Room.code);
    $('bCopy').classList.toggle('hidden', !!m.solo);
    $('lobbyHint').textContent = m.solo ? 'Pisti tek başına dene. Kardeşlerinle oynamak için menüden "Oda kur" seç.'
      : Room.isHost ? 'Davet bağlantısını kardeşlerine gönder ya da kodu söyle. Oyun senin tarayıcından yürüyor: yarışta bu sekmeyi açık ve önde tut.'
        : 'Herkes gelince oda sahibi yarışı başlatacak. En fazla 8 kişi.';
    $('players').innerHTML = m.players.map(p => `<li><img alt="" src="${Pv.thumb(p.profile, 0)}"><div><div class="nm">${esc(p.profile.name)}${p.id === Room.myId ? ' (sen)' : ''}</div>${p.host ? '<span class="badge host">Oda sahibi</span>' : p.ready ? '<span class="badge ok">Hazır</span>' : '<span class="badge">Bekliyor</span>'}</div></li>`).join('');
    $('lapBtns').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.n === m.laps); b.disabled = !Room.isHost; });
    const mine = m.players.find(p => p.id === Room.myId);
    if (mine) myReady = mine.ready;
    $('bReady').classList.toggle('hidden', Room.isHost);
    $('bReady').textContent = myReady ? 'Hazır değilim' : 'Hazırım';
    $('bStart').classList.toggle('hidden', !Room.isHost);
    $('bStart').disabled = !Room.canStart();
    const others = m.players.length - 1, waiting = m.players.filter(p => !p.ready && !p.host).length;
    $('lobbyMsg').textContent = Room.isHost
      ? (m.solo ? TRACK.name + ' (' + TRACK.len + ', ' + TRACK.dur + ') · Hazır olunca başlat.' : others === 0 ? TRACK.name + ' · Kardeşlerini bekliyorsun. İstersen tek başına da başlatabilirsin.' : waiting ? waiting + ' kişinin "Hazırım" demesi bekleniyor.' : 'Herkes hazır, bas gaza!')
      : (m.track && m.track !== TRACK.id ? 'Oda farklı pistte (' + ((TRACKS.find(t => t.id === m.track) || {}).name || m.track) + '). Sayfa yenileniyor...' : myReady ? 'Oda sahibi yarışı başlatacak.' : 'Hazır olunca "Hazırım" de.');
    if (!Room.isHost && m.track && m.track !== TRACK.id) {
      const u = new URL(location.href); u.searchParams.set('pist', m.track); u.hash = Room.code;
      setTimeout(() => { location.href = u.toString(); }, 900);
    }
  }
  function leave() { Game.stop(); Room.reset(); show('menu'); }

  // ---------- Sonuçlar ----------
  const AW = {
    balcik: ['Balçık Kralı', n => n + ' kez balçıkladı'],
    miknatis: ['Balçık Mıknatısı', n => n + ' kez balçık yedi'],
    hurda: ['Hurda Yığını', n => n + ' parça hasar, hâlâ çalışıyor'],
    bariyer: ['Bariyer Sevdalısı', n => 'Bariyerlere ' + n + ' kez sarıldı'],
    pazar: ['Pazar Şoförü', () => 'Sonuncu. Ehliyeti çekilişten çıkmış.'],
  };
  let awardTimers = [];
  function showResults(m) {
    show('results');
    awardTimers.forEach(clearTimeout); awardTimers = [];
    const rows = Array.isArray(m.rows) ? m.rows : [];
    Snd.play('finish');
    const order = [1, 0, 2].filter(i => rows[i]);
    $('podium').innerHTML = order.map(i => `<div class="pod p${i + 1}"><img alt="" src="${Pv.thumb(sanitizeProfile(rows[i].profile), rows[i].dmg | 0)}"><div class="nm">${esc(rows[i].profile.name)}</div><div class="blk">${i + 1}</div></div>`).join('');
    // yarışın en hızlı turu işaretlenir
    let fast = 0; for (const r of rows) if (r.best > 0 && (!fast || r.best < fast)) fast = r.best;
    $('table').innerHTML = rows.map((r, i) => `<li><span class="pl">${i + 1}.</span><span class="tn">${esc(r.profile.name)}</span><span class="tb${r.best > 0 && r.best === fast ? ' fast' : ''}">${r.best > 0 ? 'en iyi tur ' + Game.fmtLap(+r.best) : ''}</span><span class="tm">${r.time != null ? Game.fmt(r.time) : 'Bitiremedi'}</span></li>`).join('');
    const byId = id => rows.find(r => r.id === id);
    const aws = (Array.isArray(m.awards) ? m.awards : []).filter(a => AW[a.k] && byId(a.id));
    $('awards').innerHTML = aws.map((a, i) => {
      const r = byId(a.id), [title, desc] = AW[a.k];
      return `<div class="aw${a.k === 'pazar' ? ' gold' : ''}" style="animation-delay:${0.6 + i * 0.9}s"><img alt="" src="${Pv.thumb(sanitizeProfile(r.profile), r.dmg | 0)}"><b>${title}</b><div class="who">${esc(r.profile.name)}</div><p>${esc(desc(a.n | 0))}</p></div>`;
    }).join('');
    aws.forEach((a, i) => awardTimers.push(setTimeout(() => Snd.play(a.k === 'pazar' ? 'applause' : 'ding'), (0.6 + i * 0.9) * 1000)));
    $('bAgain').classList.toggle('hidden', !Room.isHost);
    $('resMsg').textContent = Room.isHost ? '' : 'Oda sahibi "Tekrar yarış" deyince bekleme odasına döneceksin.';
  }
  $('bAgain').addEventListener('click', () => Room.again());
  $('bMenu').addEventListener('click', leave);

  // ---------- Sunucudan gelen mesajlar ----------
  Room.onServer = m => {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'roster':
        if (Array.isArray(m.players)) { renderLobby(m); if (screen === 'menu' && !Game.racing) show('lobby'); }
        break;
      case 'joined': if (m.id !== Room.myId) { toast(m.name + ' odaya geldi'); Snd.play('ding'); } break;
      case 'start':
        if (!Array.isArray(m.grid)) break;
        ['menu', 'lobby', 'results'].forEach(s => $(s).classList.add('hidden'));
        screen = 'race';
        Game.start({ laps: m.laps, grid: m.grid.map(g => ({ id: g.id, profile: sanitizeProfile(g.profile) })), myId: Room.myId });
        break;
      case 'S': Game.onStates(m); break;
      case 'fire': Game.onFire(m); break;
      case 'hit': Game.onHit(m); break;
      case 'horn': Game.onHorn(m); break;
      case 'fx': Game.onFx(m); break;
      case 'fin': Game.onFin(m); break;
      case 'left': Game.onLeft(m); if (m.id !== Room.myId) toast(m.name + ' ayrıldı'); break;
      case 'results': Game.stop(); showResults(m); break;
      case 'lobby': Game.stop(); show('lobby'); if (lastRoster) renderLobby(lastRoster); break;
    }
  };
  Room.onLost = () => {
    Game.stop(); Room.reset(); show('menu');
    $('menuMsg').textContent = 'Oda sahibiyle bağlantı koptu. Oda kapanmış olabilir.';
  };

  // ---------- Ses düğmeleri ----------
  function soundUI() {
    const s = Snd.state;
    $('bMusic').classList.toggle('off', !s.music); $('bMusic').setAttribute('aria-pressed', s.music);
    $('bSfx').classList.toggle('off', !s.sfx); $('bSfx').setAttribute('aria-pressed', s.sfx);
  }
  $('bMusic').addEventListener('click', () => { Snd.ensure(); Snd.toggle('music'); soundUI(); });
  $('bSfx').addEventListener('click', () => { Snd.ensure(); Snd.toggle('sfx'); soundUI(); });
  const GFX = { auto: 'otomatik', high: 'yüksek', low: 'hızlı', min: 'en hızlı' };
  const GFX_TIP = { auto: 'Otomatik: oyun takılırsa görüntü kendiliğinden sadeleşir', high: 'Yüksek: parlama efektleri hep açık', low: 'Hızlı: parlama kapalı', min: 'En hızlı: zayıf bilgisayarlar için düşük çözünürlük' };
  const gfxUI = () => { $('bGfx').textContent = 'Grafik: ' + GFX[City.quality] + (City.quality === 'auto' && City.level > 0 ? ' (' + (5 - City.level) + '/5)' : ''); };
  $('bGfx').addEventListener('click', () => { City.setQuality(City.MODES[(City.MODES.indexOf(City.quality) + 1) % City.MODES.length]); gfxUI(); toast(GFX_TIP[City.quality]); });
  City.onLevel = gfxUI;
  gfxUI();
  soundUI();
  addEventListener('pointerdown', () => Snd.ensure());
  addEventListener('keydown', () => Snd.ensure());

  const h = location.hash.replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (h) $('code').value = h;
  // ---------- Ölçüm (F3 ya da adres sonuna ?olcum=1) ----------
  // Oyun kasıyorsa nedenini gösterir: kare hızı, çözünürlük, grafik kademesi ve tarayıcının kullandığı ekran kartı.
  {
    const el = document.createElement('div'); el.id = 'perf'; document.body.appendChild(el);
    const raw = City.gpuName, software = City.softwareGpu;
    const gpu = raw.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).join(',').replace(/\(0x[0-9a-f]+\)/gi, '').trim().slice(0, 64);
    let on = /[?&]olcum=1/.test(location.search), t0 = performance.now(), last = t0, n = 0, acc = 0, worst = 0, seen = -1;
    const set = v => { on = v; el.classList.toggle('hidden', !on); };
    const loop = now => {
      requestAnimationFrame(loop);
      if (Game.frames === seen) return;                       // yalnızca oyunun gerçekten çizdiği kareler sayılır
      seen = Game.frames;
      const d = now - last; last = now;
      if (!on) return;
      n++; acc += d; worst = Math.max(worst, d);
      if (now - t0 < 500) return;
      const cv = City.renderer.domElement;
      const inf = City.renderer.info.render;
      el.textContent = Math.round(1000 * n / acc) + ' kare/sn · en yavaş kare ' + Math.round(worst) + ' ms\n' + cv.width + '×' + cv.height + ' · grafik ' + GFX[City.quality] + ' · kademe ' + (5 - City.level) + '/5\n' + inf.calls + ' çizim · ' + Math.round(inf.triangles / 1000) + ' bin üçgen\n' + gpu + (software ? '\nEKRAN KARTI KULLANILMIYOR' : '');
      t0 = now; n = acc = worst = 0;
    };
    requestAnimationFrame(loop);
    set(on);
    addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); set(!on); } });
    // tarayıcı ekran kartını kullanmıyorsa oyun çok kasar: en hızlı kademeye geç ve nedenini söyle
    if (software) {
      $('menuMsg').textContent = 'Tarayıcın ekran kartını kullanmıyor, oyun bu yüzden kasabilir. Chrome: Ayarlar > Sistem > "Kullanılabilir olduğunda grafik hızlandırmayı kullan" seçeneğini aç ve Chrome\'u yeniden başlat.';
    }
  }

  $('loading').classList.add('hidden');
  show('menu');
})();
