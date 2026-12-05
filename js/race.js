// Carrera: vueltas, posiciones, cajas de objetos, proyectiles, colisiones. Lógica pura.
import { stepKart, makeKart, clampDt, NO_INPUT, MAX_COINS, updateDraft, startCheck, applyStart } from './physics.js';
import { mod, wrapAngle } from './track.js';
import { obstacleTime, obstacleState, hitsObstacle } from './obstacles.js';

export const LAPS = 3;
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const ITEM_IDS = ['misil', 'aceite', 'turbo', 'escudo', 'rayo', 'bomba', 'cometa', 'tinta', 'monedas', 'hielo', 'iman', 'fantasma', 'nube', 'boomerang', 'platano', 'platanos', 'platanos2', 'boomerang2', 'serpiente', 'nitro'];
export const ITEM_INFO = {
  misil: { name: 'Misil', icon: '🚀' },
  aceite: { name: 'Mancha de aceite', icon: '🛢️' },
  turbo: { name: 'Turbo', icon: '⚡' },
  escudo: { name: 'Escudo', icon: '🛡️' },
  rayo: { name: 'Rayo encogedor', icon: '🌩️' },
  bomba: { name: 'Bomba', icon: '💣' },
  cometa: { name: 'Cometa', icon: '☄️' },
  tinta: { name: 'Tinta', icon: '🦑' },
  monedas: { name: 'Bolsa de monedas', icon: '💰' },
  hielo: { name: 'Bola de hielo', icon: '🧊' },
  nitro: { name: 'Nitro', icon: '🔥' },
  iman: { name: 'Imán', icon: '🧲' },
  fantasma: { name: 'Fantasma', icon: '👻' },
  nube: { name: 'Nube tormentosa', icon: '⛈️' },
  boomerang: { name: 'Boomerang', icon: '🪃' },
  platano: { name: 'Plátano', icon: '🍌' },
  platanos: { name: 'Plátanos ×3', icon: '🍌' },
  platanos2: { name: 'Plátanos ×2', icon: '🍌' }, // lo que queda tras tirar uno de los tres (no sale en las cajas)
  boomerang2: { name: 'Boomerang (último tiro)', icon: '🪃' }, // el boomerang que has recogido al volver (no sale en las cajas)
  serpiente: { name: 'Serpiente', icon: '🐍' },
};
/** Plátanos: se tiran de uno en uno; tras usar uno, el objeto pasa a ser el siguiente de esta lista. */
export const ITEM_AFTER_USE = { platanos: 'platanos2', platanos2: 'platano' };
/** Objetos que se pueden elegir en la carrera personalizada (los restos de un objeto múltiple no). */
export const PICKABLE_ITEMS = ITEM_IDS.filter((id) => id !== 'platanos2' && id !== 'boomerang2');
/** Objetos que se pueden lanzar hacia delante (E) o hacia atrás (X). */
export const DIRECTIONAL = new Set(['misil', 'aceite', 'bomba', 'hielo', 'boomerang', 'platano', 'platanos', 'platanos2', 'boomerang2']);
export const STAR_TIME = 3.2, INK_TIME = 4.5;
// Objetos nuevos: la bola de hielo rebota por la pista y congela; el imán te arrastra hacia el de delante y le roba
// monedas; el fantasma te vuelve intangible y le quita su objeto a uno de los que van delante.
export const FREEZE_TIME = 1.6, MAGNET_TIME = 3, MAGNET_RANGE = 70, GHOST_TIME = 3.5;
// Nube tormentosa: te da un empujoncito, pero si no se la pasas a otro chocando con él, al acabarse te cae un rayo.
// Boomerang: sale recto, da la vuelta y vuelve a ti golpeando a todos los que pilla por el camino (ida y vuelta).
// Imán: además de arrastrarte hacia el de delante, atrae las monedas que tengas cerca.
// Boomerang: sale a la velocidad del kart + BOOMERANG_PUSH (y como mínimo BOOMERANG_MIN), y a la ida se tuerce un poco
// hacia el kart más cercano que tenga delante (BOOMERANG_AIM rad/s, dentro de un cono de ±35° y 45 m).
export const CLOUD_TIME = 7, BOOMERANG_OUT = 0.9, BOOMERANG_LIFE = 3.6, MAGNET_COIN_R = 13;
export const BOOMERANG_PUSH = 30, BOOMERANG_MIN = 52, BOOMERANG_AIM = 3.5;
// Serpiente: repta por la pista a toda velocidad (SNAKE_SPEED) a por el que va primero, sin hacer caso a nadie más.
// A SNAKE_HOME m de él se lanza directa y al morderle explota, golpeando también a quien esté a SNAKE_R m.
// Nitro: al usarlo tienes NITRO_TIME s para machacar la E; cada pulsación da un acelerón corto (NITRO_PULSE s).
// Pulsando rápido el turbo no se corta en todo ese rato; si no pulsas, se pierde.
export const NITRO_TIME = 7, NITRO_PULSE = 0.45, NITRO_GAP = 0.12;
export const SNAKE_SPEED = 78, SNAKE_HOME = 22, SNAKE_R = 5.5, SNAKE_LIFE = 40;
/** Modos: carrera normal, supervivencia (cada ELIM_EVERY s se elimina al último) y batalla (globos). */
export const ELIM_EVERY = 25, BATTLE_TIME = 150, BALLOONS = 3;
/**
 * Reglas de la batalla (race.rule):
 * - globos: la batalla de siempre (3 globos, cada golpe revienta uno).
 * - corona: quien lleve la corona suma puntos cada segundo; un golpe se la hace soltar y chocar con él se la roba
 *   (tras cogerla hay CROWN_SAFE s de margen). Gana quien llegue a CROWN_GOAL o quien más tenga al acabar.
 * - monedas: hay monedas por toda la explanada; cada golpe te hace soltar coinDropFor(las que llevas): cuantas más
 *   tengas, más pierdes. Gana quien más tenga.
 * - infeccion: uno empieza infectado y contagia a quien toque. Sanos: un punto por segundo; infectados: los segundos
 *   que aguantaron sanos + INFECT_BONUS por contagio. Si no queda nadie sano, se acaba.
 * - bomba: alguien lleva una bomba que se pasa chocando con otro (el que la recibe no la devuelve en BOMB_PASS_CD s).
 *   Al explotar, quien la lleva queda eliminado y tras BOMB_GAP s aparece otra. Gana el último que quede.
 */
export const RULES = ['globos', 'corona', 'monedas', 'infeccion', 'bomba'];
export const RULE_TIME = { corona: 120, monedas: 120, infeccion: 90, bomba: 0 };
export const CROWN_GOAL = 30, CROWN_SAFE = 2, CROWN_PICK = 0.8;
export const COIN_DROP = 3, ARENA_COIN_RESPAWN = 14, DROP_LIFE = 5, DROP_PICK = 0.7;
/** Monedas que sueltas con un golpe: 3, y una más por cada 5 que lleves (como mucho 10). */
export const coinDropFor = (n) => Math.min(Math.floor(n), Math.min(10, COIN_DROP + Math.floor(n / 5)));
/** Reglas de la explanada: menos cajas (2 por fila en vez de 4) y tardan más en volver. */
export const RULE_BOX_LANES = [-0.28, 0.22], RULE_BOX_RESPAWN = 7;
export const INFECT_BONUS = 4;
export const BOMB_TIME = 14, BOMB_PASS_CD = 1, BOMB_GAP = 2.5;
/** Velocidad punta según la regla: el que persigue (infectado, bomba) va un poco más rápido; el de la corona, algo más lento. */
export const RULE_SPEED = 0.88;
export function ruleTopMul(race, k) {
  if (race.mode !== 'battle') return 1;
  // en las explanadas todos van un poco más despacio (a tope en un mapa cerrado era demasiado)
  const base = race.rule && race.rule !== 'globos' ? RULE_SPEED : 1;
  return base * ruleBonus(k);
}
function ruleBonus(k) {
  if (k.bomb > 0) return 1.12;
  if (k.infected) return 1.06;
  if (k.crown) return 0.97;
  return 1;
}

