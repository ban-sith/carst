'use strict';
// Oda: odayı kuranın tarayıcısı "sunucu" olur, diğerleri ona PeerJS (WebRTC) ile bağlanır.
const PREFIX = 'carst4-oyun-v1-';
const CODE_WORDS = ['NEON', 'TURBO', 'DRIFT', 'HURDA', 'KAZA', 'MOTOR', 'ASFALT', 'GECE', 'BALCIK', 'KAMYON', 'RAMPA', 'SIREN', 'PISTON', 'EGZOZ', 'LASTIK', 'JANT', 'VITES', 'NITRO', 'KORNA', 'BARIYER'];
const makeCode = () => CODE_WORDS[(Math.random() * CODE_WORDS.length) | 0] + (10 + ((Math.random() * 90) | 0));
const MAX_PLAYERS = 8;
// Oyuncular birbirine doğrudan bağlanır; bu sunucular yalnızca herkesin dış adresini bulmasına yarar.
// PeerJS'in hazır aktarma (TURN) sunucuları artık çalışmadığı için kullanılmıyor: aktarma sunucusu
// eklenecekse { urls: 'turn:...', username, credential } olarak bu listeye yazılır.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const NAT_MSG = 'Oda bulundu ama aranızda doğrudan bağlantı kurulamadı. Birinizin interneti (mobil hat, iş ya da okul ağı, bazı modemler) buna izin vermiyor. Odayı diğeriniz kurmayı ya da başka bir internetten bağlanmayı deneyin.';
const NO_ROOM = 'Bu kodla açık bir oda yok. Oda sahibi bekleme odasında mı? Sayfayı yenilediyse ya da odadan çıktıysa kod değişmiştir.';

// Aktarma sunucusu (relay/ klasöründeki Cloudflare Worker): iki oyuncu doğrudan bağlanamıyorsa
// oyun verisi bu sunucu üzerinden gider. Adres boşsa yalnızca doğrudan bağlantı denenir.
const RELAY_URL = 'wss://carst-relay.dogankaya.workers.dev';
const RELAY = (() => {
  try { const q = new URLSearchParams(location.search).get('relay'); if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^ws:\/\/localhost:\d+$/.test(q)) return q; } catch (e) {}
  return RELAY_URL;
})();
const FORCE_RELAY = RELAY && /[?&]direct=0/.test(location.search);      // deneme için: doğrudan bağlantıyı atla
// PeerJS bağlantısıyla aynı arayüzü taşıyan sanal bağlantı
function vconn(sendFn, closeFn) {
  const h = {};
  return {
    open: true, relay: true,
    on(ev, f) { (h[ev] = h[ev] || []).push(f); },
    emit(ev, d) { (h[ev] || []).slice().forEach(f => f(d)); },
    send(m) { if (this.open) sendFn(m); },
    close() { if (!this.open) return; this.open = false; if (closeFn) closeFn(); this.emit('close'); },
  };
}
// Oda sahibinin sekmesi arka planda kalınca tarayıcı zamanlayıcıları kısar ve herkes takılır.
// Ayrı iş parçacığındaki zamanlayıcı kısılmaz: durum yayını oradan sürer.
let ticker = null;
function startTicker() {
  if (ticker) return;
  try {
    ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
    ticker.onmessage = () => { if (Room.isHost && document.hidden) Room.hostTick(performance.now()); };
  } catch (e) {}
}

function errText(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return NO_ROOM;
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'İnternet bağlantısında sorun var. Biraz sonra tekrar dene.';
  if (t === 'browser-incompatible') return 'Bu tarayıcı çevrimiçi oyunu desteklemiyor. Chrome, Edge veya Safari dene.';
  return 'Bağlantı kurulamadı (' + (t || 'bilinmeyen hata') + ').';
}

