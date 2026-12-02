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
    ramps: [0.36, 0.7],
    itemRows: [0.1, 0.45, 0.76],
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
  },
  ciudad: {
    id: 'ciudad',
    name: 'Ciudad Nocturna',
    width: 20,
    theme: 'ciudad',
    control: [[0, 0], [80, 0], [120, 10], [130, 60], [130, 120], [90, 140], [40, 130], [20, 170],
      [-40, 180], [-90, 160], [-100, 100], [-60, 70], [-100, 30], [-80, -5]],
    boostPads: [0.15, 0.5, 0.8],
    ramps: [0.33, 0.66],
    itemRows: [0.06, 0.42, 0.72],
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
    ramps: [0.08, 0.67],
    itemRows: [0.16, 0.4, 0.6, 0.82],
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
    ramps: [0.1, 0.52],
    itemRows: [0.18, 0.4, 0.62, 0.83],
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
    ramps: [0.08, 0.59],
    itemRows: [0.18, 0.4, 0.62, 0.83],
  },
};

/** Escala de los circuitos (los puntos de control se definen a escala 1). */
export const TRACK_SCALE = 1.25;

export const TRACK_ORDER = ['playa', 'volcan', 'ciudad', 'neon', 'navidad', 'selva'];
/** Copas de 3 carreras. */
export const CUPS = [
  { id: 'copa', name: 'Copa Arcoíris', tracks: ['playa', 'volcan', 'ciudad'] },
  { id: 'copa2', name: 'Copa Estrella', tracks: ['neon', 'navidad', 'selva'] },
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
    ramps: def.ramps.map(toS),
    itemRows: def.itemRows.map(toS),
    rampLen: 7, rampHeight: 1.4, padLen: 7,
  };
  track.coins = placeCoins(track);
  track.nearest = (x, z, hint) => nearest(track, x, z, hint);
  track.sampleAt = (s) => samples[Math.floor(mod(s, length) / step) % N];
  return track;
}

export function mod(a, m) { return ((a % m) + m) % m; }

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
  const busy = [...track.ramps, ...track.boostPads.map((b) => b.s), ...track.itemRows];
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
