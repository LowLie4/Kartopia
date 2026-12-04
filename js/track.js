import { buildObstacles } from './obstacles.js';
// Pista: spline Catmull-Rom cerrada en el plano XZ, remuestreada a ~1 m.
// Lógica pura: sin Three.js ni DOM.

export const TRACKS = {
  playa: {
    id: 'playa',
    name: 'Bahía Soleada',
    width: 21,
    theme: 'playa',
    control: [[0, 0], [69, 0], [129, -9], [172, 9], [189, 52], [172, 95], [129, 103], [95, 129], [112, 172], [155, 189], [206, 181],
      [258, 172], [310, 163], [344, 181], [353, 224], [318, 249], [258, 258], [198, 249], [138, 258], [86, 241], [34, 258], [-17, 241],
      [-52, 198], [-43, 146], [-69, 103], [-60, 52], [-34, 17]],
    boostPads: [0.95, { at: 0.12, lane: 0.5, w: 7 }, { at: 0.5, lane: -0.5, w: 7 }, { at: 0.73, lane: 0.5, w: 7 }],
    ramps: [{ at: 0.075, lane: -0.4, w: 11 }, 0.635],
    itemRows: [0.14, 0.34, 0.52, 0.76],
    shortcuts: [{ from: 0.74, to: 0.87, side: 1 }],
    zones: [
      { from: 0.17, to: 0.31, name: 'Pueblo pesquero', width: 0.8, surface: 'adoquin', deco: 'pueblo', look: { sky: 0x9fe0ff, hemi: 1.1 } },
      { from: 0.355, to: 0.46, name: 'Muelle', surface: 'madera', bridge: 'agua', rail: 'madera', bridgeColor: 0x6a4a2a, deco: 'muelle' },
      { from: 0.55, to: 0.69, name: 'Cueva marina', width: 1.1, tunnel: 'roca', deco: 'cueva', weather: 'burbujas',
        look: { sky: 0x0b3048, fog: [0x0e3a56, 25, 190], hemi: 0.55, sun: 0.1 } },
    ],
  },
  volcan: {
    id: 'volcan',
    name: 'Cráter Ardiente',
    width: 19,
    theme: 'volcan',
    control: [[0, 0], [70, -20], [140, -20], [190, 10], [200, 60], [170, 100], [190, 150], [240, 170], [290, 150], [330, 170], [340, 220],
      [300, 260], [240, 260], [180, 280], [120, 270], [80, 230], [30, 240], [-20, 270], [-70, 250], [-90, 200], [-60, 160], [-100, 120],
      [-110, 60], [-70, 20]],
    boostPads: [0.95, { at: 0.1, lane: 0.5, w: 7 }, { at: 0.42, lane: -0.5, w: 7 }, { at: 0.7, lane: 0.5, w: 7 }],
    ramps: [0.06, { at: 0.765, lane: -0.45, w: 11 }],
    itemRows: [0.17, 0.36, 0.55, 0.8],
    shortcuts: [{ from: 0.29, to: 0.405, side: 1 }],
    zones: [
      { from: 0.13, to: 0.27, name: 'Cueva de lava', tunnel: 'lava', weather: 'brasas', look: { sky: 0x2a0800, fog: [0x3a0c04, 20, 170], hemi: 0.6, sun: 0.15 } },
      { from: 0.445, to: 0.585, name: 'Puente del río de lava', surface: 'metal', bridge: 'lava', rail: 'metal', bridgeColor: 0x3a3a42, bankColor: 0x2a1a17, deco: 'rioLava',
        look: { sky: 0x5a1808, fog: [0x6a2010, 90, 400], hemi: 1.15 } },
      { from: 0.62, to: 0.86, name: 'Llanura de ceniza', width: 1.2, deco: 'ceniza', weather: 'ceniza', look: { sky: 0x3a3438, fog: [0x4a4246, 40, 260], hemi: 0.8, sun: 0.55 } },
    ],
  },
  ciudad: {
    id: 'ciudad',
    name: 'Ciudad Nocturna',
    width: 20,
    theme: 'ciudad',
    control: [[0, 0], [90, 0], [160, 0], [200, 20], [210, 70], [210, 130], [230, 170], [280, 180], [320, 160], [340, 200], [320, 250],
      [260, 260], [200, 250], [150, 270], [90, 280], [40, 250], [40, 200], [0, 170], [-50, 180], [-90, 150], [-90, 90], [-60, 60],
      [-80, 20], [-50, 0]],
    boostPads: [0.95, { at: 0.1, lane: 0.5, w: 7 }, { at: 0.425, lane: -0.5, w: 7 }, { at: 0.62, lane: 0.5, w: 7 }],
    ramps: [{ at: 0.065, lane: -0.4, w: 11 }, 0.72],
    itemRows: [0.12, 0.3, 0.52, 0.75],
    shortcuts: [{ from: 0.32, to: 0.4, side: 1 }],
    zones: [
      { from: 0.15, to: 0.28, name: 'Túnel del centro', tunnel: 'hormigon', deco: 'tunelCiudad', look: { sky: 0x1a1408, fog: [0x2a2010, 30, 220], hemi: 0.7, sun: 0.2 } },
      { from: 0.45, to: 0.585, name: 'Puente del puerto', bridge: 'agua', rail: 'metal', bridgeColor: 0x4a4a55, deco: 'puerto',
        look: { sky: 0xff8a5c, fog: [0xd8705a, 140, 560], hemi: 1.7, sun: 1.8 } },
      { from: 0.655, to: 0.8, name: 'Parque central', deco: 'parque', weather: 'petalos', look: { sky: 0x101c3a, hemi: 1.2 } },
    ],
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
    zones: [
      { from: 0.12, to: 0.255, name: 'Túnel de luces', tunnel: 'neon', surface: 'neon', weather: 'chispas', look: { sky: 0x0a0018, fog: [0x14002e, 20, 160], hemi: 0.7, sun: 0.1 } },
      { from: 0.42, to: 0.6, name: 'Autopista turbo', width: 1.3, deco: 'autopista', look: { sky: 0x1a0640, hemi: 1.1 } },
    ],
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
    zones: [
      { from: 0.27, to: 0.45, name: 'Bosque nevado', width: 0.85, deco: 'bosque', weather: 'ventisca', look: { sky: 0xc8d4e4, fog: [0xdfe8f4, 15, 130], hemi: 0.95, sun: 0.5 } },
      { from: 0.6, to: 0.74, name: 'Lago helado', width: 1.2, surface: 'hielo', deco: 'lago', look: { sky: 0xbfe6ff, hemi: 1.15 } },
    ],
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
    zones: [
      { from: 0.12, to: 0.235, name: 'Santuario de piedra', surface: 'piedra', tunnel: 'templo', deco: 'templo', look: { sky: 0x2a2416, fog: [0x2a2a14, 20, 160], hemi: 0.75, sun: 0.2 } },
      { from: 0.3, to: 0.4, name: 'Puente colgante', width: 0.8, surface: 'madera', bridge: 'agua', rail: 'cuerda', bridgeColor: 0x8a5a30 },
      { from: 0.64, to: 0.8, name: 'Selva profunda', width: 0.85, weather: 'hojas', look: { sky: 0x7ac080, fog: [0x5a8a50, 20, 170], hemi: 0.85, sun: 0.45 } },
    ],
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
    zones: [
      { from: 0.14, to: 0.27, name: 'Galería de cristales', tunnel: 'mina', deco: 'cristales', weather: 'chispas', look: { sky: 0x1a0e24, fog: [0x2a1438, 20, 150], hemi: 0.7, sun: 0.15 } },
      { from: 0.5, to: 0.62, name: 'Puente del abismo', width: 0.85, surface: 'madera', bridge: 'abismo', rail: 'madera' },
    ],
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
    zones: [
      { from: 0.12, to: 0.26, name: 'Patio de armas', width: 1.15, surface: 'piedra', deco: 'patio' },
      { from: 0.49, to: 0.575, name: 'Puente del foso', surface: 'madera', bridge: 'foso', rail: 'piedra' },
      { from: 0.83, to: 0.93, name: 'Cementerio', deco: 'cementerio', look: { sky: 0x2a2a3a, fog: [0x5a5a6e, 8, 90], hemi: 0.8, sun: 0.3 } },
    ],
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
    zones: [
      { from: 0.12, to: 0.25, name: 'Tubo de cristal', tunnel: 'cristal', surface: 'metal' },
      { from: 0.565, to: 0.73, name: 'Gravedad cero', gravity: 0.45, surface: 'neon', weather: 'burbujas', look: { sky: 0x1a0838, hemi: 1.1 } },
      { from: 0.79, to: 0.92, name: 'Hangar', width: 1.2, surface: 'metal', deco: 'hangar' },
    ],
    obstacles: [{ type: 'piston', at: 0.29, lane: -0.6 }, { type: 'piston', at: 0.29, lane: 0, phase: 0.33 }, { type: 'piston', at: 0.29, lane: 0.6, phase: 0.66 },
      { type: 'piston', at: 0.49, lane: -0.35, phase: 0.2 }, { type: 'piston', at: 0.49, lane: 0.35, phase: 0.7 },
      { type: 'piston', at: 0.76, lane: -0.6, phase: 0.5 }, { type: 'piston', at: 0.765, lane: 0, phase: 0.1 }, { type: 'piston', at: 0.76, lane: 0.6, phase: 0.8 }],
  },
  // ---------- Copa Vértigo: pistas largas con alturas, precipicios sin muro, agua, saltos y caminos alternativos ----------
  rio: {
    id: 'rio',
    name: 'Río Salvaje',
    width: 20,
    theme: 'rio',
    special: true,
    control: [[0, 0, 4], [130, 0, 4], [250, -30, 4], [350, 0, 4], [430, 70, 8], [460, 180, 16], [420, 290, 16], [320, 345, 16], [230, 360, 16],
      [140, 370, 8], [50, 410, 7], [-60, 390, 6], [-130, 330, 6], [-165, 230, 4], [-180, 140, 2], [-140, 55, 2], [-75, 12, 4]],
    boostPads: [0.97, { at: 0.27, lane: 0.5, w: 7 }, { at: 0.5, lane: 0, w: 8 }, { at: 0.64, lane: -0.4, w: 7 }],
    ramps: [{ at: 0.085, lane: -0.4, w: 11 }, 0.5195],
    itemRows: [0.06, 0.24, 0.42, 0.66, 0.87],
    shortcuts: [{ from: 0.705, to: 0.81, side: 1, w: 10, bulge: 24, rise: 5, route: true, edge: 'void', ai: 0.5, name: 'Sendero de las rocas' }],
    zones: [
      { from: 0.125, to: 0.175, name: 'Vado del río', water: 'shallow', current: 3 },
      { from: 0.345, to: 0.515, name: 'Cornisa del cañón', width: 0.9, edge: 'void', edgeSide: -1 },
      { from: 0.5228, to: 0.5288, name: 'Salto de la cascada', gap: true },
      { from: 0.595, to: 0.69, name: 'Orilla del río', edge: 'water', edgeSide: -1, weather: 'hojas' },
      { from: 0.715, to: 0.8, name: 'Rápidos', water: 'shallow', current: -3.5 },
      { from: 0.83, to: 0.93, name: 'Llanura inundable', final: { water: true } },
    ],
  },
  pico: {
    id: 'pico',
    name: 'Pico Glaciar',
    width: 20,
    theme: 'pico',
    special: true,
    obstacleSkin: 'nieve',
    control: [[0, 0, 0], [119, 0, 0], [204, 17, 2], [255, 77, 6], [230, 145, 10], [153, 162, 13], [102, 213, 16], [145, 272, 20], [230, 281, 24],
      [298, 247, 28], [366, 255, 30], [408, 315, 30], [383, 383, 27], [306, 408, 21], [221, 400, 14], [136, 408, 8], [51, 383, 4], [-25, 349, 4],
      [-85, 298, 4], [-136, 230, 6], [-161, 153, 6], [-127, 85, 4], [-153, 26, 2], [-93, -13, 0], [-42, -7, 0]],
    boostPads: [0.97, { at: 0.2, lane: 0.5, w: 7 }, { at: 0.36, lane: -0.5, w: 7 }, { at: 0.6, lane: 0, w: 8 }, { at: 0.86, lane: 0.4, w: 7 }],
    ramps: [{ at: 0.08, lane: 0.4, w: 11 }, 0.6106],
    itemRows: [0.05, 0.25, 0.35, 0.59, 0.73, 0.88],
    shortcuts: [{ from: 0.655, to: 0.752, side: 1, w: 10, bulge: 22, rise: 3, route: true, ai: 0.4, name: 'Orilla del lago' }],
    zones: [
      { from: 0.12, to: 0.38, name: 'Puerto de montaña', weather: 'nieve' },
      { from: 0.4, to: 0.47, name: 'Cresta del viento', width: 0.85, edge: 'void', wind: { f: 3.5, period: 5 }, weather: 'ventisca' },
      { from: 0.49, to: 0.585, name: 'Ladera del alud', weather: 'nieve' },
      { from: 0.6135, to: 0.6184, name: 'Grieta del glaciar', gap: true },
      { from: 0.665, to: 0.75, name: 'Lago helado', width: 1.3, surface: 'hielo', final: { holes: 6, r: 3 } },
      { from: 0.755, to: 0.81, name: 'Fuentes termales' },
      { from: 0.84, to: 0.95, name: 'Descenso en espiral' },
    ],
    obstacles: [{ type: 'roca', at: 0.505 }, { type: 'roca', at: 0.535, phase: 0.5 }, { type: 'roca', at: 0.565, phase: 0.25, period: 3.6 }],
    geysers: [{ at: 0.765, lane: -0.45 }, { at: 0.785, lane: 0.45, phase: 0.5 }, { at: 0.8, lane: 0, phase: 0.25 }],
  },
  cielo: {
    id: 'cielo',
    name: 'Islas del Cielo',
    width: 20,
    theme: 'cielo',
    special: true,
    abyss: true,
    control: [[0, 0, 20], [150, 0, 20], [276, -34, 20], [379, 12, 16], [425, 115, 18], [425, 230, 22], [368, 322, 24], [253, 345, 24], [138, 345, 24],
      [46, 391, 30], [-69, 414, 30], [-172, 368, 26], [-230, 276, 22], [-230, 173, 20], [-207, 81, 18], [-149, 23, 20], [-75, 0, 20]],
    boostPads: [0.97, { at: 0.14, lane: 0, w: 8 }, { at: 0.595, lane: 0, w: 8 }, { at: 0.87, lane: 0, w: 8 }],
    ramps: [{ at: 0.06, lane: -0.4, w: 11 }, 0.1582, 0.6118, 0.8928],
    itemRows: [0.05, 0.22, 0.36, 0.53, 0.72, 0.85],
    shortcuts: [{ from: 0.7, to: 0.8, side: 1, w: 9, bulge: 20, rise: 4, route: true, edge: 'void', ai: 0.45, name: 'Atajo del arcoíris' }],
    zones: [
      { from: 0.1, to: 0.161, name: 'Borde de la isla', edge: 'void' },
      { from: 0.1612, to: 0.1672, name: 'Salto entre islas', gap: true },
      { from: 0.19, to: 0.26, name: 'Chorros de aire' },
      { from: 0.28, to: 0.39, name: 'Puente del viento', width: 0.75, surface: 'madera', edge: 'void', wind: { f: -3.5, period: 6 } },
      { from: 0.44, to: 0.475, name: 'Plataformas flotantes', edge: 'void', platform: { n: 3, period: 7, lag: 0.22 } },
      { from: 0.58, to: 0.615, name: 'Gravedad lunar', gravity: 0.5, edge: 'void', weather: 'burbujas' },
      { from: 0.615, to: 0.627, name: 'Gran salto', gap: true, gravity: 0.5 },
      { from: 0.627, to: 0.66, name: 'Gravedad lunar', gravity: 0.5, edge: 'void', weather: 'burbujas' },
      { from: 0.82, to: 0.896, name: 'Islotes', width: 0.85, edge: 'void' },
      { from: 0.896, to: 0.902, name: 'Último salto', gap: true },
    ],
    geysers: [{ at: 0.2, lane: -0.4 }, { at: 0.22, lane: 0.4, phase: 0.5 }, { at: 0.24, lane: 0, phase: 0.25 }],
  },
  // ---------- Copa Derrape: curvas cerradas, horquillas y chicanes (sin derrapar cuesta mucho) ----------
  karting: {
    id: 'karting',
    name: 'Kartódromo',
    width: 16,
    theme: 'karting',
    control: [[0, 0], [7.1, 0], [14.1, 0], [21.2, 0], [28.2, 0], [35.3, 0], [42.4, 0], [49.4, 0], [56.5, 0], [63.5, 0], [70.6, 0], [77.6, 0],
      [84.7, 0], [91.8, 0], [98.8, 0], [105.9, 0], [112.9, 0], [120, 0], [125.6, 4.1], [127.7, 10.6], [125.6, 17.2], [120, 21.3], [113.1, 21.3], [105.8, 21.3],
      [98.5, 21.3], [91.3, 21.3], [84, 21.3], [76.7, 21.3], [69.5, 21.3], [62.2, 21.3], [54.9, 21.3], [47.6, 21.3], [40.4, 21.3], [33.1, 21.3], [27.5, 25.3], [25.4, 31.9],
      [27.5, 38.5], [33.1, 42.5], [40, 42.5], [47.3, 42.5], [54.5, 42.5], [61.8, 42.5], [69.1, 42.5], [76.4, 42.5], [83.6, 42.5], [90.9, 42.5], [98.2, 42.5], [105.5, 42.5],
      [112.7, 42.5], [120, 42.5], [125.6, 46.6], [127.7, 53.2], [125.6, 59.8], [120, 63.8], [113.1, 63.8], [105.8, 63.8], [98.5, 63.8], [91.3, 63.8], [84, 63.8], [76.7, 63.8],
      [69.5, 63.8], [62.2, 63.8], [54.9, 63.8], [47.6, 63.8], [40.4, 63.8], [33.1, 63.8], [27.5, 67.9], [25.4, 74.4], [27.5, 81], [33.1, 85.1], [40, 85.1], [46.7, 85.1],
      [53.3, 85.1], [60, 85.1], [66.7, 85.1], [73.3, 85.1], [80, 85.1], [86.7, 85.1], [93.3, 85.1], [100, 85.1], [104.1, 87.4], [106.4, 91.5], [106.4, 96.2], [106.4, 103.4],
      [106.4, 110.5], [106.4, 117.7], [106.4, 124.8], [106.4, 131.9], [106.4, 139.1], [106.4, 146.2], [103, 152.1], [97.1, 155.5], [90.3, 155.5], [83.3, 155.5], [76.3, 155.5], [69.3, 155.5],
      [62.3, 155.5], [55.3, 155.5], [48.3, 155.5], [41.3, 155.5], [34.3, 155.5], [27.3, 155.5], [20.3, 155.5], [17.4, 154.6], [14.9, 152.9], [8.8, 152.9], [3.8, 156.4], [0.9, 157.3],
      [-2.2, 157.3], [-8.8, 157.3], [-15.5, 157.3], [-22.2, 157.3], [-28.8, 157.3], [-35.5, 157.3], [-42.2, 157.3], [-48.8, 157.3], [-55.5, 157.3], [-62.2, 157.3], [-67, 153.2], [-68.1, 147.1],
      [-64.9, 141.6], [-61.5, 135.7], [-58.1, 129.7], [-54.6, 123.8], [-51.2, 117.8], [-47.7, 111.8], [-44.3, 105.9], [-40.9, 99.9], [-37.4, 94], [-38.3, 87.5], [-42.9, 82.9], [-49.4, 82],
      [-55.1, 85.3], [-61.6, 89], [-68.1, 92.8], [-74.6, 96.5], [-81, 100.3], [-87.5, 104], [-94, 107.8], [-100.3, 107.8], [-105.8, 104.6], [-114.4, 99.6], [-118.1, 93.6], [-118.3, 86.5],
      [-115.1, 80.2], [-109.3, 76.2], [-103.6, 72.4], [-98, 68.5], [-92.3, 64.7], [-86.7, 60.8], [-81, 56.9], [-75.3, 53.1], [-69.7, 49.2], [-64, 45.4], [-58.3, 41.5], [-52.7, 37.7],
      [-47, 33.8], [-41.4, 30], [-35.7, 26.1], [-30, 22.2], [-24.4, 18.4], [-18.7, 14.5], [-13, 10.7], [-7.4, 6.8]],
    boostPads: [0.96, { at: 0.27, lane: 0.4, w: 6 }, { at: 0.52, lane: -0.4, w: 6 }],
    ramps: [],
    itemRows: [0.04, 0.2, 0.5, 0.92],
    shortcuts: [{ from: 0.81, to: 0.9, side: 1, bulge: 14 }],
    zones: [
      { from: 0.08, to: 0.45, name: 'Las horquillas' },
      { from: 0.6, to: 0.67, name: 'Ese del parque', surface: 'piedra' },
    ],
  },
  rally: {
    id: 'rally',
    name: 'Rally del Bosque',
    width: 15,
    theme: 'rally',
    control: [[0, 0], [7, 0], [14, 0], [21, 0], [28, 0], [35, 0], [42, 0], [49, 0], [56, 0], [63, 0], [70, 0], [75.4, -3.1],
      [78.6, -8.6], [78.6, -14.9], [78.6, -22.4], [78.6, -29.9], [78.6, -37.4], [78.6, -44.9], [78.6, -52.4], [78.6, -59.9], [82.3, -64.9], [88.3, -66.9], [94.2, -64.9], [97.9, -59.9],
      [97.9, -53.6], [97.9, -46.1], [97.9, -38.6], [97.9, -31.1], [97.9, -23.6], [97.9, -16.1], [97.9, -8.6], [101.1, -3.1], [106.5, 0], [112.8, 0], [119.5, 0], [126.1, 0],
      [132.8, 0], [139.5, 0], [146.1, 0], [152.8, 0], [159.5, 0], [166.1, 0], [172.8, 0], [180.4, 2], [187.2, 6], [193.7, 9.7], [200.2, 13.5], [206.7, 17.2],
      [213.2, 21], [217.6, 26.3], [220, 32.9], [220, 39.8], [220, 46.5], [220, 53.2], [220, 59.8], [220, 66.5], [220, 73.2], [220, 79.8], [218.3, 86.2], [215.1, 91.8],
      [213.4, 98.2], [213.4, 104.7], [215.1, 111], [218.3, 116.7], [220, 123], [220, 129.6], [220, 136.7], [220, 143.8], [220, 151], [220, 158.1], [220, 165.3], [220, 172.4],
      [220, 179.6], [217.7, 183.6], [213.6, 186], [208.9, 186], [201.7, 186], [194.6, 186], [187.5, 186], [180.3, 186], [173.2, 186], [166, 186], [158.9, 186], [154.3, 188.6],
      [151.7, 193.2], [151.7, 198.4], [151.7, 205.4], [151.7, 212.4], [151.7, 219.4], [151.7, 226.4], [151.7, 233.4], [148, 238.5], [142.1, 240.4], [136.1, 238.5], [132.4, 233.4], [132.4, 227.1],
      [132.4, 220.1], [132.4, 213.1], [132.4, 206.1], [132.4, 199.1], [132.4, 192.1], [129.8, 187.6], [125.2, 185], [120, 185], [113.3, 185], [106.7, 185], [100, 185], [93.3, 185],
      [86.7, 185], [80, 185], [73.4, 187.3], [68.1, 191.8], [59.7, 191.8], [53.3, 186.4], [47.8, 181.9], [42.4, 177.3], [36.9, 172.7], [31.4, 168.1], [25.9, 163.5], [20.5, 158.9],
      [15, 154.3], [11, 148.2], [8.9, 141.3], [8.9, 134], [8.9, 126.5], [8.9, 119], [8.9, 111.5], [8.9, 104], [8.6, 101.7], [7.9, 99.4], [5.9, 92.9], [3.9, 86.3],
      [1.9, 79.8], [0, 73.2], [-2, 66.6], [-4, 60.1], [-6, 53.5], [-8, 47], [-10, 40.4], [-11.9, 33.9], [-13.9, 27.3], [-15.9, 20.8], [-14.6, 13.4], [-10.2, 7.4],
      [-3.5, 4.1]],
    boostPads: [0.96, { at: 0.3, lane: 0.5, w: 6 }, { at: 0.86, lane: -0.5, w: 6 }],
    ramps: [{ at: 0.25, lane: 0.35, w: 9 }, 0.47, { at: 0.92, lane: -0.35, w: 9 }],
    itemRows: [0.03, 0.27, 0.5, 0.9],
    shortcuts: [{ from: 0.12, to: 0.21, side: 1, bulge: 10 }],
    zones: [
      { from: 0.05, to: 0.4, name: 'Pista de tierra', surface: 'tierra', weather: 'hojas' },
      { from: 0.55, to: 0.8, name: 'Bajada de grava', surface: 'tierra' },
      { from: 0.84, to: 0.89, name: 'Curva del arroyo', width: 1.1 },
    ],
  },
  casco: {
    id: 'casco',
    name: 'Casco Antiguo',
    width: 14,
    theme: 'casco',
    control: [[0, 0], [6.9, 0], [13.8, 0], [20.8, 0], [27.7, 0], [34.6, 0], [41.5, 0], [48.5, 0], [55.4, 0], [62.3, 0], [69.2, 0], [76.2, 0],
      [83.1, 0], [90, 0], [93.2, 1.8], [95, 5], [95, 8.7], [95, 15.3], [95, 22], [95, 28.7], [95, 35.3], [95, 42], [95, 48.7], [96.8, 51.8],
      [100, 53.7], [103.7, 53.7], [110.8, 53.7], [118, 53.7], [125.1, 53.7], [132.3, 53.7], [139.4, 53.7], [146.5, 53.7], [153.7, 53.7], [156.9, 55.5], [158.7, 58.7], [158.7, 62.4],
      [158.7, 69.4], [158.7, 76.4], [158.7, 83.4], [158.7, 90.4], [158.7, 97.4], [158.7, 104.4], [158.7, 111.4], [158.7, 118.4], [158.7, 125.4], [158.7, 132.4], [156.9, 135.5], [153.7, 137.4],
      [150, 137.4], [143.3, 137.4], [136.7, 137.4], [130, 137.4], [123.3, 137.4], [116.7, 137.4], [110, 137.4], [107.4, 136.4], [105.3, 134.6], [99.7, 134.6], [95.4, 138.2], [92.8, 139.2],
      [90, 139.2], [83.3, 139.2], [76.6, 139.2], [70, 139.2], [63.3, 139.2], [56.6, 139.2], [50, 139.2], [46.8, 141], [45, 144.2], [45, 147.8], [45, 154.5], [45, 161.2],
      [45, 167.8], [45, 174.5], [45, 181.2], [45, 187.8], [43.1, 191], [40, 192.8], [36.3, 192.8], [29.6, 192.8], [23, 192.8], [16.3, 192.8], [9.6, 192.8], [3, 192.8],
      [-3.7, 192.8], [-10.4, 192.8], [-17, 192.8], [-23.7, 192.8], [-26.9, 191], [-28.7, 187.8], [-28.7, 184.2], [-28.7, 177], [-28.7, 169.9], [-28.7, 162.7], [-28.7, 155.6], [-28.7, 148.4],
      [-28.7, 141.3], [-28.7, 134.2], [-26.1, 130.2], [-21.7, 128.4], [-17.1, 129.4], [-13.8, 132.7], [-8.5, 138], [-3.2, 143.3], [2.1, 148.6], [7.4, 153.9], [12, 154.8], [16.4, 153],
      [19, 149.1], [19, 144.4], [19, 137.7], [19, 131.1], [19, 124.4], [19, 117.7], [19, 111.1], [19, 104.4], [20.8, 101.2], [24, 99.4], [27.7, 99.4], [34.4, 99.4],
      [41, 99.4], [47.7, 99.4], [54.4, 99.4], [61, 99.4], [67.7, 99.4], [72.2, 96.2], [74.1, 91.1], [72.7, 85.8], [68.5, 82.2], [63.2, 77.7], [57.9, 73.2], [52.6, 68.7],
      [47.3, 64.3], [42, 59.8], [36.7, 55.3], [31.4, 50.8], [26.1, 46.3], [20.8, 41.8], [15.5, 37.3], [10.2, 32.8], [4.9, 28.3], [-0.4, 23.8], [-5.7, 19.3], [-11, 14.8],
      [-12.4, 9.5], [-10.5, 4.3], [-6, 1.2]],
    boostPads: [0.96, { at: 0.26, lane: 0.4, w: 6 }, { at: 0.55, lane: -0.4, w: 6 }],
    ramps: [],
    itemRows: [0.04, 0.27, 0.53, 0.92],
    shortcuts: [{ from: 0.79, to: 0.9, side: -1, bulge: 14 }],
    zones: [
      { from: 0.25, to: 0.31, name: 'Callejón', width: 0.85, surface: 'adoquin' },
      { from: 0.38, to: 0.5, name: 'Chicane del mercado', surface: 'adoquin' },
      { from: 0.91, to: 0.97, name: 'Plaza Mayor', width: 1.2, surface: 'adoquin', deco: 'patio' },
    ],
  },
};

