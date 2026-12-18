'use strict';
// Oda: odayı kuranın tarayıcısı "sunucu" olur, diğerleri ona PeerJS (WebRTC) ile bağlanır.
const PREFIX = 'carst3d-oyun-v1-';
const CODE_WORDS = ['NEON', 'TURBO', 'DRIFT', 'HURDA', 'KAZA', 'MOTOR', 'ASFALT', 'GECE', 'BALCIK', 'KAMYON', 'RAMPA', 'SIREN', 'PISTON', 'EGZOZ', 'LASTIK', 'JANT', 'VITES', 'NITRO', 'KORNA', 'BARIYER'];
const makeCode = () => CODE_WORDS[(Math.random() * CODE_WORDS.length) | 0] + (10 + ((Math.random() * 90) | 0));
const MAX_PLAYERS = 8;
// Oyuncular birbirine doğrudan bağlanır; bu sunucular yalnızca herkesin dış adresini bulmasına yarar.
// PeerJS'in hazır aktarma (TURN) sunucuları artık çalışmadığı için kullanılmıyor: aktarma sunucusu
// eklenecekse { urls: 'turn:...', username, credential } olarak bu listeye yazılır.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const NAT_MSG = 'Oda bulundu ama aranızda doğrudan bağlantı kurulamadı. Birinizin interneti (mobil hat, iş ya da okul ağı, bazı modemler) buna izin vermiyor. Odayı diğeriniz kurmayı ya da başka bir internetten bağlanmayı deneyin.';

function errText(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'Bu kodla açık bir oda yok. Oda sahibi bekleme odasında mı? Sayfayı yenilediyse ya da odadan çıktıysa kod değişmiştir.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'İnternet bağlantısında sorun var. Biraz sonra tekrar dene.';
  if (t === 'browser-incompatible') return 'Bu tarayıcı çevrimiçi oyunu desteklemiyor. Chrome, Edge veya Safari dene.';
  return 'Bağlantı kurulamadı (' + (t || 'bilinmeyen hata') + ').';
}

