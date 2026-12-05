import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack, minSelfDistance } from '../js/track.js';
import { makeKart, stepKart, clampDt, MAX_DT, updateDraft, DRAFT_TIME } from '../js/physics.js';
import { createRace, updateRace, standings, rollItem, advanceLap, hitKart, CUP_POINTS, ITEM_IDS, PICKABLE_ITEMS } from '../js/race.js';
import { aiControl, rubberBand } from '../js/ai.js';

const STATS = { top: 28, accel: 16, handling: 2.2 };
const tracks = Object.fromEntries(Object.entries(TRACKS).map(([k, d]) => [k, buildTrack(d)]));
const tr = tracks.playa;

function rng(seed = 1) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
function kartAt(s, lateral = 0, speed = 0) {
  const p = tr.sampleAt(s);
  const k = makeKart(0, STATS, p.x + p.nx * lateral, p.z + p.nz * lateral, p.heading);
  k.speed = speed; k.hint = tr.nearest(k.x, k.z, -1).i;
  return k;
}
const ctl = (o = {}) => ({ steer: 0, throttle: 0, brake: 0, drift: false, item: false, ...o });

test('tracks do not overlap themselves', () => {
  for (const [id, t] of Object.entries(tracks)) {
    assert.ok(minSelfDistance(t) > t.wall * 2 + 3, `${id}: ${minSelfDistance(t).toFixed(1)}`);
    assert.ok(t.length > 500, `${id} length ${t.length}`);
  }
});

test('clamps dt to 1/30', () => {
  assert.equal(clampDt(5), MAX_DT);
  const k = kartAt(50, 0, 20);
  const x0 = k.x, z0 = k.z;
  stepKart(k, ctl({ throttle: 1 }), tr, 10);
  assert.ok(Math.hypot(k.x - x0, k.z - z0) < 2, 'moved too far in one step');
});

test('kart stays within wall and slows when hitting it', () => {
  // muy fuera del muro y apuntando hacia fuera
  const p = tr.sampleAt(100);
  const k = kartAt(100, tr.wall - 0.2, 25);
  k.heading = Math.atan2(p.nx, p.nz); // perpendicular hacia la izquierda (lateral +)
  for (let i = 0; i < 30; i++) stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60);
  assert.ok(Math.abs(k.lateral) <= tr.wall + 0.01, `lateral ${k.lateral}`);
  assert.ok(k.speed < 20, `speed ${k.speed}`);
});

test('drift charges while held and gives mini-boost on release', () => {
  const k = kartAt(50, 0, 22);
  for (let i = 0; i < 20; i++) stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60);
  assert.equal(k.drift.dir, 1);
  assert.ok(k.drift.charge > 0.2);
  k.drift.charge = 1.0;
  stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60);
  assert.equal(k.drift.dir, 0);
  assert.ok(k.boost > 0, 'no boost after drift');
});

test('short drift gives no boost', () => {
  const k = kartAt(50, 0, 22);
  for (let i = 0; i < 10; i++) stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60);
  stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60);
  assert.equal(k.boost <= 0, true);
});

test('boost pad raises speed above top', () => {
  const k = kartAt(tr.boostPads[0].s - 1, 0, STATS.top);
  for (let i = 0; i < 30; i++) stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60);
  assert.ok(k.speed > STATS.top + 1, `speed ${k.speed}`);
});

test('ramp launches kart into the air', () => {
  const k = kartAt(tr.ramps[0].s - 3, 0, 25);
  let maxY = 0;
  for (let i = 0; i < 90; i++) { stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60); maxY = Math.max(maxY, k.y); }
  assert.ok(maxY > 2, `maxY ${maxY}`);
  assert.equal(k.y, 0);
});

test('lap counts only forward crossing', () => {
  const L = 1000;
  const k = { lap: 0, prevS: 990, progress: 990 };
  assert.equal(advanceLap(k, 5, L), 1); assert.equal(k.lap, 1);
  assert.equal(advanceLap(k, 995, L), -1); assert.equal(k.lap, 0);
  assert.equal(advanceLap(k, 500, L), 0);
});

test('standings by finish, then progress, ties by id', () => {
  const race = { karts: [
    { id: 0, finished: false, progress: 100 },
    { id: 1, finished: false, progress: 100 },
    { id: 2, finished: false, progress: 300 },
    { id: 3, finished: true, finishTime: 50, progress: 0 },
  ] };
  assert.deepEqual(standings(race).map((k) => k.id), [3, 2, 0, 1]);
});

test('rollItem gives stronger items to last places', () => {
  const r = rng(7);
  const strong = (pos) => {
    let c = 0;
    for (let i = 0; i < 3000; i++) if (['turbo', 'rayo', 'misil'].includes(rollItem(pos, 8, r))) c++;
    return c;
  };
  assert.ok(strong(7) > strong(0) * 2);
  for (let i = 0; i < 500; i++) assert.notEqual(rollItem(0, 8, r), 'rayo');
  for (let i = 0; i < 50; i++) assert.ok(ITEM_IDS.includes(rollItem(3, 8, r)));
});

test('cup points', () => { assert.deepEqual(CUP_POINTS, [10, 8, 6, 5, 4, 3, 2, 1]); });

for (const id of Object.keys(TRACKS)) {
  test(`AI finishes a 3-lap race on ${id}`, () => {
    const t = tracks[id];
    const racers = Array.from({ length: 8 }, (_, i) => ({ id: i, name: 'k' + i, stats: STATS, skill: 0.92 + i * 0.01, isPlayer: true }));
    const r = rng(3);
    const race = createRace(t, racers, r);
    const controls = new Map();
    const dt = 1 / 60;
    let time = 0;
    while (race.phase !== 'finished' && time < 400) {
      for (const k of race.karts) { k.topMul = rubberBand(k, null); controls.set(k.id, aiControl(k, race, dt, r)); }
      updateRace(race, dt, controls);
      if (race.phase === 'racing' && race.karts.every((k) => k.finished)) break;
      time += dt;
    }
    const done = race.karts.filter((k) => k.finished).length;
    const avgLap = race.karts.filter((k) => k.finished).reduce((a, k) => a + k.finishTime, 0) / Math.max(1, done) / 3;
    assert.ok(done >= 6, `${id}: only ${done} finished in ${time.toFixed(0)}s, laps ${race.karts.map((k) => k.lap)}`);
    assert.ok(avgLap < 80 * Math.max(1, t.length / 1800), `${id}: avg lap ${avgLap.toFixed(1)}s`); // las de la Copa Vértigo son más largas
  });
}

test('remote kart is not moved by physics but still counts laps', () => {
  const racers = [{ id: 0, name: 'a', stats: STATS, isPlayer: true, remote: true }, { id: 1, name: 'b', stats: STATS }];
  const race = createRace(tr, racers);
  race.phase = 'racing';
  const k = race.karts[0];
  const x0 = k.x;
  updateRace(race, 1 / 60, new Map([[0, { steer: 0, throttle: 1, brake: 0, drift: false, item: false }]]));
  assert.equal(k.x, x0);
  // la pose cruza la meta
  const p = tr.sampleAt(3); k.x = p.x; k.z = p.z; const n = tr.nearest(k.x, k.z, -1); k.hint = n.i; k.s = n.s;
  updateRace(race, 1 / 60, new Map());
  assert.equal(k.lap, 0);
});

test('hit immunity prevents double hits', () => {
  const race = createRace(tr, [{ id: 0, name: 'a', stats: STATS }]);
  const k = race.karts[0];
  assert.equal(hitKart(race, k, 'x'), true);
  k.spin = 0; // p. ej. un kart remoto cuya pose aún no refleja el giro
  assert.equal(hitKart(race, k, 'x'), false);
  race.time += 2;
  assert.equal(hitKart(race, k, 'x'), true);
});

test('projectiles and hazards get unique ids', () => {
  const race = createRace(tr, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }, { id: 1, name: 'b', stats: STATS }]);
  race.phase = 'racing';
  const k = race.karts[0];
  for (const it of ['aceite', 'bomba']) {
    k.item = it; k.itemCooldown = 0; k.prevItemBtn = false;
    updateRace(race, 1 / 60, new Map([[0, { steer: 0, throttle: 0, brake: 0, drift: false, item: true }]]));
    updateRace(race, 1 / 60, new Map([[0, { steer: 0, throttle: 0, brake: 0, drift: false, item: false }]]));
  }
  const ids = [...race.projectiles, ...race.hazards].map((o) => o.id);
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, 2);
});

test('coins: pick-up raises top speed slightly and hits drop 3', () => {
  const racers = [{ id: 0, name: 'a', stats: STATS, isPlayer: true }];
  const race = createRace(tr, racers);
  assert.ok(race.coins.length >= 20);
  const k = race.karts[0];
  const c = race.coins[0];
  k.x = c.x; k.z = c.z; race.phase = 'racing';
  updateRace(race, 1 / 60, new Map());
  assert.equal(k.coins, 1); assert.equal(c.active, false);
  const a = kartAt(100, 0, 0), b = kartAt(100, 0, 0); b.coins = 10;
  // ambos siguen la pista (sin chocar en las curvas) a fondo durante 10 s
  const follow = (k) => { const q = tr.sampleAt(k.s + 12), d = Math.atan2(q.x - k.x, q.z - k.z) - k.heading; return ctl({ throttle: 1, steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(d), Math.cos(d)) * 2.4)) }); };
  for (let i = 0; i < 600; i++) { stepKart(a, follow(a), tr, 1 / 60); stepKart(b, follow(b), tr, 1 / 60); }
  assert.ok(b.speed > a.speed * 1.03 && b.speed < a.speed * 1.08, `${a.speed} vs ${b.speed}`);
  b.coins = 5; race.karts[0].coins = 5; hitKart(race, race.karts[0], 'test');
  assert.equal(race.karts[0].coins, 2);
});

test('drift is cancelled on the dirt and needs a new press', () => {
  const k = kartAt(60, 0, 25);
  stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60);
  assert.notEqual(k.drift.dir, 0);
  k.offroad = true;
  stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60);
  assert.equal(k.drift.dir, 0);
  const p = tr.sampleAt(k.s); k.x = p.x; k.z = p.z; k.offroad = false;
  for (let i = 0; i < 5; i++) stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60);
  assert.equal(k.drift.dir, 0, 'holding the button must not restart the drift');
});

