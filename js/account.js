// Cuentas y monedero.
// - Sin configurar Supabase (js/config.js vacío) o jugando como invitado: el monedero se guarda en este navegador.
// - Con sesión iniciada: el monedero vive en la base de datos (Supabase) y se usa desde cualquier PC.
//   Comprar y sumar monedas se hace con funciones del servidor (buy_item / award_coins), que comprueban precios y límites.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { achievements } from './achievements.js';
import { STARTER, START_COINS, priceOf } from './shop.js';

const LS_WALLET = 'kartopia.wallet', LS_SESSION = 'kartopia.session';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};

const TOO_SOON = 'El servidor solo acepta un premio cada 30 s.';
/** El servidor acepta un premio cada 30 s (award_coins): esperamos un poco más por si los relojes no cuadran. */
export const AWARD_GAP_MS = 31000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ERRORS = [
  [/invalid login credentials/i, 'Usuario o contraseña incorrectos.'],
  [/already registered|already exists|duplicate/i, 'Ese nombre ya está cogido. Prueba con otro.'],
  [/password.*(6|short|weak)/i, 'La contraseña debe tener al menos 6 caracteres.'],
  [/email not confirmed/i, 'Falta confirmar el correo (desactiva «Confirm email» en Supabase).'],
  [/rate limit|too many/i, 'Demasiados intentos. Espera un poco.'],
  [/not enough coins/i, 'No tienes monedas suficientes.'],
  [/already owned/i, 'Ya lo tienes.'],
  [/too soon/i, TOO_SOON],
  [/already claimed/i, 'Esa misión ya está cobrada.'],
  [/expired/i, 'Esa misión ya ha caducado.'],
];
function niceError(msg) {
  for (const [re, txt] of ERRORS) if (re.test(msg)) return txt;
  return msg || 'Error desconocido.';
}

/** Nombre → correo para Supabase (si ya parece un correo, se usa tal cual). */
export function nameToEmail(name) {
  const n = name.trim().toLowerCase();
  return n.includes('@') ? n : `${n}@kartopia.app`;
}
export function validName(name) {
  const n = name.trim();
  return n.includes('@') ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(n) : /^[a-zA-Z0-9_.-]{3,16}$/.test(n);
}

class Account {
  constructor() {
    this.cloud = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
    this.url = (SUPABASE_URL || '').replace(/\/+$/, '');
    this.session = null; // { access_token, refresh_token, expires_at }
    this.user = null; // { name }
    this.coins = 0; this.owned = new Set();
    this.listeners = new Set();
    this.loadLocal();
  }
  get loggedIn() { return !!this.user; }
  get label() { return this.user ? this.user.name : 'Invitado'; }
  owns(key) { return STARTER.has(key) || this.owned.has(key); }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  // ---------- monedero local ----------
  loadLocal() {
    const w = store.get(LS_WALLET) || { coins: START_COINS, owned: [] };
    this.coins = Math.max(0, Number(w.coins) || 0); this.owned = new Set(Array.isArray(w.owned) ? w.owned : []);
    this.claimed = new Set(Array.isArray(w.claimed) ? w.claimed : []);
  }
  saveLocal() { store.set(LS_WALLET, { coins: this.coins, owned: [...this.owned], claimed: [...this.claimed].slice(-12) }); }