/**
 * Arenas del modo batalla: anillos muy anchos (se puede ir en los dos sentidos), sin atajos ni obstáculos.
 */
export const ARENAS = {
  coliseo: {
    id: 'coliseo', name: 'Coliseo del Desierto', arena: true, width: 32, theme: 'mina',
    control: [[0, 0], [60, 0], [105, 10], [125, 45], [120, 90], [95, 120], [50, 128], [0, 128], [-50, 120], [-75, 90], [-80, 45], [-60, 10]],
    boostPads: [{ at: 0.2, lane: 0.55, w: 7 }, { at: 0.45, lane: -0.55, w: 7 }, { at: 0.7, lane: 0.55, w: 7 }, { at: 0.95, lane: -0.55, w: 7 }],
    ramps: [], itemRows: [0.08, 0.33, 0.58, 0.83], shortcuts: [],
    zones: [{ from: 0.4, to: 0.6, name: 'Galería de cristales', deco: 'cristales' }],
  },
  plaza: {
    id: 'plaza', name: 'Plaza Neón', arena: true, width: 30, theme: 'neon',
    control: [[0, 0], [70, -10], [120, 10], [130, 60], [100, 92], [60, 84], [20, 104], [-30, 110], [-70, 80], [-72, 30], [-40, 0]],
    boostPads: [{ at: 0.15, lane: -0.5, w: 7 }, { at: 0.4, lane: 0.5, w: 7 }, { at: 0.65, lane: -0.5, w: 7 }, { at: 0.9, lane: 0.5, w: 7 }],
    ramps: [], itemRows: [0.05, 0.3, 0.55, 0.8], shortcuts: [],
    zones: [{ from: 0.55, to: 0.75, name: 'Autopista', deco: 'autopista' }],
  },
};
/**
 * Arenas abiertas: una explanada redonda sin pista (muro solo por fuera), con rocas para cubrirse.
 * Pensada para 8 karts: unos 130 m de punta a punta (4-5 s cruzándola a tope).
 * La «pista» es un círculo de radio R con medio ancho R + 2: el centro queda dentro y nunca hay muro interior.
 * solids: rocas { a: ángulo en grados, d: distancia al centro, r: radio }.
 */