test('ramp trick: late press boosts on landing, early press does not', () => {
  const run = (pressAt) => {
    const k = kartAt(tr.ramps[0].s - 20, 0, 26);
    let boosted = false;
    for (let i = 0; i < 240; i++) {
      const press = k.onRamp && k.rampRel >= pressAt;
      stepKart(k, ctl({ throttle: 1, drift: press }), tr, 1 / 60);
      if (k.events.includes('trickBoost')) boosted = true;
      k.events.length = 0;
    }
    return boosted;
  };
  assert.equal(run(0.7), true);
  assert.equal(run(0.0), false);
});

// ---------- objetos nuevos y lanzamiento con dirección ----------
function itemRace(n = 3) {
  const racers = Array.from({ length: n }, (_, i) => ({ id: i, name: 'k' + i, stats: STATS, isPlayer: true }));
  const race = createRace(tr, racers);
  race.phase = 'racing';
  return race;
}
function fire(race, k, it, back) {
  k.item = it; k.itemCooldown = 0; k.prevItemBtn = false;
  const c = new Map([[k.id, ctl(back ? { itemBack: true } : { item: true })]]);
  updateRace(race, 1 / 60, c);
}
function putK(race, k, s, lat = 0) {
  const p = tr.sampleAt(s); k.x = p.x + p.nx * lat; k.z = p.z + p.nz * lat; k.heading = p.heading; k.speed = 0;
  k.hint = tr.nearest(k.x, k.z, -1).i; k.s = s; k.prevS = s; k.progress = s;
}

test('position tables: leader gets weak items, last places get catch-up/attack items', () => {
  const r = rng(7);
  const lead = new Set(), last = new Set();
  for (let i = 0; i < 4000; i++) { lead.add(rollItem(0, 8, r)); last.add(rollItem(7, 8, r)); }
  for (const it of ['rayo', 'cometa', 'misil', 'tinta', 'turbo']) assert.ok(!lead.has(it), `líder no debe recibir ${it}`);
  for (const it of ['cometa', 'rayo', 'tinta', 'turbo', 'misil']) assert.ok(last.has(it), `último debe poder recibir ${it}`);
  assert.ok(!last.has('monedas') && !last.has('escudo'));
  for (let p = 0; p < 8; p++) for (let i = 0; i < 200; i++) assert.ok(ITEM_IDS.includes(rollItem(p, 8, r)));
});

test('oil: X drops it behind, E throws it ahead (lands as a puddle)', () => {
  const race = itemRace(1), k = race.karts[0];
  putK(race, k, 300);
  fire(race, k, 'aceite', true);
  assert.equal(race.hazards.length, 1);
  const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
  assert.ok((race.hazards[0].x - k.x) * fx + (race.hazards[0].z - k.z) * fz < 0, 'detrás');
  fire(race, k, 'aceite', false);
  assert.equal(race.projectiles.length, 1);
  for (let i = 0; i < 120 && race.projectiles.length; i++) updateRace(race, 1 / 60, new Map([[0, ctl()]]));
  assert.equal(race.projectiles.length, 0);
  assert.equal(race.hazards.length, 2);
  const h = race.hazards[1];
  assert.ok((h.x - k.x) * fx + (h.z - k.z) * fz > 8, 'el charco cae por delante');
});

test('bananas: three are thrown one by one, then the second slot comes in; hitting one spins you', () => {
  const race = itemRace(2), k = race.karts[0], o = race.karts[1];
  putK(race, k, 300); putK(race, o, 200, 3);
  k.item = 'platanos'; k.item2 = 'turbo';
  const press = () => { k.itemCooldown = 0; k.prevItemBtn = false; updateRace(race, 1 / 60, new Map([[0, ctl({ itemBack: true })]])); };
  press(); assert.equal(k.item, 'platanos2'); assert.equal(k.item2, 'turbo');
  press(); assert.equal(k.item, 'platano');
  press(); assert.equal(k.item, 'turbo'); assert.equal(k.item2, null);
  assert.equal(race.hazards.length, 3);
  assert.ok(race.hazards.every((h) => h.type === 'platano'));
  // hacia delante sale volando y cae como plátano
  fire(race, k, 'platano', false);
  assert.equal(race.projectiles[0].type, 'platano');
  for (let i = 0; i < 120 && race.projectiles.length; i++) updateRace(race, 1 / 60, new Map([[0, ctl()]]));
  assert.equal(race.hazards.length, 4);
  // otro kart que pisa uno, sale girando
  const h = race.hazards[0];
  o.x = h.x; o.z = h.z; o.hint = tr.nearest(o.x, o.z, -1).i;
  updateRace(race, 1 / 60, new Map([[0, ctl()]]));
  assert.ok(o.spin > 0);
  assert.equal(race.hazards.length, 3);
  // las sobras de los tres plátanos no salen nunca de una caja
  const r = rng(3);
  for (let p = 0; p < 8; p++) for (let i = 0; i < 300; i++) assert.notEqual(rollItem(p, 8, r), 'platanos2');
});

test('bomb: E throws forward, X drops it behind', () => {
  const race = itemRace(1), k = race.karts[0];
  putK(race, k, 300);
  const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
  fire(race, k, 'bomba', false);
  fire(race, k, 'bomba', true);
  const [f, b] = race.projectiles;
  assert.ok(f.vx * fx + f.vz * fz > 0 && b.vx * fx + b.vz * fz < 0);
});

test('missile: E targets the kart ahead, X the kart behind', () => {
  const race = itemRace(3);
  const [a, b, c] = race.karts;
  putK(race, a, 400); putK(race, b, 300); putK(race, c, 200);
  updateRace(race, 1 / 60, new Map());
  fire(race, b, 'misil', false);
  fire(race, b, 'misil', true);
  const [m1, m2] = race.projectiles;
  assert.equal(m1.target, a.id);
  assert.equal(m2.target, c.id);
  assert.equal(m2.dir, -1);
});

test('comet: invincible autopilot boost that knocks others over', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 300, 0); putK(race, b, 500, 5);
  fire(race, a, 'cometa', false);
  assert.ok(a.star > 0);
  assert.equal(hitKart(race, a, 'x'), false);
  // pilota solo: sin tocar nada avanza por la pista y supera la velocidad punta normal
  let maxSpd = 0;
  for (let i = 0; i < 120; i++) { updateRace(race, 1 / 60, new Map([[0, ctl()], [1, ctl()]])); maxSpd = Math.max(maxSpd, a.speed); }
  assert.ok(maxSpd > STATS.top * 1.05, `vel ${maxSpd}`);
  assert.ok(Math.abs(a.lateral) < tr.half, 'sigue en la pista');
  b.x = a.x + 0.5; b.z = a.z; b.y = 0; a.y = 0; b.lastHit = -99;
  updateRace(race, 1 / 60, new Map([[0, ctl()], [1, ctl()]]));
  assert.ok(b.spin > 0, 'arrollado');
});

test('ink hits only the karts ahead; coin bag adds 3 capped at 10', () => {
  const race = itemRace(3);
  const [a, b, c] = race.karts;
  putK(race, a, 400); putK(race, b, 300); putK(race, c, 200);
  updateRace(race, 1 / 60, new Map());
  fire(race, c, 'tinta', false);
  assert.ok(a.ink > 0 && b.ink > 0 && !(c.ink > 0));
  c.coins = 19; fire(race, c, 'monedas', false);
  assert.equal(c.coins, 20);
  b.coins = 2; fire(race, b, 'monedas', false);
  assert.equal(b.coins, 5);
});

test('AI drops bomb behind when someone is close behind and nobody ahead', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 400); putK(race, b, 392);
  a.item = 'bomba'; a.aiItemHold = 0; a.skill = 1;
  const c = aiControl(a, race, 1 / 60, rng(3));
  assert.ok(c.itemBack && !c.item);
});

// ---------- fin de carrera, bomba al tocarla, rebufo y derrape en choques ----------
test('race ends when only bots are left, with ordered estimated times', () => {
  const racers = [0, 1, 2, 3].map((i) => ({ id: i, name: 'k' + i, stats: STATS, isPlayer: i === 0 }));
  const race = createRace(tr, racers);
  race.phase = 'racing'; race.raceTime = 100;
  const [h, a, b, c] = race.karts;
  const L = tr.length;
  h.finished = true; h.finishTime = 100;
  putK(race, a, L - 60); a.lap = 2; putK(race, b, 200); b.lap = 2 - 1; putK(race, c, 700); c.lap = 1;
  for (const k of [a, b, c]) k.startProgress = -10;
  updateRace(race, 1 / 60, new Map());
  assert.equal(race.phase, 'ending');
  for (let i = 0; i < 60 * 4 && race.phase !== 'finished'; i++) updateRace(race, 1 / 60, new Map());
  assert.equal(race.phase, 'finished');
  assert.ok(a.estimated && b.estimated && c.estimated && !h.estimated);
  const order = standings(race).map((k) => k.id);
  assert.deepEqual(order, [0, 1, 3, 2]);
  assert.ok(a.finishTime < c.finishTime && c.finishTime < b.finishTime);
  assert.ok(a.finishTime > 100);
});

test('a bomb explodes on whoever touches it before the fuse', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 300); putK(race, b, 500);
  fire(race, a, 'bomba', true);
  const bomb = race.projectiles[0];
  for (let i = 0; i < 40; i++) updateRace(race, 1 / 60, new Map());
  b.x = bomb.x; b.z = bomb.z; b.lastHit = -99;
  updateRace(race, 1 / 60, new Map());
  assert.equal(race.projectiles.length, 0, 'ha explotado antes de tiempo');
  assert.ok(b.spin > 0);
});

test('slipstream: staying right behind another kart charges a mini-turbo', () => {
  const a = kartAt(300, 0, 26), b = kartAt(308, 0, 26);
  a.stats = { ...STATS }; let fired = false;
  for (let i = 0; i < 60 * (DRAFT_TIME + 0.3) && !fired; i++) fired = updateDraft(a, [a, b], 1 / 60);
  assert.ok(fired && a.boost > 0);
  const c = kartAt(300, 0, 26), d = kartAt(308, 6, 26); // al lado, no detrás
  for (let i = 0; i < 120; i++) assert.equal(updateDraft(c, [c, d], 1 / 60), false);
});