// Probabilidades por tramo de la clasificación: el primero recibe objetos defensivos y flojos;
// los de atrás, objetos para remontar (cometa, turbo) o para atacar a los de delante (misil, rayo, tinta).
export const ITEM_TABLES = {
  lider:  { monedas: 14, aceite: 16, platano: 16, platanos: 10, escudo: 13, bomba: 11, hielo: 5, boomerang: 6 },
  // el segundo: como «cabeza», pero de vez en cuando le toca la serpiente para cazar al primero
  segundo: { aceite: 10, platano: 8, platanos: 9, bomba: 14, misil: 14, escudo: 10, monedas: 9, turbo: 11, hielo: 10, boomerang: 11, nube: 6, serpiente: 4 },
  cabeza: { aceite: 10, platano: 8, platanos: 9, bomba: 14, misil: 12, escudo: 11, monedas: 11, turbo: 10, hielo: 10, boomerang: 11, nube: 6 },
  medio:  { misil: 18, turbo: 18, bomba: 10, tinta: 10, escudo: 7, aceite: 4, platanos: 5, monedas: 4, hielo: 9, iman: 9, fantasma: 7, boomerang: 10, nube: 8, serpiente: 4, nitro: 5 },
  cola:   { turbo: 14, cometa: 16, misil: 13, rayo: 10, tinta: 10, bomba: 3, iman: 10, fantasma: 8, nube: 5, serpiente: 7, nitro: 20 },
};
/** Batalla: no hay posiciones, así que todos reciben objetos para atacar o defenderse. */
export const BATTLE_TABLE = { misil: 15, bomba: 14, aceite: 6, platano: 5, platanos: 6, hielo: 12, boomerang: 16, escudo: 10, turbo: 8, nube: 8, fantasma: 6 };
/**
 * Modo competitivo (carrera personalizada): todos reciben objetos de la misma tabla, vayan donde vayan,
 * y sin los que castigan al que va delante (cometa, rayo, tinta, imán).
 */
export const FAIR_TABLE = { misil: 12, aceite: 10, platano: 8, platanos: 6, turbo: 12, escudo: 10, bomba: 10, hielo: 8, boomerang: 9, monedas: 6, nube: 5, fantasma: 4 };
/**
 * Tramo de objetos según la posición (0 = primero). gap: metros que te saca el primero (opcional):
 * si va muy escapado, los de detrás reciben objetos de un tramo más atrasado para poder alcanzarle.
 */
export const GAP_TIER = 120;
export function itemTier(pos, n, gap = 0) {
  if (pos <= 0 || n <= 1) return 'lider';
  if (pos === 1 && n >= 4 && gap < GAP_TIER) return 'segundo';
  const f = pos / (n - 1);
  const tiers = ['cabeza', 'medio', 'cola'];
  let i = f < 0.4 ? 0 : f < 0.75 ? 1 : 2;
  if (gap >= GAP_TIER) i = Math.min(2, i + (gap >= GAP_TIER * 2 ? 2 : 1));
  return tiers[i];
}
/**
 * Elige objeto según posición (0 = primero). allowed: lista de objetos permitidos (carrera personalizada) o null;
 * battle: usa la tabla de batalla.
 */
export function rollItem(pos, n, rng = Math.random, allowed = null, battle = false, fair = false, gap = 0) {
  let t = Object.entries(battle ? BATTLE_TABLE : fair ? FAIR_TABLE : ITEM_TABLES[itemTier(pos, n, gap)]);
  if (allowed) { t = t.filter(([id]) => allowed.includes(id)); if (!t.length) t = allowed.map((id) => [id, 1]); }
  let r = rng() * t.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of t) { r -= w; if (r < 0) return id; }
  return t[0][0];
}

/**
 * Cajas dobles: en las filas de cajas que caen dentro de una curva cerrada (giro de más de DOUBLE_BOX_CURV rad
 * en 15 m, empezando entre 15 m antes y 10 m después de la fila; si la curva queda más lejos, fuera es justo
 * la trazada buena y no costaría nada), la caja del lado de fuera de la curva es doble (dos cajas, una encima
 * de otra): da objeto para las dos ranuras, pero hay que abrirse para cogerla. Como mucho DOUBLE_BOX_MAX por circuito.
 * Devuelve Map(s de la fila → lado de fuera: +1 o -1 en la normal de la pista).
 */
export const DOUBLE_BOX_CURV = 0.35, DOUBLE_BOX_MAX = 2, DOUBLE_BOX_OUT = 1.2;
export function doubleBoxRows(track) {
  const rows = (track.itemRows || []).map((s) => {
    let c = 0;
    for (let ds = -15; ds <= 10; ds += track.step) { const v = track.sampleAt(s + ds).curv || 0; if (Math.abs(v) > Math.abs(c)) c = v; }
    return [s, c];
  }).filter(([, c]) => Math.abs(c) >= DOUBLE_BOX_CURV).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, DOUBLE_BOX_MAX);
  // si el rumbo crece (curv > 0) la pista gira hacia −normal, así que fuera es +normal
  return new Map(rows.map(([s, c]) => [s, Math.sign(c)]));
}

/** Actualiza vuelta según el salto de s. Devuelve +1, -1 o 0. */
export function advanceLap(k, newS, L) {
  const d = newS - k.prevS;
  let c = 0;
  if (d < -L / 2) { k.lap++; c = 1; } else if (d > L / 2) { k.lap--; c = -1; }
  k.prevS = newS;
  k.progress = k.lap * L + newS;
  return c;
}

/**
 * @param racers [{id, name, stats, isPlayer, skill}]
 */
export const GHOST_HZ = 10;
/**
 * opts.timeTrial: contrarreloj (sin cajas de objetos, 3 turbos, se graba el fantasma).
 */
export function createRace(track, racers, rng = Math.random, opts = {}) {
  const L = track.length;
  const mode = opts.mode || 'race', battle = mode === 'battle';
  const rule = battle ? (RULES.includes(opts.rule) ? opts.rule : 'globos') : null;
  const sp = opts.speed || 1;
  const open = !!track.open;
  const karts = racers.map((r, idx) => {
    const row = Math.floor(idx / 2);
    // batalla: repartidos por la arena, la mitad mirando hacia cada lado
    const s = battle ? mod((idx / racers.length) * L + 5, L) : mod(-8 - row * 6, L);
    const p = track.sampleAt(s);
    const lat = battle ? (idx % 2 === 0 ? 1 : -1) * 4 : (idx % 2 === 0 ? 1 : -1) * 3.2;
    const stats = sp !== 1 ? { ...r.stats, top: r.stats.top * sp, accel: r.stats.accel * sp, handling: r.stats.handling * (1 + (sp - 1) * 0.6) } : r.stats;
    const dir = battle && idx % 2 === 1 ? -1 : 1;
    const k = makeKart(r.id, stats, p.x + p.nx * lat, p.z + p.nz * lat, dir < 0 ? wrapAngle(p.heading + Math.PI) : p.heading);
    if (open) { // explanada: en corro mirando al centro (entre las filas de cajas)
      const a = ((idx + 0.5) / racers.length) * Math.PI * 2;
      const d = track.outerR * 0.56;
      k.x = d * Math.sin(a); k.z = d * Math.cos(a); k.heading = wrapAngle(a + Math.PI);
    }
    Object.assign(k, {
      name: r.name, char: r.char, build: r.build, color: r.color, isPlayer: !!r.isPlayer, remote: !!r.remote, pid: r.pid, label: r.label, skill: r.skill ?? 1,
      lap: -1, prevS: s, progress: -L + s, startProgress: -L + s, finished: false, finishTime: 0, place: idx,
      item: null, roulette: 0, item2: null, roulette2: 0, itemCooldown: 0, prevItemBtn: false, cloud: 0, out: false,
      balloons: rule === 'globos' ? (opts.balloons || BALLOONS) : 0, aiDir: dir,
      score: 0, crown: false, crownCd: 0, infected: false, infectedAt: 0, infections: 0, bomb: 0, bombCd: 0,
      aiOff: lat, aiOffT: 0, aiOffTarget: lat, aiStuck: 0, aiReverse: 0, aiItemHold: 1 + rng() * 2,
    });
    const n0 = track.nearest(k.x, k.z, -1);
    k.hint = n0.i;
    k.s = open ? n0.s : s;
    if (open) { k.prevS = k.s; k.progress = k.startProgress = -L + k.s; }
    return k;
  });
  let items = Array.isArray(opts.items) ? opts.items.filter((id) => ITEM_IDS.includes(id)) : null;
  // en las reglas de contacto la nube (que también se pasa chocando) liaría: fuera
  if (rule && rule !== 'globos') items = (items || ITEM_IDS).filter((id) => id !== 'nube');
  const maxCoins = battle ? 0 : opts.maxCoins ?? MAX_COINS;
  const boxes = [];
  const doubles = battle ? new Map() : doubleBoxRows(track);
  if (!items || items.length) for (const s of track.itemRows) {
    const p = track.sampleAt(s);
    const outer = doubles.get(s); // fila junto a una curva: caja doble por fuera
    for (const f of rule && rule !== 'globos' ? RULE_BOX_LANES : [-0.33, -0.11, 0.11, 0.33]) {
      const w = track.width * (p.wm ?? 1);
      const dbl = !!outer && Math.sign(f) === outer && Math.abs(f) > 0.2;
      const ff = dbl ? f * DOUBLE_BOX_OUT : f;
      boxes.push({ x: p.x + p.nx * ff * w, z: p.z + p.nz * ff * w, active: true, t: 0, ...(dbl ? { double: true } : {}) });
    }
  }
  const coins = (maxCoins > 0 || rule === 'monedas' ? track.coins || [] : []).map((c) => {
    if (c.x != null) return { x: c.x, z: c.z, active: true, t: 0 };
    const p = track.sampleAt(c.s);
    return { x: p.x + p.nx * c.lat, z: p.z + p.nz * c.lat, active: true, t: 0 };
  });
  // pistas con alturas (Copa Vértigo): cada kart empieza sobre el suelo que pisa
  track.clock = 0; track.finalOn = false;
  if (track.special) for (const k of karts) { k.y = k.gy = track.heightAt(k.x, k.z, -1); k.safeS = track.nearest(k.x, k.z, -1).s; }
  const timeTrial = !!opts.timeTrial;
  if (timeTrial) {
    boxes.length = 0;
    for (const k of karts) { k.item = 'turbo'; k.itemStock = 2; k.splits = []; }
  }
  return {
    track, karts, boxes, coins, projectiles: [], hazards: [], effects: [],
    time: 0, raceTime: 0, phase: 'countdown', countdown: 3.999, endTimer: -1,
    events: [], rng, laps: mode === 'race' ? opts.laps || LAPS : 999, finishCount: 0, nextId: 1,
    mode, rule, items, maxCoins, fair: !!opts.fair, elimEvery: opts.elimEvery || ELIM_EVERY,
    modeT: mode === 'survival' ? opts.elimEvery || ELIM_EVERY : battle ? opts.timeLimit || (rule === 'globos' ? BATTLE_TIME : rule === 'bomba' ? BOMB_GAP : RULE_TIME[rule]) : 0,
    crown: rule === 'corona' ? { x: 0, z: 0, holder: -1, t: 0 } : null, drops: [], bombGap: BOMB_GAP,
    timeTrial, ghostRec: timeTrial ? [] : null, ghostAcc: 0, ghosts: [],
  };
}

