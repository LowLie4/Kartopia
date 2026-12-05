// IA de los karts rivales. Lógica pura.
import { wrapAngle, mod, edgeOf, platformDrop } from './track.js';
import { obstacleTime, obstacleState } from './obstacles.js';

/**
 * Esquivar obstáculos: mira los que tiene delante (hasta 45 m), predice dónde estarán cuando llegue
 * y elige el carril libre más cercano al que llevaba. Los buenos pilotos esquivan más a menudo.
 * Devuelve el desvío lateral a usar (o null si no hace falta), y si conviene levantar el pie.
 */
function dodgeObstacles(k, race, off) {
  const tr = race.track, obs = tr.obstacles;
  if (!obs?.length) return null;
  const t0 = obstacleTime(race), v = Math.max(6, k.speed);
  const near = [];
  for (const o of obs) {
    const da = mod(o.s - k.s, tr.length);
    if (da < 1 || da > 45) continue;
    if (((k.id * 7 + o.i * 3) % 10) / 10 > 0.4 + (k.skill || 0.5) * 0.55) continue; // este no lo ve venir
    near.push([o, da / v, da]);
  }
  if (!near.length) return null;
  const lim = (tr.samples[Math.max(0, k.hint) % tr.N].hw ?? tr.half) - 2.5;
  const unsafe = (c) => near.some(([o, ta]) => [-0.35, 0, 0.35].some((dtt) => {
    const st = obstacleState(o, t0 + ta + dtt);
    return st.danger && Math.abs(c - st.lat) < st.r + 1.5;
  }));
  if (!unsafe(off)) return null;
  let best = null;
  const ta0 = Math.min(...near.map((n) => n[1]));
  for (let i = 0; i <= 10; i++) {
    const c = -lim + (2 * lim * i) / 10;
    if (Math.abs(c - k.lateral) > 2 + ta0 * 9) continue; // no le da tiempo a llegar a ese carril
    if (!unsafe(c) && (best === null || Math.abs(c - k.lateral) < Math.abs(best - k.lateral))) best = c;
  }
  const close = Math.min(...near.map((n) => n[2]));
  return best === null ? { off, slow: close > 10 } : { off: best, slow: false };
}