  // ---------- servidor ----------
  async api(path, body, auth = true) {
    if (auth) await this.ensureFresh();
    let res;
    try {
      res = await fetch(this.url + path, {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', Authorization: 'Bearer ' + (auth && this.session ? this.session.access_token : SUPABASE_ANON_KEY) },
        body: JSON.stringify(body || {}),
      });
    } catch { throw new Error('No se pudo conectar con el servidor.'); }
    let data = null; try { data = await res.json(); } catch { /* sin cuerpo */ }
    if (!res.ok) throw new Error(niceError((data && (data.msg || data.message || data.error_description || data.error)) || 'HTTP ' + res.status));
    return data;
  }
  setSession(d) {
    if (!d || !d.access_token) throw new Error('El servidor no ha devuelto sesión. ¿Está desactivado «Confirm email» en Supabase?');
    this.session = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600) };
    store.set(LS_SESSION, this.session);
  }
  async ensureFresh() {
    if (!this.session) throw new Error('No has iniciado sesión.');
    if (this.session.expires_at - Date.now() / 1000 > 60) return;
    const d = await this.api('/auth/v1/token?grant_type=refresh_token', { refresh_token: this.session.refresh_token }, false);
    this.setSession(d);
  }
  applyProfile(p) {
    if (!p) return;
    this.user = { name: p.name }; this.coins = p.coins | 0; this.owned = new Set(p.owned || []);
    if (Array.isArray(p.missions)) this.claimed = new Set(p.missions);
    // logros de la cuenta (solo vienen en get_profile): se mezclan con los de este navegador
    if (p.achievements && typeof p.achievements === 'object' && achievements.merge(p.achievements)) this.queueAchSave(0);
    this.emit();
  }

  /** Sube los logros a la cuenta (agrupando los cambios seguidos). */
  queueAchSave(delay = 8000) {
    if (!this.loggedIn) return;
    if (this._achSaving) { this._achDirty = true; return; }
    clearTimeout(this._achT);
    this._achT = setTimeout(() => this.saveAchievements(), delay);
  }
  async saveAchievements() {
    if (!this.loggedIn) return;
    this._achSaving = true;
    try {
      // por si otro navegador ha subido algo mientras tanto: mezclar antes de guardar
      const p = await this.api('/rest/v1/rpc/get_profile', {});
      if (p?.achievements) achievements.merge(p.achievements);
      await this.api('/rest/v1/rpc/save_achievements', { p_data: achievements.export() });
    } catch (e) { console.warn('logros: no se pudieron guardar en la cuenta', e.message); }
    finally { this._achSaving = false; if (this._achDirty) { this._achDirty = false; this.queueAchSave(); } }
  }

  /** Al cargar la página: recupera la sesión guardada, si la hay. */
  async init() {
    if (!this.cloud) return;
    const s = store.get(LS_SESSION);
    if (!s || !s.refresh_token) return;
    this.session = s;
    try { this.applyProfile(await this.api('/rest/v1/rpc/get_profile', {})); }
    catch { this.session = null; store.set(LS_SESSION, null); this.loadLocal(); this.emit(); }
  }

  async signup(name, pass) {
    if (!this.cloud) throw new Error('Las cuentas online aún no están activadas en esta web: falta poner la URL y la clave de Supabase en js/config.js (mira el README).');
    if (!validName(name)) throw new Error('Nombre: 3-16 letras, números, punto, guion o guion bajo.');
    if ((pass || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
    const d = await this.api('/auth/v1/signup', { email: nameToEmail(name), password: pass, data: { name: name.trim() } }, false);
    this.setSession(d.session || d);
    this.applyProfile(await this.api('/rest/v1/rpc/get_profile', { p_name: name.trim().split('@')[0] }));
  }

  async login(name, pass) {
    if (!this.cloud) throw new Error('Las cuentas online aún no están activadas en esta web: falta poner la URL y la clave de Supabase en js/config.js (mira el README).');
    if (!name || !pass) throw new Error('Escribe tu nombre y tu contraseña.');
    const d = await this.api('/auth/v1/token?grant_type=password', { email: nameToEmail(name), password: pass }, false);
    this.setSession(d);
    this.applyProfile(await this.api('/rest/v1/rpc/get_profile', { p_name: name.trim().split('@')[0] }));
  }

  logout() {
    clearTimeout(this._achT);
    this.session = null; this.user = null; store.set(LS_SESSION, null);
    this.loadLocal(); this.emit();
  }

  /** Compra un objeto. Lanza un Error con el motivo si no se puede. */
  async buy(key) {
    const price = priceOf(key);
    if (this.owns(key)) throw new Error('Ya lo tienes.');
    if (price <= 0) throw new Error('Ese objeto no está a la venta.');
    if (this.coins < price) throw new Error('No tienes monedas suficientes.');
    if (this.loggedIn) { this.applyProfile(await this.api('/rest/v1/rpc/buy_item', { p_item: key })); return; }
    this.coins -= price; this.owned.add(key); this.saveLocal(); this.emit();
  }

  /**
   * Suma monedas ganadas (carrera, logros). Devuelve el saldo nuevo.
   * Con cuenta, el servidor solo acepta un premio cada 30 s: los premios que llegan seguidos (p. ej. un logro y
   * el premio de la carrera al acabar) se juntan y se envían en cuanto se pueda, en vez de perderse.
   */
  async award(amount) {
    amount = Math.max(0, Math.round(amount));
    if (!amount) return this.coins;
    if (!this.loggedIn) { this.coins += amount; this.saveLocal(); this.emit(); return this.coins; }
    this._pend = (this._pend || 0) + amount;
    return (this._flush ||= this.flushAwards());
  }
  /** Milisegundos que faltan para que el servidor acepte el siguiente premio (0 si ya puede). */
  awardWait() { return this.loggedIn ? Math.max(0, (this._lastAward || 0) + AWARD_GAP_MS - Date.now()) : 0; }
  async flushAwards() {
    try {
      for (let tries = 0; this._pend > 0 && tries < 4; tries++) {
        const wait = this.awardWait();
        if (wait > 0) await sleep(wait);
        const amt = Math.min(600, this._pend); // el servidor admite como mucho 600 por premio
        try {
          this._lastAward = Date.now();
          this.applyProfile(await this.api('/rest/v1/rpc/award_coins', { p_amount: amt }));
          this._pend -= amt; tries = -1;
        } catch (e) {
          if (e.message !== TOO_SOON) throw e;
          this._lastAward = Date.now(); // el servidor tenía uno más reciente (otra pestaña, recarga…): reintentar
        }
      }
      return this.coins;
    } finally { this._flush = null; }
  }

  /** Cobra una misión diaria (clave 'AAAA-MM-DD:n'). */
  async claimMission(key, amount) {
    if (this.claimed.has(key)) throw new Error('Esa misión ya está cobrada.');
    if (this.loggedIn) { this.applyProfile(await this.api('/rest/v1/rpc/claim_mission', { p_key: key, p_amount: amount })); this.claimed.add(key); this.emit(); return; }
    this.coins += amount; this.claimed.add(key); this.saveLocal(); this.emit();
  }

  // ---------- contrarreloj y rankings (necesitan Supabase) ----------
  /** Sube un tiempo de contrarreloj. Devuelve { improved, best, pos } o null sin cuenta. */
  async submitRecord(track, timeMs, build, ghost) {
    if (!this.loggedIn) return null;
    return this.api('/rest/v1/rpc/submit_record', { p_track: track, p_time: Math.round(timeMs), p_build: build, p_ghost: ghost });
  }
  /** Top 20 de un circuito: [{name, time_ms, me}] (también sin cuenta). */
  async ranking(track) {
    if (!this.cloud) return null;
    return this.api('/rest/v1/rpc/get_ranking', { p_track: track }, this.loggedIn);
  }
  /** Fantasma del récord del circuito o null. */
  async recordGhost(track) {
    if (!this.cloud) return null;
    return this.api('/rest/v1/rpc/get_ghost', { p_track: track }, this.loggedIn);
  }
  async coinRanking() {
    if (!this.cloud) return null;
    return this.api('/rest/v1/rpc/get_coin_ranking', {}, this.loggedIn);
  }
}

export const account = new Account();
// cada cambio en los logros se sube a la cuenta (si hay sesión)
achievements.onSave(() => account.queueAchSave());
