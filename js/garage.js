// Garaje: personajes, chasis, ruedas y pinturas originales. Cada jugador monta una combinación
// (build) y sus estadísticas son la suma de las tres piezas. Lógica pura: sin Three.js ni DOM.

// pts: spd (velocidad), acc (aceleración), han (manejo), wgt (peso), off (todoterreno). Escala 1..5.
export const CHARACTERS = [
  { id: 'zumba', name: 'Zumba', desc: 'Abeja equilibrada', weight: 'medio', body: 0xffc928, head: 0xffd94a, accent: 0x222222,
    acc: 'antenas', pts: { spd: 2, acc: 3, han: 3, wgt: 3, off: 3 }, voice: { f: 520, type: 'sawtooth', wob: 40 }, kart: 0, wheels: 0 },
  { id: 'rocco', name: 'Rocco', desc: 'Robot pesado y rápido', weight: 'pesado', body: 0x7d8b99, head: 0xb8c4cf, accent: 0x29e6ff,
    acc: 'antenaRobot', pts: { spd: 5, acc: 1, han: 1, wgt: 5, off: 2 }, voice: { f: 220, type: 'square', wob: 0 }, kart: 2, wheels: 1 },
  { id: 'lima', name: 'Lima', desc: 'Rana muy ágil', weight: 'ligero', body: 0x3fbf4f, head: 0x6fe07a, accent: 0xffffff,
    acc: 'ojosSaltones', pts: { spd: 1, acc: 4, han: 5, wgt: 1, off: 3 }, voice: { f: 300, type: 'triangle', wob: 120 }, kart: 4, wheels: 3 },
  { id: 'brasa', name: 'Brasa', desc: 'Dragoncito veloz', weight: 'pesado', body: 0xe0392b, head: 0xff6b4a, accent: 0xffd23f,
    acc: 'cuernos', pts: { spd: 4, acc: 2, han: 2, wgt: 4, off: 2 }, voice: { f: 160, type: 'sawtooth', wob: 30 }, kart: 5, wheels: 0 },
  { id: 'nube', name: 'Nube', desc: 'Borreguito con gran aceleración', weight: 'ligero', body: 0xf3f3f3, head: 0xffffff, accent: 0x333333,
    acc: 'lana', pts: { spd: 1, acc: 5, han: 3, wgt: 2, off: 3 }, voice: { f: 440, type: 'triangle', wob: 60 }, kart: 4, wheels: 0 },
  { id: 'tako', name: 'Tako', desc: 'Pulpo de buen manejo', weight: 'ligero', body: 0x9b4dca, head: 0xc77dff, accent: 0xffffff,
    acc: 'tentaculos', pts: { spd: 2, acc: 3, han: 5, wgt: 2, off: 2 }, voice: { f: 360, type: 'sine', wob: 90 }, kart: 0, wheels: 1 },
  { id: 'coco', name: 'Coco', desc: 'Mono todoterreno', weight: 'medio', body: 0x8a5a2b, head: 0xb07a45, accent: 0xf0d2a8,
    acc: 'orejas', pts: { spd: 3, acc: 3, han: 3, wgt: 3, off: 5 }, voice: { f: 600, type: 'square', wob: 150 }, kart: 3, wheels: 2 },
  { id: 'kiwi', name: 'Kiwi', desc: 'Pájaro explosivo', weight: 'ligero', body: 0x9ccc3a, head: 0xc7ef5c, accent: 0xff8c1a,
    acc: 'pico', pts: { spd: 2, acc: 5, han: 2, wgt: 1, off: 3 }, voice: { f: 900, type: 'square', wob: 200 }, kart: 1, wheels: 3 },
  { id: 'pingu', name: 'Pingu', desc: 'Pingüino que derrapa de maravilla', weight: 'ligero', body: 0x1f2a44, head: 0x1f2a44, accent: 0xff9f1c,
    acc: 'pinguino', pts: { spd: 2, acc: 4, han: 4, wgt: 1, off: 2 }, drift: 1.2, voice: { f: 700, type: 'triangle', wob: 80 }, kart: 1, wheels: 1 },
  { id: 'tortu', name: 'Tortu', desc: 'Tortuga pesadísima y muy estable', weight: 'pesado', body: 0x5aa05a, head: 0x8fd18a, accent: 0x8a6a3a,
    acc: 'caparazon', pts: { spd: 4, acc: 1, han: 3, wgt: 5, off: 3 }, voice: { f: 130, type: 'sine', wob: 20 }, kart: 2, wheels: 2 },
  { id: 'fanto', name: 'Fanto', desc: 'Fantasmita escurridizo', weight: 'ligero', body: 0xdfe8ff, head: 0xf4f7ff, accent: 0x6a5acd,
    acc: 'fantasma', pts: { spd: 3, acc: 4, han: 3, wgt: 1, off: 4 }, voice: { f: 480, type: 'sine', wob: 260 }, kart: 5, wheels: 3 },
  { id: 'zorri', name: 'Zorri', desc: 'Zorro rapidísimo pero nervioso', weight: 'medio', body: 0xf07a28, head: 0xff9a4a, accent: 0xfff3e0,
    acc: 'zorro', pts: { spd: 5, acc: 3, han: 1, wgt: 2, off: 3 }, voice: { f: 380, type: 'sawtooth', wob: 110 }, kart: 1, wheels: 1 },
];