export const OPEN_ARENAS = {
  explanada: {
    id: 'explanada', name: 'Gran Explanada', arena: true, open: true, radius: 30, theme: 'playa',
    boostPads: [{ at: 0, lane: 0.5, w: 6 }, { at: 0.25, lane: 0.5, w: 6 }, { at: 0.5, lane: 0.5, w: 6 }, { at: 0.75, lane: 0.5, w: 6 }],
    ramps: [], itemRows: [0.125, 0.375, 0.625, 0.875], shortcuts: [],
    solids: [
      { a: 90, d: 19, r: 3 }, { a: 210, d: 19, r: 3 }, { a: 330, d: 19, r: 3 },
      { a: 15, d: 44, r: 3.5 }, { a: 75, d: 44, r: 3.5 }, { a: 105, d: 47, r: 3 }, { a: 165, d: 44, r: 3.5 },
      { a: 195, d: 47, r: 3 }, { a: 255, d: 44, r: 3.5 }, { a: 285, d: 47, r: 3 }, { a: 345, d: 44, r: 3.5 },
    ],
  },
  // lago helado entre pinos: bloques de hielo en dos anillos y una «isla» de cuatro bloques en el centro
  glaciar: {
    id: 'glaciar', name: 'Lago Glaciar', arena: true, open: true, radius: 34, theme: 'navidad', floor: 0xdcecff, rock: [0xbfe6ff, 0x8fcbf0],
    boostPads: [{ at: 0, lane: 0.3, w: 6 }, { at: 0.25, lane: 0.3, w: 6 }, { at: 0.5, lane: 0.3, w: 6 }, { at: 0.75, lane: 0.3, w: 6 }],
    ramps: [], itemRows: [0.125, 0.375, 0.625, 0.875], shortcuts: [],
    solids: [
      { a: 0, d: 5, r: 2.2 }, { a: 90, d: 5, r: 2.2 }, { a: 180, d: 5, r: 2.2 }, { a: 270, d: 5, r: 2.2 },
      { a: 60, d: 26, r: 3.5 }, { a: 180, d: 26, r: 3.5 }, { a: 300, d: 26, r: 3.5 },
      { a: 20, d: 50, r: 3 }, { a: 70, d: 54, r: 3.5 }, { a: 110, d: 50, r: 3 }, { a: 160, d: 54, r: 3.5 },
      { a: 200, d: 50, r: 3 }, { a: 250, d: 54, r: 3.5 }, { a: 290, d: 50, r: 3 }, { a: 340, d: 54, r: 3.5 },
    ],
  },
  // cañón del desierto: la más grande, con grandes mesetas (rocas anchas) que parten el mapa en pasillos
  canon: {
    id: 'canon', name: 'Cañón Dorado', arena: true, open: true, radius: 37, theme: 'mina', floor: 0xd9955a, rock: [0xb4683a, 0x8a4a28],
    boostPads: [{ at: 0.05, lane: 0.3, w: 6 }, { at: 0.3, lane: 0.3, w: 6 }, { at: 0.55, lane: 0.3, w: 6 }, { at: 0.8, lane: 0.3, w: 6 }],
    ramps: [], itemRows: [0, 0.25, 0.5, 0.75], shortcuts: [],
    solids: [
      { a: 45, d: 22, r: 5 }, { a: 135, d: 22, r: 5 }, { a: 225, d: 22, r: 5 }, { a: 315, d: 22, r: 5 },
      { a: 45, d: 55, r: 4 }, { a: 135, d: 55, r: 4 }, { a: 225, d: 55, r: 4 }, { a: 315, d: 55, r: 4 },
      { a: 0, d: 36, r: 2.5 }, { a: 90, d: 36, r: 2.5 }, { a: 180, d: 36, r: 2.5 }, { a: 270, d: 36, r: 2.5 },
    ],
  },
};
Object.assign(ARENAS, OPEN_ARENAS);
/** Arenas cerradas (anillo) para la batalla de globos y la explanada abierta, también válida para ella. */
export const ARENA_ORDER = ['coliseo', 'plaza', 'explanada', 'glaciar', 'canon'];
/** Arenas para los modos de explanada (corona, caza de monedas, infección, bomba caliente). */
export const OPEN_ORDER = ['explanada', 'glaciar', 'canon'];

