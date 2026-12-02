// Transporte P2P con PeerJS (WebRTC). El anfitrión abre una sala con un código; los invitados se conectan a él.
// En pruebas locales se puede usar un servidor PeerJS propio: ?peerhost=localhost&peerport=9000

const PREFIX = 'kartopia-sala-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function netAvailable() {
  if (typeof window.Peer !== 'function' || typeof window.RTCPeerConnection !== 'function') return false;
  try { new window.RTCPeerConnection().close(); return true; } catch { return false; }
}

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const host = q.get('peerhost');
  if (!host) return { debug: 1 };
  return { host, port: Number(q.get('peerport') || 9000), path: q.get('peerpath') || '/', secure: q.get('peersecure') === '1', debug: 1 };
}

export function randomCode(n = 5) {
  let s = '';
  for (let i = 0; i < n; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  return s;
}

export class Net {
  constructor() {
    this.peer = null; this.conns = new Map(); this.hostConn = null;
    this.role = null; this.code = null; this.listeners = {};
  }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }
  get id() { return this.peer?.id; }

  /** Crea una sala. Resuelve con el código. */
  host() {
    this.role = 'host';
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        const code = randomCode();
        const peer = new window.Peer(PREFIX + code, peerOptions());
        peer.on('open', () => { this.peer = peer; this.code = code; resolve(code); });
        peer.on('connection', (conn) => this.acceptConn(conn));
        peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* ignorar */ } });
        peer.on('error', (e) => {
          if (e.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); attempt(); return; }
          if (!this.peer) reject(e); else this.emit('error', e);
        });
      };
      attempt();
    });
  }

  acceptConn(conn) {
    conn.on('open', () => { this.conns.set(conn.peer, conn); this.emit('join', conn.peer); });
    conn.on('data', (d) => this.emit('msg', conn.peer, d));
    const gone = () => { if (this.conns.delete(conn.peer)) this.emit('leave', conn.peer); };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  /** Se une a una sala. Resuelve cuando la conexión con el anfitrión está abierta. */
  join(code) {
    this.role = 'client';
    this.code = code.toUpperCase().trim();
    return new Promise((resolve, reject) => {
      const peer = new window.Peer(peerOptions());
      this.peer = peer;
      let opened = false;
      const timer = setTimeout(() => { if (!opened) reject(new Error('timeout')); }, 15000);
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
        this.hostConn = conn;
        conn.on('open', () => { opened = true; clearTimeout(timer); resolve(); });
        conn.on('data', (d) => this.emit('msg', 'host', d));
        conn.on('close', () => this.emit('hostLeft'));
        conn.on('error', () => this.emit('hostLeft'));
      });
      peer.on('error', (e) => {
        if (!opened) { clearTimeout(timer); reject(e); } else this.emit('error', e);
      });
    });
  }

  send(peerId, msg) { const c = this.conns.get(peerId); if (c && c.open) c.send(msg); }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) c.send(msg); }
  toHost(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); }
  kick(peerId) { const c = this.conns.get(peerId); if (c) { this.conns.delete(peerId); setTimeout(() => c.close(), 300); } }

  close() {
    try { this.peer?.destroy(); } catch { /* ignorar */ }
    this.peer = null; this.conns.clear(); this.hostConn = null;
  }
}