const Room = {
  isHost: false, solo: false, myId: null, code: '', peer: null, hostConn: null, relayWs: null, viaRelay: false,
  conns: new Map(), players: [], laps: 3, track: 'tokyo', phase: 'lobby',
  states: {}, finishes: {}, hitsMade: {}, wrecks: {}, bests: {}, firstFin: 0, lastB: 0, nextId: 1,
  onServer: () => {}, onLost: () => {},

  reset() {
    const p = this.peer, w = this.relayWs;
    if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} }
    Object.assign(this, { isHost: false, solo: false, myId: null, code: '', peer: null, hostConn: null, relayWs: null, viaRelay: false, players: [], laps: 3, track: 'tokyo', phase: 'lobby', states: {}, finishes: {}, hitsMade: {}, firstFin: 0, nextId: 1 });
    this.conns = new Map();
    if (p) try { p.destroy(); } catch (e) {}
  },

  // ---------- Kurulum ----------
  host(profile, cb) {
    this.reset();
    this.isHost = true; this.myId = 'p0';
    this.players = [{ id: 'p0', profile, ready: true, host: true }];
    if (typeof Peer === 'undefined') { cb('Çevrimiçi bağlantı kütüphanesi yüklenemedi. İnterneti kontrol et.'); return; }
    startTicker();
    let tries = 0;
    const attempt = () => {
      const code = makeCode();
      // önce aktarma sunucusunda odayı aç (varsa), sonra doğrudan bağlantı için PeerJS'e kaydol
      this.openRelayHost(code, relay => {
        if (!this.isHost) return;
        if (relay === 'taken' && tries++ < 6) { attempt(); return; }
        const peer = new Peer(PREFIX + code.toLowerCase(), { debug: 0, config: ICE });
        let opened = false;
        const ready = () => { opened = true; this.code = code; cb(null, code); this.roster(); };
        peer.on('open', () => {
          if (!this.isHost) { peer.destroy(); return; }
          this.peer = peer; ready();
        });
        peer.on('connection', conn => this.setupConn(conn));
        peer.on('error', e => {
          if (opened) return;
          try { peer.destroy(); } catch (x) {}
          if (e.type === 'unavailable-id' && tries++ < 6) { this.closeRelay(); attempt(); }
          else if (relay === true && this.isHost) ready();              // doğrudan bağlantı sunucusu yok ama aktarma var: oda yine açılır
          else cb(errText(e));
        });
        peer.on('disconnected', () => { if (this.peer === peer) try { peer.reconnect(); } catch (x) {} });
      });
    };
    attempt();
  },
  closeRelay() {
    const w = this.relayWs; this.relayWs = null;
    if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} }
  },
  // cb(true | false | 'taken')
  openRelayHost(code, cb) {
    if (!RELAY) { cb(false); return; }
    let done = false, ws;
    const end = v => { if (done) return; done = true; clearTimeout(timer); cb(v); };
    const timer = setTimeout(() => end(false), 4000);
    try { ws = new WebSocket(RELAY + '/r/' + code.toLowerCase() + '?role=host'); } catch (e) { end(false); return; }
    const vc = new Map();
    ws.onopen = () => { this.relayWs = ws; end(true); };
    ws.onerror = () => end(false);
    ws.onmessage = ev => {
      if (this.relayWs !== ws || typeof ev.data !== 'string') return;
      const i = ev.data.indexOf('\n'); if (i < 0) return;
      const id = ev.data.slice(0, i); let d;
      try { d = JSON.parse(ev.data.slice(i + 1)); } catch (e) { return; }
      if (!d || typeof d !== 'object') return;
      let c = vc.get(id);
      if (d._ === 'open') {
        c = vconn(m => { if (ws.readyState === 1) ws.send(id + '\n' + JSON.stringify(m)); }, () => { if (ws.readyState === 1) ws.send(id + '\n{"_":"kick"}'); vc.delete(id); });
        vc.set(id, c); this.setupConn(c);
      } else if (d._ === 'close') { if (c) { vc.delete(id); c.open = false; c.emit('close'); } }
      else if (c) c.emit('data', d);
    };
    ws.onclose = ev => {
      if (!done) { end(ev.code === 4009 ? 'taken' : false); return; }
      if (this.relayWs !== ws) return;
      // sunucu bağlantısı koptu: aktarmayla bağlı oyuncular düşer, oda açık kalır ve yeniden bağlanmayı dener
      this.relayWs = null;
      for (const c of vc.values()) { c.open = false; c.emit('close'); }
      vc.clear();
      const again = () => { if (this.isHost && this.code === code && !this.relayWs) this.openRelayHost(code, ok => { if (ok !== true) setTimeout(again, 5000); }); };
      setTimeout(again, 2000);
    };
  },

  practice(profile) {
    this.reset();
    this.isHost = true; this.solo = true; this.myId = 'p0';
    this.players = [{ id: 'p0', profile, ready: true, host: true }];
    this.roster();
  },

  join(code, profile, cb) {
    this.reset();
    let done = false, direct = true, reached = false, timer = 0, peer = null;
    const fail = msg => { if (done) return; done = true; clearTimeout(timer); cb(msg); this.reset(); };
    const wire = conn => {
      conn.on('data', d => {
        if (!d || typeof d !== 'object') return;
        if (!done) {
          if (d.t === 'welcome') { done = true; clearTimeout(timer); this.myId = d.id; this.code = d.code; this.hostConn = conn; this.viaRelay = !!conn.relay; cb(null); }
          else if (d.t === 'reject') { fail(d.why || 'Odaya girilemedi.'); return; }
          else return;
        }
        if (this.hostConn === conn) this.onServer(d);
      });
      conn.on('close', () => { if (this.hostConn === conn) this.onLost(); });
    };
    // doğrudan bağlantı olmadıysa aktarma sunucusundan dene
    const viaRelay = why => {
      if (done || !direct) return;
      direct = false; clearTimeout(timer);
      if (peer) { try { peer.destroy(); } catch (e) {} if (this.peer === peer) this.peer = null; }
      if (!RELAY) { fail(why); return; }
      let ws, opened = false;
      try { ws = new WebSocket(RELAY + '/r/' + code.toLowerCase() + '?role=join'); } catch (e) { fail(why); return; }
      this.relayWs = ws;
      timer = setTimeout(() => fail(why), 8000);
      const conn = vconn(m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, () => { try { ws.close(); } catch (e) {} });
      wire(conn);
      ws.onopen = () => { opened = true; conn.send({ t: 'hello', profile }); };
      ws.onmessage = ev => { let d; try { d = JSON.parse(ev.data); } catch (e) { return; } conn.emit('data', d); };
      ws.onclose = ev => {
        if (!done) { fail(ev.code === 4004 ? NO_ROOM : opened ? 'Oda sahibi cevap vermedi. Tekrar dene.' : why); return; }
        if (conn.open) { conn.open = false; conn.emit('close'); }
      };
    };
    if (typeof Peer === 'undefined' || FORCE_RELAY) { viaRelay('Çevrimiçi bağlantı kütüphanesi yüklenemedi. İnterneti kontrol et.'); return; }
    peer = new Peer({ debug: 0, config: ICE });
    this.peer = peer;
    // sinyal sunucusu odayı bulduysa ama veri bağlantısı açılmıyorsa sorun kod değil, ağdır
    timer = setTimeout(() => viaRelay(reached ? NAT_MSG : 'Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.'), RELAY ? 7000 : 15000);
    peer.on('open', () => {
      if (!direct) return;
      reached = true;
      const conn = peer.connect(PREFIX + code.toLowerCase(), { serialization: 'json', reliable: true });
      const pc = conn.peerConnection;
      if (pc) pc.addEventListener('iceconnectionstatechange', () => { if (pc.iceConnectionState === 'failed') viaRelay(NAT_MSG); });
      conn.on('open', () => { if (direct) conn.send({ t: 'hello', profile }); });
      wire(conn);
    });
    peer.on('error', e => { if (!done) viaRelay(errText(e)); });
  },

  setupConn(conn) {
    let id = null;
    conn.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'hello') {
        if (id) return;
        if (this.phase === 'race') { conn.send({ t: 'reject', why: 'Yarış devam ediyor. Bitince tekrar dene.' }); setTimeout(() => conn.close(), 800); return; }
        if (this.players.length >= MAX_PLAYERS) { conn.send({ t: 'reject', why: 'Oda dolu (en fazla 8 kişi).' }); setTimeout(() => conn.close(), 800); return; }
        id = 'p' + (this.nextId++);
        this.conns.set(id, conn);
        const profile = sanitizeProfile(d.profile);
        this.players.push({ id, profile, ready: false, host: false });
        conn.send({ t: 'welcome', id, code: this.code });
        this.broadcast({ t: 'joined', id, name: profile.name });
        this.roster();
        return;
      }
      if (id && this.conns.get(id) === conn) this.onClient(id, d);
    });
    const bye = () => { if (id && this.conns.get(id) === conn) this.drop(id); };
    conn.on('close', bye);
    conn.on('error', bye);
  },

  // ---------- Mesajlaşma ----------
  broadcast(msg) {
    let relayed = false;
    for (const c of this.conns.values()) {
      if (!c.open) continue;
      if (c.relay) relayed = true; else try { c.send(msg); } catch (e) {}
    }
    // aktarmayla bağlı herkese tek mesaj gider, sunucu dağıtır
    if (relayed && this.relayWs && this.relayWs.readyState === 1) try { this.relayWs.send('*\n' + JSON.stringify(msg)); } catch (e) {}
    queueMicrotask(() => this.onServer(msg));
  },
  send(msg) {
    if (this.isHost) this.onClient(this.myId, msg);
    else if (this.hostConn && this.hostConn.open) try { this.hostConn.send(msg); } catch (e) {}
  },
  roster() {
    this.broadcast({ t: 'roster', players: this.players, laps: this.laps, solo: this.solo, code: this.code, track: this.track });
  },

  // ---------- Oda sahibinin mantığı ----------
  onClient(id, d) {
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    switch (d.t) {
      case 'ready': if (this.phase !== 'race') { p.ready = !!d.v; this.roster(); } break;
      case 'st': if (this.phase === 'race' && Array.isArray(d.s)) this.states[id] = d.s.slice(0, 16).map(Number); break;
      case 'fire':
        if (this.phase === 'race' && d.b) {
          const b = d.b;
          this.broadcast({ t: 'fire', b: { id: String(b.id).slice(0, 24), owner: id, x: +b.x || 0, y: +b.y || 0, vx: +b.vx || 0, vy: +b.vy || 0 } });
        }
        break;
      case 'hit':
        if (this.phase === 'race' && this.players.some(x => x.id === d.by) && d.by !== id) {
          this.hitsMade[d.by] = (this.hitsMade[d.by] || 0) + 1;
          this.broadcast({ t: 'hit', v: id, by: d.by, bid: String(d.bid).slice(0, 24) });
        }
        break;
      case 'horn': this.broadcast({ t: 'horn', id }); break;
      case 'fx':
        if (this.phase !== 'race' || typeof d.k !== 'string') break;
        if (d.k === 'x') { const by = String(d.v || '').split('|')[7]; if (by && by !== id && this.players.some(q => q.id === by)) this.wrecks[by] = (this.wrecks[by] || 0) + 1; }
        this.broadcast({ t: 'fx', id, k: d.k.slice(0, 4), v: String(d.v || '').slice(0, 90) }); break;
      case 'lap': { const b = +d.best; if (this.phase === 'race' && b > 3 && b < 3600) this.bests[id] = b; break; }
      case 'finish':
        if (this.phase === 'race' && !this.finishes[id]) {
          this.finishes[id] = { time: +d.time || 0, wall: d.wall | 0, taken: d.taken | 0, dmg: d.dmg | 0, crash: d.crash | 0, air: +d.air || 0 };
          if (!this.firstFin) this.firstFin = performance.now();
          this.broadcast({ t: 'fin', id, time: this.finishes[id].time });
          this.checkEnd();
        }
        break;
    }
  },
  setLaps(n) { if (!this.isHost || this.phase === 'race') return; this.laps = n; this.roster(); },
  setTrack(id) { if (!this.isHost || this.phase === 'race' || !PIST_ADI[id] || id === this.track) return; this.track = id; this.laps = id === 'ipark' ? 1 : 3; this.players.forEach(p => { p.ready = !!p.host; }); this.roster(); },
  canStart() { return this.isHost && this.phase !== 'race' && this.players.every(p => p.ready || p.host); },
  startRace() {
    if (!this.canStart()) return;
    this.phase = 'race'; this.states = {}; this.finishes = {}; this.bests = {}; this.hitsMade = {}; this.wrecks = {}; this.firstFin = 0;
    this.broadcast({ t: 'start', laps: this.laps, track: this.track, grid: this.players.map(p => ({ id: p.id, profile: p.profile })) });
  },
  hostTick(now) {
    if (this.phase !== 'race') return;
    if (now - this.lastB >= 50) {
      this.lastB = now;
      this.broadcast({ t: 'S', p: this.states });
    }
    this.checkEnd();
  },
  checkEnd() {
    if (this.phase !== 'race') return;
    const all = this.players.length > 0 && this.players.every(p => this.finishes[p.id]);
    const late = this.firstFin && performance.now() - this.firstFin > (this.track === 'ipark' ? 90000 : 45000);
    if (all || late) this.endRace();
  },
  endRace() {
    this.phase = 'results';
    const rows = this.players.map(p => {
      const s = this.states[p.id] || [], f = this.finishes[p.id];
      return { id: p.id, profile: p.profile, best: (this.bests || {})[p.id] || null, time: f ? f.time : null, prog: s[5] || 0, wall: f ? f.wall : (s[11] | 0), taken: f ? f.taken : (s[12] | 0), dmg: f ? f.dmg : (s[10] | 0), crash: f ? f.crash : (s[14] | 0), air: f ? f.air : (+s[15] || 0), wreck: (this.wrecks || {})[p.id] || 0, made: this.hitsMade[p.id] || 0 };
    });
    rows.sort((a, b) => (a.time != null && b.time != null) ? a.time - b.time : a.time != null ? -1 : b.time != null ? 1 : b.prog - a.prog);
    const top = key => { let best = null; for (const r of rows) if (r[key] > 0 && (!best || r[key] > best[key])) best = r; return best; };
    const awards = [];
    let r;
    if ((r = top('wreck'))) awards.push({ k: 'haydut', id: r.id, n: r.wreck });
    if ((r = top('crash'))) awards.push({ k: 'hurda', id: r.id, n: r.crash });
    if ((r = top('air'))) awards.push({ k: 'ucan', id: r.id, n: Math.round(r.air * 10) / 10 });
    if ((r = top('made'))) awards.push({ k: 'balcik', id: r.id, n: r.made });
    if ((r = top('wall'))) awards.push({ k: 'bariyer', id: r.id, n: r.wall });
    if (rows.length > 1) awards.push({ k: 'pazar', id: rows[rows.length - 1].id });
    this.broadcast({ t: 'results', rows, awards });
  },
  again() {
    if (!this.isHost) return;
    this.phase = 'lobby';
    this.players.forEach(p => { p.ready = p.host; });
    this.broadcast({ t: 'lobby' });
    this.roster();
  },
  drop(id) {
    const i = this.players.findIndex(p => p.id === id);
    if (i < 0) return;
    const name = this.players[i].profile.name;
    this.players.splice(i, 1);
    const c = this.conns.get(id);
    this.conns.delete(id);
    if (c) try { c.close(); } catch (e) {}
    delete this.states[id];
    this.broadcast({ t: 'left', id, name });
    this.roster();
    this.checkEnd();
  },
};