export function aiControl(k, race, dt, rng = Math.random) {
  const tr = race.track;
  const ctrl = { steer: 0, throttle: 1, brake: 0, drift: false, item: false, itemBack: false };
  if (race.phase === 'countdown') return { steer: 0, throttle: 0, brake: 0, drift: false, item: false, itemBack: false };
  if (tr.open) return arenaControl(k, race, dt, rng, ctrl);

  // desvío lateral que cambia de vez en cuando
  k.aiOffT -= dt;
  if (k.aiOffT <= 0) {
    k.aiOffT = 2 + rng() * 3;
    k.aiOffTarget = (rng() * 2 - 1) * (tr.half - 3);
  }
  k.aiOff += (k.aiOffTarget - k.aiOff) * Math.min(1, dt * 0.8);

  const look = Math.round((9 + Math.max(0, k.speed) * 0.5) / tr.step);
  const i = Math.max(0, k.hint);
  if (race.mode === 'battle') battleTurn(k, race, dt, rng);
  const dir = k.aiDir || 1; // batalla: la mitad de los karts da vueltas en sentido contrario
  const at = (j) => tr.samples[(((i + dir * j) % tr.N) + tr.N) % tr.N];
  const tgt = at(look);
  // en curva fuerte, cerrarse hacia el interior (curv con el signo del sentido de marcha)
  const curv = at(Math.round(look / 2)).curv * dir;
  // curv>0 gira hacia el lado de lateral negativo (n = (-tz, tx)), así que el interior es -curv
  const inner = -Math.max(-1, Math.min(1, curv * 2)) * (tr.half - 3) * dir;
  // el carril elegido se escala con el ancho de la pista allí (tramos estrechos o anchos)
  const lim = Math.max(1, (tgt.hw ?? tr.half) - 2.2);
  let off = Math.max(-lim, Math.min(lim, (k.aiOff * 0.5 + inner * 0.35) * (tgt.wm ?? 1)));
  // batalla (o llevando la nube): ir a por el rival más cercano que tenga delante
  const prey = race.mode === 'battle' || k.cloud > 0 ? nearestAhead(k, race, 45) : null;
  if (prey) { const n = tr.nearest(prey.x, prey.z, prey.hint); off = Math.max(-lim, Math.min(lim, n.lateral)); }
  const dodge = dodgeObstacles(k, race, off);
  if (dodge) off = dodge.off;
  let tx = tgt.x + tgt.nx * off, tz = tgt.z + tgt.nz * off;
  // Copa Vértigo: bordes sin muro, caminos alternativos y plataformas que se hunden
  let wait = false;
  if (tr.special && race.mode !== 'battle') {
    const v = vertigo(k, race, dt, rng, tgt, off, look * tr.step);
    tx = v.tx; tz = v.tz; wait = v.wait;
  }
  const want = Math.atan2(tx - k.x, tz - k.z);
  const diff = wrapAngle(want - k.heading);
  ctrl.steer = Math.max(-1, Math.min(1, -diff * 2.4));
  // con tinta en la cara la IA conduce peor
  if (k.ink > 0) ctrl.steer = Math.max(-1, Math.min(1, ctrl.steer + Math.sin(race.time * 3.1 + k.id) * 0.45));

  if (Math.abs(diff) > 1.1 && k.speed > 12) { ctrl.brake = 1; ctrl.throttle = 0; }
  if (dodge?.slow && k.speed > 22) ctrl.throttle = 0; // no hay hueco: levantar un poco el pie
  if (wait) { ctrl.throttle = 0; ctrl.brake = k.speed > 8 ? 0.6 : 0; } // la plataforma de delante está abajo: esperar (parado, sin dar marcha atrás)

  // ¿puede tomar la curva que viene con el giro disponible? si no, levantar o frenar
  let maxCurv = 0;
  for (let j = 0; j <= look + 10; j += 3) maxCurv = Math.max(maxCurv, Math.abs(at(j).curv));
  const need = (maxCurv / 15) * k.speed;
  const avail = k.stats.handling * (k.drift.dir ? 0.88 : (1 - 0.5 * Math.min(1, k.speed / 28)) * (k.surf === 'tierra' ? 0.86 : 1));
  const hwHere = tr.samples[i % tr.N].hw ?? tr.half;
  const nearEdge = Math.abs(k.lateral) > hwHere - 1.5;
  if (need > avail * (nearEdge ? 0.85 : 1.1)) {
    ctrl.throttle = 0;
    if (need > avail * 1.45 && k.speed > 13) ctrl.brake = 0.7;
  }

  // derrape en curvas largas
  const sharp = Math.abs(curv);
  // derrapando hacia el borde interior: soltar para no salirse
  const insideEdge = k.drift.dir !== 0 && Math.sign(k.lateral * dir) === k.drift.dir && Math.abs(k.lateral) > hwHere - 2.5;
  if (insideEdge) ctrl.drift = false;
  else if (k.drift.dir !== 0) ctrl.drift = (sharp > 0.12 && Math.sign(-curv) === k.drift.dir) || (Math.abs(diff) > 0.25 && Math.sign(-diff) === k.drift.dir);
  else ctrl.drift = sharp > 0.28 && k.speed > 14 && Math.abs(diff) < 0.7 && rng() < 0.5 + k.skill * 0.4;

  // truco en rampa: los buenos pilotos lo clavan más a menudo
  if (k.onRamp) {
    if (k.aiTrickRoll === undefined) k.aiTrickRoll = rng() < 0.35 + k.skill * 0.45;
    ctrl.drift = k.aiTrickRoll && k.rampRel > 0.7;
  } else if (!k.airborne) k.aiTrickRoll = undefined;

  // atascado: marcha atrás
  if (race.phase !== 'countdown' && k.speed < 2 && k.spin <= 0 && !wait) k.aiStuck += dt; else k.aiStuck = 0;
  if (k.aiStuck > 1.2) { k.aiReverse = 1.0; k.aiStuck = 0; }
  if (k.aiReverse > 0) {
    k.aiReverse -= dt;
    ctrl.throttle = 0; ctrl.brake = 1; ctrl.steer = -ctrl.steer; ctrl.drift = false;
  }

  aiItems(k, race, dt, rng, ctrl);
  return ctrl;
}