test('bumping another kart does not cancel a drift', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 300, 0); putK(race, b, 300.8, 1);
  a.speed = 9; a.drift.dir = 1; a.drift.charge = 0.5; a.prevDriftBtn = true;
  b.speed = 2;
  for (let i = 0; i < 10; i++) updateRace(race, 1 / 60, new Map([[0, ctl({ drift: true, throttle: 1, steer: 1 })], [1, ctl()]]));
  assert.equal(a.drift.dir, 1, 'sigue derrapando');
});

// ---------------- tienda ----------------
import { priceOf, fixBuild, randomOwnedBuild, raceReward, allPrices, STARTER, MAX_AWARD } from '../js/shop.js';
import { readFileSync } from 'node:fs';

test('tienda: piezas de serie gratis, el resto con precio', () => {
  assert.equal(priceOf('c:0'), 0);
  assert.ok(priceOf('c:11') > 0);
  for (const [k, p] of allPrices()) { assert.ok(!STARTER.has(k)); assert.ok(p > 0); }
});

test('tienda: fixBuild cambia solo las piezas que no tienes', () => {
  const owns = (k) => STARTER.has(k);
  assert.deepEqual(fixBuild({ c: 11, k: 1, w: 3, p: 2 }, owns), { c: 0, k: 1, w: 0, p: 2 });
  for (let i = 0; i < 50; i++) { const b = randomOwnedBuild(owns); for (const t of ['c', 'k', 'w', 'p']) assert.ok(owns(`${t}:${b[t]}`)); }
});

test('tienda: recompensas ordenadas por puesto y con tope', () => {
  const a = raceReward({ place: 0 }).total, b = raceReward({ place: 7 }).total;
  assert.ok(a > b && b > 0);
  assert.ok(raceReward({ place: 0, coins: 10, diff: 2, online: true, cupPlace: 0 }).total <= MAX_AWARD);
  assert.ok(raceReward({ place: 0, diff: 2 }).total > raceReward({ place: 0, diff: 0 }).total);
});

test('tienda: los precios del SQL coinciden con js/shop.js', () => {
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  const got = new Map([...sql.matchAll(/\('([ckwp]:\d+)', (\d+)\)/g)].map((m) => [m[1], +m[2]]));
  assert.deepEqual(got, new Map(allPrices()));
  assert.match(sql, /p_amount > 600/); assert.equal(MAX_AWARD, 600);
});

test('turbo de salida: a tiempo da turbo, demasiado pronto ahoga', async () => {
  const { makeKart, startCheck, applyStart } = await import('../js/physics.js');
  const k1 = makeKart(0, 0, 0, 0); startCheck(k1, 1, 1.2); assert.equal(applyStart(k1), 'startBoost'); assert.ok(k1.boost > 0);
  const k2 = makeKart(0, 0, 0, 0); startCheck(k2, 1, 2.9); assert.equal(applyStart(k2), 'startFail'); assert.ok(k2.spin > 0);
  const k3 = makeKart(0, 0, 0, 0); assert.equal(applyStart(k3), null);
});

// ---------------- misiones ----------------
import { dailyMissions, MissionTracker } from '../js/missions.js';
test('misiones: 3 distintas al día, deterministas y con progreso', () => {
  const a = dailyMissions('2026-12-03'), b = dailyMissions('2026-12-03');
  assert.equal(a.length, 3); assert.deepEqual(a, b);
  assert.equal(new Set(a.map((m) => m.id)).size, 3);
  assert.ok(a.every((m) => m.reward <= 250 && /^2026-12-03:[0-2]$/.test(m.key)));
  let saved = null;
  const tr = new MissionTracker({ get: () => saved, set: (v) => { saved = v; } }, () => '2026-12-03');
  const m0 = tr.missions()[0];
  const done = tr.track(m0.ev, m0.target);
  assert.ok(done.some((m) => m.key === m0.key));
  assert.ok(tr.missions()[0].done);
  assert.equal(tr.track(m0.ev, 5).length, 0); // ya completada: no se repite
  const tr2 = new MissionTracker({ get: () => saved, set: () => {} }, () => '2026-12-04');
  assert.ok(tr2.missions().every((m) => m.prog === 0)); // día nuevo
});

test('contrarreloj: sin cajas, 3 turbos y graba el fantasma', async () => {
  const { buildTrack, TRACKS } = await import('../js/track.js');
  const { createRace, updateRace } = await import('../js/race.js');
  const tr = buildTrack(TRACKS.playa);
  const race = createRace(tr, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }], Math.random, { timeTrial: true });
  assert.equal(race.boxes.length, 0);
  const k = race.karts[0];
  assert.equal(k.item, 'turbo');
  const ctl = new Map([[0, { steer: 0, throttle: 1, brake: 0, drift: false, item: false, itemBack: false }]]);
  for (let i = 0; i < 60 * 6; i++) updateRace(race, 1 / 60, ctl);
  assert.ok(race.ghostRec.length >= 4 * 15);
  let uses = 0;
  for (let i = 0; i < 5; i++) { ctl.set(0, { ...ctl.get(0), item: true }); for (let j = 0; j < 3; j++) updateRace(race, 1 / 60, ctl); ctl.set(0, { ...ctl.get(0), item: false }); for (let j = 0; j < 40; j++) updateRace(race, 1 / 60, ctl); if (!k.item) break; uses++; }
  assert.equal(k.item, null); assert.equal(uses, 2);
});

test('hidden shortcuts can be driven end to end and save distance', async () => {
  const { wrapAngle, mod } = await import('../js/track.js');
  for (const [id, t] of Object.entries(tracks)) {
    assert.ok(t.shortcuts.length >= 1, `${id} has a shortcut`);
    for (const sc of t.shortcuts) {
      // los caminos alternativos (Copa Vértigo) no tienen por qué ser más cortos: son otra opción
      if (!sc.route) assert.ok(sc.len < sc.sTo - sc.sFrom - 30, `${id}: shortcut saves distance`);
      const lat = sc.side * (t.half - sc.w / 2);
      const path = [];
      for (let s = sc.sFrom - 40; s < sc.sFrom; s += 4) { const p = t.sampleAt(s); path.push([p.x + p.nx * lat, p.z + p.nz * lat]); }
      path.push(...sc.pts);
      for (let s = sc.sTo + 4; s < sc.sTo + 40; s += 4) { const p = t.sampleAt(s); path.push([p.x + p.nx * lat, p.z + p.nz * lat]); }
      const p0 = t.sampleAt(sc.sFrom - 40);
      const k = makeKart(0, STATS, path[0][0], path[0][1], p0.heading);
      k.speed = 20; k.hint = t.nearest(k.x, k.z, -1).i;
      let wp = 1, prevS = sc.sFrom - 40, events = [], backJump = 0;
      for (let i = 0; i < 60 * 25 && wp < path.length; i++) {
        while (wp < path.length - 1 && Math.hypot(path[wp][0] - k.x, path[wp][1] - k.z) < 6) wp++;
        const diff = wrapAngle(Math.atan2(path[wp][0] - k.x, path[wp][1] - k.z) - k.heading);
        stepKart(k, ctl({ throttle: 1, steer: Math.max(-1, Math.min(1, -diff * 2.4)) }), t, 1 / 60);
        events.push(...k.events.splice(0));
        const ds = mod(k.s - prevS + t.length / 2, t.length) - t.length / 2;
        if (ds < -3) { backJump++; if (process.env.DBG) console.log(id, i, prevS.toFixed(1), k.s.toFixed(1), k.dirt, k.lateral.toFixed(1), wp, path.length); }
        prevS = k.s;
        if (wp === path.length - 1 && Math.hypot(path[wp][0] - k.x, path[wp][1] - k.z) < 6) break;
      }
      assert.ok(events.includes(sc.route ? 'route' : 'shortcut'), `${id}: shortcut event`);
      assert.ok(!events.includes('fall'), `${id}: no se cae del camino`);
      assert.equal(backJump, 0, `${id}: progress never jumps back`);
      const end = path[path.length - 1];
      assert.ok(Math.hypot(end[0] - k.x, end[1] - k.z) < 8, `${id}: reached the end (${k.x.toFixed(0)},${k.z.toFixed(0)})`);
    }
  }
});

test('driving the normal road past a shortcut never counts it', async () => {
  const { wrapAngle } = await import('../js/track.js');
  for (const [id, t] of Object.entries(tracks)) for (const sc of t.shortcuts) {
    const lat = sc.side * (t.half - 2.5);
    const p0 = t.sampleAt(sc.sFrom - 30);
    const k = makeKart(0, STATS, p0.x + p0.nx * lat, p0.z + p0.nz * lat, p0.heading);
    k.speed = 20; k.hint = t.nearest(k.x, k.z, -1).i;
    const ev = [];
    for (let i = 0; i < 60 * 12; i++) {
      const a = t.sampleAt(k.s + 10);
      const diff = wrapAngle(Math.atan2(a.x + a.nx * lat - k.x, a.z + a.nz * lat - k.z) - k.heading);
      stepKart(k, ctl({ throttle: 0.8, steer: Math.max(-1, Math.min(1, -diff * 2.4)) }), t, 1 / 60);
      ev.push(...k.events.splice(0));
    }
    assert.ok(!ev.includes('shortcut'), `${id}: no shortcut event on the road`);
    assert.ok(!k.dirt, `${id}: back on the road`);
  }
});

test('ice ball freezes the kart ahead', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 300); putK(race, b, 318);
  fire(race, a, 'hielo');
  let hit = null;
  for (let i = 0; i < 90 && !hit; i++) { updateRace(race, 1 / 60, new Map()); hit = race.events.find((e) => e.type === 'hit'); race.events.length = 0; }
  assert.ok(hit && hit.kart === b.id && hit.cause === 'hielo');
  assert.ok(b.frozen > 0 && b.spin > 0);
});

