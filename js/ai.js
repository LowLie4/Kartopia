// IA de los karts rivales. Lógica pura.
import { wrapAngle } from './track.js';

export function aiControl(k, race, dt, rng = Math.random) {
  const tr = race.track;
  const ctrl = { steer: 0, throttle: 1, brake: 0, drift: false, item: false, itemBack: false };
  if (race.phase === 'countdown') return { steer: 0, throttle: 0, brake: 0, drift: false, item: false, itemBack: false };

  // desvío lateral que cambia de vez en cuando
  k.aiOffT -= dt;
  if (k.aiOffT <= 0) {
    k.aiOffT = 2 + rng() * 3;
    k.aiOffTarget = (rng() * 2 - 1) * (tr.half - 3);
  }
  k.aiOff += (k.aiOffTarget - k.aiOff) * Math.min(1, dt * 0.8);

  const look = Math.round((9 + Math.max(0, k.speed) * 0.5) / tr.step);
  const i = Math.max(0, k.hint);
  const tgt = tr.samples[(i + look) % tr.N];
  // en curva fuerte, cerrarse hacia el interior
  const curv = tr.samples[(i + Math.round(look / 2)) % tr.N].curv;
  // curv>0 gira hacia el lado de lateral negativo (n = (-tz, tx)), así que el interior es -curv
  const inner = -Math.max(-1, Math.min(1, curv * 2)) * (tr.half - 3);
  const off = k.aiOff * 0.5 + inner * 0.35;
  const tx = tgt.x + tgt.nx * off, tz = tgt.z + tgt.nz * off;
  const want = Math.atan2(tx - k.x, tz - k.z);
  const diff = wrapAngle(want - k.heading);
  ctrl.steer = Math.max(-1, Math.min(1, -diff * 2.4));
  // con tinta en la cara la IA conduce peor
  if (k.ink > 0) ctrl.steer = Math.max(-1, Math.min(1, ctrl.steer + Math.sin(race.time * 3.1 + k.id) * 0.45));

  if (Math.abs(diff) > 1.1 && k.speed > 12) { ctrl.brake = 1; ctrl.throttle = 0; }

  // ¿puede tomar la curva que viene con el giro disponible? si no, levantar o frenar
  let maxCurv = 0;
  for (let j = 0; j <= look + 10; j += 3) maxCurv = Math.max(maxCurv, Math.abs(tr.samples[(i + j) % tr.N].curv));
  const need = (maxCurv / 15) * k.speed;
  const avail = k.stats.handling * (k.drift.dir ? 0.88 : 1 - 0.5 * Math.min(1, k.speed / 28));
  const nearEdge = Math.abs(k.lateral) > tr.half - 1.5;
  if (need > avail * (nearEdge ? 0.85 : 1.1)) {
    ctrl.throttle = 0;
    if (need > avail * 1.45 && k.speed > 13) ctrl.brake = 0.7;
  }

  // derrape en curvas largas
  const sharp = Math.abs(curv);
  // derrapando hacia el borde interior: soltar para no salirse
  const insideEdge = k.drift.dir !== 0 && Math.sign(k.lateral) === k.drift.dir && Math.abs(k.lateral) > tr.half - 2.5;
  if (insideEdge) ctrl.drift = false;
  else if (k.drift.dir !== 0) ctrl.drift = (sharp > 0.12 && Math.sign(-curv) === k.drift.dir) || (Math.abs(diff) > 0.25 && Math.sign(-diff) === k.drift.dir);
  else ctrl.drift = sharp > 0.28 && k.speed > 14 && Math.abs(diff) < 0.7 && rng() < 0.5 + k.skill * 0.4;

  // truco en rampa: los buenos pilotos lo clavan más a menudo
  if (k.onRamp) {
    if (k.aiTrickRoll === undefined) k.aiTrickRoll = rng() < 0.35 + k.skill * 0.45;
    ctrl.drift = k.aiTrickRoll && k.rampRel > 0.7;
  } else if (!k.airborne) k.aiTrickRoll = undefined;

  // atascado: marcha atrás
  if (race.phase !== 'countdown' && k.speed < 2 && k.spin <= 0) k.aiStuck += dt; else k.aiStuck = 0;
  if (k.aiStuck > 1.2) { k.aiReverse = 1.0; k.aiStuck = 0; }
  if (k.aiReverse > 0) {
    k.aiReverse -= dt;
    ctrl.throttle = 0; ctrl.brake = 1; ctrl.steer = -ctrl.steer; ctrl.drift = false;
  }

  // objetos
  if (k.item) {
    k.aiItemHold -= dt;
    if (k.aiItemHold <= 0) {
      const behind = race.karts.some((o) => o !== k && o.progress < k.progress && k.progress - o.progress < 18);
      const ahead = race.karts.some((o) => o !== k && o.progress > k.progress && o.progress - k.progress < 40);
      const anyAhead = race.karts.some((o) => o !== k && o.progress > k.progress && !o.finished);
      const it = k.item;
      let use = false, back = false;
      if (it === 'aceite') { use = behind || ahead || k.aiItemHold < -6; back = !ahead || behind; }
      else if (it === 'bomba') { use = behind || ahead || k.aiItemHold < -6; back = behind && !ahead; }
      else if (it === 'misil') { use = ahead || behind || k.aiItemHold < -4; back = !ahead && behind; }
      else if (it === 'tinta' || it === 'rayo') use = anyAhead || k.aiItemHold < -5;
      else if (it === 'cometa') use = !k.onRamp && !k.airborne;
      else use = true;
      if (use) { if (back) ctrl.itemBack = true; else ctrl.item = true; k.aiItemHold = 1.5 + rng() * 3; }
    }
  }
  return ctrl;
}

/** Ajuste suave de velocidad máxima para mantener la carrera reñida. */
export function rubberBand(k, player) {
  if (!player || k === player) return 1;
  const gap = player.progress - k.progress; // >0: la IA va detrás
  const adj = Math.max(-0.07, Math.min(0.08, gap / 160 * 0.08));
  return k.skill * (1 + adj);
}