export function standings(race) {
  // grupos: 0 = han llegado / ganador, 1 = siguen en juego, 2 = eliminados (el último en caer, mejor)
  const grp = (k) => (k.out ? 2 : k.finished ? 0 : 1);
  return [...race.karts].sort((a, b) => {
    const ga = grp(a), gb = grp(b);
    if (ga !== gb) return ga - gb;
    if (ga === 0) return a.finishTime - b.finishTime || a.id - b.id;
    if (ga === 2) return b.outAt - a.outAt || a.id - b.id;
    if (race.mode === 'battle' && race.rule && race.rule !== 'globos') return (b.score || 0) - (a.score || 0) || a.id - b.id;
    if (race.mode === 'battle') return b.balloons - a.balloons || (b.pops || 0) - (a.pops || 0) || a.id - b.id;
    return b.progress - a.progress || a.id - b.id;
  });
}
/** Karts que siguen en juego (no eliminados). */
export const activeKarts = (race) => race.karts.filter((k) => !k.out);
/** Elimina un kart (supervivencia o batalla): desaparece de la pista. */
export function eliminate(race, k, outAt = race.raceTime, end = false) {
  if (k.out) return;
  k.out = true; k.finished = true; k.finishTime = race.raceTime; k.outAt = outAt;
  k.item = k.item2 = null; k.roulette = k.roulette2 = 0; k.cloud = 0; k.speed = 0; k.bomb = 0;
  if (k.crown) dropCrown(race, k);
  emit(race, 'eliminated', k, { left: activeKarts(race).length, ...(end ? { end: true } : {}) });
}
/**
 * Cierra una partida de supervivencia o batalla: el mejor de los que quedan gana y el resto queda eliminado
 * en orden (score: mayor = mejor).
 */
function finishRanked(race, score) {
  const act = activeKarts(race).sort((a, b) => score(b) - score(a) || a.id - b.id);
  act.forEach((k, i) => {
    if (i === 0) { k.finished = true; k.finishTime = race.raceTime; race.finishCount++; emit(race, 'finish', k, { place: 1 }); }
    else eliminate(race, k, race.raceTime - i * 0.001, true); // fin de la partida: no es una eliminación de verdad
  });
  race.phase = 'ending'; race.endTimer = END_DELAY;
}

/** Altura del kart sobre el suelo que pisa (en la Copa Vértigo el suelo sube y baja). */
export const hgt = (k) => k.y - (k.gy || 0);
/**
 * Serpiente: avanza por el centro de la pista (con un zigzag de reptar) sin chocar con los muros; si el líder
 * cambia, cambia de presa. Cerca de su presa se lanza directa a por ella. Si quien la lanza va primero, da la
 * vuelta entera al circuito y le acaba mordiendo a él.
 */
function updateSnake(race, p, dt) {
  const track = race.track, L = track.length;
  let tgt = race.mode === 'battle' ? race.karts.find((k) => k.id === p.target && !k.out) : leaderOf(race);
  if (race.mode !== 'battle') p.target = tgt ? tgt.id : -1;
  p.speed += (SNAKE_SPEED - p.speed) * Math.min(1, 2.5 * dt);
  const d2 = tgt ? (tgt.x - p.x) ** 2 + (tgt.z - p.z) ** 2 : Infinity;
  const gap = tgt ? mod(tgt.s - p.s, L) : Infinity; // metros de pista hasta la presa
  if (tgt && !p.home && (race.mode === 'battle' || track.open || (gap < SNAKE_HOME && p.t > 0.5) || (d2 < 8 ** 2 && !(tgt.id === p.owner && p.t < 3)))) p.home = true;
  if (p.home && tgt) {
    const want = Math.atan2(tgt.x - p.x, tgt.z - p.z);
    p.heading = wrapAngle(p.heading + Math.max(-1, Math.min(1, wrapAngle(want - p.heading))) * 9 * dt);
    p.x += Math.sin(p.heading) * p.speed * dt; p.z += Math.cos(p.heading) * p.speed * dt;
    const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i; p.s = n.s;
    if (!track.open && Math.abs(n.lateral) > n.p.wl - 0.5) { const push = n.lateral - Math.sign(n.lateral) * (n.p.wl - 0.5); p.x -= n.p.nx * push; p.z -= n.p.nz * push; }
    if (gap > SNAKE_HOME * 2 && gap < L - 10 && d2 > 30 ** 2 && race.mode !== 'battle' && !track.open) p.home = false; // la presa se ha escapado: a seguir la pista
  } else {
    // por la pista: el avance manda; la posición sale de la muestra con un zigzag
    p.s = mod(p.s + p.speed * dt, L);
    const q = track.sampleAt(p.s), lat = Math.sin(p.t * 9) * Math.min(2.2, q.hw * 0.3);
    const x = q.x + q.nx * lat, z = q.z + q.nz * lat;
    p.heading = Math.atan2(x - p.x, z - p.z) || q.heading;
    p.x = x; p.z = z; p.hint = Math.floor(p.s / track.step) % track.N;
  }
  if (tgt && (tgt.x - p.x) ** 2 + (tgt.z - p.z) ** 2 < 2.4 ** 2 && Math.abs(hgt(tgt)) < 3 && !(tgt.id === p.owner && p.t < 1.5)) {
    p.dead = true;
    race.effects.push({ id: race.nextId++, type: 'boom', x: p.x, z: p.z, t: 0, life: 0.8, r: SNAKE_R });
    emit(race, 'boom', tgt);
    for (const k of race.karts) if (!k.out && (k.x - p.x) ** 2 + (k.z - p.z) ** 2 < SNAKE_R ** 2) hitKart(race, k, 'serpiente', p.owner);
    return;
  }
  if (!tgt || p.t > p.life) p.dead = true;
}

