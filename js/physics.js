// Física arcade de los karts. Lógica pura.
import { wrapAngle, mod } from './track.js';

export const MAX_DT = 1 / 30;
export const GRAVITY = 28;
export const DRIFT_LV1 = 0.9, DRIFT_LV2 = 2.0;

export function clampDt(dt) { return Math.max(0, Math.min(dt, MAX_DT)); }

export const NO_INPUT = Object.freeze({ steer: 0, throttle: 0, brake: 0, drift: false, item: false });

export function makeKart(id, stats, x, z, heading) {
  return {
    id, stats, x, z, y: 0, vy: 0, heading, speed: 0,
    drift: { dir: 0, charge: 0 }, boost: 0, spin: 0, shrink: 0, shield: 0,
    topMul: 1, hint: -1, s: 0, lateral: 0, onRamp: false, airborne: false,
    offroad: false, wallHit: 0, events: [],
    // visuales
    slide: 0, tilt: 0,
  };
}

/**
 * Avanza un kart un paso.
 * @param kart  estado del kart (se muta)
 * @param ctrl  {steer,throttle,brake,drift,item}
 * @param track pista construida con buildTrack
 */
export function stepKart(kart, ctrl, track, dtIn) {
  const dt = clampDt(dtIn);
  if (dt === 0) return;
  const st = kart.stats;
  const grounded = kart.y <= 0.001 || kart.onRamp;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.heading += 11 * dt;
    kart.speed *= Math.max(0, 1 - 2.2 * dt);
    ctrl = NO_INPUT;
    kart.drift.dir = 0; kart.drift.charge = 0;
  }
  if (kart.shrink > 0) kart.shrink -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.wallHit > 0) kart.wallHit -= dt;

  // --- velocidad longitudinal ---
  let top = st.top * kart.topMul * (kart.shrink > 0 ? 0.72 : 1);
  if (kart.offroad && kart.boost <= 0) top *= 0.55;
  if (kart.boost > 0) {
    top *= 1.32;
    kart.boost -= dt;
    kart.speed = Math.min(top, kart.speed + 45 * dt);
  }
  if (ctrl.throttle > 0 && kart.speed < top) {
    const f = Math.max(0.15, 1 - (kart.speed / top) ** 2);
    kart.speed = Math.min(top, kart.speed + st.accel * ctrl.throttle * f * dt);
  } else if (kart.speed > top) {
    kart.speed = Math.max(top, kart.speed - (kart.speed - top) * 2.2 * dt - 2 * dt);
  }
  if (ctrl.brake > 0) {
    if (kart.speed > 0.5) kart.speed = Math.max(0, kart.speed - 32 * ctrl.brake * dt);
    else kart.speed = Math.max(-9, kart.speed - 14 * ctrl.brake * dt);
  }
  if (ctrl.throttle <= 0 && ctrl.brake <= 0 && kart.boost <= 0) {
    const c = Math.min(Math.abs(kart.speed), 7 * dt);
    kart.speed -= Math.sign(kart.speed) * c;
  }

  // --- derrape ---
  const d = kart.drift;
  if (d.dir === 0) {
    if (ctrl.drift && grounded && Math.abs(ctrl.steer) > 0.25 && kart.speed > 10) {
      d.dir = Math.sign(ctrl.steer); d.charge = 0;
      if (!kart.airborne) kart.vy = 3.2; // saltito
      kart.events.push('driftStart');
    }
  } else {
    if (!ctrl.drift || kart.speed < 8) {
      if (d.charge >= DRIFT_LV2) { kart.boost = Math.max(kart.boost, 1.1); kart.events.push('miniturbo2'); }
      else if (d.charge >= DRIFT_LV1) { kart.boost = Math.max(kart.boost, 0.6); kart.events.push('miniturbo1'); }
      d.dir = 0; d.charge = 0;
    } else {
      const same = ctrl.steer * d.dir; // -1..1
      d.charge += dt * (0.8 + 0.6 * Math.max(0, same));
    }
  }

  // --- giro ---
  const spdF = Math.min(1, Math.abs(kart.speed) / 7) * Math.sign(kart.speed || 1);
  let turn;
  // Giro normal limitado a alta velocidad (≈50 % a tope): las curvas cerradas piden derrape.
  // Derrapando: hacia dentro ≈0.9×, neutro ≈0.47×, contravolante ≈0.05× (casi recto) del manejo base.
  // El volante solo se nota de forma gradual (driftSteer) para que el derrape sea controlable.
  if (d.dir !== 0) {
    kart.driftSteer = (kart.driftSteer || 0) + (ctrl.steer - (kart.driftSteer || 0)) * Math.min(1, 6 * dt);
    turn = st.handling * (0.47 * d.dir + 0.42 * kart.driftSteer);
  } else kart.driftSteer = ctrl.steer;
  if (d.dir === 0) turn = st.handling * ctrl.steer * (1 - 0.5 * Math.min(1, Math.abs(kart.speed) / 28));
  if (kart.airborne) turn *= 0.35;
  kart.heading = wrapAngle(kart.heading - turn * spdF * dt);
  kart.slide += ((d.dir ? d.dir * 0.42 : 0) - kart.slide) * Math.min(1, 8 * dt);
  kart.tilt += ((-ctrl.steer * Math.min(1, kart.speed / 20) * 0.08) - kart.tilt) * Math.min(1, 6 * dt);

  // --- movimiento ---
  const fx = Math.sin(kart.heading), fz = Math.cos(kart.heading);
  kart.x += fx * kart.speed * dt;
  kart.z += fz * kart.speed * dt;

  // --- pista: muros, hierba, rampas, turbos ---
  const n = track.nearest(kart.x, kart.z, kart.hint);
  kart.hint = n.i;
  kart.s = n.s;
  kart.lateral = n.lateral;
  const p = n.p;
  const abs = Math.abs(n.lateral);
  kart.offroad = abs > track.half && !kart.airborne;
  if (abs > track.wall) {
    const sgn = Math.sign(n.lateral);
    const push = n.lateral - sgn * track.wall;
    kart.x -= p.nx * push; kart.z -= p.nz * push;
    kart.lateral = sgn * track.wall;
    const into = (fx * p.nx + fz * p.nz) * sgn; // componente hacia el muro
    if (into > 0) {
      if (kart.wallHit <= 0) {
        kart.speed *= 1 - 0.45 * into;
        if (into > 0.3 && Math.abs(kart.speed) > 6) kart.events.push('wall');
        kart.wallHit = 0.35;
      } else kart.speed *= Math.max(0, 1 - 1.2 * dt);
      const fwd = (fx * p.tx + fz * p.tz) >= 0 ? p.heading : p.heading + Math.PI;
      kart.heading = wrapAngle(kart.heading + wrapAngle(fwd - kart.heading) * Math.min(1, 10 * dt));
    }
  }

  // rampas
  let inRamp = false;
  if (abs < track.half) {
    for (const r of track.ramps) {
      const rel = mod(n.s - r, track.length);
      if (rel < track.rampLen) {
        const h = track.rampHeight * rel / track.rampLen;
        if (kart.y <= h + 0.3) { inRamp = true; kart.y = h; kart.vy = 0; }
      }
    }
  }
  if (kart.onRamp && !inRamp && kart.speed > 5) {
    kart.vy = 4 + kart.speed * 0.22;
    kart.airborne = true;
    kart.events.push('jump');
  }
  kart.onRamp = inRamp;
  if (!inRamp) {
    if (kart.y > 0 || kart.vy > 0) {
      kart.vy -= GRAVITY * dt;
      kart.y += kart.vy * dt;
      if (kart.y <= 0) {
        if (kart.airborne) kart.events.push('land');
        kart.y = 0; kart.vy = 0; kart.airborne = false;
      }
    }
  }

  // placas de turbo
  if (abs < track.half && kart.y < 0.5) {
    for (const b of track.boostPads) {
      if (mod(n.s - b, track.length) < track.padLen) {
        if (kart.boost < 0.9) kart.events.push('pad');
        kart.boost = Math.max(kart.boost, 1.0);
      }
    }
  }
}