/**
 * Copa Vértigo. Junto a un precipicio la IA se separa del borde (los buenos, más), pero a veces se le va
 * (más a los flojos) y se cae. Antes de cada camino alternativo decide si lo coge, y entonces sigue su trazado.
 * Los buenos pilotos esperan si la plataforma de delante está hundida.
 */
function vertigo(k, race, dt, rng, tgt, off, lookDist) {
  const tr = race.track, skill = k.skill ?? 0.5;
  let tx, tz;
  // bordes sin muro: margen de seguridad, salvo un despiste de vez en cuando
  const sideV = (sd) => edgeOf(tr, tgt, sd) !== 'wall';
  const zi = tgt.zone;
  if (zi !== k.aiZone) {
    k.aiZone = zi;
    k.aiSlip = (sideV(1) || sideV(-1)) && rng() < 0.03 + 0.13 * (1 - skill) ? (sideV(1) ? 1 : -1) * (0.8 + rng() * 0.6) : 0;
    k.aiSlipT = 0.6 + rng() * 2;
    k.aiWaitOk = rng() < 0.45 + skill * 0.5;
  }
  const m = 1.5 + skill * 2;
  if (sideV(1)) off = Math.min(off, tgt.hw - m);
  if (sideV(-1)) off = Math.max(off, -tgt.hw + m);
  if (k.aiSlip) { k.aiSlipT -= dt; if (k.aiSlipT < 0) off += (tgt.hw + 9) * Math.sign(k.aiSlip) * Math.min(1, -k.aiSlipT * 2); if (k.aiSlipT < -1.5) k.aiSlip = 0; }
  tx = tgt.x + tgt.nx * off; tz = tgt.z + tgt.nz * off;
  // caminos alternativos (route): elegir uno al acercarse y seguirlo
  k.aiRoutes ??= {};
  tr.shortcuts.forEach((sc, idx) => {
    if (!sc.route) return;
    const da = mod(sc.sFrom - k.s, tr.length), lap = k.lap || 0;
    if (da < 60 && k.aiRoutes[idx] !== lap) { k.aiRoutes[idx] = lap; k['aiTake' + idx] = rng() < (sc.ai ?? 0.5) * (0.6 + skill * 0.8); }
    if (!k['aiTake' + idx]) return;
    const q = tr.shortcutAt(k.x, k.z);
    let along = -1;
    if (q && q.idx === idx && q.d < sc.w / 2 + 3) along = q.t * sc.len + lookDist;
    else if (da < lookDist + 2) along = lookDist - da;
    if (along < 0) return;
    if (along >= sc.len) { if (q && q.idx === idx && q.t > 0.97) k['aiTake' + idx] = false; return; }
    let j = 0; while (j < sc.cum.length - 2 && sc.cum[j + 1] < along) j++;
    const u = (along - sc.cum[j]) / (sc.cum[j + 1] - sc.cum[j] || 1);
    tx = sc.pts[j][0] + (sc.pts[j + 1][0] - sc.pts[j][0]) * u; tz = sc.pts[j][1] + (sc.pts[j + 1][1] - sc.pts[j][1]) * u;
  });
  // plataformas: ¿la de delante estará abajo cuando llegue?
  let wait = false;
  const here = tr.sampleAt(k.s);
  if (k.aiWaitOk && !(here.zone >= 0 && tr.zones[here.zone].platform)) { // ya encima: ¡a correr!
    // ¿estarán todas arriba mientras paso por encima? (contando con que acelera hasta ~20 m/s)
    const v = Math.max(20, k.speed), t0 = tr.clock || 0;
    const isPl = (d) => { const p = tr.sampleAt(k.s + d); return p.zone >= 0 && !!tr.zones[p.zone].platform; };
    let d0 = -1;
    for (let d = 4; d <= 34; d += 3) if (isPl(d)) { d0 = d; break; } // solo se espera justo antes de la primera
    if (d0 > 0) for (let d = d0; d <= d0 + 110 && isPl(d); d += 3) {
      const p = tr.sampleAt(k.s + d);
      if (platformDrop(tr, p, t0 + d / v) < -0.05 || platformDrop(tr, p, t0 + d / v + 0.35) < -0.05) { wait = true; break; }
    }
  }
  return { tx, tz, wait };
}

