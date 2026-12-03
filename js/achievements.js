// Kartopía: logros. Se guardan en este navegador (localStorage) y algunos dan monedas al conseguirlos.
// Uso: achievements.bump('stat', n) / achievements.max('stat', valor); onUnlock(fn) avisa de cada logro nuevo.

/** stat: contador que lo mueve; goal: cuánto hace falta; coins: premio. */
export const ACHIEVEMENTS = [
  { id: 'win1', icon: '🏆', name: 'Primera victoria', desc: 'Gana una carrera', stat: 'wins', goal: 1, coins: 30 },
  { id: 'win10', icon: '👑', name: 'Campeón', desc: 'Gana 10 carreras', stat: 'wins', goal: 10, coins: 80 },
  { id: 'podium10', icon: '🥉', name: 'Habitual del podio', desc: 'Acaba 10 carreras entre los 3 primeros', stat: 'podiums', goal: 10, coins: 40 },
  { id: 'cup', icon: '🏅', name: 'Copa a la vitrina', desc: 'Gana una copa', stat: 'cups', goal: 1, coins: 60 },
  { id: 'races50', icon: '🛞', name: 'Piloto veterano', desc: 'Termina 50 carreras', stat: 'races', goal: 50, coins: 80 },
  { id: 'ultra1', icon: '💜', name: 'Ultra turbo', desc: 'Consigue un derrape morado', stat: 'ultra', goal: 1, coins: 20 },
  { id: 'ultra50', icon: '🌀', name: 'Maestro del derrape', desc: 'Consigue 50 derrapes morados', stat: 'ultra', goal: 50, coins: 80 },
  { id: 'trick30', icon: '🤸', name: 'Acróbata', desc: 'Haz 30 trucos en las rampas', stat: 'tricks', goal: 30, coins: 40 },
  { id: 'hit25', icon: '🎯', name: 'Francotirador', desc: 'Da 25 golpes con objetos', stat: 'hits', goal: 25, coins: 40 },
  { id: 'boomer5', icon: '🪃', name: 'Ida y vuelta', desc: 'Acierta 5 veces con el boomerang', stat: 'boomerang', goal: 5, coins: 30 },
  { id: 'cloud3', icon: '⛈️', name: '¡Pásala!', desc: 'Pasa la nube tormentosa a otro 3 veces', stat: 'cloudPass', goal: 3, coins: 30 },
  { id: 'shield10', icon: '🛡️', name: 'Intocable', desc: 'Para 10 ataques con el escudo', stat: 'blocks', goal: 10, coins: 30 },
  { id: 'clean', icon: '✨', name: 'Sin un rasguño', desc: 'Gana una carrera sin que te den', stat: 'cleanWins', goal: 1, coins: 50 },
  { id: 'coinsFull', icon: '💰', name: 'Bolsillo lleno', desc: 'Llega al límite de monedas en una carrera', stat: 'coinsFull', goal: 1, coins: 20 },
  { id: 'coins500', icon: '🐷', name: 'Hucha', desc: 'Recoge 500 monedas en carrera', stat: 'coins', goal: 500, coins: 60 },
  { id: 'survive', icon: '💀', name: 'Superviviente', desc: 'Gana una partida de supervivencia', stat: 'survivalWins', goal: 1, coins: 50 },
  { id: 'battle', icon: '🎈', name: 'Rey de la arena', desc: 'Gana una batalla de globos', stat: 'battleWins', goal: 1, coins: 50 },
  { id: 'pop20', icon: '📌', name: 'Pinchaglobos', desc: 'Revienta 20 globos', stat: 'pops', goal: 20, coins: 40 },
  { id: 'crono', icon: '⏱️', name: 'Contra el reloj', desc: 'Termina una contrarreloj', stat: 'cronos', goal: 1, coins: 20 },
  { id: 'custom', icon: '🎛️', name: 'A mi manera', desc: 'Termina una carrera personalizada', stat: 'customs', goal: 1, coins: 20 },
  { id: 'online5', icon: '🌍', name: 'Con amigos', desc: 'Termina 5 partidas online', stat: 'online', goal: 5, coins: 50 },
  { id: 'chat', icon: '💬', name: 'Charlatán', desc: 'Lee o escribe 20 mensajes en el chat', stat: 'chat', goal: 20, coins: 10 },
];

const KEY = 'kartopia.achievements';

export class Achievements {
  constructor(store = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.store = store;
    this.stats = {}; this.done = {};
    this.listeners = [];
    try { const v = JSON.parse(store?.getItem(KEY)); if (v) { this.stats = v.stats || {}; this.done = v.done || {}; } } catch { /* sin almacenamiento */ }
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify({ stats: this.stats, done: this.done })); } catch { /* lleno o bloqueado */ } }
  onUnlock(fn) { this.listeners.push(fn); }
  /** Suma n a un contador. */
  bump(stat, n = 1) { this.stats[stat] = (this.stats[stat] || 0) + n; this.check(stat); }
  /** Cuenta por nombre (p. ej. a quién has golpeado): stats[map][name]++. */
  tally(map, name) {
    if (!name) return;
    const m = (this.stats[map] && typeof this.stats[map] === 'object') ? this.stats[map] : (this.stats[map] = {});
    m[name] = (m[name] || 0) + 1; this.save();
  }
  /** El nombre con más cuenta en stats[map] y cuántas veces: [nombre, n] o null. */
  top(map) {
    const m = this.stats[map]; if (!m || typeof m !== 'object') return null;
    let best = null; for (const [k, v] of Object.entries(m)) if (!best || v > best[1]) best = [k, v];
    return best;
  }
  /** Guarda el máximo de un contador. */
  max(stat, v) { if (v > (this.stats[stat] || 0)) { this.stats[stat] = v; this.check(stat); } }
  check(stat) {
    for (const a of ACHIEVEMENTS) {
      if (a.stat !== stat || this.done[a.id] || (this.stats[stat] || 0) < a.goal) continue;
      this.done[a.id] = Date.now();
      for (const fn of this.listeners) fn(a);
    }
    this.save();
  }
  progress(a) { return Math.min(1, (this.stats[a.stat] || 0) / a.goal); }
  count() { return ACHIEVEMENTS.filter((a) => this.done[a.id]).length; }
}

export const achievements = new Achievements();