function emit(race, type, kart, extra) { race.events.push({ type, kart: kart?.id ?? -1, ...extra }); }

export const HIT_IMMUNITY = 1.3;
export const COINS_LOST_ON_HIT = 3, COIN_RESPAWN = 10;
export function hitKart(race, k, cause, by = -1) {
  if (k.out || k.respawn > 0) return false;
  if (k.spin > 0 || k.star > 0 || k.ghost > 0 || race.time - (k.lastHit ?? -99) < HIT_IMMUNITY) return false;
  if (k.shield > 0) { k.shield = 0; k.lastHit = race.time - HIT_IMMUNITY + 0.3; emit(race, 'block', k); return false; }
  k.lastHit = race.time;
  k.spin = 1.15; k.speed *= 0.3; k.boost = 0; k.drift.dir = 0; k.drift.charge = 0;
  if (cause === 'hielo') { k.spin = FREEZE_TIME; k.frozen = FREEZE_TIME; k.speed *= 0.4; }
  const lost = Math.min(COINS_LOST_ON_HIT, k.coins || 0);
  k.coins = (k.coins || 0) - lost;
  emit(race, 'hit', k, { cause, lost, by });
  if (race.mode === 'battle' && race.phase === 'racing') {
    const att = race.karts.find((o) => o.id === by && o !== k);
    if (race.rule === 'corona') { if (k.crown) dropCrown(race, k); }
    else if (race.rule === 'monedas') dropCoins(race, k);
    else if (race.rule === 'globos') {
      k.balloons = Math.max(0, k.balloons - 1);
      if (att) att.pops = (att.pops || 0) + 1;
      emit(race, 'balloon', k, { left: k.balloons, by });
      if (k.balloons <= 0) eliminate(race, k);
    }
  }
  return true;
}

/** Corona: el que la lleva la suelta donde está (nadie la puede coger durante CROWN_PICK s). */
function dropCrown(race, k) {
  k.crown = false;
  if (!race.crown) return;
  Object.assign(race.crown, { x: k.x, z: k.z, holder: -1, t: CROWN_PICK });
  emit(race, 'crownDrop', k);
}
function takeCrown(race, k, from = -1) {
  for (const o of race.karts) o.crown = false;
  k.crown = true; k.crownCd = CROWN_SAFE;
  Object.assign(race.crown, { holder: k.id, t: 0 });
  emit(race, 'crown', k, { from });
}
/** Caza de monedas: un golpe te hace soltar hasta COIN_DROP monedas alrededor. */
function dropCoins(race, k) {
  const n = coinDropFor(k.score || 0);
  if (n <= 0) return;
  k.score -= n;
  const lim = (race.track.outerR || 60) - 4;
  for (let i = 0; i < n; i++) {
    const a = race.rng() * Math.PI * 2, d = 3 + race.rng() * 2.5;
    let x = k.x + Math.sin(a) * d, z = k.z + Math.cos(a) * d;
    const r = Math.hypot(x, z);
    if (race.track.open && r > lim) { x *= lim / r; z *= lim / r; }
    race.drops.push({ id: race.nextId++, x, z, t: 0 });
  }
  emit(race, 'coinDrop', k, { n });
}
/** Elige un kart al azar entre los que siguen en juego. */
function randomActive(race) {
  const act = activeKarts(race);
  return act.length ? act[Math.floor(race.rng() * act.length) % act.length] : null;
}

/** A quién apunta un objeto: en carrera, al de delante (o detrás); en batalla, al rival más cercano por ese lado. */
function targetFor(race, k, back, order, pos) {
  if (race.mode !== 'battle') return back ? order[pos + 1] || null : pos > 0 ? order[pos - 1] : null;
  const fx = Math.sin(k.heading) * (back ? -1 : 1), fz = Math.cos(k.heading) * (back ? -1 : 1);
  let best = null, bd = Infinity;
  for (const o of race.karts) {
    if (o === k || o.out) continue;
    const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz);
    const ahead = (dx * fx + dz * fz) / (d || 1);
    const score = d * (ahead > 0.2 ? 1 : 3); // prefiere los que tiene por ese lado
    if (score < bd) { bd = score; best = o; }
  }
  return best;
}
/** El que va primero (sin contar a los que ya han llegado ni a los eliminados). */
export function leaderOf(race) {
  let best = null;
  for (const o of race.karts) if (!o.out && !o.finished && (!best || o.progress > best.progress)) best = o;
  return best;
}
/** Pasa el objeto de la segunda ranura a la primera. */
function shiftItem(k) { if (!k.item && k.item2) { k.item = k.item2; k.item2 = null; } }

