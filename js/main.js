'use strict';
// Menü, bekleme odası, sonuçlar ve ağ mesajlarının dağıtımı.
(() => {
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let screen = '', myReady = false, roster = null;
  // ---------- profil ----------
  let prof = null; for (const k of ['carst4-profile', 'carst3d-profile']) if (!prof) try { prof = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
  const raw = prof && typeof prof.name === 'string' ? prof.name.slice(0, 12) : ''; prof = sanitizeProfile(prof || { color: COLORS[(Math.random() * 8) | 0], helmet: COLORS[8], num: 1 + ((Math.random() * 98) | 0) }); prof.name = raw;
  const save = () => { try { localStorage.setItem('carst4-profile', JSON.stringify(prof)); } catch (e) {} };
  const showMe = () => { if (screen === 'menu') Game.show([{ id: 'ben', profile: sanitizeProfile(prof) }], 'menu'); };
  // pist sahnesi ilk seçilişte kurulur
  const goTrack = async id => { if (Pist.id === id) return true; $('trackLoad').classList.remove('hidden'); try { return await Pist.use(id); } catch (e) { toast('Pist yüklenemedi: ' + e.message); return false; } finally { $('trackLoad').classList.add('hidden'); } };
  const CN = ['Kırmızı', 'Turuncu', 'Sarı', 'Yeşil', 'Turkuaz', 'Mavi', 'Mor', 'Pembe', 'Beyaz', 'Siyah'], sw = (c, i) => `<button class="sw" data-v="${c}" style="background:${c}" aria-label="${CN[i]}" title="${CN[i]}"></button>`, chip = ([id, n]) => `<button class="chip" data-v="${id}">${n}</button>`;
  $('colors').innerHTML = $('helmets').innerHTML = COLORS.map(sw).join(''); $('patterns').innerHTML = PATTERNS.map(chip).join(''); $('horns').innerHTML = Snd.HORNS.map(chip).join(''); $('plates').innerHTML = PLATES.map(([id, n, bg]) => `<button class="sw" data-v="${id}" style="background:${bg}" aria-label="${n} plaka" title="${n}"></button>`).join('');
  const F = [['colors', 'color'], ['helmets', 'helmet'], ['patterns', 'pattern'], ['horns', 'horn'], ['plates', 'plate']], mark = () => F.forEach(([el, k]) => $(el).querySelectorAll('button').forEach(b => { const on = b.dataset.v === prof[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
  F.forEach(([el, k]) => $(el).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Snd.ensure(); prof[k] = b.dataset.v; mark(); save(); if (k === 'horn') Snd.horn(prof.horn); else { Snd.play('click'); showMe(); } }));
  $('name').value = prof.name; $('num').value = prof.num; $('name').addEventListener('input', () => { prof.name = $('name').value.slice(0, 12); save(); $('menuMsg').textContent = ''; });
  $('num').addEventListener('input', () => { const v = $('num').value.replace(/\D/g, '').slice(0, 2); if (v !== $('num').value) $('num').value = v; if (v !== '') { prof.num = +v; save(); showMe(); } }); $('num').addEventListener('blur', () => { $('num').value = prof.num; }); mark();

  function show(n) { screen = n; for (const s of ['menu', 'lobby', 'results']) $(s).classList.toggle('hidden', s !== n); document.body.classList.toggle('racing', n === 'race'); document.body.classList.toggle('lobby', n === 'lobby'); document.body.classList.toggle('res', n === 'results'); document.body.classList.toggle('touch', n === 'race' && !$('touch').classList.contains('hidden')); if (n === 'menu') showMe(); }
  let tt = 0; const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2200); };
  const ready = () => { if (!prof.name.trim()) { $('menuMsg').textContent = 'Önce ismini yaz.'; $('name').focus(); return null; } return sanitizeProfile(prof); }, busy = on => ['bHost', 'bJoin', 'bSolo'].forEach(i => { $(i).disabled = on; }), say = t => { $('menuMsg').textContent = t; };
  $('bHost').addEventListener('click', () => { Snd.ensure(); const p = ready(); if (!p) return; busy(true); say('Oda kuruluyor...'); Room.host(p, err => { busy(false); say(err || ''); if (!err) { myReady = true; show('lobby'); } }); });
  const join = () => { Snd.ensure(); const p = ready(); if (!p) return; const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 3) { say('Oda kodunu yaz, örneğin TURBO42.'); $('code').focus(); return; } busy(true); say('Odaya bağlanılıyor...'); Room.join(c, p, err => { busy(false); say(err || ''); if (!err) { myReady = false; show('lobby'); } }); };
  $('bJoin').addEventListener('click', join); $('code').addEventListener('keydown', e => { if (e.key === 'Enter') join(); }); $('bSolo').addEventListener('click', () => { Snd.ensure(); const p = ready(); if (!p) return; Room.practice(p); myReady = true; show('lobby'); });

  // ---------- bekleme odası ----------
  $('lapBtns').innerHTML = [1, 3, 5].map(n => `<button class="chip" data-n="${n}">${n}</button>`).join(''); $('lapBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { Room.setLaps(+b.dataset.n); Snd.play('click'); } });
  $('trackBtns').innerHTML = Object.keys(PIST_ADI).map(id => `<button class="chip" data-id="${id}">${PIST_ADI[id]}</button>`).join(''); $('trackBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { Room.setTrack(b.dataset.id); Snd.play('click'); } });
  $('bReady').addEventListener('click', () => { myReady = !myReady; Room.send({ t: 'ready', v: myReady }); Snd.play('click'); }); $('bStart').addEventListener('click', () => { Snd.ensure(); Room.startRace(); }); const leave = () => { Game.stop(); Room.reset(); show('menu'); }; $('bLeave').addEventListener('click', leave); $('bMenu').addEventListener('click', leave);
  $('bCopy').addEventListener('click', () => { const l = location.origin + location.pathname + '#' + Room.code; if (navigator.clipboard) navigator.clipboard.writeText(l).then(() => toast('Davet bağlantısı kopyalandı'), () => toast('Kod: ' + Room.code)); else toast('Kod: ' + Room.code); });
  let lineup = '';
  function lobby(m) {
    roster = m; const P = m.players; $('roomCode').textContent = m.solo ? 'Antrenman' : m.code || Room.code; $('bCopy').classList.toggle('hidden', !!m.solo); document.querySelector('.code .fl').classList.toggle('hidden', !!m.solo);
    $('lobbyHint').textContent = m.solo ? 'Pisti tek başına öğren. Kardeşlerinle oynamak için menüden oda kur.' : Room.isHost ? 'Bağlantıyı gönder ya da kodu söyle. Oyun senin tarayıcından yürüyor, yarış boyunca bu sekmeyi açık tut.' : 'Herkes hazır olunca oda sahibi yarışı başlatacak.';
    $('players').innerHTML = P.map(p => `<li class="${p.ready || p.host ? 'ok' : ''}"><i style="background:${p.profile.color}">${p.profile.num}</i><span>${esc(p.profile.name)}${p.id === Room.myId && !m.solo ? ' (sen)' : ''}</span>${m.solo ? '' : `<small>${p.host ? 'Oda sahibi' : p.ready ? 'Hazır' : 'Bekliyor'}</small>`}</li>`).join('');
    $('lapBtns').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.n === m.laps); b.disabled = !Room.isHost; }); const me = P.find(p => p.id === Room.myId); if (me) myReady = me.ready; $('bReady').classList.toggle('hidden', Room.isHost); $('bReady').textContent = myReady ? 'Hazır değilim' : 'Hazırım'; $('bStart').classList.toggle('hidden', !Room.isHost); $('bStart').disabled = !Room.canStart();
    const w = P.filter(p => !p.ready && !p.host).length; $('lobbyMsg').textContent = Room.isHost ? (m.solo ? '' : P.length === 1 ? 'Kardeşlerini bekliyorsun. İstersen tek başına da başlayabilirsin.' : w ? w + ' kişi daha hazır olmalı.' : 'Herkes hazır, bas gaza!') : myReady ? '' : 'Hazır olunca düğmeye bas.';
    $('trackBtns').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.id === m.track); b.disabled = !Room.isHost; });
    const tr = PIST_ADI[m.track] ? m.track : 'tokyo', key = JSON.stringify([tr, ...P.map(p => [p.id, p.profile])]); if (screen === 'lobby' && key !== lineup) { lineup = key; if (Pist.id === tr) Game.show(P, 'lobby'); else goTrack(tr).then(ok => { if (!ok) { lineup = ''; return; } if (screen === 'lobby' && lineup === key) Game.show(P, 'lobby'); }); }
  }

  // ---------- sonuçlar ----------
  const AW = { haydut: ['Pist Haydudu', n => n + ' kişiyi hurdaya çevirdi'], hurda: ['Yürüyen Hurda', n => n + ' kez paramparça oldu'], ucan: ['Uçan Kart', n => n + ' saniye havada kaldı'], balcik: ['Balçık Kralı', n => n + ' kez isabet ettirdi'], bariyer: ['Bariyer Sevdalısı', n => 'Bariyere ' + n + ' kez sarıldı'], pazar: ['Pazar Şoförü', () => 'Sonuncu. Ehliyeti çekilişten çıkmış.'] }; let at = [];
  function results(m) {
    const R = (Array.isArray(m.rows) ? m.rows : []).map(r => Object.assign(r, { profile: sanitizeProfile(r.profile) })); show('results'); Game.show(R, 'podium'); Snd.play('finish'); at.forEach(clearTimeout); at = []; const i = R.findIndex(r => r.id === Room.myId); $('resT').textContent = R.length > 1 && i === 0 ? 'Kazandın!' : 'Yarış bitti'; const fast = Math.min(...R.map(r => r.best > 0 ? r.best : 1e9));
    $('table').innerHTML = R.map((r, i) => `<li><span class="p">${i + 1}</span><b>${esc(r.profile.name)}</b><span class="t">${r.time != null ? Game.fmt(+r.time) : 'Bitiremedi'}</span>${r.best > 0 ? `<small class="${r.best === fast && R.length > 1 ? 'fast' : ''}">${r.best === fast && R.length > 1 ? 'Yarışın en hızlı turu' : 'En iyi tur'} ${Game.fmt(+r.best, 2)}</small>` : ''}</li>`).join('');
    const A = (Array.isArray(m.awards) ? m.awards : []).filter(a => AW[a.k] && R.some(r => r.id === a.id)); $('awards').innerHTML = A.map((a, i) => { const [t, d] = AW[a.k]; return `<div class="aw" style="animation-delay:${.7 + i * .6}s"><b>${t}</b><span>${esc(R.find(r => r.id === a.id).profile.name)}</span><p>${esc(d(+a.n || 0))}</p></div>`; }).join(''); A.forEach((a, i) => at.push(setTimeout(() => Snd.play(a.k === 'pazar' ? 'applause' : 'ding'), (.7 + i * .6) * 1000)));
    $('bAgain').classList.toggle('hidden', !Room.isHost); $('resMsg').textContent = Room.isHost ? '' : 'Oda sahibi tekrar yarış deyince bekleme odasına döneceksin.';
  }
  $('bAgain').addEventListener('click', () => Room.again());

  Room.onServer = m => {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'roster': if (Array.isArray(m.players)) { m.players.forEach(p => { p.profile = sanitizeProfile(p.profile); }); if (screen === 'menu' && !Game.racing) { lineup = ''; show('lobby'); } lobby(m); } break;
      case 'joined': if (m.id !== Room.myId) { toast(m.name + ' odaya geldi'); Snd.play('ding'); } break;
      case 'start': if (Array.isArray(m.grid)) { const t0 = performance.now(), run = () => { if (!Room.myId) return; Game.start({ t0, laps: m.laps, grid: m.grid.map(g => ({ id: g.id, profile: sanitizeProfile(g.profile) })), myId: Room.myId }); show('race'); }, tr = PIST_ADI[m.track] ? m.track : 'tokyo'; if (Pist.id === tr) run(); else goTrack(tr).then(ok => { if (ok) run(); else if (Room.myId) { leave(); toast('Pist inmediği için odadan çıkıldı. Bağlantını kontrol edip tekrar katıl.'); } }); } break;
      case 'S': Game.onStates(m); break; case 'fire': Game.onFire(m); break; case 'hit': Game.onHit(m); break; case 'horn': Game.onHorn(m); break; case 'fx': Game.onFx(m); break; case 'fin': Game.onFin(m); break;
      case 'left': Game.onLeft(m); if (m.id !== Room.myId) toast(m.name + ' ayrıldı'); break;
      case 'results': Game.stop(); results(m); break;
      case 'lobby': Game.stop(); lineup = ''; show('lobby'); if (roster) lobby(roster); break;
    }
  };
  Room.onLost = () => { leave(); say('Oda sahibiyle bağlantı koptu. Oda kapanmış olabilir.'); };

  // ---------- ses ve grafik ----------
  const ui = () => { const s = Snd.state; for (const [b, k] of [['bMusic', 'music'], ['bSfx', 'sfx']]) { $(b).classList.toggle('off', !s[k]); $(b).setAttribute('aria-pressed', !!s[k]); } $('bGfx').textContent = 'Grafik: ' + G[Gfx.quality]; }, G = { auto: 'otomatik', high: 'yüksek', low: 'hızlı', min: 'en hızlı' };
  $('bMusic').addEventListener('click', () => { Snd.ensure(); Snd.toggle('music'); ui(); }); $('bSfx').addEventListener('click', () => { Snd.ensure(); Snd.toggle('sfx'); ui(); }); $('bGfx').addEventListener('click', () => { Gfx.setQuality(Gfx.MODES[(Gfx.MODES.indexOf(Gfx.quality) + 1) % 4]); ui(); }); ui();
  addEventListener('pointerdown', () => Snd.ensure()); addEventListener('keydown', () => Snd.ensure());
  if (Gfx.softwareGpu) say('Tarayıcın ekran kartını kullanmıyor, oyun kasabilir. Chrome\'da Ayarlar > Sistem > grafik hızlandırmayı aç.');
  // F3: ölçüm
  { let on = /[?&]olcum=1/.test(location.search), t0 = performance.now(), f0 = 0; const e = $('perf'); e.classList.toggle('hidden', !on); addEventListener('keydown', k => { if (k.code === 'F3') { k.preventDefault(); on = !on; e.classList.toggle('hidden', !on); } }); setInterval(() => { const n = performance.now(), f = Game.frames; if (on) { const i = Gfx.renderer.info.render; e.textContent = `${Math.round((f - f0) * 1000 / (n - t0))} kare/sn\n${Gfx.size.join('×')}  kademe ${5 - Gfx.level}/5\n${i.calls} çizim  ${Math.round(i.triangles / 1000)} bin üçgen\n${Gfx.gpuName.replace(/^ANGLE \(/, '').slice(0, 60)}`; } t0 = n; f0 = f; }, 500); }
  const h = location.hash.replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (h) $('code').value = h; Game.setTrack(); $('loading').classList.add('hidden'); show('menu');
})();
