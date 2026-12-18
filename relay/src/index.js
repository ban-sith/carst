// Carst aktarma sunucusu (Cloudflare Worker + Durable Object).
// İki oyuncu birbirine doğrudan bağlanamadığında oyun verisi buradan geçer.
// Her oda kodu bir Durable Object'tir: oda sahibi "host", diğerleri "client" olarak WebSocket açar.
//   istemci  -> sunucu : JSON metni                    sunucu -> oda sahibi : "<id>\n<JSON>"
//   oda sahibi -> sunucu : "<id>\n<JSON>" ("*" = herkese)   sunucu -> istemci : JSON metni
import { DurableObject } from 'cloudflare:workers';

const ALLOWED = ['https://ban-sith.github.io', 'http://localhost:8123'];
const MAX_CLIENTS = 8, MAX_MSG = 16384;
const send = (ws, m) => { try { ws.send(m); } catch (e) {} };

export class Room extends DurableObject {
  host() { return this.ctx.getWebSockets('host').find(w => w.readyState === 1) || null; }
  clients() { return this.ctx.getWebSockets('client').filter(w => w.readyState === 1); }

  async fetch(req) {
    const role = new URL(req.url).searchParams.get('role');
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    const host = this.host();
    // reddedilen bağlantı uyutulan soketlere katılmaz: kabul edilip hemen kapanış koduyla kapatılır
    const refuse = (code, why) => { server.accept(); server.close(code, why); };
    if (role === 'host') {
      if (host) refuse(4009, 'taken'); else this.ctx.acceptWebSocket(server, ['host']);
    } else if (!host) refuse(4004, 'no room');
    else if (this.clients().length >= MAX_CLIENTS) refuse(4008, 'full');
    else {
      const id = 'r' + Math.random().toString(36).slice(2, 8);
      this.ctx.acceptWebSocket(server, ['client', 'id:' + id]);
      server.serializeAttachment({ id });
      send(host, id + '\n{"_":"open"}');
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_MSG) return;
    const tags = this.ctx.getTags(ws);
    if (tags.includes('host')) {
      const i = msg.indexOf('\n');
      if (i < 0) return;
      const id = msg.slice(0, i), body = msg.slice(i + 1);
      if (id === '*') { for (const c of this.clients()) send(c, body); return; }
      const c = this.ctx.getWebSockets('id:' + id)[0];
      if (!c) return;
      if (body === '{"_":"kick"}') { try { c.close(4000, 'kick'); } catch (e) {} } else send(c, body);
    } else if (tags.includes('client')) {
      const host = this.host(), at = ws.deserializeAttachment();
      if (host && at) send(host, at.id + '\n' + msg);
    }
  }

  webSocketClose(ws, code) {
    const tags = this.ctx.getTags(ws);
    if (tags.includes('host')) { for (const c of this.clients()) { try { c.close(4001, 'host left'); } catch (e) {} } }
    else if (tags.includes('client')) {
      const host = this.host(), at = ws.deserializeAttachment();
      if (host && at) send(host, at.id + '\n{"_":"close"}');
    }
    try { ws.close(code >= 1000 && code !== 1005 && code !== 1006 ? code : 1000, 'bye'); } catch (e) {}
  }

  webSocketError(ws) { this.webSocketClose(ws, 1011); }
}

export default {
  async fetch(req, env) {
    const m = /^\/r\/([a-z0-9]{3,12})$/.exec(new URL(req.url).pathname);
    if (!m) return new Response('Carst aktarma sunucusu');
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket gerekli', { status: 426 });
    if (!ALLOWED.includes(req.headers.get('Origin'))) return new Response('Bu adresten kullanilamaz', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
  },
};