/** back = true: lanzar hacia atrás (tecla X); si no, hacia delante (tecla E). */
function useItem(race, k, back = false) {
  const it = k.item;
  if (it === 'nitro') { // se queda en la ranura mientras dure: cada pulsación, un acelerón
    if (!(k.nitro > 0)) { k.nitro = NITRO_TIME; emit(race, 'use', k, { item: it, back: false }); }
    k.itemCooldown = NITRO_GAP; k.boost = Math.max(k.boost, NITRO_PULSE); emit(race, 'nitro', k);
    return;
  }
  k.item = null;
  k.itemCooldown = 0.4;
  if (k.itemStock > 0) { k.itemStock--; k.item = it; } // contrarreloj: varios turbos
  else if (ITEM_AFTER_USE[it]) k.item = ITEM_AFTER_USE[it]; // plátanos: quedan los demás
  else shiftItem(k); // segunda ranura
  const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
  const order = standings(race);
  const pos = order.indexOf(k);
  emit(race, 'use', k, { item: it, back });
  const v = Math.max(0, k.speed);
  switch (it) {
    case 'turbo': k.boost = Math.max(k.boost, 1.5); break;
    case 'escudo': k.shield = 10; break;
    case 'monedas': k.coins = Math.min(MAX_COINS, (k.coins || 0) + 3); emit(race, 'coin', k, { n: k.coins }); break;
    case 'cometa': k.star = STAR_TIME; k.spin = 0; k.shrink = 0; k.boost = Math.max(k.boost, 0.6); break;
    case 'aceite': case 'platano': case 'platanos': case 'platanos2': {
      const hz = it === 'aceite' ? 'aceite' : 'platano';
      if (back) race.hazards.push({ id: race.nextId++, type: hz, x: k.x - fx * 3, z: k.z - fz * 3, owner: k.id, t: 0, life: 30 });
      // hacia delante: el charco (o el plátano) sale volando en arco y se queda donde cae
      else race.projectiles.push({ id: race.nextId++, type: hz === 'aceite' ? 'charco' : 'platano', x: k.x + fx * 2, z: k.z + fz * 2, y: 1.2, vy: 9,
        vx: fx * (v + 12), vz: fz * (v + 12), owner: k.id, t: 0, hint: k.hint });
      break;
    }
    case 'bomba':
      if (back) race.projectiles.push({ id: race.nextId++, type: 'bomba', x: k.x - fx * 2.5, z: k.z - fz * 2.5, y: 1, vy: 4,
        vx: -fx * 5, vz: -fz * 5, owner: k.id, t: 0, fuse: 2.2, hint: k.hint });
      else race.projectiles.push({ id: race.nextId++, type: 'bomba', x: k.x + fx * 2, z: k.z + fz * 2, y: 1, vy: 7,
        vx: fx * (v + 14), vz: fz * (v + 14), owner: k.id, t: 0, fuse: 1.5, hint: k.hint });
      break;
    case 'misil': {
      // hacia delante persigue al de delante; hacia atrás, al de detrás
      const target = targetFor(race, k, back, order, pos);
      const h = back ? wrapAngle(k.heading + Math.PI) : k.heading, sg = back ? -1 : 1;
      race.projectiles.push({ id: race.nextId++, type: 'misil', x: k.x + fx * 2.2 * sg, z: k.z + fz * 2.2 * sg, y: 0.8, heading: h,
        speed: 44, owner: k.id, target: target ? target.id : -1, t: 0, life: 11, hint: k.hint, dir: sg });
      break;
    }
    case 'serpiente': {
      // sale hacia delante y repta por la pista hasta el primero (en batalla: a por el más cercano)
      const tgt = race.mode === 'battle' ? targetFor(race, k, false, order, pos) : leaderOf(race);
      race.projectiles.push({ id: race.nextId++, type: 'serpiente', x: k.x + fx * 2.4, z: k.z + fz * 2.4, y: 0.5, heading: k.heading,
        speed: Math.max(30, v + 8), owner: k.id, target: tgt ? tgt.id : -1, t: 0, life: SNAKE_LIFE, hint: k.hint, s: k.s + 2.4, home: false });
      break;
    }
    case 'tinta':
      // salpica de tinta a todos los que van delante: les tapa la vista y les frena un poco
      for (let i = 0; i < pos; i++) {
        const o = order[i];
        if (o.star > 0) continue;
        if (o.shield > 0) { o.shield = 0; emit(race, 'block', o); continue; }
        o.ink = INK_TIME; o.speed *= 0.85;
        emit(race, 'inked', o);
      }
      break;
    case 'hielo': {
      const sg = back ? -1 : 1;
      race.projectiles.push({ id: race.nextId++, type: 'hielo', x: k.x + fx * 2.4 * sg, z: k.z + fz * 2.4 * sg, y: 0.7,
        heading: back ? wrapAngle(k.heading + Math.PI) : k.heading, speed: Math.max(34, v + 12), owner: k.id, t: 0, life: 6, bounces: 0, hint: k.hint });
      break;
    }
    case 'iman': {
      const tgt = targetFor(race, k, false, order, pos);
      k.magnet = MAGNET_TIME; k.magnetTarget = tgt ? tgt.id : -1;
      if (!tgt) k.boost = Math.max(k.boost, 0.8); // el primero no tiene a quién pegarse: un empujoncito
      break;
    }
    case 'fantasma': {
      k.ghost = GHOST_TIME; k.spin = 0;
      // roba el objeto del más cercano por delante que tenga uno (en batalla, del rival más cercano)
      const victims = race.mode === 'battle'
        ? race.karts.filter((o) => o !== k && !o.out).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))
        : order.slice(0, Math.max(0, pos)).reverse();
      if (k.item && k.item2) break; // no tienes dónde guardarlo
      for (const o of victims) {
        if (!o.item || o.roulette > 0 || o.finished) continue;
        const got = o.item; o.item = null; shiftItem(o);
        if (!k.item) k.item = got; else k.item2 = got;
        emit(race, 'stolen', o, { by: k.id, item: got });
        break;
      }
      break;
    }
    case 'nube': k.cloud = CLOUD_TIME; k.cloudCd = 0.8; break;
    case 'boomerang': case 'boomerang2': {
      const sg = back ? -1 : 1;
      // last: es el segundo tiro, así que al volver ya no se recoge
      race.projectiles.push({ id: race.nextId++, type: 'boomerang', x: k.x + fx * 2.2 * sg, z: k.z + fz * 2.2 * sg, y: 1,
        heading: back ? wrapAngle(k.heading + Math.PI) : k.heading, speed: Math.max(BOOMERANG_MIN, v + BOOMERANG_PUSH), owner: k.id, t: 0, hits: [], hint: k.hint, last: it === 'boomerang2' });
      break;
    }
    case 'rayo':
      for (let i = 0; i < pos; i++) {
        const o = order[i];
        if (o.shield > 0) { o.shield = 0; emit(race, 'block', o); continue; }
        o.shrink = 5.5; o.speed *= 0.6;
        emit(race, 'shrunk', o);
      }
      race.effects.push({ id: race.nextId++, type: 'rayo', t: 0, life: 0.5 });
      break;
  }
}