/** Cuándo y hacia dónde usar el objeto que lleva. */
function aiItems(k, race, dt, rng, ctrl) {
  if (k.item === 'nitro' && k.nitro > 0) { ctrl.item = !k.prevItemBtn && rng() < 0.4 + k.skill * 0.4; return; } // machacar la tecla
  if (k.item) {
    k.aiItemHold -= dt;
    if (k.aiItemHold <= 0) {
      const battle = race.mode === 'battle';
      const behind = battle ? !!nearestAhead(k, race, 18, -1) : race.karts.some((o) => o !== k && !o.out && o.progress < k.progress && k.progress - o.progress < 18);
      const ahead = battle ? !!nearestAhead(k, race, 40) : race.karts.some((o) => o !== k && !o.out && o.progress > k.progress && o.progress - k.progress < 40);
      const anyAhead = battle || race.karts.some((o) => o !== k && o.progress > k.progress && !o.finished);
      const it = k.item;
      let use = false, back = false;
      if (it === 'aceite' || it === 'platano' || it === 'platanos' || it === 'platanos2') { use = behind || ahead || k.aiItemHold < -6; back = !ahead || behind; }
      else if (it === 'bomba') { use = behind || ahead || k.aiItemHold < -6; back = behind && !ahead; }
      else if (it === 'misil') { use = ahead || behind || k.aiItemHold < -4; back = !ahead && behind; }
      else if (it === 'tinta' || it === 'rayo') use = anyAhead || k.aiItemHold < -5;
      else if (it === 'hielo') { use = ahead || behind || k.aiItemHold < -4; back = !ahead && behind; }
      else if (it === 'iman') use = race.karts.some((o) => o !== k && o.progress > k.progress && o.progress - k.progress < 60) || k.aiItemHold < -6;
      else if (it === 'fantasma') use = race.karts.some((o) => o.progress > k.progress && o.item) || behind || k.aiItemHold < -6;
      else if (it === 'cometa') use = !k.onRamp && !k.airborne;
      else if (it === 'boomerang' || it === 'boomerang2') { use = ahead || behind || k.aiItemHold < -5; back = !ahead && behind; }
      else if (it === 'nube') use = !k.cloud;
      else if (it === 'nitro') use = !k.airborne && k.aiItemHold < -0.5; // en cuanto puede
      else if (it === 'serpiente') use = race.mode === 'battle' ? !!nearestAhead(k, race, 60) || k.aiItemHold < -4 : k.place > 0 || k.aiItemHold < -12; // primero: se la guarda un rato
      else use = true;
      if (use) { if (back) ctrl.itemBack = true; else ctrl.item = true; k.aiItemHold = 1.5 + rng() * 3; }
    }
  }
}

/**
 * Explanada abierta: no hay trazada que seguir. Cada paso la IA decide un objetivo según la regla (ir a por
 * alguien, huir de alguien, coger la corona, monedas o cajas) y prueba 16 rumbos: se queda con el que más
 * la acerca a su objetivo (o más la aleja de quien huye) sin meterse contra el muro ni las rocas.
 */