test('ghost steals the item of a kart ahead and cannot be hit', () => {
  const race = itemRace(3);
  const [a, b, c] = race.karts;
  putK(race, a, 300); putK(race, b, 340); putK(race, c, 380);
  b.item = 'misil';
  fire(race, a, 'fantasma');
  assert.equal(a.item, 'misil'); assert.equal(b.item, null);
  assert.ok(a.ghost > 0);
  assert.equal(hitKart(race, a, 'misil', 2), false);
});

test('magnet pulls you to the kart ahead and steals coins', () => {
  const race = itemRace(2);
  const [a, b] = race.karts;
  putK(race, a, 300); putK(race, b, 303);
  b.coins = 5; a.coins = 0;
  fire(race, a, 'iman');
  for (let i = 0; i < 10; i++) updateRace(race, 1 / 60, new Map());
  assert.equal(a.coins, 2); assert.equal(b.coins, 3); assert.ok(!(a.magnet > 0));
});

test('obstacles move deterministically and knock karts', async () => {
  const { obstacleState } = await import('../js/obstacles.js');
  for (const id of ['mina', 'castillo', 'espacio']) {
    const t = tracks[id];
    assert.ok(t.obstacles.length > 0);
    for (const o of t.obstacles) {
      assert.deepEqual(obstacleState(o, 12.3), obstacleState(o, 12.3));
      let danger = 0, safe = 0;
      for (let x = 0; x < 10; x += 0.05) obstacleState(o, x).danger ? danger++ : safe++;
      if (o.type !== 'roca') assert.ok(danger > 0 && safe > 0, `${id} ${o.type} alternates`);
    }
  }
  // un pistón cae encima de un kart parado
  const t = tracks.espacio, o = t.obstacles[0];
  const race = createRace(t, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }]);
  race.phase = 'racing';
  const k = race.karts[0];
  const p = o.p; k.x = p.x + p.nx * o.lat; k.z = p.z + p.nz * o.lat; k.heading = p.heading; k.hint = t.nearest(k.x, k.z, -1).i;
  let hit = null;
  for (let i = 0; i < 60 * 4 && !hit; i++) {
    k.x = p.x + p.nx * o.lat; k.z = p.z + p.nz * o.lat; k.speed = 0;
    updateRace(race, 1 / 60, new Map());
    hit = race.events.find((e) => e.type === 'hit'); race.events.length = 0;
  }
  assert.ok(hit && hit.cause === 'piston');
});

test('a stalled player cannot block the race: 30 s after the first human finishes it ends', async () => {
  const { FINISH_GRACE } = await import('../js/race.js');
  const racers = [{ id: 0, name: 'a', stats: STATS, isPlayer: true }, { id: 1, name: 'b', stats: STATS, isPlayer: true }];
  const race = createRace(tr, racers);
  race.phase = 'racing'; race.countdown = 0;
  const [a, b] = race.karts;
  a.finished = true; a.finishTime = 60; race.raceTime = 60;
  const c = new Map([[1, { steer: 0, throttle: 0, brake: 0, drift: false, item: false, itemBack: false }]]);
  let t = 0;
  while (race.phase !== 'finished' && t < FINISH_GRACE + 5) { updateRace(race, 1 / 60, c); t += 1 / 60; }
  assert.equal(race.phase, 'finished');
  assert.ok(t > FINISH_GRACE - 0.5 && t < FINISH_GRACE + 1, `ended after ${t.toFixed(1)} s`);
  assert.ok(b.finished && b.estimated && b.finishTime > a.finishTime);
});

test('drift charge: fast steering into the drift, slower straight, slower counter-steering; purple level', async () => {
  const { DRIFT_LV1, DRIFT_LV2, DRIFT_LV3 } = await import('../js/physics.js');
  const charge = (steerAfter) => {
    const k = kartAt(100, 0, 22);
    stepKart(k, ctl({ throttle: 1, steer: 1, drift: true }), tr, 1 / 60); // empieza el derrape a la derecha/izquierda
    const p = tr.sampleAt(100); // se recoloca en el centro de la pista en cada paso para no tocar los muros
    for (let i = 0; i < 60; i++) { k.x = p.x; k.z = p.z; k.heading = p.heading; k.speed = 22; stepKart(k, ctl({ throttle: 1, steer: steerAfter, drift: true }), tr, 1 / 60); }
    return k.drift.dir ? k.drift.charge : -1;
  };
  const into = charge(1), straight = charge(0), counter = charge(-1);
  assert.ok(into > 1.25 && straight > 0.4 && straight < 0.6 && counter > 0.25 && counter < 0.45 && counter < straight, `${into} ${straight} ${counter}`);
  assert.ok(DRIFT_LV1 < DRIFT_LV2 && DRIFT_LV2 < DRIFT_LV3 && DRIFT_LV3 / 1.4 > 2.5, 'el morado cuesta más');
});

// ---------- objetos nuevos, segunda ranura y modos ----------
import { ARENAS } from '../js/track.js';
import { ELIM_EVERY, BATTLE_TIME, BALLOONS, CLOUD_TIME } from '../js/race.js';
const racersN = (n, human = -1) => Array.from({ length: n }, (_, i) => ({ id: i, name: 'k' + i, stats: STATS, skill: 0.9 + i * 0.01, isPlayer: i === human }));
const NOC = { steer: 0, throttle: 0, brake: 0, drift: false, item: false, itemBack: false };
function go(race) { race.phase = 'racing'; race.countdown = 0; }

test('second item slot: a box while holding an item fills slot 2, which moves up after using slot 1', () => {
  const race = createRace(tr, racersN(2), rng(4)); go(race);
  const k = race.karts[0]; k.item = 'turbo';
  const b = race.boxes[0]; k.x = b.x; k.z = b.z; k.y = 0;
  for (let i = 0; i < 90; i++) updateRace(race, 1 / 60, new Map([[0, NOC], [1, NOC]]));
  assert.ok(k.item2 && ITEM_IDS.includes(k.item2), 'slot 2 filled');
  const second = k.item2;
  updateRace(race, 1 / 60, new Map([[0, { ...NOC, item: true }], [1, NOC]]));
  assert.equal(k.item, second); assert.equal(k.item2, null);
});

test('missile with a target flies past other karts and reaches it from far away', () => {
  const race = createRace(tr, racersN(5), rng(5)); go(race);
  const [shooter, ...rest] = race.karts;
  putK(race, shooter, 100); rest.forEach((k, i) => putK(race, k, 140 + i * 30, 0)); // la víctima es la última (220 m)
  const victim = rest[rest.length - 1];
  for (const k of race.karts) k.progress = k.s;
  race.projectiles.push({ id: 99, type: 'misil', x: shooter.x, z: shooter.z, y: 0.8, heading: shooter.heading, speed: 44, owner: 0, target: victim.id, t: 0, life: 11, hint: shooter.hint, dir: 1 });
  let hit = null;
  for (let i = 0; i < 60 * 11 && !hit; i++) { updateRace(race, 1 / 60, new Map()); hit = race.karts.find((k) => k.spin > 0); }
  assert.equal(hit, victim);
});

test('boomerang hits a kart on the way out and comes back', () => {
  const race = createRace(tr, racersN(2), rng(6)); go(race);
  const [a, b] = race.karts; putK(race, a, 200); putK(race, b, 218);
  a.item = 'boomerang';
  updateRace(race, 1 / 60, new Map([[0, { ...NOC, item: true }], [1, NOC]]));
  assert.equal(race.projectiles[0]?.type, 'boomerang');
  let t = 0, hitB = false;
  while (race.projectiles.length && t < 5) { updateRace(race, 1 / 60, new Map([[0, NOC], [1, NOC]])); t += 1 / 60; hitB ||= b.spin > 0; }
  assert.ok(hitB, 'hit b'); assert.ok(t < 4, 'came back or expired in time');
  assert.equal(a.spin > 0, false, 'never hits its owner');
});

test('boomerang reaches a kart driving ahead at the same speed', () => {
  for (const gap of [12, 25]) {
    const race = createRace(tr, racersN(2), rng(6)); go(race);
    const [a, b] = race.karts; putK(race, a, 200); putK(race, b, 200 + gap, 0.5);
    a.speed = b.speed = 26;
    // los dos van rectos por la pista (la IA conduce) y a tira el boomerang hacia delante
    const step = (useA) => {
      const c = new Map([[0, { ...aiControl(a, race, 1 / 60), item: useA, itemBack: false }], [1, { ...aiControl(b, race, 1 / 60), item: false, itemBack: false }]]);
      updateRace(race, 1 / 60, c);
    };
    a.item = 'boomerang'; a.itemCooldown = 0; a.prevItemBtn = false;
    step(true);
    assert.equal(race.projectiles[0]?.type, 'boomerang');
    let hit = false;
    for (let t = 0; race.projectiles.length && t < 5; t += 1 / 60) { step(false); hit ||= b.spin > 0; }
    assert.ok(hit, `no alcanza a un kart a ${gap} m`);
  }
});

test('boomerang: caught once it can be thrown one more time, but not a third', () => {
  const race = createRace(tr, racersN(2), rng(6)); go(race);
  const [a, b] = race.karts; putK(race, a, 200); putK(race, b, 400);
  const throwAndWait = () => {
    a.itemCooldown = 0; a.prevItemBtn = false;
    updateRace(race, 1 / 60, new Map([[0, { ...NOC, item: true }], [1, NOC]]));
    assert.equal(race.projectiles[0]?.type, 'boomerang');
    for (let t = 0; race.projectiles.length && t < 5; t += 1 / 60) updateRace(race, 1 / 60, new Map([[0, NOC], [1, NOC]]));
  };
  a.item = 'boomerang';
  throwAndWait();
  assert.equal(a.item, 'boomerang2', 'lo recoges al volver');
  throwAndWait();
  assert.equal(a.item, null, 'el segundo tiro ya no vuelve a la mano');
  assert.ok(!PICKABLE_ITEMS.includes('boomerang2'));
});

