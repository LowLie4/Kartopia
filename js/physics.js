// Física arcade de los karts. Lógica pura.
import { wrapAngle, mod, SC_W, pushOutSolids, edgeOf, zoneOfSample, platformDrop, geyserPhase, GEYSER_R, GEYSER_VY, GEYSER_ERUPT, FALL_DEPTH } from './track.js';

export const MAX_DT = 1 / 30;
export const GRAVITY = 28;
export const DRIFT_LV1 = 0.9, DRIFT_LV2 = 2.0, DRIFT_LV3 = 3.7; // azul, naranja, morado
export const MAX_COINS = 20, COIN_BONUS = 0.006; // +0,6 % de velocidad punta por moneda (máx. +12 %)
export const TRICK_WINDOW = 0.45; // último 45 % de la rampa (o justo al despegar) para el truco

export function clampDt(dt) { return Math.max(0, Math.min(dt, MAX_DT)); }

export const NO_INPUT = Object.freeze({ steer: 0, throttle: 0, brake: 0, drift: false, item: false, itemBack: false });
export const STAR_SPEED = 1.36;

// ---- turbo de salida ----
// Acelerar durante la cuenta atrás: si empiezas a pisar al encenderse la 2ª luz (cuenta en 0.3..2.0) y
// mantienes hasta la salida → turbo. Si pisas desde el «3» (demasiado pronto) → el motor se ahoga.
export const START_WINDOW = [0.3, 2.0], START_EARLY = 2.6;
export function startCheck(k, throttle, countdown) {
  if (throttle > 0) { if (k.startPress == null) k.startPress = countdown; }
  else k.startPress = null;
  k.rev = k.startPress == null ? 0 : k.startPress > START_EARLY ? 2 : 1; // para el humo de la parrilla
}
/** Se llama al dar la salida. Devuelve 'startBoost', 'startFail' o null. */
export function applyStart(k) {
  const p = k.startPress; k.startPress = null; k.rev = 0;
  if (p == null) return null;
  if (p > START_EARLY) { k.spin = 0.8; k.speed = 0; return 'startFail'; }
  if (p >= START_WINDOW[0] && p <= START_WINDOW[1]) { k.boost = Math.max(k.boost, 1.3); k.speed = Math.max(k.speed, 12); return 'startBoost'; }
  return null;
}
export const DRAFT_DIST = 15, DRAFT_LAT = 2.1, DRAFT_TIME = 1.3, DRAFT_MIN_SPEED = 18, DRAFT_COOLDOWN = 3;

/**
 * Rebufo: ir muy pegado detrás de otro kart carga un mini turbo (kart.draft de 0 a DRAFT_TIME).
 * Devuelve true en el instante en que se dispara.
 */
export function updateDraft(kart, karts, dt) {
  if (kart.draftCd > 0) { kart.draftCd -= dt; kart.draft = 0; return false; }
  if (kart.spin > 0 || kart.airborne || kart.speed < DRAFT_MIN_SPEED || kart.star > 0) { kart.draft = Math.max(0, (kart.draft || 0) - dt * 2); return false; }
  const fx = Math.sin(kart.heading), fz = Math.cos(kart.heading);
  let behind = false;
  for (const o of karts) {
    if (o === kart || o.y - (o.gy || 0) > 1.5) continue;
    const dx = o.x - kart.x, dz = o.z - kart.z;
    const along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
    if (along > 2 && along < DRAFT_DIST && lat < DRAFT_LAT && Math.cos(o.heading - kart.heading) > 0.8) { behind = true; break; }
  }
  if (!behind) { kart.draft = Math.max(0, (kart.draft || 0) - dt * 1.5); return false; }
  kart.draft = (kart.draft || 0) + dt;
  if (kart.draft >= DRAFT_TIME) {
    kart.draft = 0; kart.draftCd = DRAFT_COOLDOWN;
    kart.boost = Math.max(kart.boost, 0.8 * (kart.stats.turbo || 1));
    kart.events.push('draft');
    return true;
  }
  return false;
}

/** Piloto automático de la cometa: va por el centro de la pista sin salirse. */
export function starControl(kart, track) {
  const look = Math.round((10 + Math.max(0, kart.speed) * 0.45) / track.step);
  const a = track.samples[(Math.max(0, kart.hint) + look) % track.N];
  const diff = wrapAngle(Math.atan2(a.x - kart.x, a.z - kart.z) - kart.heading);
  return { steer: Math.max(-1, Math.min(1, -diff * 2.4)), throttle: 1, brake: 0, drift: false, item: false, itemBack: false };
}