const Room = {
  isHost: false, solo: false, myId: null, code: '', peer: null, hostConn: null,
  conns: new Map(), players: [], laps: 3, phase: 'lobby',
  states: {}, finishes: {}, hitsMade: {}, firstFin: 0, lastB: 0, nextId: 1,
  onServer: () => {}, onLost: () => {},

  reset() {
    const p = this.peer;
    Object.assign(this, { isHost: false, solo: false, myId: null, code: '', peer: null, hostConn: null, players: [], laps: 3, phase: 'lobby', states: {}, finishes: {}, hitsMade: {}, firstFin: 0, nextId: 1 });
    this.conns = new Map();
    if (p) try { p.destroy(); } catch (e) {}
  },

  // ---------- Kurulum ----------
  host(profile, cb) {
    this.reset();
    this.isHost = true; this.myId = 'p0';
    this.players = [{ id: 'p0', profile, ready: true, host: true }];
    if (typeof Peer === 'undefined') { cb('Çevrimiçi bağlantı kütüphanesi yüklenemedi. İnterneti kontrol et.'); return; }
    let tries = 0;
    const attempt = () => {
      const code = makeCode();
      const peer = new Peer(PREFIX + code.toLowerCase(), { debug: 0, config: ICE });
      let opened = false;
      peer.on('open', () => {
        if (!this.isHost) { peer.destroy(); return; }
        opened = true; this.peer = peer; this.code = code; cb(null, code); this.roster();
      });
      peer.on('connection', conn => this.setupConn(conn));
      peer.on('error', e => {
        if (!opened) {
          try { peer.destroy(); } catch (x) {}
          if (e.type === 'unavailable-id' && tries++ < 6) attempt(); else cb(errText(e));
        }
      });
      peer.on('disconnected', () => { if (this.peer === peer) try { peer.reconnect(); } catch (x) {} });
    };
    attempt();
  },

  practice(profile) {
    this.reset();
    this.isHost = true; this.solo = true; this.myId = 'p0';
    this.players = [{ id: 'p0', profile, ready: true, host: true }];
    this.roster();
  },

  join(code, profile, cb) {
    this.reset();
    if (typeof Peer === 'undefined') { cb('Çevrimiçi bağlantı kütüphanesi yüklenemedi. İnterneti kontrol et.'); return; }
    const peer = new Peer({ debug: 0, config: ICE });
    this.peer = peer;
    let done = false, reached = false;
    const fail = msg => { if (done) return; done = true; clearTimeout(timer); cb(msg); if (this.peer === peer) this.reset(); };
    // sinyal sunucusu odayı bulduysa ama veri bağlantısı açılmıyorsa sorun kod değil, ağdır
    const timer = setTimeout(() => fail(reached ? NAT_MSG : 'Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.'), 15000);
    peer.on('open', () => {
      reached = true;
      const conn = peer.connect(PREFIX + code.toLowerCase(), { serialization: 'json', reliable: true });
      const pc = conn.peerConnection;
      if (pc) pc.addEventListener('iceconnectionstatechange', () => { if (pc.iceConnectionState === 'failed') fail(NAT_MSG); });
      conn.on('open', () => conn.send({ t: 'hello', profile }));
      conn.on('data', d => {
        if (!d || typeof d !== 'object') return;
        if (!done) {
          if (d.t === 'welcome') { done = true; clearTimeout(timer); this.myId = d.id; this.code = d.code; this.hostConn = conn; cb(null); }
          else if (d.t === 'reject') { fail(d.why || 'Odaya girilemedi.'); return; }
          else return;
        }
        if (this.hostConn === conn) this.onServer(d);
      });
      conn.on('close', () => { if (this.hostConn === conn) this.onLost(); });
    });
    peer.on('error', e => {
      if (!done) fail(errText(e));
      else if (this.peer === peer && (e.type === 'network' || e.type === 'socket-closed')) { /* sinyal sunucusu koptu, veri bağlantısı devam edebilir */ }
    });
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
    for (const c of this.conns.values()) if (c.open) try { c.send(msg); } catch (e) {}
    queueMicrotask(() => this.onServer(msg));
  },
  send(msg) {
    if (this.isHost) this.onClient(this.myId, msg);
    else if (this.hostConn && this.hostConn.open) try { this.hostConn.send(msg); } catch (e) {}
  },
  roster() {
    this.broadcast({ t: 'roster', players: this.players, laps: this.laps, solo: this.solo, code: this.code });
  },

  // ---------- Oda sahibinin mantığı ----------
  onClient(id, d) {
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    switch (d.t) {
      case 'ready': if (this.phase !== 'race') { p.ready = !!d.v; this.roster(); } break;
      case 'st': if (this.phase === 'race' && Array.isArray(d.s)) this.states[id] = d.s.slice(0, 14).map(Number); break;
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
      case 'fx': if (this.phase === 'race' && typeof d.k === 'string') this.broadcast({ t: 'fx', id, k: d.k.slice(0, 12), v: String(d.v || '').slice(0, 12) }); break;
      case 'finish':
        if (this.phase === 'race' && !this.finishes[id]) {
          this.finishes[id] = { time: +d.time || 0, wall: d.wall | 0, taken: d.taken | 0, dmg: d.dmg | 0 };
          if (!this.firstFin) this.firstFin = performance.now();
          this.broadcast({ t: 'fin', id, time: this.finishes[id].time });
          this.checkEnd();
        }
        break;
    }
  },
  setLaps(n) { if (!this.isHost || this.phase === 'race') return; this.laps = n; this.roster(); },
  canStart() { return this.isHost && this.phase !== 'race' && this.players.every(p => p.ready || p.host); },
  startRace() {
    if (!this.canStart()) return;
    this.phase = 'race'; this.states = {}; this.finishes = {}; this.hitsMade = {}; this.firstFin = 0;
    this.broadcast({ t: 'start', laps: this.laps, grid: this.players.map(p => ({ id: p.id, profile: p.profile })) });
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
    const late = this.firstFin && performance.now() - this.firstFin > 45000;
    if (all || late) this.endRace();
  },
  endRace() {
    this.phase = 'results';
    const rows = this.players.map(p => {
      const s = this.states[p.id] || [], f = this.finishes[p.id];
      return { id: p.id, profile: p.profile, time: f ? f.time : null, prog: s[5] || 0, wall: f ? f.wall : (s[11] | 0), taken: f ? f.taken : (s[12] | 0), dmg: f ? f.dmg : (s[10] | 0), made: this.hitsMade[p.id] || 0 };
    });
    rows.sort((a, b) => (a.time != null && b.time != null) ? a.time - b.time : a.time != null ? -1 : b.time != null ? 1 : b.prog - a.prog);
    const top = key => { let best = null; for (const r of rows) if (r[key] > 0 && (!best || r[key] > best[key])) best = r; return best; };
    const awards = [];
    let r;
    if ((r = top('made'))) awards.push({ k: 'balcik', id: r.id, n: r.made });
    if ((r = top('taken'))) awards.push({ k: 'miknatis', id: r.id, n: r.taken });
    if ((r = top('dmg'))) awards.push({ k: 'hurda', id: r.id, n: r.dmg });
    if ((r = top('wall'))) awards.push({ k: 'bariyer', id: r.id, n: r.wall });
    if (rows.length) awards.push({ k: 'pazar', id: rows[rows.length - 1].id });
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
