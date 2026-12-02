// Transporte P2P con Trystero (WebRTC). Para que los navegadores se encuentren usa varios relés
// públicos de Nostr a la vez (gratuitos y redundantes): no depende de un único servidor.
// El anfitrión entra en la sala y se presenta a cada jugador que llega; los invitados solo hablan con él.
// Pruebas locales con un relé propio: ?relay=ws://127.0.0.1:7777
import { joinRoom, getRelaySockets } from '../vendor/trystero.mjs';

const APP_ID = 'kartopia-karts-3d-v1';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function netAvailable() {
  if (typeof window.RTCPeerConnection !== 'function' || typeof window.WebSocket !== 'function') return false;
  try { new window.RTCPeerConnection().close(); return true; } catch { return false; }
}

export function randomCode(n = 5) {
  let s = '';
  for (let i = 0; i < n; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  return s;
}

function roomConfig() {
  const relay = new URLSearchParams(location.search).get('relay');
  const cfg = { appId: APP_ID };
  if (relay) cfg.relayConfig = { urls: relay.split(','), redundancy: 1 };
  return cfg;
}

/** Espera a que al menos un relé de emparejamiento esté conectado. */
function waitRelay(ms) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const tick = () => {
      const socks = Object.values(getRelaySockets() || {});
      if (socks.some((w) => w.readyState === 1)) return resolve();
      if (performance.now() - t0 > ms) return reject(new Error('no se puede conectar con ningún servidor de emparejamiento'));
      setTimeout(tick, 200);
    };
    tick();
  });
}

export class Net {
  constructor() {
    this.room = null; this.action = null;
    this.conns = new Map();   // (anfitrión) invitados conectados
    this.banned = new Set();
    this.hostPeer = null;      // (invitado) id del anfitrión
    this.myPid = null;         // (invitado) mi id tal y como lo ve el anfitrión
    this.role = null; this.code = null; this.listeners = {};
  }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }
  get id() { return this.myPid; }

  open(code) {
    this.code = code;
    this.room = joinRoom(roomConfig(), 'sala-' + code);
    this.action = this.room.makeAction('m');
    this.room.onError?.((e) => console.warn('sala', e?.message || e));
  }

  /** Crea una sala. Resuelve con el código. */
  async host() {
    this.role = 'host';
    this.open(randomCode());
    this.room.onPeerJoin(({ peerId }) => {
      if (this.banned.has(peerId)) return;
      this.send(peerId, { t: 'hostHi', you: peerId }, true);
    });
    this.room.onPeerLeave(({ peerId }) => {
      if (this.conns.delete(peerId)) this.emit('leave', peerId);
    });
    this.action.onMessage((d, ctx) => {
      const pid = ctx.peerId;
      if (!d || typeof d !== 'object' || this.banned.has(pid) || d.t === 'hostHi') return;
      if (d.t === 'hello' && !this.conns.has(pid)) { this.conns.set(pid, true); this.emit('join', pid); }
      if (!this.conns.has(pid)) return;
      this.emit('msg', pid, d);
    });
    await waitRelay(12000);
    return this.code;
  }

  /** Se une a una sala. Resuelve cuando el anfitrión responde. */
  join(code) {
    this.role = 'client';
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 20000);
      this.open(code.toUpperCase().trim());
      this.action.onMessage((d, ctx) => {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'hostHi' && !this.hostPeer) {
          this.hostPeer = ctx.peerId; this.myPid = d.you;
          clearTimeout(timer); resolve();
          return;
        }
        if (ctx.peerId === this.hostPeer) this.emit('msg', 'host', d);
      });
      this.room.onPeerLeave(({ peerId }) => { if (peerId === this.hostPeer) this.emit('hostLeft'); });
      waitRelay(12000).catch((e) => { clearTimeout(timer); reject(e); });
    });
  }

  send(peerId, msg, force) {
    if (!this.action || (!force && !this.conns.has(peerId))) return;
    this.action.send(msg, { target: peerId }).catch(() => {});
  }
  broadcast(msg) {
    if (!this.action || this.conns.size === 0) return;
    this.action.send(msg, { target: [...this.conns.keys()] }).catch(() => {});
  }
  toHost(msg) { if (this.action && this.hostPeer) this.action.send(msg, { target: this.hostPeer }).catch(() => {}); }
  kick(peerId) { this.banned.add(peerId); this.conns.delete(peerId); }

  close() {
    try { this.room?.leave(); } catch { /* ignorar */ }
    this.room = null; this.action = null; this.conns.clear(); this.hostPeer = null;
  }
}