export const KARTS = [
  { id: 'estandar', name: 'Estándar', desc: 'El de toda la vida', pts: {} },
  { id: 'bolido', name: 'Bólido', desc: 'Más punta, menos agarre', pts: { spd: 2, acc: -1, han: -1, off: -1 } },
  { id: 'tanque', name: 'Tanque', desc: 'Pesado: empuja a todos', pts: { spd: 1, acc: -2, han: -1, wgt: 3 } },
  { id: 'buggy', name: 'Buggy', desc: 'Apenas frena en la tierra', pts: { spd: -1, acc: 1, off: 3 } },
  { id: 'banera', name: 'Bañera', desc: 'Sale disparada (y flota)', pts: { spd: -2, acc: 2, han: 1, wgt: -1 } },
  { id: 'cohete', name: 'Cohete', desc: 'Los turbos duran más', pts: { acc: -1, han: -1, off: -1 }, turbo: 1.35 },
  { id: 'helados', name: 'Carrito de helados', desc: 'Gira como nadie (y huele a vainilla)', pts: { spd: -1, acc: 1, han: 2, wgt: -1 } },
  { id: 'sofa', name: 'Sofá', desc: 'Pesado y cómodo: aguanta golpes y tierra', pts: { spd: -1, acc: -1, wgt: 2, off: 2 } },
  { id: 'tiburon', name: 'Tiburón', desc: 'Corta el aire: punta y buen manejo', pts: { spd: 1, han: 1, acc: -1, off: -1 } },
];

export const WHEELS = [
  { id: 'normales', name: 'Normales', desc: 'Para todo', pts: {} },
  { id: 'slicks', name: 'Slicks', desc: 'Lisas: más velocidad en asfalto', pts: { spd: 1, off: -2 } },
  { id: 'todoterreno', name: 'Todoterreno', desc: 'Tacos para la tierra', pts: { spd: -1, off: 2 } },
  { id: 'pequenas', name: 'Pequeñas', desc: 'Arrancan rápido', pts: { spd: -1, acc: 1, han: 1 } },
];

