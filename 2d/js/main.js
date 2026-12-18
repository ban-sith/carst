'use strict';
// Menü, bekleme odası, sonuç ekranı ve hepsini birbirine bağlayan kod.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let screen = 'menu', myReady = false, lastRoster = null, noteUntil = 0;

  // ---------- Profil ----------
  let prof;
  try { prof = JSON.parse(localStorage.getItem('carst-profile') || 'null'); } catch (e) { prof = null; }
  const rawName = prof && typeof prof.name === 'string' ? prof.name : '';
  prof = sanitizeProfile(prof || { color: COLORS[(Math.random() * COLORS.length) | 0] });
  prof.name = rawName.slice(0, 12);
  const saveProf = () => { try { localStorage.setItem('carst-profile', JSON.stringify(prof)); } catch (e) {} };

  $('colors').innerHTML = COLORS.map((c, i) => `<button class="sw" data-v="${c}" style="background:${c}" aria-label="Renk ${i + 1}"></button>`).join('');
  $('hats').innerHTML = HATS.map(([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`).join('');
  $('faces').innerHTML = FACES.map(([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`).join('');
  $('horns').innerHTML = Snd.HORNS.map(([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`).join('');
  $('name').value = prof.name;

  function mark() {
    [['colors', 'color'], ['hats', 'hat'], ['faces', 'face'], ['horns', 'horn']].forEach(([el, key]) => {
      $(el).querySelectorAll('button').forEach(b => { const on = b.dataset.v === prof[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    });
  }
  [['colors', 'color'], ['hats', 'hat'], ['faces', 'face'], ['horns', 'horn']].forEach(([el, key]) => {
    $(el).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      Snd.ensure();
      prof[key] = b.dataset.v; mark(); saveProf();
      if (key === 'horn') { Snd.horn(prof.horn); noteUntil = performance.now() + 700; } else Snd.play('click');
    });
  });
  $('name').addEventListener('input', () => { prof.name = $('name').value.slice(0, 12); saveProf(); $('menuMsg').textContent = ''; });
  mark();

  // önizleme animasyonu
  const pv = $('preview');
  (function loop(now) {
    requestAnimationFrame(loop);
    if (screen !== 'menu') return;
    const p = Object.assign({}, prof, { name: prof.name.trim() || 'Sürücü' });
    drawPreview(pv, p, now / 1000, { note: now < noteUntil });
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
    const name = prof.name.trim();
    if (!name) { $('menuMsg').textContent = 'Önce ismini yaz.'; $('name').focus(); return null; }
    return sanitizeProfile(prof);
  }
  function busy(on) { ['bHost', 'bJoin', 'bSolo'].forEach(id => { $(id).disabled = on; }); }

  $('bHost').addEventListener('click', () => {
    Snd.ensure();
    const p = profileForPlay(); if (!p) return;
    busy(true); $('menuMsg').textContent = ''; toast('Oda kuruluyor...');
    Room.host(p, err => {
      busy(false);
      if (err) { $('menuMsg').textContent = err; return; }
      myReady = true; show('lobby');
    });
  });
  const doJoin = () => {
    Snd.ensure();
    const p = profileForPlay(); if (!p) return;
    const code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) { $('menuMsg').textContent = 'Oda kodunu yaz (örneğin KEDI42).'; $('code').focus(); return; }
    busy(true); $('menuMsg').textContent = ''; toast('Odaya bağlanılıyor...');
    Room.join(code, p, err => {
      busy(false);
      if (err) { $('menuMsg').textContent = err; return; }
      myReady = false; show('lobby');
    });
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
    const c = Room.code, link = location.origin + location.pathname + '#' + c;
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('Davet bağlantısı kopyalandı'), () => toast('Kod: ' + c));
    else toast('Kod: ' + c);
  });

  function renderLobby(m) {
    lastRoster = m;
    $('roomCode').textContent = m.solo ? 'Antrenman' : (m.code || Room.code);
    $('bCopy').classList.toggle('hidden', !!m.solo);
    $('lobbyHint').textContent = m.solo ? 'Burada tek başına pisti deneyebilirsin. Kardeşlerinle oynamak için menüden "Oda kur" seç.' : (Room.isHost ? 'Kopyala ile davet bağlantısını kardeşlerine gönder, ya da kodu söyle. Oyun senin tarayıcından yürüyor: yarışta bu sekmeyi açık ve önde tut.' : 'Herkes gelince oda sahibi yarışı başlatacak. En fazla 8 kişi.');
    const ul = $('players');
    ul.innerHTML = m.players.map(p => `<li><canvas width="168" height="116" data-id="${esc(p.id)}"></canvas><div><div class="nm">${esc(p.profile.name)}${p.id === Room.myId ? ' (sen)' : ''}</div>${p.host ? '<span class="badge host">Oda sahibi</span>' : p.ready ? '<span class="badge ok">Hazır</span>' : '<span class="badge">Bekliyor</span>'}</div></li>`).join('');
    ul.querySelectorAll('canvas').forEach(c => {
      const p = m.players.find(x => x.id === c.dataset.id);
      if (p) drawPreview(c, p.profile, 0, { still: true, zoom: 1.05 });
    });
    $('lapBtns').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.n === m.laps); b.disabled = !Room.isHost; });
    const mine = m.players.find(p => p.id === Room.myId);
    if (mine) myReady = mine.ready;
    $('bReady').classList.toggle('hidden', Room.isHost);
    $('bReady').textContent = myReady ? 'Hazır değilim' : 'Hazırım';
    $('bStart').classList.toggle('hidden', !Room.isHost);
    $('bStart').disabled = !Room.canStart();
    const others = m.players.length - 1, waiting = m.players.filter(p => !p.ready && !p.host).length;
    $('lobbyMsg').textContent = Room.isHost
      ? (m.solo ? 'Hazır olunca başlat.' : others === 0 ? 'Kardeşlerini bekliyorsun. İstersen tek başına da başlatabilirsin.' : waiting ? waiting + ' kişinin "Hazırım" demesi bekleniyor.' : 'Herkes hazır, başlat!')
      : (myReady ? 'Oda sahibi yarışı başlatacak.' : 'Hazır olunca "Hazırım" de.');
  }

  function leave() {
    Game.stop(); Room.reset(); show('menu');
  }

  // ---------- Sonuçlar ----------
  const AW = {
    su: ['Su Kralı', n => n + ' kez ıslattı'],
    islak: ['Sırılsıklam', n => n + ' kez ıslandı'],
    duvar: ['Duvar Aşığı', n => 'Çalılara ' + n + ' kez sarıldı'],
    kaplumbaga: ['Kaplumbağa Kupası', () => 'Yavaş ama kararlı. Alkışlar!'],
  };
  let awardTimers = [];
  function showResults(m) {
    show('results');
    awardTimers.forEach(clearTimeout); awardTimers = [];
    const rows = Array.isArray(m.rows) ? m.rows : [];
    Snd.play('finish');
    const pod = $('podium');
    const order = [1, 0, 2].filter(i => rows[i]);
    pod.innerHTML = order.map(i => `<div class="pod p${i + 1}"><canvas width="300" height="200" data-i="${i}"></canvas><div class="nm">${esc(rows[i].profile.name)}</div><div class="blk">${i + 1}</div></div>`).join('');
    pod.querySelectorAll('canvas').forEach(c => {
      const i = +c.dataset.i;
      drawPreview(c, rows[i].profile, 0, { still: true, clear: true, angle: 0, expr: i === 0 ? 'sirit' : i === 2 ? 'utangac' : null });
    });
    $('table').innerHTML = rows.map((r, i) => `<li><span class="pl">${i + 1}.</span><span class="tn">${esc(r.profile.name)}</span><span class="tm">${r.time != null ? Game.fmt(r.time) : 'Bitiremedi'}</span></li>`).join('');
    const byId = id => rows.find(r => r.id === id);
    const aws = (Array.isArray(m.awards) ? m.awards : []).filter(a => AW[a.k] && byId(a.id));
    $('awards').innerHTML = aws.map((a, i) => {
      const r = byId(a.id), [title, desc] = AW[a.k];
      return `<div class="aw${a.k === 'kaplumbaga' ? ' gold' : ''}" style="animation-delay:${0.6 + i * 0.9}s"><canvas width="360" height="150" data-i="${i}"></canvas><b>${title}</b><div class="who">${esc(r.profile.name)}</div><p>${esc(desc(a.n | 0))}</p></div>`;
    }).join('');
    $('awards').querySelectorAll('canvas').forEach(c => {
      const a = aws[+c.dataset.i], r = byId(a.id);
      const ex = { su: 'sirit', islak: 'islak', duvar: 'sok', kaplumbaga: 'utangac' }[a.k];
      drawPreview(c, r.profile, 0, { still: true, clear: true, angle: 0, expr: ex, zoom: 0.8 });
      const cx = c.getContext('2d'); cx.setTransform(1, 0, 0, 1, 0, 0);
      drawAwardIcon(cx, a.k, 52, 75, 2);
    });
    aws.forEach((a, i) => {
      awardTimers.push(setTimeout(() => { if (a.k === 'kaplumbaga') Snd.play('applause'); else Snd.play('ding'); }, (0.6 + i * 0.9) * 1000));
    });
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
        if (Array.isArray(m.players)) {
          renderLobby(m);
          if (screen === 'menu' && !Game.racing) show('lobby');
        }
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
  soundUI();
  addEventListener('pointerdown', () => Snd.ensure());
  addEventListener('keydown', () => Snd.ensure());

  // Bağlantıyla gelen oda kodu: ...#KEDI42
  const h = location.hash.replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (h) $('code').value = h;
})();
