// Misiones diarias: 3 al día (fácil, media y difícil), iguales para todos ese día.
// El progreso se guarda en el navegador; el cobro, en tu monedero (o en tu cuenta, con límite en el servidor).

export const MISSION_POOL = [
  { id: 'win', icon: '🏆', text: 'Gana {n} carrera{s}', n: [1, 2, 3], ev: 'win' },
  { id: 'podium', icon: '🥉', text: 'Acaba {n} carreras en el podio', n: [2, 3, 5], ev: 'podium' },
  { id: 'finish', icon: '🏁', text: 'Termina {n} carreras', n: [3, 5, 8], ev: 'finish' },
  { id: 'coin', icon: '🪙', text: 'Recoge {n} monedas en pista', n: [15, 30, 50], ev: 'coin' },
  { id: 'hit', icon: '🚀', text: 'Golpea {n} veces a rivales con objetos', n: [4, 8, 14], ev: 'hit' },
  { id: 'mini', icon: '🔥', text: 'Haz {n} mini-turbos derrapando', n: [10, 20, 35], ev: 'mini' },
  { id: 'trick', icon: '🤸', text: 'Haz {n} trucos en las rampas', n: [3, 6, 10], ev: 'trick' },
  { id: 'draft', icon: '💨', text: 'Aprovecha {n} rebufos', n: [2, 4, 7], ev: 'draft' },
  { id: 'start', icon: '🚦', text: 'Consigue {n} turbos de salida', n: [1, 3, 5], ev: 'startBoost' },
  { id: 'crono', icon: '⏱', text: 'Completa {n} contrarreloj{es}', n: [1, 2, 3], ev: 'crono' },
  { id: 'online', icon: '🌐', text: 'Juega {n} carreras online', n: [1, 2, 4], ev: 'online' },
  { id: 'shortcut', icon: '🗝️', text: 'Usa {n} atajos secretos', n: [1, 3, 5], ev: 'shortcut' },
];
export const MISSION_REWARD = [60, 100, 150]; // fácil, media, difícil

/** Fecha local AAAA-MM-DD. */
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Las 3 misiones de un día: [{key, id, icon, text, target, reward, ev}]. */
export function dailyMissions(day = today()) {
  const pool = [...MISSION_POOL];
  let h = hash('kartopia' + day);
  const out = [];
  for (let lvl = 0; lvl < 3; lvl++) {
    const m = pool.splice(h % pool.length, 1)[0];
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    const target = m.n[lvl];
    out.push({ key: `${day}:${lvl}`, id: m.id, icon: m.icon, ev: m.ev, target, reward: MISSION_REWARD[lvl], level: lvl,
      text: m.text.replace('{n}', target).replace('{s}', target === 1 ? '' : 's').replace('{es}', target === 1 ? '' : 'es') });
  }
  return out;
}

/**
 * Progreso de hoy. store: { get(), set(v) } (localStorage en el juego).
 * Devuelve las misiones con .prog y .done; registra eventos con track(ev, n) → misiones recién completadas.
 */
export class MissionTracker {
  constructor(store, clock = () => today()) {
    this.store = store; this.clock = clock;
    this.load();
  }
  load() {
    const day = this.clock();
    const v = this.store.get();
    this.day = day;
    this.prog = v && v.day === day && Array.isArray(v.prog) ? v.prog : [0, 0, 0];
    this.list = dailyMissions(day);
  }
  missions() {
    if (this.clock() !== this.day) this.load();
    return this.list.map((m, i) => ({ ...m, prog: Math.min(m.target, this.prog[i] || 0), done: (this.prog[i] || 0) >= m.target }));
  }
  track(ev, n = 1) {
    if (this.clock() !== this.day) this.load();
    const newly = [];
    this.list.forEach((m, i) => {
      if (m.ev !== ev) return;
      const before = this.prog[i] || 0;
      if (before >= m.target) return;
      this.prog[i] = Math.min(m.target, before + n);
      if (this.prog[i] >= m.target) newly.push(m);
    });
    this.store.set({ day: this.day, prog: this.prog });
    return newly;
  }
}
