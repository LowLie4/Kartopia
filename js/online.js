// Kartopía online: codificación de paquetes e interpolación. Lógica pura (sin DOM).
import { ITEM_IDS } from './race.js';
import { wrapAngle } from './track.js';

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// Eventos del anfitrión que interesan a los invitados (sonidos, mensajes y efectos sobre su kart)
export const NET_EVENTS = new Set(['draft', 'beep', 'go', 'lap', 'finish', 'boom', 'shrunk', 'inked', 'use', 'hit', 'block', 'box', 'gotItem', 'bump', 'coin', 'stolen', 'magnetSteal', 'eliminated', 'balloon', 'zap', 'cloudPass', 'catch', 'chat',
  'crown', 'crownDrop', 'coinDrop', 'infect', 'bombGet', 'bombPass', 'bombBoom', 'fall', 'splash', 'respawn', 'geyser', 'nitro']);
export const PROJ_TYPES = ['misil', 'bomba', 'charco', 'hielo', 'boomerang', 'platano', 'serpiente'];

/** Instantánea del anfitrión → invitados. */
export function encodeSnap(race, events) {
  return {
    t: 's', tm: r3(race.time), ph: race.phase, cd: r2(race.countdown), rt: r2(race.raceTime), gt: race.graceT != null ? r2(race.graceT) : -1, mt: r2(race.modeT || 0),
    k: race.karts.map((k) => [k.id, r2(k.x), r2(k.z), r2(k.y), r3(k.heading), r2(k.speed), r2(k.slide), r2(k.tilt),
      k.drift.dir, r2(k.drift.charge), r2(k.boost), r2(k.spin), r2(k.shrink), r2(k.shield),
      k.item ? ITEM_IDS.indexOf(k.item) : -1, r2(k.roulette), k.lap, r1(k.progress), k.place,
      k.finished ? 1 : 0, r2(k.finishTime), k.offroad ? 1 : 0, r2(k._steer || 0), k.airborne ? 1 : 0, k.coins || 0, r2(k.trickAnim || 0), r2(k.star || 0), r2(k.ink || 0),
      r2(Math.max(0, k.magnet || 0)), r2(Math.max(0, k.ghost || 0)), r2(Math.max(0, k.frozen || 0)),
      k.item2 ? ITEM_IDS.indexOf(k.item2) : -1, r2(k.roulette2 || 0), r2(Math.max(0, k.cloud || 0)), k.out ? 1 : 0, k.balloons || 0,
      r1(k.score || 0), (k.crown ? 1 : 0) | (k.infected ? 2 : 0), r1(Math.max(0, k.bomb || 0)), r2(Math.max(0, k.respawn || 0)), r2(Math.max(0, k.nitro || 0))]),
    b: race.boxes.map((b) => (b.active ? 1 : 0)).join(''),
    c: (race.coins || []).map((c) => (c.active ? 1 : 0)).join(''),
    p: race.projectiles.map((p) => [p.id, Math.max(0, PROJ_TYPES.indexOf(p.type)), r2(p.x), r2(p.y), r2(p.z), r3(p.heading || 0), r2(p.t), p.fuse || 0, p.target ?? -1]),
    h: race.hazards.map((h) => [h.id, r2(h.x), r2(h.z), h.type === 'platano' ? 1 : 0]),
    e: race.effects.map((e) => [e.id, e.type, r2(e.x || 0), r2(e.z || 0), r2(e.t), e.life, e.r || 0]),
    // reglas de la explanada: corona (x, z, quién la lleva) y monedas soltadas
    cw: race.crown ? [r2(race.crown.x), r2(race.crown.z), race.crown.holder] : 0,
    dr: (race.drops || []).map((d) => [d.id, r2(d.x), r2(d.z), r2(d.t)]),
    ev: events,
  };
}

/** Pose de un kart que conduce un invitado → anfitrión. */
export function encodePose(k) {
  return [r2(k.x), r2(k.z), r2(k.y), r3(k.heading), r2(k.speed), r2(k.slide), r2(k.tilt), k.drift.dir, r2(k.drift.charge),
    r2(k.boost), r2(k.spin), k.offroad ? 1 : 0, k.airborne ? 1 : 0, r2(k._steer || 0), r2(k.trickAnim || 0), r2(Math.max(0, k.respawn || 0))];
}

export function applyPose(k, a, track) {
  [k.x, k.z, k.y, k.heading, k.speed, k.slide, k.tilt] = a;
  k.drift.dir = a[7]; k.drift.charge = a[8]; k.boost = a[9]; k.spin = a[10];
  k.offroad = !!a[11]; k.airborne = !!a[12]; k._steer = a[13]; k.trickAnim = Number.isFinite(a[14]) ? a[14] : 0;
  k.respawn = a[15] || 0; // lo lleva el dron (Copa Vértigo)
  const n = track.nearest(k.x, k.z, k.hint);
  k.hint = n.i; k.s = n.s; k.lateral = n.lateral;
  k.gy = track.special ? track.heightAt(k.x, k.z, n.i) : 0;
}

