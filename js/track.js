import { buildObstacles } from './obstacles.js';
// Pista: spline Catmull-Rom cerrada en el plano XZ, remuestreada a ~1 m.
// Lógica pura: sin Three.js ni DOM.

export const TRACKS = {
  playa: {
    id: 'playa',
    name: 'Bahía Soleada',
    width: 21,
    theme: 'playa',
    control: [[0, 0], [70, -20], [140, -10], [190, 40], [200, 110], [160, 160], [100, 150], [60, 110],
      [10, 120], [-40, 170], [-110, 160], [-150, 100], [-130, 30], [-70, -5]],
    boostPads: [0.18, 0.55, 0.83],
    ramps: [0.36, { at: 0.7, lane: -0.45, w: 9 }],
    itemRows: [0.1, 0.45, 0.76],
    shortcuts: [{ from: 0.29, to: 0.457, side: 1 }],
  },
  volcan: {
    id: 'volcan',
    name: 'Cráter Ardiente',
    width: 19,
    theme: 'volcan',
    control: [[0, 0], [60, -30], [120, -20], [150, 30], [120, 80], [150, 130], [110, 190], [40, 180],
      [0, 130], [-30, 180], [-100, 170], [-130, 110], [-90, 60], [-120, 10], [-70, -20]],
    boostPads: [0.12, 0.47, 0.9],
    ramps: [0.3, 0.62],
    itemRows: [0.07, 0.4, 0.73],
    shortcuts: [{ from: 0.273, to: 0.423, side: 1 }],
  },
  ciudad: {
    id: 'ciudad',
    name: 'Ciudad Nocturna',
    width: 20,
    theme: 'ciudad',
    control: [[0, 0], [80, 0], [120, 10], [130, 60], [130, 120], [90, 140], [40, 130], [20, 170],
      [-40, 180], [-90, 160], [-100, 100], [-60, 70], [-100, 30], [-80, -5]],
    boostPads: [0.15, 0.5, 0.8],
    ramps: [{ at: 0.33, lane: 0.45, w: 9 }, 0.66],
    itemRows: [0.06, 0.42, 0.72],
    shortcuts: [{ from: 0.214, to: 0.396, side: 1 }],
  },
  neon: {
    id: 'neon',
    name: 'Autopista Neón',
    width: 20,
    theme: 'neon',
    control: [[0, 0], [80, 0], [150, 0], [195, 15], [215, 45], [245, 55], [270, 40], [300, 50], [320, 90], [310, 135],
      [280, 160], [245, 150], [240, 115], [210, 100], [180, 120], [175, 165], [200, 200], [190, 240],
      [150, 260], [100, 250], [70, 215], [40, 240], [0, 250], [-50, 235], [-70, 190], [-40, 160], [-60, 120], [-100, 110],
      [-130, 80], [-120, 40], [-80, 15], [-40, 0]],
    boostPads: [0.95, { at: 0.3, lane: 0.55, w: 7 }, { at: 0.52, lane: -0.55, w: 7 }, { at: 0.74, lane: 0.5, w: 7 }, { at: 0.88, lane: -0.5, w: 7 }],
    ramps: [0.08, { at: 0.67, lane: 0.45, w: 11 }],
    itemRows: [0.16, 0.4, 0.6, 0.82],
    shortcuts: [{ from: 0.298, to: 0.375, side: 1 }],
  },
  navidad: {
    id: 'navidad',
    name: 'Valle Nevado',
    width: 20,
    theme: 'navidad',
    control: [[0, 0], [70, -10], [130, 0], [170, 30], [175, 75], [145, 100], [110, 90], [90, 120], [110, 155], [160, 165],
      [210, 150], [250, 170], [260, 220], [225, 255], [170, 250], [120, 270], [70, 300], [10, 290], [-20, 250], [-10, 200],
      [-50, 170], [-100, 190], [-140, 160], [-140, 110], [-100, 80], [-120, 40], [-80, 5], [-40, -5]],
    boostPads: [0.95, { at: 0.25, lane: -0.5, w: 7 }, { at: 0.5, lane: 0.5, w: 7 }, { at: 0.7, lane: -0.5, w: 7 }],
    ramps: [0.1, { at: 0.52, lane: -0.45, w: 11 }],
    itemRows: [0.18, 0.4, 0.62, 0.83],
    shortcuts: [{ from: 0.126, to: 0.21, side: 1, bulge: 23 }],
  },
  selva: {
    id: 'selva',
    name: 'Templo Perdido',
    width: 20,
    theme: 'selva',
    control: [[0, 0], [60, 10], [110, -10], [160, -40], [210, -30], [230, 10], [200, 50], [220, 90], [270, 100], [300, 140],
      [280, 190], [230, 200], [200, 170], [160, 190], [150, 240], [100, 260], [40, 240], [30, 190], [-10, 160], [-60, 180],
      [-110, 160], [-120, 110], [-80, 90], [-90, 40], [-50, 15]],
    boostPads: [0.95, { at: 0.25, lane: 0.5, w: 7 }, { at: 0.5, lane: -0.5, w: 7 }, { at: 0.72, lane: 0.5, w: 7 }],
    ramps: [{ at: 0.08, lane: -0.4, w: 12 }, 0.59],
    itemRows: [0.18, 0.4, 0.62, 0.83],
    shortcuts: [{ from: 0.453, to: 0.536, side: -1 }],
  },
  mina: {
    id: 'mina',
    name: 'Mina Dorada',
    width: 20,
    theme: 'mina',
    control: [[0, 0], [70, 0], [130, -15], [180, 10], [190, 60], [150, 90], [160, 140], [210, 160], [250, 200], [230, 250],
      [170, 260], [120, 230], [80, 260], [30, 280], [-30, 260], [-50, 210], [-20, 170], [-60, 130], [-120, 140], [-150, 100],
      [-130, 50], [-80, 30], [-50, 5]],
    boostPads: [0.95, { at: 0.24, lane: 0.5, w: 7 }, { at: 0.55, lane: -0.5, w: 7 }, { at: 0.78, lane: 0.5, w: 7 }],
    ramps: [{ at: 0.12, lane: 0.4, w: 11 }, 0.64],
    itemRows: [0.18, 0.4, 0.6, 0.84],
    shortcuts: [{ from: 0.346, to: 0.461, side: 1, bulge: 25 }],
    obstacles: [{ type: 'roca', at: 0.3 }, { type: 'roca', at: 0.42, phase: 0.5 }, { type: 'roca', at: 0.71, phase: 0.25, period: 3.6 }],
  },
  castillo: {
    id: 'castillo',
    name: 'Castillo Encantado',
    width: 20,
    theme: 'castillo',
    control: [[0, 0], [80, 0], [140, 10], [170, 50], [150, 100], [100, 110], [70, 150], [100, 200], [160, 210], [210, 190],
      [250, 220], [240, 280], [180, 300], [110, 290], [50, 300], [-10, 280], [-40, 230], [-90, 220], [-130, 180], [-110, 130],
      [-130, 80], [-100, 30], [-50, 0]],
    boostPads: [0.95, { at: 0.22, lane: -0.5, w: 7 }, { at: 0.5, lane: 0.5, w: 7 }, { at: 0.74, lane: -0.5, w: 7 }],
    ramps: [0.09, { at: 0.6, lane: 0.45, w: 11 }],
    itemRows: [0.16, 0.38, 0.62, 0.84],
    shortcuts: [{ from: 0.363, to: 0.46, side: 1 }],
    obstacles: [{ type: 'mazo', at: 0.29 }, { type: 'mazo', at: 0.43, phase: 0.3 }, { type: 'mazo', at: 0.68, phase: 0.6, period: 3 }, { type: 'mazo', at: 0.79, phase: 0.15 }],
  },
  espacio: {
    id: 'espacio',
    name: 'Estación Orbital',
    width: 20,
    theme: 'espacio',
    control: [[0, 0], [90, 0], [160, -10], [210, 20], [220, 80], [180, 110], [130, 100], [90, 130], [110, 180], [170, 190],
      [230, 210], [260, 260], [220, 310], [150, 310], [100, 280], [40, 300], [-20, 290], [-60, 250], [-40, 200], [-80, 160],
      [-140, 150], [-160, 90], [-120, 40], [-60, 10]],
    boostPads: [0.95, { at: 0.2, lane: 0.5, w: 7 }, { at: 0.46, lane: -0.5, w: 7 }, { at: 0.7, lane: 0.5, w: 7 }],
    ramps: [{ at: 0.1, lane: -0.4, w: 11 }, 0.56],
    itemRows: [0.15, 0.36, 0.6, 0.82],
    shortcuts: [{ from: 0.428, to: 0.531, side: 1 }],
    obstacles: [{ type: 'piston', at: 0.29, lane: -0.6 }, { type: 'piston', at: 0.29, lane: 0, phase: 0.33 }, { type: 'piston', at: 0.29, lane: 0.6, phase: 0.66 },
      { type: 'piston', at: 0.49, lane: -0.35, phase: 0.2 }, { type: 'piston', at: 0.49, lane: 0.35, phase: 0.7 },
      { type: 'piston', at: 0.76, lane: -0.6, phase: 0.5 }, { type: 'piston', at: 0.765, lane: 0, phase: 0.1 }, { type: 'piston', at: 0.76, lane: 0.6, phase: 0.8 }],
  },
};