/** Pinturas del chasis. La 0 usa el color del personaje. */
export const PAINTS = [
  { name: 'Del personaje', c: null },
  { name: 'Rojo', c: 0xe63946 }, { name: 'Naranja', c: 0xff8c1a }, { name: 'Amarillo', c: 0xffd23f },
  { name: 'Verde', c: 0x2ecc71 }, { name: 'Azul', c: 0x2f7bff }, { name: 'Morado', c: 0x8e44ff },
  { name: 'Rosa', c: 0xff4fa3 }, { name: 'Negro', c: 0x2a2a33 }, { name: 'Blanco', c: 0xf2f2f2 },
  // pasteles (los índices nuevos van siempre al final, para no cambiar los colores ya comprados)
  { name: 'Rosa pastel', c: 0xffb3d1 }, { name: 'Menta', c: 0x9be8c8 }, { name: 'Lavanda', c: 0xc6b3ff },
  { name: 'Celeste', c: 0xa8d8ff }, { name: 'Melocotón', c: 0xffc8a2 }, { name: 'Limón pastel', c: 0xfff1a8 },
  // más colores
  { name: 'Turquesa', c: 0x1fc8c8 }, { name: 'Coral', c: 0xff6f61 }, { name: 'Verde lima', c: 0x9be22d },
  { name: 'Azul marino', c: 0x1c2f6b }, { name: 'Granate', c: 0x8b1e3f }, { name: 'Marrón', c: 0x8a5a3b },
  { name: 'Plateado', c: 0xb8c0cc }, { name: 'Dorado', c: 0xd4a72c },
];

export const STAT_KEYS = [['spd', 'Velocidad'], ['acc', 'Aceleración'], ['han', 'Manejo'], ['wgt', 'Peso'], ['off', 'Todoterreno']];
export const STAT_MAX = 8;

const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const isInt = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

/** Valida/normaliza una combinación {c, k, w, p} (índices). */
export function normBuild(b) {
  const o = b && typeof b === 'object' ? b : {};
  return {
    c: isInt(o.c, CHARACTERS.length) ? o.c : 0,
    k: isInt(o.k, KARTS.length) ? o.k : 0,
    w: isInt(o.w, WHEELS.length) ? o.w : 0,
    p: isInt(o.p, PAINTS.length) ? o.p : 0,
  };
}

/** Combinación típica de cada personaje (la usa la IA). */
export function signatureBuild(ci) {
  const ch = CHARACTERS[ci];
  return { c: ci, k: ch.kart, w: ch.wheels, p: 0 };
}

export function randomBuild(rng = Math.random) {
  const r = (n) => Math.floor(rng() * n);
  return { c: r(CHARACTERS.length), k: r(KARTS.length), w: r(WHEELS.length), p: r(PAINTS.length) };
}

/** Puntos totales por estadística (1..STAT_MAX). */
export function buildPoints(b) {
  const { c, k, w } = normBuild(b);
  const parts = [CHARACTERS[c].pts, KARTS[k].pts, WHEELS[w].pts];
  const out = {};
  for (const [key] of STAT_KEYS) out[key] = clampI(parts.reduce((a, p) => a + (p[key] || 0), 0), 1, STAT_MAX);
  return out;
}

/** Estadísticas físicas de una combinación. */
export function buildStats(b) {
  const nb = normBuild(b);
  const P = buildPoints(nb);
  return {
    top: 27 + P.spd * 0.6,                       // 27,6 .. 31,8 m/s
    accel: 12 + P.acc * 1.4,                     // 13,4 .. 23,2
    handling: 1.85 + Math.min(7, P.han) * 0.115, // 1,97 .. 2,66 rad/s
    weight: P.wgt,                               // 1 .. 8 (choques)
    offroad: 0.5 + P.off * 0.04,                 // velocidad en la tierra: 54 % .. 82 %
    turbo: KARTS[nb.k].turbo || 1,               // duración de mini-turbos y placas
    drift: CHARACTERS[nb.c].drift || 1,          // velocidad de carga del derrape
  };
}

export function paintColor(b) {
  const nb = normBuild(b);
  return PAINTS[nb.p].c ?? CHARACTERS[nb.c].body;
}

export function buildLabel(b) {
  const nb = normBuild(b);
  return `${CHARACTERS[nb.c].name} · ${KARTS[nb.k].name}`;
}