/** Escala de los circuitos (los puntos de control se definen a escala 1). */
export const TRACK_SCALE = 1.25;

export const TRACK_ORDER = ['playa', 'volcan', 'ciudad', 'neon', 'navidad', 'selva', 'mina', 'castillo', 'espacio', 'rio', 'pico', 'cielo', 'karting', 'rally', 'casco'];
/** Copas de 3 carreras. */
export const CUPS = [
  { id: 'copa', name: 'Copa Arcoíris', tracks: ['playa', 'volcan', 'ciudad'] },
  { id: 'copa2', name: 'Copa Estrella', tracks: ['neon', 'navidad', 'selva'] },
  { id: 'copa3', name: 'Copa Trueno', tracks: ['mina', 'castillo', 'espacio'] },
  { id: 'copa4', name: 'Copa Vértigo', tracks: ['rio', 'pico', 'cielo'] },
  { id: 'copa5', name: 'Copa Derrape', tracks: ['karting', 'rally', 'casco'] },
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
  if (def.open) return buildOpenArena(def);
  // puntos de control [x, z] o [x, z, altura]: la altura (en metros, sin escalar) hace subidas y bajadas
  const cp = def.control.map(([x, z, y = 0]) => [x * TRACK_SCALE, z * TRACK_SCALE, y]);
  const n = cp.length;
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = cp[(i - 1 + n) % n], p1 = cp[i], p2 = cp[(i + 1) % n], p3 = cp[(i + 2) % n];
    // altura: curva suave que nunca se pasa (Hermite monótona), sin escalones entre puntos ni baches raros
    const tan = (a, b, c) => { const d0 = b - a, d1 = c - b; return d0 * d1 <= 0 ? 0 : Math.sign(d0) * Math.min((Math.abs(d0) + Math.abs(d1)) / 2, 3 * Math.min(Math.abs(d0), Math.abs(d1))); };
    const m1 = tan(p0[2], p1[2], p2[2]), m2 = tan(p1[2], p2[2], p3[2]);
    for (let k = 0; k < 60; k++) {
      const t = k / 60, xz = cr(p0, p1, p2, p3, t), t2 = t * t, t3 = t2 * t;
      const y = (2 * t3 - 3 * t2 + 1) * p1[2] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[2] + (t3 - t2) * m2;
      dense.push([xz[0], xz[1], y]);
    }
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
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  const samples = pts.map((p, k) => {
    const a = pts[(k - 1 + N) % N], b = pts[(k + 1) % N];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    // grade: pendiente (subida por metro) en el sentido de la marcha
    return { x: p[0], z: p[1], y: p[2], grade: (b[2] - a[2]) / (2 * step), tx, tz, nx: -tz, nz: tx, s: k * step, heading: Math.atan2(tx, tz) };
  });
  // curvatura (cambio de rumbo en 15 m) para la IA y el decorado
  for (let k = 0; k < N; k++) {
    const h0 = samples[k].heading, h1 = samples[(k + Math.round(15 / step)) % N].heading;
    samples[k].curv = wrapAngle(h1 - h0);
  }
  const length = N * step;
  const toS = (f) => f * length;
  // ---- zonas: tramos con ancho, firme, túnel, puente, luz y clima propios ----
  const zones = (def.zones || []).map((z, i) => ({ ...z, i, s0: toS(z.from), s1: toS(z.to) }));
  const zoneOfS = (sv) => { const m = mod(sv, length); return zones.find((z) => (z.s0 <= z.s1 ? m >= z.s0 && m < z.s1 : m >= z.s0 || m < z.s1)) || null; };
  // ancho por muestra: cada zona puede estrecharlo o ensancharlo; el cambio es gradual (~30 m)
  const raw = samples.map((p) => zoneOfS(p.s)?.width ?? 1);
  const R = Math.max(1, Math.round(15 / step));
  for (let k = 0; k < N; k++) {
    let acc = 0, wsum = 0;
    for (let j = -R; j <= R; j++) { const w = 1 + Math.cos(Math.PI * j / (R + 1)); acc += raw[mod(k + j, N)] * w; wsum += w; }
    const sp = samples[k], z = zoneOfS(sp.s);
    sp.wm = acc / wsum; sp.hw = def.width / 2 * sp.wm; sp.wl = sp.hw + 2.5; sp.zone = z ? z.i : -1;
  }
  const hwAt = (sv) => samples[Math.floor(mod(sv, length) / step) % N].hw;
  const track = {
    def, samples, N, step, length, width: def.width, half: def.width / 2,
    wall: def.width / 2 + 2.5,
    // placas de turbo: un número = todo el ancho; {at, lane, w} = zona de w metros centrada en lane (−1..1 del medio ancho local)
    boostPads: def.boostPads.map((b) => (typeof b === 'number' ? { s: toS(b), lat: 0, w: 0 } : { s: toS(b.at), lat: b.lane * hwAt(toS(b.at)), w: b.w })),
    ramps: def.ramps.map((r) => (typeof r === 'number' ? { s: toS(r), lat: 0, w: 0 } : { s: toS(r.at), lat: r.lane * hwAt(toS(r.at)), w: r.w })),
    itemRows: def.itemRows.map(toS),
    rampLen: 7, rampHeight: 1.4, padLen: 7,
    zones, maxWall: Math.max(...samples.map((p) => p.wl)),
  };
  /** Zona en el avance s (o null). */
  track.zoneAt = zoneOfS;
  track.coins = placeCoins(track);
  track.nearest = (x, z, hint) => nearest(track, x, z, hint);
  track.sampleAt = (s) => samples[Math.floor(mod(s, length) / step) % N];
  track.shortcuts = (def.shortcuts || []).map((sc) => buildShortcut(track, sc));
  track.shortcutAt = (x, z) => shortcutAt(track, x, z);
  track.obstacles = buildObstacles(track, def.obstacles);
  addSpecial(track);
  return track;
}