function updateItems(race, dt) {
  const { karts, track } = race;
  const order = standings(race);
  // cajas
  for (const b of race.boxes) {
    if (!b.active) { b.t -= dt; if (b.t <= 0) b.active = true; continue; }
    for (const k of karts) {
      if (hgt(k) > 2.5 || k.out || k.respawn > 0) continue;
      if ((k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 2.4 ** 2) {
        b.active = false; b.t = race.rule && race.rule !== 'globos' ? RULE_BOX_RESPAWN : 3;
        emit(race, 'box', k);
        // supervivencia: la posición cuenta solo entre los que siguen vivos (con 2 vivos, el de detrás es el último)
        const field = race.mode === 'survival' ? order.filter((o) => !o.out) : order;
        const gap = race.mode === 'race' || !race.mode ? Math.max(0, (field[0]?.progress ?? k.progress) - k.progress) : 0;
        const roll = () => rollItem(Math.max(0, field.indexOf(k)), field.length, race.rng, race.items, race.mode === 'battle', race.fair, gap);
        const free2 = () => !k.item2 && k.roulette2 <= 0 && !(k.itemStock > 0);
        if (!k.item && k.roulette <= 0) {
          k.roulette = 1.2; k.pendingItem = roll();
          if (b.double && free2()) { k.roulette2 = 1.6; k.pendingItem2 = roll(); } // caja doble: las dos ranuras
        }
        else if (free2()) { k.roulette2 = 1.2; k.pendingItem2 = roll(); } // segunda ranura
        break;
      }
    }
  }
  // monedas
  for (const c of race.coins) {
    if (!c.active) { c.t -= dt; if (c.t <= 0) c.active = true; continue; }
    for (const k of karts) {
      if (hgt(k) > 2.5 || k.spin > 0 || k.out || k.respawn > 0) continue;
      const r = k.magnet > 0 ? MAGNET_COIN_R : 1.9; // el imán atrae las monedas cercanas
      if ((k.x - c.x) ** 2 + (k.z - c.z) ** 2 < r ** 2) {
        c.active = false;
        if (race.rule === 'monedas') { c.t = ARENA_COIN_RESPAWN; k.score = (k.score || 0) + 1; emit(race, 'coin', k, { n: k.score }); break; }
        c.t = COIN_RESPAWN;
        if ((k.coins || 0) < race.maxCoins) k.coins = (k.coins || 0) + 1;
        emit(race, 'coin', k, { n: k.coins });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) { k.item = k.pendingItem; k.pendingItem = null; emit(race, 'gotItem', k, { item: k.item }); }
    }
    if (k.roulette2 > 0) {
      k.roulette2 -= dt;
      if (k.roulette2 <= 0) {
        if (!k.item && k.roulette <= 0) k.item = k.pendingItem2; else k.item2 = k.pendingItem2;
        k.pendingItem2 = null; emit(race, 'gotItem', k, { item: k.item2 || k.item, slot: 2 });
      }
    }
    // nube tormentosa: al acabarse le cae un rayo a quien la lleve
    if (k.cloud > 0) {
      k.cloud -= dt; if (k.cloudCd > 0) k.cloudCd -= dt;
      if (k.spin <= 0) k.boost = Math.max(k.boost, 0.08);
      if (k.cloud <= 0) {
        k.cloud = 0;
        race.effects.push({ id: race.nextId++, type: 'zap', x: k.x, z: k.z, t: 0, life: 0.5, r: 2 });
        emit(race, 'zap', k);
        if (k.shield > 0 || k.star > 0) { if (k.shield > 0) { k.shield = 0; emit(race, 'block', k); } }
        else { k.shrink = 4; hitKart(race, k, 'nube', k.cloudFrom ?? -1); }
      }
    }
    if (k.itemCooldown > 0) k.itemCooldown -= dt;
    if (k.nitro > 0) { // se acaba el nitro: fuera de la ranura
      k.nitro -= dt;
      if (k.item !== 'nitro') k.nitro = 0;
      else if (k.nitro <= 0) { k.nitro = 0; k.item = null; shiftItem(k); }
    }
  }
  // charcos y plátanos (cada kart gasta como mucho uno por paso, aunque haya varios juntos)
  const stepped = new Set();
  for (const h of race.hazards) {
    h.t += dt;
    for (const k of karts) {
      if (h.dead || hgt(k) > 1 || stepped.has(k)) continue;
      if (k.id === h.owner && h.t < 1) continue;
      if ((k.x - h.x) ** 2 + (k.z - h.z) ** 2 < (h.type === 'platano' ? 1.6 : 2.0) ** 2) { hitKart(race, k, h.type || 'aceite', h.owner); h.dead = true; stepped.add(k); }
    }
    if (h.t > h.life) h.dead = true;
  }
  race.hazards = race.hazards.filter((h) => !h.dead);
  // proyectiles
  for (const p of race.projectiles) {
    p.t += dt;
    if (p.type === 'misil') {
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      const tgt = karts.find((k) => k.id === p.target);
      let tx, tz;
      if (tgt && (tgt.x - p.x) ** 2 + (tgt.z - p.z) ** 2 < 30 ** 2) { tx = tgt.x; tz = tgt.z; }
      else { const a = track.samples[(n.i + 14 * (p.dir || 1) + track.N) % track.N]; tx = a.x; tz = a.z; }
      const want = Math.atan2(tx - p.x, tz - p.z);
      const diff = wrapAngle(want - p.heading);
      p.heading = wrapAngle(p.heading + Math.max(-1, Math.min(1, diff)) * 6 * dt);
      // lejos de su objetivo acelera para alcanzarle (si no, se quedaba sin combustible por el camino)
      const far = !tgt || (tgt.x - p.x) ** 2 + (tgt.z - p.z) ** 2 > 60 ** 2;
      p.speed += ((far ? 54 : 44) - p.speed) * Math.min(1, 2 * dt);
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z += Math.cos(p.heading) * p.speed * dt;
      for (const k of karts) {
        if (k.id === p.owner && p.t < 0.6) continue;
        // un misil con objetivo atraviesa a los demás: solo explota contra a quien persigue
        if (tgt && !tgt.out && k !== tgt) continue;
        if (k.out) continue;
        if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 2.0 ** 2 && Math.abs(hgt(k)) < 3) {
          hitKart(race, k, 'misil', p.owner); p.dead = true;
          race.effects.push({ id: race.nextId++, type: 'boom', x: p.x, z: p.z, t: 0, life: 0.6, r: 3 });
          emit(race, 'boom', k);
          break;
        }
      }
      if (p.t > p.life) p.dead = true;
    } else if (p.type === 'serpiente') {
      updateSnake(race, p, dt);
    } else if (p.type === 'hielo') {
      p.x += Math.sin(p.heading) * p.speed * dt; p.z += Math.cos(p.heading) * p.speed * dt;
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      if (Math.abs(n.lateral) > n.p.wl - 0.8) { // rebota en el muro
        const push = n.lateral - Math.sign(n.lateral) * (n.p.wl - 0.8);
        p.x -= n.p.nx * push; p.z -= n.p.nz * push;
        p.heading = wrapAngle(2 * n.p.heading - p.heading);
        if (++p.bounces > 5) p.dead = true;
      }
      for (const k of karts) {
        if (k.id === p.owner && p.t < 0.5) continue;
        if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 2.0 ** 2 && Math.abs(hgt(k)) < 2.5) {
          hitKart(race, k, 'hielo', p.owner); p.dead = true;
          race.effects.push({ id: race.nextId++, type: 'ice', x: p.x, z: p.z, t: 0, life: 0.6, r: 3 });
          break;
        }
      }
      if (p.t > p.life) p.dead = true;
    } else if (p.type === 'boomerang') {
      const own = karts.find((k) => k.id === p.owner);
      if (p.t > BOOMERANG_OUT && own && !own.out) { // vuelta: gira hacia el dueño
        const want = Math.atan2(own.x - p.x, own.z - p.z);
        p.heading = wrapAngle(p.heading + Math.max(-1, Math.min(1, wrapAngle(want - p.heading))) * 7 * dt);
        p.ret = true;
        if (p.t > BOOMERANG_OUT + 0.4 && (own.x - p.x) ** 2 + (own.z - p.z) ** 2 < 3 ** 2) {
          p.dead = true;
          // el primer tiro se recoge y se puede lanzar una vez más (si tienes una ranura libre)
          let again = false;
          if (!p.last) {
            if (!own.item && !(own.roulette > 0)) { own.item = 'boomerang2'; again = true; }
            else if (!own.item2 && !(own.roulette2 > 0)) { own.item2 = 'boomerang2'; again = true; }
          }
          emit(race, 'catch', own, { again });
        }
      } else if (p.t > BOOMERANG_OUT) p.heading = wrapAngle(p.heading + 3.2 * dt);
      else { // ida: se tuerce hacia el rival más cercano que tenga delante
        let best = null, bd = 45 * 45;
        for (const k of karts) {
          if (k.id === p.owner || k.out || p.hits.includes(k.id)) continue;
          const dx = k.x - p.x, dz = k.z - p.z, d2 = dx * dx + dz * dz;
          if (d2 > bd || Math.abs(wrapAngle(Math.atan2(dx, dz) - p.heading)) > 0.61) continue;
          bd = d2; best = k;
        }
        if (best) p.heading = wrapAngle(p.heading + Math.max(-1, Math.min(1, wrapAngle(Math.atan2(best.x - p.x, best.z - p.z) - p.heading))) * BOOMERANG_AIM * dt);
      }
      p.x += Math.sin(p.heading) * p.speed * dt; p.z += Math.cos(p.heading) * p.speed * dt;
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      if (Math.abs(n.lateral) > n.p.wl - 0.8) { // rebota en el muro
        const push = n.lateral - Math.sign(n.lateral) * (n.p.wl - 0.8);
        p.x -= n.p.nx * push; p.z -= n.p.nz * push;
        if (!p.ret) p.heading = wrapAngle(2 * n.p.heading - p.heading);
      }
      for (const k of karts) {
        if (k.id === p.owner || k.out || p.hits.includes(k.id)) continue;
        if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 2.8 ** 2 && Math.abs(hgt(k)) < 2.5) { // gira y es ancho: radio de golpe 2,8 m
          p.hits.push(k.id); hitKart(race, k, 'boomerang', p.owner);
        }
      }
      if (p.t > BOOMERANG_LIFE) p.dead = true;
    } else if (p.type === 'charco' || p.type === 'platano') {
      p.vy -= GRAV_B * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt;
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      if (Math.abs(n.lateral) > n.p.hw - 1.5) {
        const push = n.lateral - Math.sign(n.lateral) * (n.p.hw - 1.5);
        p.x -= n.p.nx * push; p.z -= n.p.nz * push;
      }
      if (p.y <= 0.1 && p.vy < 0) {
        p.dead = true;
        race.hazards.push({ id: race.nextId++, type: p.type === 'platano' ? 'platano' : 'aceite', x: p.x, z: p.z, owner: p.owner, t: 1, life: 30 });
      }
    } else if (p.type === 'bomba') {
      p.vy -= GRAV_B * dt; p.y += p.vy * dt;
      if (p.y <= 0.5) { p.y = 0.5; p.vy = 0; p.vx *= Math.max(0, 1 - 4 * dt); p.vz *= Math.max(0, 1 - 4 * dt); }
      p.x += p.vx * dt; p.z += p.vz * dt;
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      if (Math.abs(n.lateral) > n.p.wl) {
        const push = n.lateral - Math.sign(n.lateral) * n.p.wl;
        p.x -= n.p.nx * push; p.z -= n.p.nz * push; p.vx *= 0.3; p.vz *= 0.3;
      }
      // si alguien la toca antes de tiempo, le explota a él
      const touched = karts.some((k) => !(k.id === p.owner && p.t < 0.5) && p.y < 2.2 && Math.abs(hgt(k) - p.y) < 2.5 &&
        (k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 2.0 ** 2);
      if (p.t >= p.fuse || touched) {
        p.dead = true;
        race.effects.push({ id: race.nextId++, type: 'boom', x: p.x, z: p.z, t: 0, life: 0.8, r: 8 });
        emit(race, 'boom', null);
        for (const k of karts) if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 8 ** 2) hitKart(race, k, 'bomba', p.owner);
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => !p.dead);
  for (const e of race.effects) e.t += dt;
  race.effects = race.effects.filter((e) => e.t < e.life);
}
const GRAV_B = 22;

/** Obstáculos de la pista (los decide el anfitrión): te hacen trompo y te apartan. */
function collideObstacles(race) {
  const obs = race.track.obstacles;
  if (!obs?.length || race.phase === 'countdown') return;
  const t = obstacleTime(race);
  for (const o of obs) {
    const st = obstacleState(o, t);
    for (const k of race.karts) {
      if (k.finished || k.ghost > 0 || !hitsObstacle(o, st, k)) continue;
      if (k.star > 0) continue; // con la cometa pasas sin más
      hitKart(race, k, o.type, -1);
      if (o.type !== 'piston' || st.y > 0.5) { // te aparta hacia fuera
        const dx = k.x - st.x, dz = k.z - st.z, d = Math.hypot(dx, dz) || 1, need = st.r + 1.2 - d;
        if (need > 0 && !k.remote) { k.x += dx / d * need; k.z += dz / d * need; }
      }
    }
  }
}

