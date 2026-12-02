import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack, minSelfDistance } from '../js/track.js';
import { makeKart, stepKart, clampDt, MAX_DT } from '../js/physics.js';
import { createRace, updateRace, standings, rollItem, advanceLap, hitKart, CUP_POINTS, ITEM_IDS } from '../js/race.js';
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
  const k = kartAt(tr.boostPads[0] - 1, 0, STATS.top);
  for (let i = 0; i < 30; i++) stepKart(k, ctl({ throttle: 1 }), tr, 1 / 60);
  assert.ok(k.speed > STATS.top + 1, `speed ${k.speed}`);
});

test('ramp launches kart into the air', () => {
  const k = kartAt(tr.ramps[0] - 3, 0, 25);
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
    assert.ok(avgLap < 80, `${id}: avg lap ${avgLap.toFixed(1)}s`);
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
  for (let i = 0; i < 600; i++) { stepKart(a, ctl({ throttle: 1 }), tr, 1 / 60); stepKart(b, ctl({ throttle: 1 }), tr, 1 / 60); }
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
    const k = kartAt(tr.ramps[0] - 20, 0, 26);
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