// ---------- Copa Vértigo: alturas, vacío, agua, viento, géiseres, plataformas ----------
// Zonas nuevas (además de las de siempre):
//   edge: 'void' | 'water'   sin muro: si te sales caes al vacío o al agua (edgeSide: 1 o −1 = solo ese lado)
//   gap: true                no hay suelo en todo el ancho (salto obligatorio)
//   water: 'shallow'         agua poco profunda que frena (salvo con turbo)
//   current: m/s             corriente que empuja hacia un lado (+ = hacia la normal)
//   wind: { f, period }      rachas de viento lateral (f en m/s, con signo)
//   platform: { n, period, lag }  n plataformas seguidas que se hunden por turnos (hay que pasar cuando están arriba)
//   final: { water, holes }  cambios en la vuelta final: el agua sube (water) o el hielo se rompe (holes = nº de agujeros)
// geysers: [{ at, lane, period, phase }] chorros que te lanzan por los aires.
export const FALL_DEPTH = 5, GEYSER_R = 2.4, GEYSER_VY = 15, PLATFORM_DROP = 12;
function addSpecial(track) {
  const def = track.def;
  track.clock = 0; track.finalOn = false;
  track.special = !!(def.special || track.samples.some((p) => p.y) || track.zones.some((z) => z.edge || z.gap || z.water || z.current || z.wind || z.platform || z.final));
  track.geysers = (def.geysers || []).map((g, i) => {
    const s = g.at * track.length, p = track.sampleAt(s), lat = (g.lane || 0) * p.hw;
    return { i, s, lat, x: p.x + p.nx * lat, z: p.z + p.nz * lat, y: p.y, period: g.period || 4, phase: g.phase || 0 };
  });
  // agujeros del hielo (vuelta final): repartidos por la zona en un patrón fijo
  track.holes = [];
  for (const z of track.zones) {
    if (!z.final?.holes) continue;
    const len = mod(z.s1 - z.s0, track.length);
    for (let i = 0; i < z.final.holes; i++) {
      const s = z.s0 + len * (i + 0.5) / z.final.holes, p = track.sampleAt(s);
      const lat = [-0.55, 0.15, 0.6, -0.2, 0.4, -0.6][i % 6] * p.hw;
      track.holes.push({ x: p.x + p.nx * lat, z: p.z + p.nz * lat, y: p.y, r: z.final.r || 3.2, zone: z.i });
    }
  }
  track.heightAt = (x, z, hint) => heightAt(track, x, z, hint);
}
/** Zona de una muestra (o null). */
export const zoneOfSample = (track, p) => (p.zone >= 0 ? track.zones[p.zone] : null);
/** Qué hay al lado de la pista en ese punto: 'wall' (muro), 'void' (vacío) o 'water' (agua profunda). side: +1 / −1. */
export function edgeOf(track, p, side) {
  const z = zoneOfSample(track, p);
  if (!z || !(z.edge || z.gap)) return 'wall';
  if (z.gap) return 'void';
  return !z.edgeSide || z.edgeSide === side ? z.edge : 'wall';
}
/** Geiser: 0..1 de su ciclo; sale el chorro al principio del ciclo (ERUPT) y avisa al final. */
export const GEYSER_ERUPT = 0.22;
export function geyserPhase(g, t) { return mod(t / g.period + g.phase, 1); }
/** Hundimiento de la plataforma en la que está la muestra (0 = arriba; −PLATFORM_DROP = abajo del todo). */
export function platformDrop(track, p, t) {
  const z = zoneOfSample(track, p);
  if (!z?.platform) return 0;
  const len = mod(z.s1 - z.s0, track.length), f = mod(p.s - z.s0, track.length) / len;
  const n = z.platform.n || 3, i = Math.min(n - 1, Math.floor(f * n));
  // cada plataforma va un poco por detrás de la anterior: a buena velocidad se pasa «surfeando» la ola
  const u = mod(t / (z.platform.period || 6) - i * (z.platform.lag ?? 0.18), 1);
  // arriba el 68 % del ciclo; baja, se queda abajo y vuelve a subir
  if (u < 0.68) return 0;
  if (u < 0.76) return -PLATFORM_DROP * (u - 0.68) / 0.08;
  if (u < 0.9) return -PLATFORM_DROP;
  return -PLATFORM_DROP * (1 - (u - 0.9) / 0.1);
}
/** Índice de plataforma (para dibujarlas). */
export function platformIndex(track, p) {
  const z = zoneOfSample(track, p);
  if (!z?.platform) return -1;
  const len = mod(z.s1 - z.s0, track.length), n = z.platform.n || 3;
  return Math.min(n - 1, Math.floor(mod(p.s - z.s0, track.length) / len * n));
}
/** Altura del suelo de la pista (o del camino alternativo) en (x, z); para objetos y cajas. */
function heightAt(track, x, z, hint) {
  const sc = track.shortcuts.length ? track.shortcutAt(x, z) : null;
  const n = track.nearest(x, z, hint);
  if (sc && sc.d < sc.w / 2 + 1 && Math.abs(n.lateral) > n.p.hw - 0.5) return sc.y;
  return n.p.y || 0;
}
/** Igual que heightAt, guardando la pista en el objeto (o._gh) para que la próxima búsqueda sea rápida. 0 en pistas llanas. */
export function groundAt(track, x, z, o) {
  if (!track.special) return 0;
  const n = track.nearest(x, z, o?._gh ?? -1);
  if (o) o._gh = n.i;
  const sc = track.shortcuts.length ? track.shortcutAt(x, z) : null;
  if (sc && sc.d < sc.w / 2 + 1 && Math.abs(n.lateral) > n.p.hw - 0.5) return sc.y;
  return n.p.y || 0;
}