/** Campos que decide el anfitrión (también para el kart propio del invitado). */
export function applyHostFields(k, a, keepItem) {
  k.shrink = a[12]; k.shield = a[13];
  if (!keepItem) { k.item = a[14] >= 0 ? ITEM_IDS[a[14]] : null; k.item2 = a[31] >= 0 ? ITEM_IDS[a[31]] : null; }
  k.roulette = a[15]; k.lap = a[16]; k.progress = a[17]; k.place = a[18];
  k.finished = !!a[19]; k.finishTime = a[20]; k.coins = a[24] || 0;
  k.star = a[26] || 0; k.ink = a[27] || 0;
  k.magnet = a[28] || 0; k.ghost = a[29] || 0; k.frozen = a[30] || 0;
  k.roulette2 = a[32] || 0; k.cloud = a[33] || 0; k.out = !!a[34]; k.balloons = a[35] || 0;
  k.score = a[36] || 0; k.crown = !!(a[37] & 1); k.infected = !!(a[37] & 2); k.bomb = a[38] || 0; k.nitro = a[40] || 0;
}

/** Estado visual completo de un kart ajeno, interpolado entre dos instantáneas. */
export function applyInterpolated(k, a, b, f) {
  const L = (i) => a[i] + (b[i] - a[i]) * f;
  k.x = L(1); k.z = L(2); k.y = L(3);
  k.heading = wrapAngle(a[4] + wrapAngle(b[4] - a[4]) * f);
  k.speed = L(5); k.slide = L(6); k.tilt = L(7);
  k.drift.dir = b[8]; k.drift.charge = b[9]; k.boost = b[10]; k.spin = b[11];
  applyHostFields(k, b, false);
  k.offroad = !!b[21]; k._steer = b[22]; k.airborne = !!b[23]; k.trickAnim = b[25] || 0; k.respawn = b[39] || 0;
}

/**
 * Reloj remoto estimado: offset = reloj_remoto - reloj_local.
 * `best` sigue al paquete con menos latencia (se relaja despacio por si el reloj deriva) y
 * `used` se acerca a `best` como mucho un 5 % del tiempo transcurrido, para que el tiempo de
 * render nunca dé saltos (los saltos se veían como tirones de los karts ajenos).
 */
export class RemoteClock {
  constructor() { this.best = null; this.used = null; this.lastRecv = 0; this.lastUse = null; }
  observe(remoteT, now) {
    const sample = remoteT - now;
    if (this.best == null) { this.best = sample; this.used = sample; }
    else this.best = Math.max(sample, this.best - (now - this.lastRecv) * 0.02);
    this.lastRecv = now;
  }
  offset(now) {
    if (this.used == null) return 0;
    const el = this.lastUse == null ? 0 : Math.max(0, now - this.lastUse);
    this.lastUse = now;
    const d = this.best - this.used;
    if (Math.abs(d) > 0.5) this.used = this.best; // salto enorme (pestaña dormida…): recolocar
    else this.used += Math.max(-0.05 * el, Math.min(0.05 * el, d));
    return this.used;
  }
}

/** Interpola dos poses de kart (formato encodePose). */
export function lerpPose(a, b, f) {
  const out = b.slice();
  for (const i of [0, 1, 2, 4, 5, 6]) out[i] = a[i] + (b[i] - a[i]) * f;
  out[3] = wrapAngle(a[3] + wrapAngle(b[3] - a[3]) * f);
  return out;
}

/** Poses que envía un invitado, para que el anfitrión las muestre suaves (con ~0,1 s de retraso). */
export class PoseBuffer {
  constructor(delay = 0.1) { this.list = []; this.clock = new RemoteClock(); this.delay = delay; }
  push(pose, ts, now) {
    if (!Number.isFinite(ts)) ts = now;
    this.clock.observe(ts, now);
    this.list.push([ts, pose]);
    if (this.list.length > 30) this.list.shift();
  }
  sample(now) {
    const L = this.list;
    if (!L.length) return null;
    const target = now + this.clock.offset(now) - this.delay;
    for (let i = L.length - 1; i > 0; i--) {
      if (L[i - 1][0] <= target) {
        const [ta, a] = L[i - 1], [tb, b] = L[i];
        if (target >= tb) return b;
        return lerpPose(a, b, tb > ta ? (target - ta) / (tb - ta) : 1);
      }
    }
    return L[0][1];
  }
}

/** Búfer de instantáneas con reloj estimado del anfitrión. */
export class SnapBuffer {
  constructor(delay = 0.1) { this.snaps = []; this.clock = new RemoteClock(); this.delay = delay; }
  push(snap, now) {
    snap.byId = new Map(snap.k.map((a) => [a[0], a]));
    snap.recv = now;
    this.clock.observe(snap.tm, now);
    this.snaps.push(snap);
    if (this.snaps.length > 40) this.snaps.shift();
  }
  latest() { return this.snaps[this.snaps.length - 1]; }
  /** Devuelve [a, b, f] para el instante de render. */
  sample(now) {
    const s = this.snaps;
    if (!s.length) return null;
    const target = now + this.clock.offset(now) - this.delay;
    for (let i = s.length - 1; i > 0; i--) {
      if (s[i - 1].tm <= target) {
        const a = s[i - 1], b = s[i];
        const f = b.tm > a.tm ? Math.min(1, Math.max(0, (target - a.tm) / (b.tm - a.tm))) : 1;
        return [a, b, f];
      }
    }
    return [s[0], s[0], 0];
  }
}
