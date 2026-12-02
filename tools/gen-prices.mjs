// Genera la lista de precios para supabase/schema.sql a partir de js/shop.js.
// Uso: node tools/gen-prices.mjs  (copia la salida al bloque «insert into public.shop_prices» del SQL)
import { allPrices } from '../js/shop.js';
console.log(allPrices().map(([k, p]) => `  ('${k}', ${p})`).join(',\n') + ';');