/** Escala de los circuitos (los puntos de control se definen a escala 1). */
export const TRACK_SCALE = 1.25;

export const TRACK_ORDER = ['playa', 'volcan', 'ciudad', 'neon', 'navidad', 'selva', 'mina', 'castillo', 'espacio'];
/** Copas de 3 carreras. */
export const CUPS = [
  { id: 'copa', name: 'Copa Arcoíris', tracks: ['playa', 'volcan', 'ciudad'] },
  { id: 'copa2', name: 'Copa Estrella', tracks: ['neon', 'navidad', 'selva'] },
  { id: 'copa3', name: 'Copa Trueno', tracks: ['mina', 'castillo', 'espacio'] },
];

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function buildTrack(def) {
  const cp = def.control.map(([x, z]) => [x * TRACK_SCALE, z * TRACK_SCALE]);
  const n = cp.length;
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = cp[(i - 1 + n) % n], p1 = cp[i], p2 = cp[(i + 1) % n], p3 = cp[(i + 2) % n];
    for (let k = 0; k < 60; k++) dense.push(cr(p0, p1, p2, p3, k / 60));
  }
  // longitudes acumuladas
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[dense.length];
  const N = Math.round(total);
  const step = total / N;
  const pts = [];
  let j = 0;
  for (let k = 0; k < N; k++) {
    const s = k * step;
    while (cum[j + 1] < s) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length];
    const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  const samples = pts.map((p, k) => {
    const a = pts[(k - 1 + N) % N], b = pts[(k + 1) % N];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    return { x: p[0], z: p[1], tx, tz, nx: -tz, nz: tx, s: k * step, heading: Math.atan2(tx, tz) };
  });
  // curvatura (cambio de rumbo en 15 m) para la IA y el decorado
  for (let k = 0; k < N; k++) {
    const h0 = samples[k].heading, h1 = samples[(k + Math.round(15 / step)) % N].heading;
    samples[k].curv = wrapAngle(h1 - h0);
  }
  const length = N * step;
  const toS = (f) => f * length;
  const track = {
    def, samples, N, step, length, width: def.width, half: def.width / 2,
    wall: def.width / 2 + 2.5,
    // placas de turbo: un número = todo el ancho; {at, lane, w} = zona de w metros centrada en lane (−1..1 del medio ancho)
    boostPads: def.boostPads.map((b) => (typeof b === 'number' ? { s: toS(b), lat: 0, w: 0 } : { s: toS(b.at), lat: b.lane * def.width / 2, w: b.w })),
    ramps: def.ramps.map((r) => (typeof r === 'number' ? { s: toS(r), lat: 0, w: 0 } : { s: toS(r.at), lat: r.lane * def.width / 2, w: r.w })),
    itemRows: def.itemRows.map(toS),
    rampLen: 7, rampHeight: 1.4, padLen: 7,
  };
  track.coins = placeCoins(track);
  track.nearest = (x, z, hint) => nearest(track, x, z, hint);
  track.sampleAt = (s) => samples[Math.floor(mod(s, length) / step) % N];
  track.shortcuts = (def.shortcuts || []).map((sc) => buildShortcut(track, sc));
  track.shortcutAt = (x, z) => shortcutAt(track, x, z);
  track.obstacles = buildObstacles(track, def.obstacles);
  return track;
}

