// Carrera: vueltas, posiciones, cajas de objetos, proyectiles, colisiones. Lógica pura.
import { stepKart, makeKart, clampDt, NO_INPUT, MAX_COINS } from './physics.js';
import { mod, wrapAngle } from './track.js';

export const LAPS = 3;
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const ITEM_IDS = ['misil', 'aceite', 'turbo', 'escudo', 'rayo', 'bomba'];
export const ITEM_INFO = {
  misil: { name: 'Misil', icon: '🚀' },
  aceite: { name: 'Mancha de aceite', icon: '🛢️' },
  turbo: { name: 'Turbo', icon: '⚡' },
  escudo: { name: 'Escudo', icon: '🛡️' },
  rayo: { name: 'Rayo encogedor', icon: '🌩️' },
  bomba: { name: 'Bomba', icon: '💣' },
};

const W_FIRST = { misil: 10, aceite: 40, turbo: 5, escudo: 25, rayo: 0, bomba: 25 };
const W_LAST = { misil: 30, aceite: 0, turbo: 35, escudo: 10, rayo: 20, bomba: 5 };

/** Elige objeto según posición (0 = primero). Los últimos reciben objetos más fuertes. */
export function rollItem(pos, n, rng = Math.random) {
  const f = n > 1 ? pos / (n - 1) : 0;
  const w = ITEM_IDS.map((id) => W_FIRST[id] * (1 - f) + W_LAST[id] * f);
  let r = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return ITEM_IDS[i]; }
  return ITEM_IDS[0];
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
export function createRace(track, racers, rng = Math.random) {
  const L = track.length;
  const karts = racers.map((r, idx) => {
    const row = Math.floor(idx / 2);
    const s = mod(-8 - row * 6, L);
    const p = track.sampleAt(s);
    const lat = (idx % 2 === 0 ? 1 : -1) * 3.2;
    const k = makeKart(r.id, r.stats, p.x + p.nx * lat, p.z + p.nz * lat, p.heading);
    Object.assign(k, {
      name: r.name, char: r.char, isPlayer: !!r.isPlayer, remote: !!r.remote, pid: r.pid, label: r.label, skill: r.skill ?? 1,
      lap: -1, prevS: s, progress: -L + s, finished: false, finishTime: 0, place: idx,
      item: null, roulette: 0, itemCooldown: 0, prevItemBtn: false,
      aiOff: lat, aiOffT: 0, aiOffTarget: lat, aiStuck: 0, aiReverse: 0, aiItemHold: 1 + rng() * 2,
    });
    k.hint = track.nearest(k.x, k.z, -1).i;
    k.s = s;
    return k;
  });
  const boxes = [];
  for (const s of track.itemRows) {
    const p = track.sampleAt(s);
    for (const f of [-0.33, -0.11, 0.11, 0.33]) {
      boxes.push({ x: p.x + p.nx * f * track.width, z: p.z + p.nz * f * track.width, active: true, t: 0 });
    }
  }
  const coins = (track.coins || []).map((c) => {
    const p = track.sampleAt(c.s);
    return { x: p.x + p.nx * c.lat, z: p.z + p.nz * c.lat, active: true, t: 0 };
  });
  return {
    track, karts, boxes, coins, projectiles: [], hazards: [], effects: [],
    time: 0, raceTime: 0, phase: 'countdown', countdown: 3.999, endTimer: -1,
    events: [], rng, laps: LAPS, finishCount: 0, nextId: 1,
  };
}

export function standings(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished) return a.finishTime - b.finishTime || a.id - b.id;
    return b.progress - a.progress || a.id - b.id;
  });
}

function emit(race, type, kart, extra) { race.events.push({ type, kart: kart?.id ?? -1, ...extra }); }

