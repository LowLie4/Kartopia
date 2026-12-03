// Tienda: qué viene desbloqueado de serie, cuánto cuesta cada cosa y cuántas monedas da cada carrera.
// Las claves de objeto son '<tipo>:<índice>' con tipo c (personaje), k (kart), w (ruedas), p (color).
// IMPORTANTE: los precios también están en supabase/schema.sql (se generan con `node tools/gen-prices.mjs`).
import { CHARACTERS, KARTS, WHEELS, PAINTS } from './garage.js';

export const START_COINS = 300;

/** Lo que tiene todo el mundo desde el principio. */
export const STARTER = new Set([
  'c:0', 'c:1', 'c:2', 'c:4', // Zumba, Rocco, Lima, Nube
  'k:0', 'k:1', // Estándar, Bólido
  'w:0', 'w:1', // Normales, Slicks
  'p:0', 'p:1', 'p:2', 'p:3', // Del personaje, rojo, naranja, amarillo
]);

const CHAR_PRICE = { 3: 500, 5: 400, 6: 400, 7: 450, 8: 500, 9: 450, 10: 550, 11: 600 };
const KART_PRICE = { 2: 350, 3: 300, 4: 300, 5: 450, 6: 500, 7: 550, 8: 650 };
const WHEEL_PRICE = { 2: 200, 3: 200 };
const PAINT_PRICE = { 4: 100, 5: 100, 6: 100, 7: 120, 8: 150, 9: 150,
  10: 120, 11: 120, 12: 120, 13: 120, 14: 120, 15: 120, // pasteles
  16: 120, 17: 120, 18: 100, 19: 120, 20: 120, 21: 100, 22: 250, 23: 300 }; // turquesa… plateado y dorado

export const SHOP_TABS = [
  { t: 'c', name: 'Personajes', list: CHARACTERS, price: CHAR_PRICE },
  { t: 'k', name: 'Karts', list: KARTS, price: KART_PRICE },
  { t: 'w', name: 'Ruedas', list: WHEELS, price: WHEEL_PRICE },
  { t: 'p', name: 'Colores', list: PAINTS, price: PAINT_PRICE },
];

/** Precio de un objeto (0 si es de serie). */
export function priceOf(key) {
  if (STARTER.has(key)) return 0;
  const [t, i] = key.split(':');
  const tab = SHOP_TABS.find((x) => x.t === t);
  return (tab && tab.price[i]) || 0;
}

/** Todos los objetos con precio (para generar el SQL). */
export function allPrices() {
  const out = [];
  for (const tab of SHOP_TABS) tab.list.forEach((_, i) => { const k = `${tab.t}:${i}`; if (!STARTER.has(k) && priceOf(k) > 0) out.push([k, priceOf(k)]); });
  return out;
}

/** ¿Se puede usar esta combinación con lo que tiene el jugador? */
export function buildOwned(b, owns) {
  return owns(`c:${b.c}`) && owns(`k:${b.k}`) && owns(`w:${b.w}`) && owns(`p:${b.p}`);
}

/** Sustituye las piezas no desbloqueadas por la primera desbloqueada de su tipo. */
export function fixBuild(b, owns) {
  const out = { ...b };
  for (const tab of SHOP_TABS) {
    if (owns(`${tab.t}:${out[tab.t]}`)) continue;
    out[tab.t] = tab.list.findIndex((_, i) => owns(`${tab.t}:${i}`));
    if (out[tab.t] < 0) out[tab.t] = 0;
  }
  return out;
}

/** Combinación aleatoria solo con piezas desbloqueadas. */
export function randomOwnedBuild(owns, rng = Math.random) {
  const pick = (tab) => { const ok = tab.list.map((_, i) => i).filter((i) => owns(`${tab.t}:${i}`)); return ok[Math.floor(rng() * ok.length)] ?? 0; };
  return { c: pick(SHOP_TABS[0]), k: pick(SHOP_TABS[1]), w: pick(SHOP_TABS[2]), p: pick(SHOP_TABS[3]) };
}

// ---- recompensas ----
const PLACE_COINS = [70, 55, 45, 38, 32, 27, 23, 20];
const CUP_BONUS = [150, 90, 60];
export const MAX_AWARD = 600; // el servidor rechaza más que esto de una vez

/**
 * Monedas ganadas en una carrera.
 * place: 0 = primero; coins: monedas cogidas en pista; diff: 0/1/2; cupPlace: puesto final de la copa (o null).
 * Devuelve { total, parts: [[texto, cantidad], ...] } para enseñarlo en los resultados.
 */
export function raceReward({ place, coins = 0, diff = 1, online = false, cupPlace = null }) {
  const parts = [[`${place + 1}º puesto`, PLACE_COINS[Math.min(place, PLACE_COINS.length - 1)]]];
  if (coins > 0) parts.push([`${coins} monedas en pista`, coins * 3]);
  let total = parts.reduce((a, p) => a + p[1], 0);
  const mul = [0.75, 1, 1.25][diff] ?? 1;
  if (mul !== 1) { const d = Math.round(total * mul) - total; parts.push([mul > 1 ? 'dificultad difícil' : 'dificultad fácil', d]); total += d; }
  if (online) { const d = Math.round(total * 0.2); parts.push(['bonus online', d]); total += d; }
  if (cupPlace != null) { const d = CUP_BONUS[cupPlace] ?? 30; parts.push([cupPlace === 0 ? '¡copa ganada!' : `copa: ${cupPlace + 1}º`, d]); total += d; }
  return { total: Math.min(total, MAX_AWARD), parts };
}