/** Temporizadores de los objetos nuevos y el tirón del imán (también lo usa el invitado para su propio kart). */
export function tickItemTimers(k, dt) {
  if (k.ghost > 0) k.ghost -= dt;
  if (k.frozen > 0) k.frozen -= dt;
  if (k.magnet > 0 && k.spin <= 0) k.boost = Math.max(k.boost, 0.12); // el imán tira de ti: vas un poco más rápido
}
/** El imán se acaba al alcanzar al de delante y le roba monedas (lo decide el anfitrión). */
function magnetSteal(race, k, dt) {
  k.magnet -= dt;
  const t = race.karts.find((o) => o.id === k.magnetTarget);
  if (!t || t.finished || (t.x - k.x) ** 2 + (t.z - k.z) ** 2 > MAGNET_RANGE ** 2) return;
  if ((t.x - k.x) ** 2 + (t.z - k.z) ** 2 < 4.5 ** 2) {
    const n = Math.min(2, t.coins || 0, MAX_COINS - (k.coins || 0));
    t.coins = (t.coins || 0) - n; k.coins = (k.coins || 0) + n; k.magnet = 0;
    emit(race, 'magnetSteal', k, { from: t.id, n });
    if (n) emit(race, 'coin', k, { n: k.coins });
  }
}

function collideKarts(race) {
  const ks = race.karts;
  const R = 1.8;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    if (a.out || b.out || a.respawn > 0 || b.respawn > 0 || Math.abs(a.y - b.y) > 1.2 || a.ghost > 0 || b.ghost > 0) continue; // el fantasma atraviesa a los demás
    const dx = b.x - a.x, dz = b.z - a.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), o = (R - d) / 2, nx = dx / d, nz = dz / d;
    // con la cometa se arrolla a cualquiera
    if (a.star > 0 && !(b.star > 0)) hitKart(race, b, 'cometa', a.id);
    else if (b.star > 0 && !(a.star > 0)) hitKart(race, a, 'cometa', b.id);
    // la nube tormentosa pasa al que tocas
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.cloud > 0 && !(y.cloud > 0) && !(x.cloudCd > 0)) {
        y.cloud = Math.max(2.5, x.cloud); y.cloudCd = 0.8; y.cloudFrom = x.id; x.cloud = 0;
        emit(race, 'cloudPass', y, { from: x.id }); break;
      }
    }
    if (race.mode === 'battle' && race.phase === 'racing') contactRule(race, a, b);
    // aplastar a un kart encogido
    if (a.shrink > 0 && b.shrink <= 0) { hitKart(race, a, 'aplastado', b.id); }
    else if (b.shrink > 0 && a.shrink <= 0) { hitKart(race, b, 'aplastado', a.id); }
    // el peso decide quién empuja a quién (un tanque apenas se mueve; un ligero sale despedido)
    const wa = a.stats.weight || 3, wb = b.stats.weight || 3, fa = wb / (wa + wb), fb = wa / (wa + wb);
    const push = 1 + Math.abs(wa - wb) * 0.12;
    a.x -= nx * o * 2 * fa * push; a.z -= nz * o * 2 * fa * push; b.x += nx * o * 2 * fb * push; b.z += nz * o * 2 * fb * push;
    a.bumpGrace = b.bumpGrace = 0.5; // un roce no corta el derrape
    const avg = (a.speed * wa + b.speed * wb) / (wa + wb);
    a.speed = a.speed * (1 - 0.2 * fa) + avg * 0.2 * fa; b.speed = b.speed * (1 - 0.2 * fb) + avg * 0.2 * fb;
    if (!race.bumpCd || race.time - race.bumpCd > 0.25) { emit(race, 'bump', a.isPlayer ? a : b); race.bumpCd = race.time; }
  }
}

/** Reglas de contacto de la batalla: robar la corona, contagiar, pasar la bomba. */
function contactRule(race, a, b) {
  for (const [x, y] of [[a, b], [b, a]]) {
    if (race.rule === 'corona' && x.crown && !(x.crownCd > 0)) { takeCrown(race, y, x.id); return; }
    if (race.rule === 'infeccion' && x.infected && !y.infected) {
      y.infected = true; y.infectedAt = race.raceTime; x.infections = (x.infections || 0) + 1;
      emit(race, 'infect', y, { by: x.id }); return;
    }
    if (race.rule === 'bomba' && x.bomb > 0 && !(y.bomb > 0) && !(x.bombCd > 0)) {
      y.bomb = x.bomb; y.bombCd = BOMB_PASS_CD; x.bomb = 0; x.bombCd = 0;
      emit(race, 'bombPass', y, { from: x.id }); return;
    }
  }
}

/**
 * Avanza la carrera.
 * @param controls Map id -> controller
 */
/** Reloj de los eventos de la pista (géiseres, viento, plataformas) y última vuelta (riada, grietas). */
export function trackClock(race) {
  const t = race.track;
  if (!t.special) return;
  t.clock = obstacleTime(race);
  t.finalOn = race.mode === 'race' && race.laps > 1 && race.karts.some((k) => !k.out && k.lap >= race.laps - 1);
}

/** Te has caído: el dron te recoge, pero pierdes los objetos y unas monedas. */
export const FALL_COINS = 5;
export function fallPenalty(race, k) {
  k.item = null; k.item2 = null; k.roulette = 0; k.roulette2 = 0; k.itemStock = 0;
  k.coins = Math.max(0, (k.coins || 0) - FALL_COINS);
}

export function updateRace(race, dtIn, controls) {
  const dt = clampDt(dtIn);
  race.time += dt;
  trackClock(race);
  const L = race.track.length;
  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after > 0) emit(race, 'beep', null, { n: after });
    // turbo de salida: humanos según cuándo pisan; la IA según su nivel
    for (const k of race.karts) {
      if (k.remote) continue;
      const c = controls.get(k.id);
      if (k.isPlayer) startCheck(k, c ? c.throttle : 0, race.countdown);
      else if (k.aiStart == null) k.aiStart = race.rng() < 0.25 + (k.skill || 0.5) * 0.4 ? 1 : 0;
      if (!k.isPlayer) k.rev = k.aiStart && race.countdown < 1.6 ? 1 : 0;
    }
    if (race.countdown <= 0) {
      race.phase = 'racing'; emit(race, 'go', null);
      for (const k of race.karts) {
        if (k.remote) continue;
        if (k.aiStart) { k.startPress = 1; k.aiStart = 0; }
        k.rev = 0;
        const r = applyStart(k);
        if (r) emit(race, r, k);
      }
    }
    for (const k of race.karts) k.events.length = 0;
    return;
  }
  if (race.phase === 'racing' || race.phase === 'ending') race.raceTime += dt;
  // contrarreloj: grabar el fantasma (10 posiciones por segundo)
  if (race.ghostRec && race.phase === 'racing' && !race.karts[0].finished) {
    race.ghostAcc += dt;
    while (race.ghostAcc >= 1 / GHOST_HZ) { race.ghostAcc -= 1 / GHOST_HZ; const k = race.karts[0]; race.ghostRec.push(+k.x.toFixed(2), +k.y.toFixed(2), +k.z.toFixed(2), +k.heading.toFixed(3)); }
  }
  for (const k of race.karts) {
    if (k.out) { k.events.length = 0; continue; } // eliminado: fuera de la pista
    const c = controls.get(k.id) || NO_INPUT;
    if (k.remote) {
      // la pose llega por red; aquí solo corren los temporizadores que decide el anfitrión
      if (k.shrink > 0) k.shrink -= dt;
      if (k.shield > 0) k.shield -= dt;
      if (k.star > 0) k.star -= dt;
      if (k.ink > 0) k.ink -= dt;
      if (k.ghost > 0) k.ghost -= dt;
      if (k.frozen > 0) k.frozen -= dt;
    } else { stepKart(k, c, race.track, dt); if (race.phase === 'racing' || race.phase === 'ending') updateDraft(k, race.karts, dt); }
    for (const e of k.events) emit(race, e, k);
    k.events.length = 0;
    // caída (también la de los invitados, que llega en su pose)
    const falling = k.respawn > 0;
    if (falling && !k.wasFalling) fallPenalty(race, k);
    k.wasFalling = falling;
    if (!k.remote) tickItemTimers(k, dt);
    if (k.magnet > 0) magnetSteal(race, k, dt);
    // objetos
    const btn = !!(c.item || c.itemBack);
    if (btn && !k.prevItemBtn && k.item && k.itemCooldown <= 0 && k.spin <= 0 && !(k.respawn > 0)) useItem(race, k, !c.item && !!c.itemBack);
    k.prevItemBtn = btn;
    // vueltas
    const ch = race.mode === 'battle' ? 0 : advanceLap(k, k.s, L); // en las arenas no hay vueltas
    if (ch === 1 && !k.finished) {
      if (k.splits && k.lap >= 1) k.splits.push(race.raceTime);
      if (k.lap >= race.laps) {
        k.finished = true; k.finishTime = race.raceTime; race.finishCount++;
        emit(race, 'finish', k, { place: race.finishCount });
      } else if (k.lap >= 1) emit(race, 'lap', k, { lap: k.lap + 1 });
    }
  }
  collideKarts(race);
  collideObstacles(race);
  updateItems(race, dt);
  standings(race).forEach((k, i) => { k.place = i; });
  // fin de carrera: en cuanto solo quedan bots por llegar, se acaba (con un momento para ver la meta)
  const humans = race.karts.filter((k) => k.isPlayer);
  if (race.mode !== 'race') updateModeRules(race, dt, humans);
  else if (race.phase === 'racing' && humans.length && humans.every((k) => k.finished)) { race.phase = 'ending'; race.endTimer = END_DELAY; }
  // con varios humanos: cuando llega el primero hay FINISH_GRACE segundos para los demás (nadie bloquea la carrera)
  else if (race.phase === 'racing' && humans.length > 1 && humans.some((k) => k.finished)) {
    if (race.graceT == null) { race.graceT = FINISH_GRACE; emit(race, 'grace', null); }
    race.graceT -= dt;
    if (race.graceT <= 0) { race.graceT = 0; race.phase = 'ending'; race.endTimer = 0; }
  }
  if (race.phase === 'ending') {
    race.endTimer -= dt;
    if (race.endTimer <= 0) { estimateFinish(race); race.phase = 'finished'; }
  }
}