const ARENA_DIRS = 16, ARENA_LOOK = 14;
function arenaControl(k, race, dt, rng, ctrl) {
  const tr = race.track, rule = race.rule || 'globos';
  const rivals = race.karts.filter((o) => o !== k && !o.out);
  const near = (list) => { let b = null, bd = Infinity; for (const o of list) { const d = (o.x - k.x) ** 2 + (o.z - k.z) ** 2; if (d < bd) { bd = d; b = o; } } return b ? [b, Math.sqrt(bd)] : [null, Infinity]; };
  let goal = null, flee = null;
  const boxes = race.boxes.filter((b) => b.active);
  const wander = () => {
    if (!k.item && boxes.length) return near(boxes)[0];
    k.aiWanderT = (k.aiWanderT || 0) - dt;
    if (!k.aiWander || k.aiWanderT <= 0) {
      const a = rng() * Math.PI * 2, d = 10 + rng() * (tr.outerR - 22);
      k.aiWander = { x: d * Math.sin(a), z: d * Math.cos(a) }; k.aiWanderT = 3 + rng() * 3;
    }
    return k.aiWander;
  };
  const visible = rivals.filter((o) => !(o.ghost > 0));
  if (rule === 'corona') {
    const h = race.karts.find((o) => o.crown && !o.out);
    if (k.crown) { const [t, d] = near(visible); if (t && d < 28) flee = t; else goal = wander(); }
    else if (h) goal = h;
    else goal = race.crown;
  } else if (rule === 'monedas') {
    const cs = [...race.coins.filter((c) => c.active), ...race.drops.filter((d) => d.t > 0.5)];
    goal = near(cs)[0] || wander();
  } else if (rule === 'infeccion') {
    if (k.infected) goal = near(visible.filter((o) => !o.infected))[0] || wander();
    else { const [t, d] = near(visible.filter((o) => o.infected)); if (t && d < 32) flee = t; else goal = wander(); }
  } else if (rule === 'bomba') {
    if (k.bomb > 0) goal = near(visible)[0] || wander();
    else { const h = visible.find((o) => o.bomb > 0), d = h ? Math.hypot(h.x - k.x, h.z - k.z) : Infinity; if (h && d < 26) flee = h; else goal = wander(); }
  } else { // globos: a por el más cercano, o a por cajas si no lleva nada
    const [t, d] = near(visible);
    goal = k.item && t ? t : !k.item && boxes.length && d > 15 ? near(boxes)[0] : t || wander();
  }
  // los menos hábiles a veces se despistan y van un rato a lo suyo
  if (k.aiDistract > 0) k.aiDistract -= dt;
  else if (rng() < dt * 0.15 * (1.1 - (k.skill || 0.9))) k.aiDistract = 1.5;
  if (k.aiDistract > 0 && !flee) goal = wander();
  // a por un kart: apuntar a donde estará dentro de un momento (si no, siempre llega tarde)
  if (goal?.stats) { const d = Math.hypot(goal.x - k.x, goal.z - k.z), lead = Math.min(0.8, d / Math.max(15, k.speed + 8)); goal = { x: goal.x + Math.sin(goal.heading) * goal.speed * lead, z: goal.z + Math.cos(goal.heading) * goal.speed * lead, kart: true }; }
  // elegir rumbo
  let best = k.heading, bs = -Infinity;
  const lim = tr.outerR - 5;
  for (let i = 0; i < ARENA_DIRS; i++) {
    const h = (i / ARENA_DIRS) * Math.PI * 2;
    const dx = Math.sin(h), dz = Math.cos(h);
    const px = k.x + dx * ARENA_LOOK, pz = k.z + dz * ARENA_LOOK;
    let sc = 0;
    if (flee) sc += Math.hypot(px - flee.x, pz - flee.z) * 1.5;
    else if (goal) sc -= Math.hypot(px - goal.x, pz - goal.z);
    // muro exterior
    for (const f of [0.5, 1]) { const r = Math.hypot(k.x + dx * ARENA_LOOK * f, k.z + dz * ARENA_LOOK * f); if (r > lim) sc -= (r - lim) * 6; }
    // rocas: distancia del tramo de rumbo a cada roca
    for (const o of tr.solids) {
      const ox = o.x - k.x, oz = o.z - k.z, along = ox * dx + oz * dz;
      if (along < 0 || along > ARENA_LOOK + o.r) continue;
      const side = Math.abs(ox * dz - oz * dx), m = o.r + 2.2;
      if (side < m) sc -= (m - side) * 8 * (1 - along / (ARENA_LOOK + o.r + 4));
    }
    sc -= Math.abs(wrapAngle(h - k.heading)) * 2.5; // no cambiar de idea a cada momento
    if (sc > bs) { bs = sc; best = h; }
  }
  const diff = wrapAngle(best - k.heading);
  ctrl.steer = Math.max(-1, Math.min(1, -diff * 2.4));
  if (k.ink > 0) ctrl.steer = Math.max(-1, Math.min(1, ctrl.steer + Math.sin(race.time * 3.1 + k.id) * 0.45));
  if (Math.abs(diff) > 1.6 && k.speed > 14) { ctrl.throttle = 0.3; ctrl.brake = 0.4; }
  // muy cerca del objetivo quieto (corona en el suelo, moneda): no pasarse de largo
  if (goal && !goal.kart && Math.hypot(goal.x - k.x, goal.z - k.z) < 6 && Math.abs(diff) > 0.8) ctrl.throttle = 0.4;
  // atascado: marcha atrás
  if (k.speed < 2 && k.spin <= 0) k.aiStuck += dt; else k.aiStuck = 0;
  if (k.aiStuck > 1.2) { k.aiReverse = 1.0; k.aiStuck = 0; }
  if (k.aiReverse > 0) { k.aiReverse -= dt; ctrl.throttle = 0; ctrl.brake = 1; ctrl.steer = -ctrl.steer; }
  aiItems(k, race, dt, rng, ctrl);
  return ctrl;
}

