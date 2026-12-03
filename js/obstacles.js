// Obstáculos móviles de la Copa Trueno. Lógica pura: su posición depende solo del tiempo de carrera,
// así que el anfitrión y los invitados los ven en el mismo sitio sin mandarlos por red.
//   roca:   pedrusco que cruza la pista rodando de un lado a otro (Mina Dorada)
//   mazo:   bola con pinchos colgada de un pórtico que se balancea de lado a lado (Castillo Encantado)
//   piston: bloque que cae de golpe sobre un carril y vuelve a subir; su sombra avisa (Estación Orbital)
import { mod } from './track.js';

export const PISTON_UP = 7, PISTON_HALF = 2.8;

/** Tiempo de los obstáculos: sigue corriendo durante la cuenta atrás (de −3 a 0) para que ya se muevan. */
export function obstacleTime(race) { return race.phase === 'countdown' ? -race.countdown : race.raceTime; }

/** Normaliza las definiciones de la pista: { type, s, lat, period, phase, ... }. */
export function buildObstacles(track, defs = []) {
  const half = track.def.width / 2;
  return defs.map((d, i) => {
    const s = d.at * track.length, p = track.sampleAt(s);
    return { i, type: d.type, s, p, period: d.period || (d.type === 'piston' ? 3.2 : d.type === 'mazo' ? 3.4 : 4.2),
      phase: d.phase || 0, lat: (d.lane || 0) * half, reach: d.reach ?? (half - 2.2) };
  });
}

/** Estado en el instante t: posición (x, y, z), radio de choque y si ahora mismo hace daño. */
export function obstacleState(o, t) {
  const { p } = o;
  const u = mod(t / o.period + o.phase, 1);
  if (o.type === 'roca') {
    // va y viene a velocidad constante (onda triangular) y frena un poco en los extremos
    const tri = u < 0.5 ? u * 4 - 1 : 3 - u * 4;
    const lat = o.reach * Math.sin(tri * Math.PI / 2);
    return { x: p.x + p.nx * lat, y: 2.1, z: p.z + p.nz * lat, r: 2.3, danger: true, lat, roll: tri * o.reach / 2.1 };
  }
  if (o.type === 'mazo') {
    const ang = Math.sin(u * Math.PI * 2) * 1.05; // ángulo del péndulo
    const len = 9, lat = Math.sin(ang) * len, y = 10.5 - Math.cos(ang) * len;
    return { x: p.x + p.nx * lat, y, z: p.z + p.nz * lat, r: 2.0, danger: y < 2.6, lat, ang };
  }
  // pistón: arriba quieto, aviso, cae, abajo, sube
  const T = o.period, tt = u * T, down = 0.7, fall = 0.18, rise = 0.5, warn = 0.9;
  const upT = T - down - fall - rise;
  let y, warning = false;
  if (tt < upT) { y = PISTON_UP; warning = tt > upT - warn; }
  else if (tt < upT + fall) { const f = (tt - upT) / fall; y = PISTON_UP * (1 - f * f); }
  else if (tt < upT + fall + down) y = 0;
  else y = PISTON_UP * (tt - upT - fall - down) / rise;
  return { x: p.x + p.nx * o.lat, y, z: p.z + p.nz * o.lat, r: PISTON_HALF, danger: y < 1.6, warning, lat: o.lat, slam: tt >= upT + fall && tt < upT + fall + 0.1 };
}

/** ¿El kart choca con el obstáculo? (el pistón es cuadrado; los otros, esferas). */
export function hitsObstacle(o, st, k) {
  const ky = k.y - (o.p.y || 0); // altura sobre el suelo del obstáculo (y de obstacleState es relativa)
  if (!st.danger || ky > 3.5) return false;
  if (o.type === 'piston') {
    const dx = k.x - st.x, dz = k.z - st.z;
    const a = Math.abs(dx * o.p.tx + dz * o.p.tz), b = Math.abs(dx * o.p.nx + dz * o.p.nz);
    return a < st.r + 0.9 && b < st.r + 0.9;
  }
  return (k.x - st.x) ** 2 + (k.z - st.z) ** 2 < (st.r + 1.1) ** 2 && Math.abs(ky + 0.8 - st.y) < st.r + 1.2;
}
