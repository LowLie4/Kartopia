// Personajes originales. stats: top (m/s), accel, handling (rad/s).
export const CHARACTERS = [
  { id: 'zumba', name: 'Zumba', desc: 'Abeja equilibrada', body: 0xffc928, head: 0xffd94a, accent: 0x222222, acc: 'antenas',
    stats: { top: 28, accel: 16, handling: 2.2 } },
  { id: 'rocco', name: 'Rocco', desc: 'Robot pesado y rápido', body: 0x7d8b99, head: 0xb8c4cf, accent: 0x29e6ff, acc: 'antenaRobot',
    stats: { top: 30, accel: 13, handling: 1.95 } },
  { id: 'lima', name: 'Lima', desc: 'Rana muy ágil', body: 0x3fbf4f, head: 0x6fe07a, accent: 0xffffff, acc: 'ojosSaltones',
    stats: { top: 27, accel: 17, handling: 2.5 } },
  { id: 'brasa', name: 'Brasa', desc: 'Dragoncito veloz', body: 0xe0392b, head: 0xff6b4a, accent: 0xffd23f, acc: 'cuernos',
    stats: { top: 29.5, accel: 14, handling: 2.05 } },
  { id: 'nube', name: 'Nube', desc: 'Borreguito con gran aceleración', body: 0xf3f3f3, head: 0xffffff, accent: 0x333333, acc: 'lana',
    stats: { top: 27, accel: 19, handling: 2.25 } },
  { id: 'tako', name: 'Tako', desc: 'Pulpo de buen manejo', body: 0x9b4dca, head: 0xc77dff, accent: 0xffffff, acc: 'tentaculos',
    stats: { top: 27.5, accel: 15.5, handling: 2.4 } },
  { id: 'coco', name: 'Coco', desc: 'Mono todoterreno', body: 0x8a5a2b, head: 0xb07a45, accent: 0xf0d2a8, acc: 'orejas',
    stats: { top: 28.5, accel: 15.5, handling: 2.15 } },
  { id: 'kiwi', name: 'Kiwi', desc: 'Pájaro explosivo', body: 0x9ccc3a, head: 0xc7ef5c, accent: 0xff8c1a, acc: 'pico',
    stats: { top: 28, accel: 18, handling: 2.1 } },
];

export function statBars(stats) {
  const n = (v, lo, hi) => Math.round(1 + 4 * (v - lo) / (hi - lo));
  return { velocidad: n(stats.top, 27, 30), aceleracion: n(stats.accel, 13, 19), manejo: n(stats.handling, 1.95, 2.5) };
}