/** Supervivencia: cada elimEvery s cae el último. Batalla: se acaba el tiempo o queda uno. */
function updateModeRules(race, dt, humans) {
  if (race.phase !== 'racing') return;
  const act = activeKarts(race);
  const noHumans = humans.length > 0 && !humans.some((k) => !k.out);
  if (race.mode === 'survival') {
    race.modeT -= dt;
    if (race.modeT <= 0 && act.length > 1) {
      const last = act.reduce((a, b) => (b.progress < a.progress ? b : a));
      eliminate(race, last);
      race.modeT = race.elimEvery;
    } else if (race.modeT <= 0) race.modeT = race.elimEvery;
    if (activeKarts(race).length <= 1 || noHumans) finishRanked(race, (k) => k.progress);
  } else if (race.mode === 'battle' && race.rule && race.rule !== 'globos') {
    updateArenaRule(race, dt, act, noHumans);
  } else if (race.mode === 'battle') {
    race.modeT -= dt;
    if (race.modeT <= 0 || act.length <= 1 || noHumans) { race.modeT = Math.max(0, race.modeT); finishRanked(race, (k) => k.balloons * 100 + (k.pops || 0)); } // empate: quien más globos ha reventado
  }
}
/** Corona, monedas, infección y bomba: puntos, recogidas, temporizadores y final. */
function updateArenaRule(race, dt, act, noHumans) {
  const rule = race.rule;
  for (const k of race.karts) { if (k.crownCd > 0) k.crownCd -= dt; if (k.bombCd > 0) k.bombCd -= dt; }
  const touch = (k, x, z, r) => !k.out && hgt(k) < 2.5 && (k.x - x) ** 2 + (k.z - z) ** 2 < r * r;
  if (rule === 'corona') {
    const c = race.crown, h = race.karts.find((k) => k.crown && !k.out);
    if (h) { h.score = Math.min(CROWN_GOAL, (h.score || 0) + dt); c.x = h.x; c.z = h.z; }
    else {
      if (c.t > 0) c.t -= dt;
      else { const k = race.karts.find((o) => touch(o, c.x, c.z, 2.6) && !(o.spin > 0)); if (k) takeCrown(race, k); }
    }
    race.modeT -= dt;
    if (race.modeT <= 0 || (h && h.score >= CROWN_GOAL) || act.length <= 1 || noHumans) end();
  } else if (rule === 'monedas') {
    for (const d of race.drops) {
      d.t += dt;
      if (d.t > DROP_LIFE) { d.dead = true; continue; }
      if (d.t < DROP_PICK) continue;
      const k = race.karts.find((o) => touch(o, d.x, d.z, o.magnet > 0 ? MAGNET_COIN_R : 1.9) && !(o.spin > 0));
      if (k) { d.dead = true; k.score = (k.score || 0) + 1; emit(race, 'coin', k, { n: k.score }); }
    }
    race.drops = race.drops.filter((d) => !d.dead);
    race.modeT -= dt;
    if (race.modeT <= 0 || act.length <= 1 || noHumans) end();
  } else if (rule === 'infeccion') {
    if (!race.karts.some((k) => k.infected)) { // paciente cero
      const z = randomActive(race);
      if (z) { z.infected = true; z.infectedAt = race.raceTime; emit(race, 'infect', z, { by: -1 }); }
    }
    for (const k of race.karts) k.score = (k.infected ? k.infectedAt : race.raceTime) + INFECT_BONUS * (k.infections || 0);
    race.modeT -= dt;
    if (race.modeT <= 0 || !act.some((k) => !k.infected) || act.length <= 1 || noHumans) end();
  } else if (rule === 'bomba') {
    let h = race.karts.find((k) => k.bomb > 0 && !k.out);
    if (h) {
      h.bomb -= dt;
      if (h.bomb <= 0) {
        h.bomb = 0;
        race.effects.push({ id: race.nextId++, type: 'boom', x: h.x, z: h.z, t: 0, life: 0.8, r: 5 });
        emit(race, 'bombBoom', h);
        eliminate(race, h);
        race.bombGap = BOMB_GAP; h = null;
      }
    } else if (activeKarts(race).length > 1) {
      race.bombGap -= dt;
      if (race.bombGap <= 0) {
        h = randomActive(race);
        // cada bomba dura un poco menos que la anterior (de BOMB_TIME a 9 s)
        const out = race.karts.filter((k) => k.out).length;
        if (h) { h.bomb = Math.max(9, BOMB_TIME - out) + race.rng() * 3; h.bombCd = BOMB_PASS_CD; emit(race, 'bombGet', h); }
      }
    }
    for (const k of race.karts) if (!k.out) k.score = race.raceTime;
    race.modeT = h ? h.bomb : Math.max(0, race.bombGap);
    if (activeKarts(race).length <= 1 || noHumans) end();
  }
  function end() { race.modeT = Math.max(0, race.modeT); finishRanked(race, (k) => (k.score || 0) - (rule === 'bomba' && k.bomb > 0 ? 1e6 : 0)); }
}
export const END_DELAY = 3;
/** Segundos que esperan los demás jugadores cuando el primer humano cruza la meta. */
export const FINISH_GRACE = 30;

/**
 * Tiempo estimado de llegada de los bots que no han terminado: lo que les falta a su velocidad media,
 * respetando el orden en que van (nadie adelanta a quien va delante en la clasificación).
 */
export function estimateFinish(race) {
  const L = race.track.length, goal = race.laps * L;
  let prev = Math.max(0, ...race.karts.filter((k) => k.finished).map((k) => k.finishTime));
  for (const k of standings(race)) {
    if (k.finished) continue;
    const done = k.progress - (k.startProgress ?? k.progress);
    const avg = Math.max(12, Math.min(k.stats.top || 30, race.raceTime > 1 ? done / race.raceTime : 20));
    const t = Math.max(race.raceTime + Math.max(0, goal - k.progress) / avg, prev + 0.3);
    k.finished = true; k.estimated = true; k.finishTime = t; prev = t;
  }
}