export function mod(a, m) { return ((a % m) + m) % m; }

/**
 * Explanada abierta: el «eje» es un círculo de radio R (a ángulo θ: x = R·sen θ, z = R·cos θ) y la normal apunta
 * hacia fuera, así que lateral = distancia al centro − R. Con medio ancho R + 2 el centro está dentro de la pista
 * y solo hay muro por fuera (a R + R + 4,5 del centro).
 */
function buildOpenArena(def) {
  const R = def.radius, L = 2 * Math.PI * R, N = Math.round(L), step = L / N;
  const hw = R + 2;
  const samples = [];
  for (let k = 0; k < N; k++) {
    const th = (k * step) / R, tx = Math.cos(th), tz = -Math.sin(th);
    samples.push({ x: R * Math.sin(th), z: R * Math.cos(th), tx, tz, nx: -tz, nz: tx, s: k * step, heading: Math.atan2(tx, tz),
      curv: 15 / R, wm: 1, hw, wl: hw + 2.5, zone: -1 });
  }
  const toS = (f) => f * L;
  const width = hw * 2;
  const track = {
    def, samples, N, step, length: L, width, half: hw, wall: hw + 2.5, open: true, radius: R, outerR: R + hw + 2.5,
    boostPads: def.boostPads.map((b) => ({ s: toS(b.at), lat: b.lane * hw, w: b.w })),
    ramps: [], itemRows: def.itemRows.map(toS), rampLen: 7, rampHeight: 1.4, padLen: 7,
    zones: [], maxWall: hw + 2.5,
  };
  track.solids = (def.solids || []).map((o) => { const a = (o.a * Math.PI) / 180; return { x: o.d * Math.sin(a), z: o.d * Math.cos(a), r: o.r }; });
  track.zoneAt = () => null;
  track.sampleAt = (sv) => samples[Math.floor(mod(sv, L) / step) % N];
  track.nearest = (x, z) => {
    const i = Math.round(mod(Math.atan2(x, z), Math.PI * 2) * R / step) % N, p = samples[i];
    const dx = x - p.x, dz = z - p.z;
    return { i, s: mod(p.s + dx * p.tx + dz * p.tz, L), lateral: dx * p.nx + dz * p.nz, dist: Math.hypot(dx, dz), p };
  };
  track.coins = openCoins(track);
  track.shortcuts = []; track.shortcutAt = () => null; track.obstacles = [];
  return track;
}
/** Monedas de la explanada (modo caza de monedas): anillos de monedas lejos de las rocas y las cajas. */
function openCoins(track) {
  const out = [], R = track.radius;
  const boxes = track.itemRows.flatMap((s) => { const p = track.sampleAt(s); return [-0.33, -0.28, -0.11, 0.11, 0.22, 0.33].map((f) => [p.x + p.nx * f * track.width, p.z + p.nz * f * track.width]); });
  const busy = (x, z) => track.solids.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 3) || boxes.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 4.5);
  // anillos a una fracción del radio útil (igual en todas las explanadas, más monedas en las grandes)
  const big = track.outerR / 64.5;
  for (const [f, n0, a0] of [[0.12, 5, 0], [0.4, 12, 15], [0.6, 14, 0], [0.84, 18, 10]]) {
    const d = f * track.outerR, n = Math.round(n0 * big);
    for (let j = 0; j < n; j++) {
      const a = ((a0 + (360 * j) / n) * Math.PI) / 180, x = d * Math.sin(a), z = d * Math.cos(a);
      if (!busy(x, z) && d < R * 2 - 4) out.push({ x, z });
    }
  }
  return out;
}
/** Empuja (x, z) fuera de las rocas de la explanada. Devuelve la normal de choque o null. */
export function pushOutSolids(track, o, rad) {
  let hit = null;
  for (const s of track.solids || []) {
    const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz), m = s.r + rad;
    if (d < m && d > 1e-6) { o.x = s.x + (dx / d) * m; o.z = s.z + (dz / d) * m; hit = [dx / d, dz / d]; }
  }
  return hit;
}