test('storm cloud passes on contact and strikes whoever holds it at the end', () => {
  const race = createRace(tr, racersN(2), rng(7)); go(race);
  const [a, b] = race.karts; putK(race, a, 200, 3); putK(race, b, 260, -3);
  a.item = 'nube';
  updateRace(race, 1 / 60, new Map([[0, { ...NOC, item: true }], [1, NOC]]));
  assert.ok(a.cloud > CLOUD_TIME - 0.2);
  for (let i = 0; i < 60; i++) updateRace(race, 1 / 60, new Map());
  putK(race, b, 200, 3.5); b.x = a.x + 1; b.z = a.z; // choque
  updateRace(race, 1 / 60, new Map());
  assert.ok(b.cloud > 0 && !(a.cloud > 0), 'passed to b');
  putK(race, b, 300); // lejos para que no la devuelva
  for (let i = 0; i < 60 * CLOUD_TIME && !(b.shrink > 0); i++) updateRace(race, 1 / 60, new Map());
  assert.ok(b.shrink > 0 && b.spin > 0 && !(a.shrink > 0));
});

test('magnet pulls in nearby coins', () => {
  const race = createRace(tr, racersN(1), rng(8)); go(race);
  const k = race.karts[0], c = race.coins[0];
  k.x = c.x + 9; k.z = c.z; k.y = 0;
  updateRace(race, 1 / 60, new Map());
  assert.equal(c.active, true);
  k.magnet = 2; k.x = c.x + 9; k.z = c.z;
  updateRace(race, 1 / 60, new Map());
  assert.equal(c.active, false);
});

test('custom race options: allowed items, coin limit, laps and speed', () => {
  const r1 = createRace(tr, racersN(2), rng(9), { items: ['boomerang', 'nube'], maxCoins: 0, laps: 5, speed: 1.3 });
  assert.equal(r1.coins.length, 0); assert.equal(r1.laps, 5);
  assert.ok(Math.abs(r1.karts[0].stats.top - STATS.top * 1.3) < 1e-9);
  for (let i = 0; i < 40; i++) assert.ok(['boomerang', 'nube'].includes(rollItem(i % 8, 8, Math.random, r1.items)));
  const r2 = createRace(tr, racersN(2), rng(9), { items: [] });
  assert.equal(r2.boxes.length, 0);
});

test('survival: the last kart is eliminated every interval until one is left', () => {
  const race = createRace(tr, racersN(6), rng(10), { mode: 'survival' });
  const c = new Map(); let t = 0, elim = 0;
  while (race.phase !== 'finished' && t < ELIM_EVERY * 8) {
    for (const k of race.karts) { k.topMul = rubberBand(k, null); c.set(k.id, aiControl(k, race, 1 / 60, Math.random)); }
    updateRace(race, 1 / 60, c); t += 1 / 60;
    elim += race.events.filter((e) => e.type === 'eliminated').length; race.events.length = 0;
  }
  assert.equal(race.phase, 'finished');
  assert.equal(elim, 5);
  const order = standings(race);
  assert.ok(!order[0].out && order.slice(1).every((k) => k.out));
  for (let i = 2; i < order.length; i++) assert.ok(order[i - 1].outAt >= order[i].outAt, 'later elimination ranks higher');
});

test('survival ends at once when the only human is eliminated', () => {
  const race = createRace(tr, racersN(4, 0), rng(11), { mode: 'survival', elimEvery: 2 });
  go(race); race.karts.forEach((k) => putK(race, k, k.id === 0 ? 20 : 120 + k.id * 10)); // el humano va el último
  for (let i = 0; i < 60 * 2.2; i++) updateRace(race, 1 / 60, new Map());
  assert.ok(race.karts[0].out); assert.ok(race.phase === 'ending' || race.phase === 'finished');
});

test('battle: AI karts pop balloons in an arena and the match ends with a winner', () => {
  const arena = buildTrack(ARENAS.coliseo);
  const race = createRace(arena, racersN(6), rng(12), { mode: 'battle' });
  assert.equal(race.coins.length, 0);
  assert.ok(race.karts.every((k) => k.balloons === BALLOONS));
  assert.ok(race.karts.some((k) => k.aiDir === -1));
  const c = new Map(); let t = 0;
  while (race.phase !== 'finished' && t < BATTLE_TIME + 10) {
    for (const k of race.karts) c.set(k.id, aiControl(k, race, 1 / 60, Math.random));
    updateRace(race, 1 / 60, c); t += 1 / 60;
  }
  assert.equal(race.phase, 'finished');
  const order = standings(race);
  const popped = race.karts.reduce((a, k) => a + BALLOONS - k.balloons, 0);
  assert.ok(popped >= 4, `balloons popped ${popped}`);
  assert.ok(!order[0].out && order[0].balloons >= order[1].balloons);
});

test('competitive mode: same item table for every position, nothing that punishes the leader', async () => {
  const { FAIR_TABLE } = await import('../js/race.js');
  const r = rng(11), seen = [new Set(), new Set()];
  for (let i = 0; i < 3000; i++) { seen[0].add(rollItem(0, 8, r, null, false, true)); seen[1].add(rollItem(7, 8, r, null, false, true)); }
  for (const s of seen) {
    for (const it of ['cometa', 'rayo', 'tinta', 'iman']) assert.ok(!s.has(it), it);
    for (const it of Object.keys(FAIR_TABLE)) assert.ok(s.has(it), it);
  }
  const race = createRace(tr, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }], Math.random, { fair: true });
  assert.equal(race.fair, true);
});

test('stats: tally counts by name and top returns the most frequent', async () => {
  const { Achievements } = await import('../js/achievements.js');
  const mem = new Map(); const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const a = new Achievements(store);
  assert.equal(a.top('victims'), null);
  a.tally('victims', 'Ana'); a.tally('victims', 'Leo'); a.tally('victims', 'Ana');
  assert.deepEqual(a.top('victims'), ['Ana', 2]);
  const b = new Achievements(store); // se guarda
  assert.deepEqual(b.top('victims'), ['Ana', 2]);
  b.bump('hits'); assert.equal(b.stats.hits, 1);
});

test('double boxes: a few per track, on the outside of a nearby curve; they fill both item slots', async () => {
  const { doubleBoxRows, DOUBLE_BOX_MAX } = await import('../js/race.js');
  let total = 0;
  for (const [id, t] of Object.entries(tracks)) {
    const race = createRace(t, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }]);
    const dbl = race.boxes.filter((b) => b.double);
    assert.ok(dbl.length <= DOUBLE_BOX_MAX, id);
    total += dbl.length;
    for (const [s] of doubleBoxRows(t)) {
      // el interior de la curva queda hacia donde se va la cuerda alrededor del punto donde más gira
      let at = 0, cm = 0;
      for (let ds = -15; ds <= 10; ds += t.step) { const v = Math.abs(t.sampleAt(s + ds).curv); if (v > cm) { cm = v; at = ds; } }
      const p = t.sampleAt(s), c = t.sampleAt(s + at), a = t.sampleAt(s + at - 10), b = t.sampleAt(s + at + 25);
      const inside = Math.sign(((a.x + b.x) / 2 - c.x) * p.nx + ((a.z + b.z) / 2 - c.z) * p.nz);
      const box = dbl.find((d) => Math.hypot(d.x - p.x, d.z - p.z) < t.width);
      assert.ok(box, `${id}: falta la caja doble en ${s.toFixed(0)}`);
      assert.equal(Math.sign((box.x - p.x) * p.nx + (box.z - p.z) * p.nz), -inside, `${id}: la caja doble debe ir por fuera`);
    }
  }
  assert.ok(total >= 8, `pocas cajas dobles: ${total}`);
  // coger una doble llena las dos ranuras
  const nt = tracks.neon, race = createRace(nt, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }]), k = race.karts[0];
  race.phase = 'racing';
  const b = race.boxes.find((x) => x.double);
  k.x = b.x; k.z = b.z; k.hint = nt.nearest(k.x, k.z, -1).i;
  updateRace(race, 1 / 60, new Map([[0, ctl()]]));
  for (let i = 0; i < 120; i++) updateRace(race, 1 / 60, new Map([[0, ctl()]]));
  assert.ok(k.item && k.item2, 'dos objetos');
});

test('coins: awards that come together (achievement + race) are merged and sent 30 s apart, none is lost', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { account, AWARD_GAP_MS } = await import('../js/account.js');
  let server = 100, last = -Infinity; const calls = [];
  account.user = { name: 'x' };
  account.api = async (path, body) => {
    if (Date.now() - last < 30000) throw new Error('El servidor solo acepta un premio cada 30 s.');
    last = Date.now(); calls.push(body.p_amount); server += body.p_amount;
    return { name: 'x', coins: server, owned: [] };
  };
  const p1 = account.award(50);   // logro
  const p2 = account.award(120);  // premio de la carrera, justo después
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.deepEqual(calls, [50]);
  t.mock.timers.tick(AWARD_GAP_MS);
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(await p2, 270);
  assert.deepEqual(calls, [50, 120]);
  account.user = null;
});

test('survival: item position only counts the karts still in, so the last alive gets catch-up items', () => {
  const race = createRace(tr, racersN(8, 0), rng(4), { mode: 'survival' }); go(race);
  const ks = race.karts;
  // quedan 2: el 0 delante y el 1 detrás; los demás, eliminados
  ks.forEach((k, i) => { putK(race, k, 400 - i * 20); if (i > 1) { k.out = true; k.outAt = 10; } });
  const back = ks[1], got = new Set();
  for (let i = 0; i < 300; i++) {
    back.item = back.item2 = null; back.roulette = back.roulette2 = 0;
    const b = race.boxes[0]; b.active = true; back.x = b.x; back.z = b.z; back.hint = tr.nearest(back.x, back.z, -1).i;
    updateRace(race, 1 / 60, new Map());
    if (back.pendingItem) got.add(back.pendingItem);
  }
  assert.ok(got.has('cometa') || got.has('rayo'), [...got].join(','));
  assert.ok(!got.has('monedas') && !got.has('escudo'), [...got].join(','));
});

test('achievements: merging with the account keeps the max of everything and reports what is missing upstream', async () => {
  const { Achievements } = await import('../js/achievements.js');
  const mem = new Map(); const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const a = new Achievements(store);
  const unlocked = []; a.onUnlock((x) => unlocked.push(x.id));
  a.stats = { wins: 2, hits: 10, victims: { Ana: 3 } }; a.done = { win1: 500 };
  const more = a.merge({ stats: { wins: 5, races: 20, victims: { Ana: 1, Leo: 4 } }, done: { win1: 900, cup: 100 } });
  assert.equal(more, true, 'hits y Ana=3 solo están aquí');
  assert.deepEqual(a.stats, { wins: 5, hits: 10, races: 20, victims: { Ana: 3, Leo: 4 } });
  assert.deepEqual(a.done, { win1: 500, cup: 100 });
  assert.deepEqual(unlocked, [], 'mezclar no vuelve a cobrar logros');
  a.bump('wins'); // el logro de 1 victoria ya está: no se repite
  assert.ok(!unlocked.includes('win1'));
  assert.equal(a.merge(a.export()), false);
  assert.equal(a.merge(null), false);
});