export function mod(a, m) { return ((a % m) + m) % m; }

// ---------- atajos secretos ----------
// Un atajo sale del borde de la pista en «from», atraviesa el muro por un hueco y vuelve en «to» (fracciones de vuelta).
// side: 1 o −1 (lado de la pista). Es un camino de tierra de SC_W metros: frena un poco salvo con turbo.
export const SC_W = 7;
function buildShortcut(track, sc) {
  const { half } = track;
  const A = track.sampleAt(sc.from * track.length), B = track.sampleAt(sc.to * track.length);
  const side = sc.side || 1, lat = side * (half - 2.5), out = side * (sc.bulge ?? 19);
  const P0 = [A.x + A.nx * lat, A.z + A.nz * lat], P3 = [B.x + B.nx * lat, B.z + B.nz * lat];
  const hl = 0.33 * Math.hypot(P3[0] - P0[0], P3[1] - P0[1]); // asas largas: sale casi en tangente, sin curvas cerradas
  const P1 = [P0[0] + A.nx * out + A.tx * hl, P0[1] + A.nz * out + A.tz * hl];
  const P2 = [P3[0] + B.nx * out - B.tx * hl, P3[1] + B.nz * out - B.tz * hl];
  const pts = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0],
      u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]);
  }
  let len = 0; const cum = [0];
  for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(len); }
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  // avance equivalente en la pista para cada punto: proyección sobre su propio tramo, siempre creciente
  const s0 = sc.from * track.length, s1 = sc.to * track.length, sAt = [];
  let last = s0;
  for (const [x, z] of pts) {
    let bs = last, bd = Infinity;
    for (let s = s0 - 10; s <= s1 + 10; s += track.step) { const p = track.sampleAt(s), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bs = s; } }
    last = Math.max(last, Math.min(bs, s1 + 5)); sAt.push(last);
  }
  return { ...sc, side, pts, cum, len, sAt, sFrom: sc.from * track.length, sTo: sc.to * track.length,
    box: [Math.min(...xs) - SC_W, Math.max(...xs) + SC_W, Math.min(...zs) - SC_W, Math.max(...zs) + SC_W] };
}
/** El atajo más cercano a (x, z): { idx, d (distancia al eje), t (0..1 a lo largo), px, pz } o null. */
function shortcutAt(track, x, z) {
  let best = null;
  track.shortcuts.forEach((sc, idx) => {
    const [x0, x1, z0, z1] = sc.box;
    if (x < x0 || x > x1 || z < z0 || z > z1) return;
    for (let i = 0; i < sc.pts.length - 1; i++) {
      const [ax, az] = sc.pts[i], [bx, bz] = sc.pts[i + 1];
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
      const u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
      const px = ax + vx * u, pz = az + vz * u, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { idx, d, px, pz, t: (sc.cum[i] + Math.sqrt(l2) * u) / sc.len, s: sc.sAt[i] + (sc.sAt[i + 1] - sc.sAt[i]) * u };
    }
  });
  return best;
}