// ---------- atajos secretos ----------
// Un atajo sale del borde de la pista en «from», atraviesa el muro por un hueco y vuelve en «to» (fracciones de vuelta).
// side: 1 o −1 (lado de la pista). Es un camino de tierra de SC_W metros: frena un poco salvo con turbo.
export const SC_W = 7;
function buildShortcut(track, sc) {
  const { half } = track;
  const A = track.sampleAt(sc.from * track.length), B = track.sampleAt(sc.to * track.length);
  const side = sc.side || 1, lat = side * (half - (sc.w ? sc.w / 2 : 2.5)), out = side * (sc.bulge ?? 19);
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
  // alturas del camino: de la altura de la salida a la de la llegada, con una joroba opcional (rise)
  const w = sc.w || SC_W, ys = pts.map((_, i) => { const t = i / n; return A.y + (B.y - A.y) * t + (sc.rise || 0) * Math.sin(Math.PI * t); });
  return { ...sc, side, w, ys, pts, cum, len, sAt, sFrom: sc.from * track.length, sTo: sc.to * track.length,
    box: [Math.min(...xs) - w, Math.max(...xs) + w, Math.min(...zs) - w, Math.max(...zs) + w] };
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
      if (!best || d < best.d) best = { idx, d, px, pz, w: sc.w, y: sc.ys[i] + (sc.ys[i + 1] - sc.ys[i]) * u, t: (sc.cum[i] + Math.sqrt(l2) * u) / sc.len, s: sc.sAt[i] + (sc.sAt[i + 1] - sc.sAt[i]) * u };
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
  const noGround = (s) => { const z = track.zoneAt?.(s); return !!(z && (z.gap || z.platform)); }; // huecos y plataformas (Copa Vértigo)
  const near = (s) => s < 25 || s > L - 15 || busy.some((b) => Math.abs(mod(s - b + L / 2, L) - L / 2) < 16) || noGround(s - 8) || noGround(s) || noGround(s + 8);
  const lanes = [-0.22, 0.12, -0.05, 0.25, -0.15, 0.05];
  let row = 0;
  for (let s0 = 30; s0 < L - 20; s0 += 50) {
    if (near(s0) || near(s0 + 9)) continue;
    const wm = track.samples[Math.floor(s0 / track.step) % track.N].wm ?? 1;
    const lat = lanes[row++ % lanes.length] * track.width * wm;
    for (let j = 0; j < 3; j++) out.push({ s: s0 + j * 3, lat });
  }
  return out;
}