// ---------- explanada abierta y reglas de la batalla ----------
test('open arena: no inner wall, lateral is distance to the centre minus the radius, rocks push karts out', async () => {
  const { OPEN_ARENAS, pushOutSolids } = await import('../js/track.js');
  const t = buildTrack(OPEN_ARENAS.explanada);
  assert.ok(t.open && t.solids.length > 5);
  for (const [x, z] of [[0, 0], [3, -2], [-20, 35], [40, 40]]) {
    const n = t.nearest(x, z, 5);
    assert.ok(Math.abs(n.lateral - (Math.hypot(x, z) - t.radius)) < 0.05, `${x},${z}`);
    assert.ok(Math.abs(n.lateral) < n.p.hw, 'todo el interior es pista');
  }
  // un kart que cruza el centro no se para ni se sale
  const k = makeKart(0, STATS, 0, -15, 0); k.speed = 25;
  for (let i = 0; i < 90; i++) stepKart(k, ctl({ throttle: 1 }), t, 1 / 60);
  assert.ok(k.z > 15 && Math.abs(k.x) < 0.5 && !k.offroad, `${k.x.toFixed(2)},${k.z.toFixed(2)}`);
  // roca
  const o = t.solids[0], p = { x: o.x + 0.5, z: o.z };
  assert.ok(pushOutSolids(t, p, 1.1));
  assert.ok(Math.hypot(p.x - o.x, p.z - o.z) >= o.r + 1.1 - 1e-9);
  // el kart choca con la roca y no la atraviesa
  const k2 = makeKart(0, STATS, o.x, o.z - 12, 0); k2.speed = 25;
  for (let i = 0; i < 90; i++) { stepKart(k2, ctl({ throttle: 1 }), t, 1 / 60); assert.ok(Math.hypot(k2.x - o.x, k2.z - o.z) > o.r + 0.9); }
  // monedas de la explanada lejos de rocas
  for (const c of t.coins) assert.ok(t.solids.every((s) => Math.hypot(c.x - s.x, c.z - s.z) > s.r + 2));
});

function arenaRace(rule, n = 4, seed = 3) {
  const t = buildTrack(ARENAS.explanada);
  const race = createRace(t, racersN(n), rng(seed), { mode: 'battle', rule });
  go(race);
  // separados y quietos (lejos unos de otros)
  race.karts.forEach((k, i) => { k.x = -30 + i * 20; k.z = -50; k.speed = 0; });
  return race;
}
const tick = (race, s = 1 / 60) => { for (let i = 0; i < Math.round(s * 60); i++) updateRace(race, 1 / 60, new Map()); };

test('crown: pick it up, score while holding it, drop it when hit, stolen by contact, first to the goal wins', async () => {
  const { CROWN_GOAL, CROWN_SAFE } = await import('../js/race.js');
  const race = arenaRace('corona');
  assert.equal(race.rule, 'corona');
  assert.ok(race.karts.every((k) => !k.balloons));
  assert.ok(!race.items.includes('nube'));
  const [a, b] = race.karts;
  a.x = 0; a.z = 0; tick(race, 0.1);
  assert.ok(a.crown && race.crown.holder === a.id);
  tick(race, 2);
  assert.ok(a.score > 1.8 && a.score < 2.3, `score ${a.score}`);
  hitKart(race, a, 'misil', b.id);
  assert.ok(!a.crown && race.crown.holder === -1);
  // recién caída nadie la coge (ni el que la soltó)
  tick(race, 0.3); assert.ok(!a.crown);
  b.x = race.crown.x; b.z = race.crown.z; b.lastHit = -99; tick(race, 0.7);
  assert.ok(b.crown);
  // choque: no se la roba hasta pasado el margen de seguridad
  tick(race, CROWN_SAFE + 0.1);
  a.spin = 0; a.lastHit = -99; a.x = b.x + 1.2; a.z = b.z; tick(race, 1 / 60);
  assert.ok(a.crown && !b.crown);
  // meta
  a.score = CROWN_GOAL - 0.05; tick(race, 0.2);
  assert.ok(race.phase === 'ending' || race.phase === 'finished');
  assert.equal(standings(race)[0], a);
});

test('coin hunt: arena coins add score, hits drop coins that others can pick up, most coins wins', async () => {
  const { coinDropFor, RULE_TIME, RULE_BOX_LANES } = await import('../js/race.js');
  const race = arenaRace('monedas');
  assert.ok(race.coins.length > 20 && race.maxCoins === 0);
  const [a, b] = race.karts;
  const c = race.coins[0]; a.x = c.x; a.z = c.z; tick(race, 1 / 60);
  assert.equal(a.score, 1); assert.ok(!c.active);
  assert.equal(a.coins, 0, 'no cuenta como monedas de velocidad');
  // menos cajas que en la batalla de globos
  assert.equal(race.boxes.length, race.track.itemRows.length * RULE_BOX_LANES.length);
  // cuantas más llevas, más sueltas
  assert.deepEqual([0, 2, 3, 5, 10, 20, 100].map(coinDropFor), [0, 2, 3, 4, 5, 7, 10]);
  a.score = 10; hitKart(race, a, 'misil', b.id);
  const lost = coinDropFor(10);
  assert.equal(a.score, 10 - lost); assert.equal(race.drops.length, lost);
  for (const d of race.drops) assert.ok(Math.hypot(d.x, d.z) < race.track.outerR);
  // se pueden coger pasado un momento
  b.x = race.drops[0].x; b.z = race.drops[0].z; tick(race, 1);
  assert.ok(b.score >= 1 && race.drops.length < lost);
  race.modeT = 0.01; tick(race, 0.05);
  assert.ok(race.phase === 'ending' || race.phase === 'finished');
  assert.equal(standings(race)[0], a.score > b.score ? a : b);
  assert.equal(RULE_TIME.monedas, 120);
});

test('infection: a patient zero at the start, contact infects, ends when nobody is healthy, survivors rank higher', () => {
  const race = arenaRace('infeccion');
  tick(race, 1 / 60);
  const inf = race.karts.filter((k) => k.infected);
  assert.equal(inf.length, 1);
  const z = inf[0], h = race.karts.find((k) => !k.infected);
  tick(race, 3);
  h.x = z.x + 1.2; h.z = z.z; tick(race, 1 / 60);
  assert.ok(h.infected && z.infections === 1);
  assert.ok(Math.abs(h.infectedAt - race.raceTime) < 0.1);
  // un sano tiene más puntos que uno contagiado a los 3 s
  const healthy = race.karts.find((k) => !k.infected);
  tick(race, 1);
  assert.ok(healthy.score > h.score);
  for (const k of race.karts) if (!k.infected) { k.x = z.x - 1.2; k.z = z.z; tick(race, 1 / 60); k.x = 50; }
  tick(race, 0.1);
  assert.ok(race.phase === 'ending' || race.phase === 'finished');
  // todos infectados: gana quien más puntos tiene (aguantar sano + contagios)
  assert.equal(standings(race)[0].score, Math.max(...race.karts.map((k) => k.score)));
});

test('hot bomb: appears after a moment, passes by contact (no instant pass back), explodes and eliminates, last one wins', async () => {
  const { BOMB_GAP, BOMB_PASS_CD } = await import('../js/race.js');
  const race = arenaRace('bomba', 3);
  tick(race, BOMB_GAP - 0.3);
  assert.ok(race.karts.every((k) => !(k.bomb > 0)));
  tick(race, 0.5);
  const holder = race.karts.find((k) => k.bomb > 0);
  assert.ok(holder);
  assert.ok(Math.abs(race.modeT - holder.bomb) < 1e-9);
  tick(race, BOMB_PASS_CD + 0.1);
  const other = race.karts.find((k) => k !== holder);
  other.x = holder.x + 1.2; other.z = holder.z; tick(race, 1 / 60);
  assert.ok(other.bomb > 0 && !(holder.bomb > 0));
  // pegados: no vuelve enseguida
  tick(race, 0.3); assert.ok(other.bomb > 0);
  other.x = 40; other.z = 0;
  other.bomb = 0.05; tick(race, 0.1);
  assert.ok(other.out);
  // segunda bomba → solo queda uno
  tick(race, BOMB_GAP + 0.2);
  const h2 = race.karts.find((k) => k.bomb > 0); assert.ok(h2);
  h2.bomb = 0.05; tick(race, 0.1);
  assert.ok(race.phase === 'ending' || race.phase === 'finished');
  const win = standings(race)[0];
  assert.ok(!win.out && win !== other && win !== h2);
});

test('open arena: AI plays every rule to the end with a winner and never crosses the wall or a rock', () => {
  const games = [['explanada', 'globos'], ['explanada', 'corona'], ['glaciar', 'monedas'], ['canon', 'infeccion'], ['glaciar', 'bomba'], ['canon', 'corona']];
  for (const [aid, rule] of games) {
    const t = buildTrack(ARENAS[aid]);
    const r = rng(21);
    const race = createRace(t, racersN(8), r, { mode: 'battle', rule });
    const c = new Map(); let n = 0;
    while (race.phase !== 'finished' && n < 60 * 200) {
      for (const k of race.karts) c.set(k.id, aiControl(k, race, 1 / 60, r));
      updateRace(race, 1 / 60, c); n++;
      for (const k of race.karts) {
        assert.ok(Math.hypot(k.x, k.z) < t.outerR + 1, `${rule}: fuera del muro`);
        assert.ok(t.solids.every((o) => Math.hypot(k.x - o.x, k.z - o.z) > o.r), `${rule}: dentro de una roca`);
      }
    }
    assert.equal(race.phase, 'finished', rule);
    const order = standings(race);
    assert.ok(!order[0].out, rule);
    if (rule === 'corona' || rule === 'monedas') assert.ok(order[0].score > 0 && order[0].score >= order[1].score, rule);
    if (rule === 'bomba') assert.equal(race.karts.filter((k) => !k.out).length, 1);
  }
});