export const HIT_IMMUNITY = 1.3;
export const COINS_LOST_ON_HIT = 3, COIN_RESPAWN = 10;
export function hitKart(race, k, cause) {
  if (k.spin > 0 || race.time - (k.lastHit ?? -99) < HIT_IMMUNITY) return false;
  if (k.shield > 0) { k.shield = 0; k.lastHit = race.time - HIT_IMMUNITY + 0.3; emit(race, 'block', k); return false; }
  k.lastHit = race.time;
  k.spin = 1.15; k.speed *= 0.3; k.boost = 0; k.drift.dir = 0; k.drift.charge = 0;
  const lost = Math.min(COINS_LOST_ON_HIT, k.coins || 0);
  k.coins = (k.coins || 0) - lost;
  emit(race, 'hit', k, { cause, lost });
  return true;
}

function useItem(race, k) {
  const it = k.item;
  k.item = null;
  k.itemCooldown = 0.4;
  const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
  const order = standings(race);
  const pos = order.indexOf(k);
  emit(race, 'use', k, { item: it });
  switch (it) {
    case 'turbo': k.boost = Math.max(k.boost, 1.5); break;
    case 'escudo': k.shield = 10; break;
    case 'aceite':
      race.hazards.push({ id: race.nextId++, type: 'aceite', x: k.x - fx * 3, z: k.z - fz * 3, owner: k.id, t: 0, life: 30 });
      break;
    case 'bomba':
      race.projectiles.push({ id: race.nextId++, type: 'bomba', x: k.x + fx * 2, z: k.z + fz * 2, y: 1, vy: 7,
        vx: fx * (Math.max(0, k.speed) + 14), vz: fz * (Math.max(0, k.speed) + 14), owner: k.id, t: 0, fuse: 1.5, hint: k.hint });
      break;
    case 'misil': {
      const target = pos > 0 ? order[pos - 1] : null;
      race.projectiles.push({ id: race.nextId++, type: 'misil', x: k.x + fx * 2, z: k.z + fz * 2, y: 0.8, heading: k.heading,
        speed: 44, owner: k.id, target: target ? target.id : -1, t: 0, life: 7, hint: k.hint });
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
      if (k.y > 2.5) continue;
      if ((k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 2.4 ** 2) {
        b.active = false; b.t = 3;
        emit(race, 'box', k);
        if (!k.item && k.roulette <= 0) {
          k.roulette = 1.2;
          k.pendingItem = rollItem(order.indexOf(k), karts.length, race.rng);
        }
        break;
      }
    }
  }
  // monedas
  for (const c of race.coins) {
    if (!c.active) { c.t -= dt; if (c.t <= 0) c.active = true; continue; }
    for (const k of karts) {
      if (k.y > 2.5 || k.spin > 0) continue;
      if ((k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 1.9 ** 2) {
        c.active = false; c.t = COIN_RESPAWN;
        if ((k.coins || 0) < MAX_COINS) k.coins = (k.coins || 0) + 1;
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
    if (k.itemCooldown > 0) k.itemCooldown -= dt;
  }
  // charcos
  for (const h of race.hazards) {
    h.t += dt;
    for (const k of karts) {
      if (h.dead || k.y > 1) continue;
      if (k.id === h.owner && h.t < 1) continue;
      if ((k.x - h.x) ** 2 + (k.z - h.z) ** 2 < 2.0 ** 2) { hitKart(race, k, 'aceite'); h.dead = true; }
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
      else { const a = track.samples[(n.i + 14) % track.N]; tx = a.x; tz = a.z; }
      const want = Math.atan2(tx - p.x, tz - p.z);
      const diff = wrapAngle(want - p.heading);
      p.heading = wrapAngle(p.heading + Math.max(-1, Math.min(1, diff)) * 6 * dt);
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z += Math.cos(p.heading) * p.speed * dt;
      for (const k of karts) {
        if (k.id === p.owner && p.t < 0.6) continue;
        if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 2.0 ** 2 && Math.abs(k.y - 0) < 3) {
          hitKart(race, k, 'misil'); p.dead = true;
          race.effects.push({ id: race.nextId++, type: 'boom', x: p.x, z: p.z, t: 0, life: 0.6, r: 3 });
          emit(race, 'boom', k);
          break;
        }
      }
      if (p.t > p.life) p.dead = true;
    } else if (p.type === 'bomba') {
      p.vy -= GRAV_B * dt; p.y += p.vy * dt;
      if (p.y <= 0.5) { p.y = 0.5; p.vy = 0; p.vx *= Math.max(0, 1 - 4 * dt); p.vz *= Math.max(0, 1 - 4 * dt); }
      p.x += p.vx * dt; p.z += p.vz * dt;
      const n = track.nearest(p.x, p.z, p.hint); p.hint = n.i;
      if (Math.abs(n.lateral) > track.wall) {
        const push = n.lateral - Math.sign(n.lateral) * track.wall;
        p.x -= n.p.nx * push; p.z -= n.p.nz * push; p.vx *= 0.3; p.vz *= 0.3;
      }
      if (p.t >= p.fuse) {
        p.dead = true;
        race.effects.push({ id: race.nextId++, type: 'boom', x: p.x, z: p.z, t: 0, life: 0.8, r: 8 });
        emit(race, 'boom', null);
        for (const k of karts) if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 8 ** 2) hitKart(race, k, 'bomba');
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => !p.dead);
  for (const e of race.effects) e.t += dt;
  race.effects = race.effects.filter((e) => e.t < e.life);
}
const GRAV_B = 22;

function collideKarts(race) {
  const ks = race.karts;
  const R = 1.8;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    if (Math.abs(a.y - b.y) > 1.2) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), o = (R - d) / 2, nx = dx / d, nz = dz / d;
    // aplastar a un kart encogido
    if (a.shrink > 0 && b.shrink <= 0) { hitKart(race, a, 'aplastado'); }
    else if (b.shrink > 0 && a.shrink <= 0) { hitKart(race, b, 'aplastado'); }
    a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o;
    const avg = (a.speed + b.speed) / 2;
    a.speed = a.speed * 0.9 + avg * 0.1; b.speed = b.speed * 0.9 + avg * 0.1;
    if (!race.bumpCd || race.time - race.bumpCd > 0.25) { emit(race, 'bump', a.isPlayer ? a : b); race.bumpCd = race.time; }
  }
}

/**
 * Avanza la carrera.
 * @param controls Map id -> controller
 */
export function updateRace(race, dtIn, controls) {
  const dt = clampDt(dtIn);
  race.time += dt;
  const L = race.track.length;
  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after > 0) emit(race, 'beep', null, { n: after });
    if (race.countdown <= 0) { race.phase = 'racing'; emit(race, 'go', null); }
    for (const k of race.karts) k.events.length = 0;
    return;
  }
  if (race.phase === 'racing' || race.phase === 'ending') race.raceTime += dt;
  for (const k of race.karts) {
    const c = controls.get(k.id) || NO_INPUT;
    if (k.remote) {
      // la pose llega por red; aquí solo corren los temporizadores que decide el anfitrión
      if (k.shrink > 0) k.shrink -= dt;
      if (k.shield > 0) k.shield -= dt;
    } else stepKart(k, c, race.track, dt);
    for (const e of k.events) emit(race, e, k);
    k.events.length = 0;
    // objetos
    if (c.item && !k.prevItemBtn && k.item && k.itemCooldown <= 0 && k.spin <= 0) useItem(race, k);
    k.prevItemBtn = !!c.item;
    // vueltas
    const ch = advanceLap(k, k.s, L);
    if (ch === 1 && !k.finished) {
      if (k.lap >= race.laps) {
        k.finished = true; k.finishTime = race.raceTime; race.finishCount++;
        emit(race, 'finish', k, { place: race.finishCount });
      } else if (k.lap >= 1) emit(race, 'lap', k, { lap: k.lap + 1 });
    }
  }
  collideKarts(race);
  updateItems(race, dt);
  standings(race).forEach((k, i) => { k.place = i; });
  // fin de carrera
  const humans = race.karts.filter((k) => k.isPlayer);
  if (race.phase === 'racing' && humans.every((k) => k.finished)) { race.phase = 'ending'; race.endTimer = 10; }
  if (race.phase === 'ending') {
    race.endTimer -= dt;
    if (race.endTimer <= 0 || race.karts.every((k) => k.finished)) race.phase = 'finished';
  }
}