export function makeKart(id, stats, x, z, heading) {
  return {
    id, stats, x, z, y: 0, vy: 0, heading, speed: 0,
    scIdx: -1, scStart: 0, scDone: false, dirt: false,
    drift: { dir: 0, charge: 0 }, boost: 0, spin: 0, shrink: 0, shield: 0,
    topMul: 1, hint: -1, s: 0, lateral: 0, onRamp: false, airborne: false,
    offroad: false, wallHit: 0, events: [], coins: 0, star: 0, ink: 0, gy: 0, respawn: 0,
    prevDriftBtn: false, driftLock: false, rampRel: 0, airT: 0, trick: 0, trickFail: false, trickAnim: 0,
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
  if (kart.respawn > 0) { stepRespawn(kart, track, dt); return; } // lo lleva el dron
  const grounded = kart.y <= (kart.gy || 0) + 0.001 || kart.onRamp;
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
  if (kart.bumpGrace > 0) kart.bumpGrace -= dt;
  if (kart.ink > 0) kart.ink -= dt;
  if (kart.star > 0) {
    kart.star -= dt; kart.spin = 0;
    if (track.samples) ctrl = starControl(kart, track);
  }

  // --- velocidad longitudinal ---
  let top = st.top * kart.topMul * (kart.shrink > 0 ? 0.72 : 1) * (1 + COIN_BONUS * Math.min(MAX_COINS, kart.coins || 0));
  if (kart.star > 0) { top *= STAR_SPEED; kart.speed = Math.min(top, kart.speed + 40 * dt); }
  else if (kart.offroad && kart.boost <= 0) top *= st.offroad ?? 0.55;
  else if (kart.surf === 'arena' && kart.boost <= 0 && !kart.airborne) top *= 0.9;
  else if (kart.surf === 'agua' && kart.boost <= 0 && !kart.airborne) top *= 0.74; // agua poco profunda
  else if (kart.surf === 'tierra' && kart.boost <= 0 && !kart.airborne) top *= 0.95; // tierra del rally
  if (kart.grade) top *= 1 - Math.max(-0.18, Math.min(0.25, kart.grade * 0.9)); // cuesta arriba / abajo
  else if (kart.dirt && kart.boost <= 0) top *= 0.8 + 0.15 * Math.max(0, (st.offroad ?? 0.55) - 0.55) / 0.35; // camino de tierra del atajo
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
  const pressed = ctrl.drift && !kart.prevDriftBtn;
  kart.prevDriftBtn = !!ctrl.drift;
  if (!ctrl.drift) kart.driftLock = false;
  // truco en rampa: pulsar derrape al final de la rampa (o justo al despegar) → turbo al aterrizar
  if (pressed && (kart.onRamp || (kart.airborne && kart.airT < 0.18))) {
    const inWindow = kart.airborne || kart.rampRel >= 1 - TRICK_WINDOW;
    if (inWindow && !kart.trickFail && !kart.trick) { kart.trick = 1; kart.trickAnim = 0.55; kart.events.push('trick'); }
    else if (!inWindow) kart.trickFail = true; // demasiado pronto: sin truco en este salto
    kart.driftLock = true;
  }
  // tocar la tierra del borde cancela el derrape (sin mini-turbo)
  if (d.dir !== 0 && kart.offroad && kart.boost <= 0 && !(kart.bumpGrace > 0)) {
    d.dir = 0; d.charge = 0; kart.driftLock = true; kart.events.push('driftCancel');
  }
  if (d.dir === 0) {
    if (ctrl.drift && !kart.driftLock && grounded && !kart.onRamp && !kart.offroad && Math.abs(ctrl.steer) > 0.25 && kart.speed > 10) {
      d.dir = Math.sign(ctrl.steer); d.charge = 0;
      if (!kart.airborne) kart.vy = 3.2; // saltito
      kart.events.push('driftStart');
    }
  } else {
    // tras un choque con otro kart el derrape aguanta aunque baje algo la velocidad
    if (!ctrl.drift || kart.speed < (kart.bumpGrace > 0 ? 3 : 8)) {
      if (d.charge >= DRIFT_LV3) { kart.boost = Math.max(kart.boost, 1.75 * (st.turbo || 1)); kart.events.push('miniturbo3'); }
      else if (d.charge >= DRIFT_LV2) { kart.boost = Math.max(kart.boost, 1.1 * (st.turbo || 1)); kart.events.push('miniturbo2'); }
      else if (d.charge >= DRIFT_LV1) { kart.boost = Math.max(kart.boost, 0.6 * (st.turbo || 1)); kart.events.push('miniturbo1'); }
      d.dir = 0; d.charge = 0;
    } else {
      // Carga según el volante: girando hacia el derrape carga rápido (1,4/s), recto más lento (0,5/s)
      // y con contravolante casi nada (0,12/s).
      const same = ctrl.steer * d.dir; // -1..1
      const rate = same >= 0 ? 0.5 + 0.9 * same : 0.5 + 0.15 * same; // hacia el derrape 1,4/s · recto 0,5 · contravolante 0,35
      d.charge += dt * rate * (st.drift || 1) * (kart.surf === 'hielo' ? 1.35 : kart.surf === 'tierra' ? 1.2 : 1);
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
    turn = st.handling * (0.52 * d.dir + 0.36 * kart.driftSteer); // contravolante: sigue girando un poco hacia el derrape
  } else kart.driftSteer = ctrl.steer;
  if (d.dir === 0) turn = st.handling * ctrl.steer * (1 - 0.5 * Math.min(1, Math.abs(kart.speed) / 28));
  if (kart.airborne) turn *= 0.35;
  if (kart.surf === 'hielo') turn *= 0.78; // hielo: gira menos (pero el derrape carga antes)
  else if (kart.surf === 'tierra' && d.dir === 0) turn *= 0.86; // tierra: sin derrapar el kart se va de morro
  kart.heading = wrapAngle(kart.heading - turn * spdF * dt);
  if (kart.trickAnim > 0) kart.trickAnim = Math.max(0, kart.trickAnim - dt);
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
  const abs = Math.abs(n.lateral), side = n.lateral >= 0 ? 1 : -1;
  const T = track.clock || 0;
  // zona del tramo: firme especial (hielo, arena…) y gravedad
  const zone = p.zone >= 0 && track.zones ? track.zones[p.zone] : null;
  kart.surf = zone?.surface || ''; kart.grav = zone?.gravity || 1;
  const edge = track.special ? edgeOf(track, p, side) : 'wall';
  kart.offroad = abs > p.hw && !kart.airborne && edge === 'wall';
  // atajos y caminos alternativos: dentro del camino no hay muro
  const sc = track.shortcuts?.length ? track.shortcutAt(kart.x, kart.z) : null;
  const scDef = sc ? track.shortcuts[sc.idx] : null, scW = sc ? sc.w || SC_W : SC_W;
  const inSc = !!sc && sc.d < scW / 2 + 1;
  const onRoute = inSc && abs > p.hw - 0.5;
  kart.dirt = onRoute && !scDef.route;
  if (onRoute && scDef.surface) kart.surf = scDef.surface;
  if (inSc) {
    kart.offroad = false;
    if (kart.scIdx !== sc.idx) { kart.scIdx = sc.idx; kart.scStart = sc.t; }
    if (kart.scStart < 0.25 && sc.t > 0.85 && !kart.scDone) { kart.scDone = true; kart.events.push(scDef.route ? 'route' : 'shortcut'); }
  } else if (!sc || sc.d > scW / 2 + 4) { kart.scIdx = -1; kart.scDone = false; }
  if (sc && kart.scIdx === sc.idx && abs > p.hw - 0.5) {
    // fuera de la pista junto al atajo: el avance se mide a lo largo del camino
    kart.s = mod(sc.s, track.length);
    kart.hint = Math.floor(kart.s / track.step) % track.N;
  }
  // camino sin muro (edge: 'void'): si te sales de él, caes
  const offRoute = !inSc && !!sc && kart.scIdx === sc.idx && abs > p.hw && sc.d < scW / 2 + 8 && scDef.edge === 'void';
  if (!inSc && sc && kart.scIdx === sc.idx && abs > p.wl - 0.5 && sc.d < scW / 2 + 4 && scDef.edge !== 'void') {
    // te sales por el lado del camino: vuelves a él
    const k = (sc.d - scW / 2 - 1) / sc.d;
    kart.x -= (kart.x - sc.px) * k; kart.z -= (kart.z - sc.pz) * k;
    kart.speed *= Math.max(0, 1 - 1.5 * dt);
  } else if (abs > p.wl && !inSc && !offRoute && edge === 'wall') {
    const sgn = Math.sign(n.lateral);
    const push = n.lateral - sgn * p.wl;
    kart.x -= p.nx * push; kart.z -= p.nz * push;
    kart.lateral = sgn * p.wl;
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

  // rocas de la explanada: chocan como un muro
  if (track.solids?.length) {
    const hit = pushOutSolids(track, kart, 1.1);
    if (hit) {
      const into = -(fx * hit[0] + fz * hit[1]);
      if (into > 0 && kart.wallHit <= 0) {
        kart.speed *= 1 - 0.5 * into;
        if (into > 0.3 && Math.abs(kart.speed) > 6) kart.events.push('wall');
        kart.wallHit = 0.35;
      }
    }
  }

  // --- suelo: altura de la pista (o del camino), vacío, plataformas y agujeros ---
  const ref = onRoute || offRoute ? sc.y : p.y || 0; // altura de referencia para saber si te has caído
  let gy = ref, solid = !offRoute;
  if (track.special && !onRoute) {
    if (zone?.gap) solid = false;
    else if (abs > p.hw + 1.3 && edge !== 'wall') solid = false;
    const drop = zone?.platform ? platformDrop(track, p, T) : 0;
    if (drop) { gy += drop; if (drop < -1.5) solid = false; }
    if (track.finalOn && track.holes.length) for (const h of track.holes) if ((kart.x - h.x) ** 2 + (kart.z - h.z) ** 2 < h.r * h.r) solid = false;
  }
  // si ya caías y estás por debajo del borde, sigues cayendo (no te sube de golpe al suelo de al lado)
  if (solid && kart.overVoid && kart.y < gy - 1.2) solid = false;
  kart.gy = gy; kart.overVoid = !solid;
  // agua, corrientes y viento
  if (track.special && zone && !onRoute) {
    if (zone.water || (track.finalOn && zone.final?.water)) kart.surf = 'agua';
    const onGround = kart.y - gy < 0.4;
    if (zone.current && onGround && solid) { kart.x += p.nx * zone.current * dt; kart.z += p.nz * zone.current * dt; }
    if (zone.wind) {
      const g = Math.max(0, Math.sin(2 * Math.PI * T / (zone.wind.period || 5))) ** 2;
      kart.wind = g * zone.wind.f;
      kart.x += p.nx * kart.wind * dt; kart.z += p.nz * kart.wind * dt;
    } else kart.wind = 0;
  } else kart.wind = 0;
  // pendiente en el sentido de la marcha (cuesta arriba frena, cuesta abajo empuja)
  kart.grade = solid && !kart.airborne && !onRoute ? (p.grade || 0) * (fx * p.tx + fz * p.tz) : 0;

  // rampas
  let inRamp = false;
  if (abs < p.hw && solid) {
    for (const r of track.ramps) {
      const rel = mod(n.s - r.s, track.length);
      if (rel < track.rampLen && (!r.w || Math.abs(n.lateral - r.lat) < r.w / 2)) {
        const h = gy + track.rampHeight * rel / track.rampLen;
        if (kart.y <= h + 0.3) { inRamp = true; kart.y = h; kart.vy = 0; kart.rampRel = rel / track.rampLen; }
      }
    }
  }
  if (kart.onRamp && !inRamp && kart.speed > 5) {
    kart.vy = 4 + kart.speed * 0.22;
    kart.airborne = true; kart.airT = 0;
    kart.events.push('jump');
  }
  if (inRamp && !kart.onRamp && !kart.airborne) { kart.trick = 0; kart.trickFail = false; }
  kart.onRamp = inRamp;
  if (kart.airborne) kart.airT += dt;
  // géiseres: te lanzan hacia arriba mientras echan agua
  for (const g of track.geysers || []) {
    if ((kart.x - g.x) ** 2 + (kart.z - g.z) ** 2 < GEYSER_R * GEYSER_R && kart.y < g.y + 1.5 && geyserPhase(g, T) < GEYSER_ERUPT) {
      kart.vy = GEYSER_VY; kart.y = Math.max(kart.y, g.y + 0.2); kart.airborne = true; kart.airT = 0; kart.events.push('geyser');
    }
  }
  if (!inRamp) {
    const floor = solid ? gy : -Infinity;
    if (kart.y > floor + 1e-4 || kart.vy > 0) {
      if (solid && !kart.airborne && kart.vy <= 0 && kart.y - floor < 0.35) { kart.y = floor; kart.vy = 0; } // bajada suave: pegado al suelo
      else {
        kart.vy -= GRAVITY * (kart.grav || 1) * dt;
        kart.y += kart.vy * dt;
        if (kart.y <= floor) {
          if (kart.airborne) kart.events.push('land');
          if (kart.trick) { kart.boost = Math.max(kart.boost, 1.0 * (st.turbo || 1)); kart.events.push('trickBoost'); }
          kart.y = floor; kart.vy = 0; kart.airborne = false; kart.trick = 0; kart.trickFail = false;
        } else if (!kart.airborne && kart.y - Math.max(floor, ref - 1) > 0.8) { kart.airborne = true; kart.airT = 0; } // cresta: sale volando
      }
    } else if (kart.y < floor) { // subida: el suelo empuja hacia arriba
      if (kart.airborne) kart.events.push('land');
      kart.y = floor; kart.vy = 0; kart.airborne = false;
    }
  }
  // caída al vacío o al agua: el dron te recoge
  if (!solid && kart.y < ref - FALL_DEPTH) { startRespawn(kart, track, edge === 'water' || zone?.water || zone?.final ? 'water' : 'void'); return; }
  // último punto seguro (para reaparecer)
  if (solid && !onRoute && !kart.airborne && abs < p.hw - 1 && !zone?.gap && !zone?.platform && !(zone?.final?.holes && track.finalOn)) { kart.safeS = n.s; kart.safeLat = n.lateral; }

  // placas de turbo
  if (abs < p.hw && kart.y - gy < 0.5) {
    for (const b of track.boostPads) {
      if (mod(n.s - b.s, track.length) < track.padLen && (!b.w || Math.abs(n.lateral - b.lat) < b.w / 2 + 0.6)) {
        if (kart.boost < 0.9) kart.events.push('pad');
        kart.boost = Math.max(kart.boost, 1.0 * (st.turbo || 1));
      }
    }
  }
}

// ---------- caída y reaparición (Copa Vértigo) ----------
// Al caer, el kart sigue cayendo un momento, un dron lo recoge y lo deja en el último punto seguro de la pista.
export const RESPAWN_TIME = 2.2, RESPAWN_FALL = 0.55;
/** ¿Se puede reaparecer en esta muestra? (suelo firme, sin huecos ni plataformas). */
function safeSample(track, p) {
  const z = zoneOfSample(track, p);
  return !z || !(z.gap || z.platform || (z.final?.holes && track.finalOn));
}
function startRespawn(kart, track, into) {
  let p = track.sampleAt(kart.safeS ?? kart.s);
  for (let i = 0; i < 80 && !safeSample(track, p); i++) p = track.sampleAt(p.s - 2);
  // justo antes de un hueco no se puede coger carrerilla: atrás hasta tener sitio para acelerar
  const gapAhead = (q) => { for (let d = 0; d <= 50; d += 3) { const z = zoneOfSample(track, track.sampleAt(q.s + d)); if (z && (z.gap || z.platform)) return true; } return false; };
  for (let i = 0; i < 60 && (gapAhead(p) || !safeSample(track, p)); i++) p = track.sampleAt(p.s - 3);
  const lat = Math.max(-p.hw * 0.4, Math.min(p.hw * 0.4, kart.safeLat ?? 0));
  kart.resp = { fx: kart.x, fz: kart.z, fy: kart.y, fh: kart.heading, tx: p.x + p.nx * lat, tz: p.z + p.nz * lat, ty: p.y || 0, th: p.heading, into };
  kart.respawn = RESPAWN_TIME; kart.speed = 0; kart.boost = 0; kart.drift.dir = 0; kart.drift.charge = 0; kart.spin = 0;
  kart.airborne = true; kart.trick = 0; kart.onRamp = false; kart.star = 0;
  kart.events.push(into === 'water' ? 'splash' : 'fall');
}
function stepRespawn(kart, track, dt) {
  kart.respawn -= dt;
  const r = kart.resp, e = RESPAWN_TIME - kart.respawn;
  if (!r) { kart.respawn = 0; return; }
  if (e < RESPAWN_FALL) { kart.vy -= GRAVITY * dt; kart.y += kart.vy * dt; } // sigue cayendo
  else {
    if (!r.lift) { r.lift = true; r.fy = kart.y; r.fx = kart.x; r.fz = kart.z; kart.events.push('drone'); }
    const f = Math.min(1, (e - RESPAWN_FALL) / (RESPAWN_TIME - RESPAWN_FALL - 0.25)), u = f * f * (3 - 2 * f);
    kart.x = r.fx + (r.tx - r.fx) * u; kart.z = r.fz + (r.tz - r.fz) * u;
    kart.y = r.fy + (r.ty + 3.5 - r.fy) * u + Math.sin(Math.PI * u) * 6;
    kart.heading = wrapAngle(r.fh + wrapAngle(r.th - r.fh) * u); kart.vy = 0;
  }
  if (kart.respawn <= 0) {
    kart.respawn = 0; kart.x = r.tx; kart.z = r.tz; kart.y = r.ty + 1.5; kart.vy = 0; kart.heading = r.th;
    kart.airborne = true; kart.resp = null; kart.speed = 0;
    const n = track.nearest(kart.x, kart.z, -1); kart.hint = n.i; kart.s = n.s; kart.lateral = n.lateral;
    kart.events.push('respawn');
  }
}