/**
 * Batalla: de vez en cuando la IA da media vuelta, sobre todo si el rival más cercano le queda más cerca
 * yendo en sentido contrario (así no dan vueltas siempre en la misma dirección).
 */
function battleTurn(k, race, dt, rng) {
  if (k.aiTurnT === undefined) k.aiTurnT = 3 + rng() * 6;
  k.aiTurnT -= dt;
  if (k.aiTurnT > 0 || k.spin > 0 || k.airborne) return;
  k.aiTurnT = 5 + rng() * 8;
  const L = race.track.length, dir = k.aiDir || 1;
  let fwd = Infinity, bwd = Infinity;
  for (const o of race.karts) {
    if (o === k || o.out || o.ghost > 0) continue;
    const da = mod(o.s - k.s, L); // distancia por la pista en el sentido normal del circuito
    const f = dir > 0 ? da : L - da, b = L - f;
    fwd = Math.min(fwd, f); bwd = Math.min(bwd, b);
  }
  if ((bwd < fwd * 0.7 && bwd < 90) || rng() < 0.2) { k.aiDir = -dir; k.aiTurnT += 2; }
}

/** Rival más cercano (no eliminado) delante (side = 1) o detrás (side = −1) a menos de maxD metros. */
function nearestAhead(k, race, maxD, side = 1) {
  const fx = Math.sin(k.heading) * side, fz = Math.cos(k.heading) * side;
  let best = null, bd = maxD;
  for (const o of race.karts) {
    if (o === k || o.out || o.ghost > 0) continue;
    const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * fx + dz * fz) > d * 0.5) { bd = d; best = o; }
  }
  return best;
}

/** Ajuste suave de velocidad máxima para mantener la carrera reñida. */
export function rubberBand(k, player) {
  if (!player || k === player) return 1;
  const gap = player.progress - k.progress; // >0: la IA va detrás
  const adj = Math.max(-0.07, Math.min(0.08, gap / 160 * 0.08));
  return k.skill * (1 + adj);
}