test('open arenas: bigger new ones, nothing (boxes, pads, coins, spawns) on top of a rock', async () => {
  const { OPEN_ARENAS, OPEN_ORDER, ARENA_ORDER } = await import('../js/track.js');
  const base = buildTrack(OPEN_ARENAS.explanada).outerR;
  for (const id of OPEN_ORDER) {
    assert.ok(ARENA_ORDER.includes(id));
    const t = buildTrack(OPEN_ARENAS[id]);
    if (id !== 'explanada') assert.ok(t.outerR > base, id);
    for (const rule of ['globos', 'corona']) {
      const race = createRace(t, racersN(8), rng(2), { mode: 'battle', rule });
      for (const b of race.boxes) for (const o of t.solids) assert.ok(Math.hypot(b.x - o.x, b.z - o.z) > o.r + 2.4, `${id}: caja en roca`);
      for (const k of race.karts) for (const o of t.solids) assert.ok(Math.hypot(k.x - o.x, k.z - o.z) > o.r + 2.5, `${id}: salida en roca`);
    }
    for (const b of t.boostPads) { const p = t.sampleAt(b.s); for (const o of t.solids) assert.ok(Math.hypot(p.x + p.nx * b.lat - o.x, p.z + p.nz * b.lat - o.z) > o.r + 3, `${id}: turbo en roca`); }
    for (const c of t.coins) assert.ok(Math.hypot(c.x, c.z) < t.outerR - 3);
  }
});

test('open arena rules: everyone is a bit slower, the chaser keeps its edge, dropped coins vanish sooner', async () => {
  const { ruleTopMul, RULE_SPEED, DROP_LIFE } = await import('../js/race.js');
  const t = buildTrack(ARENAS.explanada);
  const globos = createRace(t, racersN(2), rng(1), { mode: 'battle' });
  const bomba = createRace(t, racersN(2), rng(1), { mode: 'battle', rule: 'bomba' });
  assert.equal(ruleTopMul(globos, globos.karts[0]), 1);
  assert.equal(ruleTopMul(bomba, bomba.karts[0]), RULE_SPEED);
  assert.ok(RULE_SPEED < 1);
  bomba.karts[1].bomb = 5;
  assert.ok(ruleTopMul(bomba, bomba.karts[1]) > ruleTopMul(bomba, bomba.karts[0]));
  assert.ok(DROP_LIFE <= 5);
});

// ---------- Copa Vértigo: alturas, vacío, dron, agua, plataformas ----------
import { RESPAWN_TIME } from '../js/physics.js';
import { fallPenalty, FALL_COINS } from '../js/race.js';
const VDEF = (zones = [], extra = {}) => ({ id: 'vt', name: 'vt', width: 20, theme: 'playa',
  control: [[0, 0, 0], [100, 0, 0], [200, 0, 8], [300, 0, 16], [380, 60, 16], [380, 160, 16], [300, 220, 8], [200, 220, 0], [100, 220, 0], [20, 160, 0], [-20, 80, 0]],
  boostPads: [], ramps: [], itemRows: [0.05], shortcuts: [], zones, ...extra });