function nearest(track, x, z, hint) {
  const { samples, N } = track;
  let best = -1, bd = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = mod(k, N);
      const p = samples[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  };
  if (hint != null && hint >= 0) {
    scan(hint - 40, hint + 40);
    if (Math.sqrt(bd) > track.wall * 1.6) { bd = Infinity; scan(0, N - 1); }
  } else scan(0, N - 1);
  const p = samples[best];
  const dx = x - p.x, dz = z - p.z;
  const along = dx * p.tx + dz * p.tz;
  const lateral = dx * p.nx + dz * p.nz;
  return { i: best, s: mod(p.s + along, track.length), lateral, dist: Math.sqrt(bd), p };
}

/** Comprueba que la pista no se solapa consigo misma (para tests). */
export function minSelfDistance(track, gapSamples = 80) {
  const { samples, N } = track;
  let m = Infinity;
  for (let i = 0; i < N; i += 2) {
    for (let j = i + gapSamples; j < N; j += 2) {
      if (N - (j - i) < gapSamples) continue;
      const d = Math.hypot(samples[i].x - samples[j].x, samples[i].z - samples[j].z);
      if (d < m) m = d;
    }
  }
  return m;
}

/** Filas de monedas a lo largo del circuito, lejos de rampas, turbos, cajas y la salida. Deterministas. */
function placeCoins(track) {
  const L = track.length, out = [];
  const busy = [...track.ramps.map((r) => r.s), ...track.boostPads.map((b) => b.s), ...track.itemRows];
  const near = (s) => s < 25 || s > L - 15 || busy.some((b) => Math.abs(mod(s - b + L / 2, L) - L / 2) < 16);
  const lanes = [-0.22, 0.12, -0.05, 0.25, -0.15, 0.05];
  let row = 0;
  for (let s0 = 30; s0 < L - 20; s0 += 42) {
    if (near(s0) || near(s0 + 9)) continue;
    const lat = lanes[row++ % lanes.length] * track.width;
    for (let j = 0; j < 4; j++) out.push({ s: s0 + j * 3, lat });
  }
  return out;
}
