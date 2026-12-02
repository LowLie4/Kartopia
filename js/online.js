// Kartopía online: codificación de paquetes e interpolación. Lógica pura (sin DOM).
import { ITEM_IDS } from './race.js';
import { wrapAngle } from './track.js';

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// Eventos del anfitrión que interesan a los invitados (sonidos, mensajes y efectos sobre su kart)
export const NET_EVENTS = new Set(['beep', 'go', 'lap', 'finish', 'boom', 'shrunk', 'use', 'hit', 'block', 'box', 'gotItem', 'bump', 'coin']);

/** Instantánea del anfitrión → invitados. */
export function encodeSnap(race, events) {
  return {
    t: 's', tm: r3(race.time), ph: race.phase, cd: r2(race.countdown), rt: r2(race.raceTime),
    k: race.karts.map((k) => [k.id, r2(k.x), r2(k.z), r2(k.y), r3(k.heading), r2(k.speed), r2(k.slide), r2(k.tilt),
      k.drift.dir, r2(k.drift.charge), r2(k.boost), r2(k.spin), r2(k.shrink), r2(k.shield),
      k.item ? ITEM_IDS.indexOf(k.item) : -1, r2(k.roulette), k.lap, r1(k.progress), k.place,
      k.finished ? 1 : 0, r2(k.finishTime), k.offroad ? 1 : 0, r2(k._steer || 0), k.airborne ? 1 : 0, k.coins || 0, r2(k.trickAnim || 0)]),
    b: race.boxes.map((b) => (b.active ? 1 : 0)).join(''),
    c: (race.coins || []).map((c) => (c.active ? 1 : 0)).join(''),
    p: race.projectiles.map((p) => [p.id, p.type === 'misil' ? 0 : 1, r2(p.x), r2(p.y), r2(p.z), r3(p.heading || 0), r2(p.t), p.fuse || 0]),
    h: race.hazards.map((h) => [h.id, r2(h.x), r2(h.z)]),
    e: race.effects.map((e) => [e.id, e.type, r2(e.x || 0), r2(e.z || 0), r2(e.t), e.life, e.r || 0]),
    ev: events,
  };
}

/** Pose de un kart que conduce un invitado → anfitrión. */
export function encodePose(k) {
  return [r2(k.x), r2(k.z), r2(k.y), r3(k.heading), r2(k.speed), r2(k.slide), r2(k.tilt), k.drift.dir, r2(k.drift.charge),
    r2(k.boost), r2(k.spin), k.offroad ? 1 : 0, k.airborne ? 1 : 0, r2(k._steer || 0), r2(k.trickAnim || 0)];
}

export function applyPose(k, a, track) {
  [k.x, k.z, k.y, k.heading, k.speed, k.slide, k.tilt] = a;
  k.drift.dir = a[7]; k.drift.charge = a[8]; k.boost = a[9]; k.spin = a[10];
  k.offroad = !!a[11]; k.airborne = !!a[12]; k._steer = a[13]; k.trickAnim = Number.isFinite(a[14]) ? a[14] : 0;
  const n = track.nearest(k.x, k.z, k.hint);
  k.hint = n.i; k.s = n.s; k.lateral = n.lateral;
}

/** Campos que decide el anfitrión (también para el kart propio del invitado). */
export function applyHostFields(k, a, keepItem) {
  k.shrink = a[12]; k.shield = a[13];
  if (!keepItem) k.item = a[14] >= 0 ? ITEM_IDS[a[14]] : null;
  k.roulette = a[15]; k.lap = a[16]; k.progress = a[17]; k.place = a[18];
  k.finished = !!a[19]; k.finishTime = a[20]; k.coins = a[24] || 0;
}

/** Estado visual completo de un kart ajeno, interpolado entre dos instantáneas. */
export function applyInterpolated(k, a, b, f) {
  const L = (i) => a[i] + (b[i] - a[i]) * f;
  k.x = L(1); k.z = L(2); k.y = L(3);
  k.heading = wrapAngle(a[4] + wrapAngle(b[4] - a[4]) * f);
  k.speed = L(5); k.slide = L(6); k.tilt = L(7);
  k.drift.dir = b[8]; k.drift.charge = b[9]; k.boost = b[10]; k.spin = b[11];
  applyHostFields(k, b, false);
  k.offroad = !!b[21]; k._steer = b[22]; k.airborne = !!b[23]; k.trickAnim = b[25] || 0;
}

/** Búfer de instantáneas con reloj estimado del anfitrión. */
export class SnapBuffer {
  constructor(delay = 0.1) { this.snaps = []; this.offset = null; this.delay = delay; this.lastRecv = 0; }
  push(snap, now) {
    snap.byId = new Map(snap.k.map((a) => [a[0], a]));
    snap.recv = now;
    const sample = snap.tm - now;
    // el máximo corresponde al paquete con menos latencia; se relaja poco a poco por si el reloj deriva
    if (this.offset == null) this.offset = sample;
    else this.offset = Math.max(sample, this.offset - (now - this.lastRecv) * 0.02);
    this.lastRecv = now;
    this.snaps.push(snap);
    if (this.snaps.length > 40) this.snaps.shift();
  }
  latest() { return this.snaps[this.snaps.length - 1]; }
  /** Devuelve [a, b, f] para el instante de render. */
  sample(now) {
    const s = this.snaps;
    if (!s.length) return null;
    const target = now + this.offset - this.delay;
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