function vKart(t, f, lateral = 0, speed = 0) {
  const p = t.sampleAt(f * t.length);
  const k = makeKart(0, STATS, p.x + p.nx * lateral, p.z + p.nz * lateral, p.heading);
  k.speed = speed; k.hint = t.nearest(k.x, k.z, -1).i; k.y = k.gy = p.y; k.safeS = p.s;
  return k;
}
function driveV(t, k, secs, c = {}) {
  const ev = [];
  for (let i = 0; i < secs * 60; i++) {
    const p = t.sampleAt(k.s + 6);
    const want = Math.atan2(p.x + p.nx * (c.lat || 0) - k.x, p.z + p.nz * (c.lat || 0) - k.z);
    const steer = c.steer ?? Math.max(-1, Math.min(1, ((want - k.heading + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * 2));
    stepKart(k, ctl({ throttle: c.throttle ?? 1, steer: -steer }), t, 1 / 60);
    ev.push(...k.events); k.events.length = 0;
    if (c.each) c.each(k, i);
  }
  return ev;
}

test('vertigo: normal tracks stay flat and walled; heights are smooth and never overshoot', () => {
  for (const t of Object.values(tracks)) if (!t.def.special) assert.equal(t.special, false, t.def.id);
  const t = buildTrack(VDEF());
  assert.equal(t.special, true);
  for (const p of t.samples) { assert.ok(p.y >= -0.01 && p.y <= 16.01); assert.ok(Math.abs(p.grade) < 0.15); }
});

test('vertigo: a kart drives up and down the hill glued to the road, slower uphill', () => {
  const t = buildTrack(VDEF());
  const k = vKart(t, 0.05, 0, 20);
  let maxGap = 0, upS = 0, upN = 0, flatS = 0, flatN = 0;
  driveV(t, k, 40, { each: (k) => {
    if (k.respawn > 0) assert.fail('no debe caerse');
    const p = t.sampleAt(k.s);
    if (!k.airborne) maxGap = Math.max(maxGap, Math.abs(k.y - p.y));
    if (p.grade > 0.06) { upS += k.speed; upN++; } else if (p.y === 0 && Math.abs(p.curv) < 0.05) { flatS += k.speed; flatN++; }
  } });
  assert.ok(maxGap < 0.6, `separado del suelo ${maxGap}`);
  assert.ok(upN > 30 && flatN > 30);
  assert.ok(upS / upN < flatS / flatN, 'cuesta arriba va más despacio');
});

test('vertigo: off a wall-less edge you fall, the drone brings you back on the road a moment later', () => {
  const t = buildTrack(VDEF([{ from: 0.32, to: 0.46, edge: 'void' }]));
  const k = vKart(t, 0.34, 0, 20);
  let fellAt = -1, backAt = -1;
  const ev = [];
  for (let i = 0; i < 6 * 60 && backAt < 0; i++) {
    stepKart(k, ctl({ throttle: 1, steer: fellAt < 0 ? -1 : 0 }), t, 1 / 60); ev.push(...k.events); k.events.length = 0;
    if (k.respawn > 0 && fellAt < 0) fellAt = i;
    if (fellAt >= 0 && backAt < 0 && !(k.respawn > 0)) backAt = i;
  }
  assert.ok(fellAt > 0, 'se cae');
  assert.ok(ev.includes('fall') && ev.includes('respawn'));
  assert.ok(Math.abs((backAt - fellAt) / 60 - RESPAWN_TIME) < 0.1);
  const n = t.nearest(k.x, k.z, -1);
  // recién dejado por el dron: sobre la pista (o ya conduciendo por ella)
  assert.ok(Math.abs(n.lateral) < n.p.hw + 2 && k.y > n.p.y - 1);
  // en un tramo con muro no te caes nunca
  const w = buildTrack(VDEF([{ from: 0.32, to: 0.46, edge: 'void' }]));
  const k2 = vKart(w, 0.6, 0, 20);
  driveV(w, k2, 3, { steer: 1, each: (k) => assert.ok(!(k.respawn > 0)) });
});

test('vertigo: a gap needs a ramp and speed; too slow and you drop in', () => {
  const t0 = buildTrack(VDEF());
  const at = 0.38, gapLen = 12 / t0.length, rampEnd = at - 0.0005;
  const def = VDEF([{ from: at, to: at + gapLen, gap: true }], { ramps: [rampEnd - 7 / t0.length] });
  const t = buildTrack(def);
  const fast = vKart(t, at - 0.04, 0, 26);
  driveV(t, fast, 4, { each: (k) => assert.ok(!(k.respawn > 0), 'rápido lo salta') });
  assert.ok(t.sampleAt(fast.s).s > (at + gapLen) * t.length);
  const slow = vKart(t, at - 0.006, 0, 4);
  let fell = false;
  driveV(t, slow, 3, { throttle: 0.15, each: (k) => { if (k.respawn > 0) fell = true; } });
  assert.ok(fell, 'despacio se cae al hueco');
});

test('vertigo: shallow water slows you down unless boosting; sinking platforms drop you', () => {
  const t = buildTrack(VDEF([{ from: 0.66, to: 0.8, water: 'shallow' }]));
  const dry = vKart(t, 0.82, 0, 0), wet = vKart(t, 0.67, 0, 0);
  driveV(t, dry, 3); driveV(t, wet, 1.5);
  assert.equal(wet.surf, 'agua');
  assert.ok(wet.speed < dry.speed * 0.85, `${wet.speed} vs ${dry.speed}`);
  const pt = buildTrack(VDEF([{ from: 0.66, to: 0.7, platform: { n: 1, period: 6 } }]));
  const k = vKart(pt, 0.68, 0, 0);
  let fell = false;
  for (let i = 0; i < 7 * 60; i++) { pt.clock = i / 60; stepKart(k, ctl(), pt, 1 / 60); if (k.respawn > 0) fell = true; }
  assert.ok(fell, 'la plataforma se hunde');
});

test('vertigo: falling costs your items and some coins; boxes work at any height', () => {
  const t = buildTrack(VDEF([{ from: 0.32, to: 0.46, edge: 'void' }], { itemRows: [0.4] }));
  const race = createRace(t, [{ id: 0, stats: STATS, isPlayer: true }], rng(3), { items: true });
  const k = race.karts[0];
  assert.ok(Math.abs(k.y - t.sampleAt(k.s).y) < 0.01);
  k.item = 'misil'; k.item2 = 'platano'; k.coins = 8;
  fallPenalty(race, k);
  assert.equal(k.item, null); assert.equal(k.item2, null); assert.equal(k.coins, 8 - FALL_COINS);
  // caja a 16 m de altura: pasar por ella da objeto
  const b = race.boxes.find((b) => b.active);
  race.phase = 'racing';
  k.x = b.x; k.z = b.z; k.hint = t.nearest(k.x, k.z, -1).i; k.y = k.gy = t.heightAt(k.x, k.z, k.hint);
  assert.ok(k.y > 10);
  updateRace(race, 1 / 60, new Map());
  assert.ok(k.item || k.roulette > 0, 'coge la caja en lo alto');
});

test('copa vértigo: 3 long tracks, nothing floating over gaps or platforms, respawn leaves room to take a run-up', async () => {
  const { CUPS, zoneOfSample } = await import('../js/track.js');
  const cup = CUPS.find((c) => c.id === 'copa4');
  assert.deepEqual(cup.tracks, ['rio', 'pico', 'cielo']);
  for (const id of cup.tracks) {
    const t = tracks[id];
    assert.ok(t.special && t.length > 2100, `${id}: larga (${t.length.toFixed(0)} m)`);
    const bad = (x, z) => { const n = t.nearest(x, z, -1), zn = zoneOfSample(t, n.p); return !!(zn && (zn.gap || zn.platform)); };
    for (const c of t.coins) { const p = t.sampleAt(c.s); assert.ok(!bad(p.x, p.z), `${id}: moneda sobre un hueco`); }
    const race = createRace(t, [{ id: 0, stats: STATS, isPlayer: true }], rng(1), { items: true });
    for (const b of race.boxes) assert.ok(!bad(b.x, b.z), `${id}: caja sobre un hueco`);
    // cada hueco tiene una rampa justo antes (y nadie reaparece al borde de un hueco)
    for (const z of t.zones.filter((z) => z.gap)) {
      assert.ok(t.ramps.some((r) => { const d = z.s0 - (r.s + t.rampLen); return d >= -0.5 && d < 4; }), `${id}: rampa antes de ${z.name}`);
      const k = race.karts[0];
      k.safeS = z.s0 - 5; k.safeLat = 0; k.x = t.sampleAt(z.s0 + 5).x; k.z = t.sampleAt(z.s0 + 5).z; k.y = -10; k.s = z.s0 + 5;
      k.respawn = 0; k.overVoid = true; k.gy = t.sampleAt(z.s0).y;
      stepKart(k, ctl(), t, 1 / 60);
      assert.ok(k.respawn > 0, `${id}: cae en ${z.name}`);
      for (let i = 0; i < 200 && k.respawn > 0; i++) stepKart(k, ctl(), t, 1 / 60);
      const back = z.s0 - k.s;
      assert.ok(back > 45, `${id}: reaparece ${back.toFixed(0)} m antes de ${z.name}`);
    }
  }
});

test('serpiente: goes after whoever is first, ignores everyone in between and bites the leader', async () => {
  const { leaderOf, ITEM_TABLES, ITEM_IDS: IDS } = await import('../js/race.js');
  assert.ok(IDS.includes('serpiente') && IDS.indexOf('serpiente') > IDS.indexOf('boomerang2')); // añadida al final de la lista (se manda por índice)
  assert.ok(ITEM_TABLES.cola.serpiente > 0 && !ITEM_TABLES.lider.serpiente);
  const racers = Array.from({ length: 4 }, (_, i) => ({ id: i, name: 'k' + i, stats: STATS, isPlayer: true }));
  const race = createRace(tr, racers, rng(2), { items: true });
  race.phase = 'racing';
  // en fila: 3 delante (líder, a 200 m), 1 y 2 en medio, 0 detrás lanza la serpiente
  const place = (k, s) => { const p = tr.sampleAt(s); k.x = p.x; k.z = p.z; k.heading = p.heading; k.hint = tr.nearest(k.x, k.z, -1).i; k.s = s; k.prevS = s; k.progress = s; };
  race.karts.forEach((k, i) => place(k, [100, 160, 200, 300][i]));
  const k0 = race.karts[0], lead = race.karts[3];
  assert.equal(leaderOf(race), lead);
  k0.item = 'serpiente';
  const still = new Map(race.karts.map((k) => [k.id, ctl()]));
  const fire = new Map(still); fire.set(0, ctl({ item: true }));
  updateRace(race, 1 / 60, fire);
  assert.equal(race.projectiles[0]?.type, 'serpiente');
  const hits = [];
  for (let i = 0; i < 60 * 8 && race.projectiles.length; i++) {
    updateRace(race, 1 / 60, still);
    for (const e of race.events) if (e.type === 'hit') hits.push(e.kart);
    race.events.length = 0;
  }
  assert.deepEqual(hits, [3], 'solo muerde al primero');
  // si la lanza el que va primero, da la vuelta al circuito y le acaba mordiendo a él
  const r2 = createRace(tr, racers.slice(0, 2), rng(3), { items: true });
  r2.phase = 'racing';
  place(r2.karts[0], 400); place(r2.karts[1], 300);
  r2.karts[0].item = 'serpiente';
  updateRace(r2, 1 / 60, new Map([[0, ctl({ item: true })], [1, ctl()]]));
  const h2 = [];
  for (let i = 0; i < 60 * 45 && r2.projectiles.length; i++) { updateRace(r2, 1 / 60, new Map()); for (const e of r2.events) if (e.type === 'hit') h2.push(e.kart); r2.events.length = 0; }
  assert.deepEqual(h2, [0]);
});

// ---------- Copa Derrape ----------
test('copa derrape: circuitos con muchas curvas cerradas', async () => {
  const { CUPS } = await import('../js/track.js');
  const cup = CUPS.find((c) => c.id === 'copa5');
  assert.deepEqual(cup.tracks, ['karting', 'rally', 'casco']);
  for (const id of cup.tracks) {
    const t = tracks[id];
    let tight = 0, prev = false;
    for (const p of t.samples) { const on = Math.abs(p.curv) > 0.8; if (on && !prev) tight++; prev = on; }
    assert.ok(tight >= 10, `${id}: ${tight} curvas cerradas`);
    assert.equal(t.special, false, `${id}: pista plana`);
  }
});

test('copa derrape: en la tierra sin derrapar se gira menos, y el derrape carga antes', () => {
  const t = buildTrack(VDEF([{ from: 0, to: 1, surface: 'tierra' }]));
  const t0 = buildTrack(VDEF());
  const turnOn = (tk, drift) => {
    const k = vKart(tk, 0.03, 0, 18); const h0 = k.heading;
    const c = ctl({ throttle: 1, steer: 1, drift });
    for (let i = 0; i < 20; i++) stepKart(k, c, tk, 1 / 60);
    return [Math.abs(k.heading - h0), k.drift.charge || 0, k.surf];
  };
  const [dirt, , surf] = turnOn(t, false), [road] = turnOn(t0, false);
  assert.equal(surf, 'tierra');
  assert.ok(dirt < road * 0.92, `gira menos en tierra (${dirt.toFixed(3)} vs ${road.toFixed(3)})`);
  const [, chD] = turnOn(t, true), [, chR] = turnOn(t0, true);
  assert.ok(chD > chR, `carga más en tierra (${chD} vs ${chR})`);
});

// ---------- Nitro y reparto de objetos más igualado ----------
test('nitro: 7 s para machacar la E; cada pulsación da turbo y luego desaparece', async () => {
  const { NITRO_TIME, NITRO_PULSE, ITEM_IDS: IDS, ITEM_TABLES } = await import('../js/race.js');
  assert.equal(IDS[IDS.length - 1], 'nitro');
  assert.ok(ITEM_TABLES.cola.nitro >= 15 && !ITEM_TABLES.lider.nitro && !ITEM_TABLES.cabeza.nitro);
  const race = createRace(tr, [{ id: 0, name: 'a', stats: STATS, isPlayer: true }], rng(2), { items: true });
  race.phase = 'racing';
  const k = race.karts[0]; k.item = 'nitro'; k.item2 = 'misil';
  const step = (press) => updateRace(race, 1 / 60, new Map([[0, ctl({ throttle: 1, item: press })]]));
  step(true);
  assert.ok(k.nitro > NITRO_TIME - 0.1 && k.item === 'nitro', 'empieza el nitro y sigue en la ranura');
  // machacando (una pulsación cada 6 pasos = 10/s) el turbo no se corta
  let pulses = 0, minBoost = Infinity;
  for (let i = 1; i < 60 * 6; i++) {
    const press = i % 6 < 3; step(press);
    for (const e of race.events) if (e.type === 'nitro') pulses++;
    race.events.length = 0;
    if (i > 30) minBoost = Math.min(minBoost, k.boost);
  }
  assert.ok(pulses > 25, `muchos acelerones (${pulses})`);
  assert.ok(minBoost > 0, 'el turbo no se corta mientras machacas');
  assert.ok(NITRO_PULSE < 1);
  for (let i = 0; i < 60 * 1.5; i++) step(false);
  assert.equal(k.nitro, 0); assert.equal(k.item, 'misil', 'se acaba y pasa el objeto de la segunda ranura');
});

test('reparto igualado: el segundo puede cazar al primero y si el primero se escapa los de atrás reciben mejores objetos', async () => {
  const { itemTier, ITEM_TABLES, GAP_TIER } = await import('../js/race.js');
  assert.equal(itemTier(1, 8), 'segundo');
  assert.ok(ITEM_TABLES.segundo.serpiente > 0 && ITEM_TABLES.segundo.serpiente < 6, 'serpiente de vez en cuando');
  assert.equal(itemTier(1, 2), 'cola'); // con 2 jugadores, el segundo es el último
  assert.equal(itemTier(2, 8), 'cabeza');
  assert.equal(itemTier(2, 8, GAP_TIER), 'medio');
  assert.equal(itemTier(2, 8, GAP_TIER * 2), 'cola');
  assert.equal(itemTier(1, 8, GAP_TIER), 'medio');
  assert.equal(itemTier(0, 8, 999), 'lider');
});

// ---------- Estadísticas (PostHog) ----------
test('estadísticas: se pueden desactivar y track() nunca rompe el juego', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const A = await import('../js/analytics.js');
  assert.equal(A.analyticsEnabled(), true);
  A.setAnalyticsEnabled(false);
  assert.equal(store.get('kartopia.analytics'), 'off');
  assert.equal(A.analyticsEnabled(), false);
  assert.doesNotThrow(() => A.track('carrera_fin', { puesto: 1 })); // sin cargar: no hace nada
  A.initAnalytics(); // desactivado (y sin navegador): no carga nada
  A.setAnalyticsEnabled(true);
  assert.equal(A.analyticsEnabled(), true);
  delete globalThis.localStorage;
});
