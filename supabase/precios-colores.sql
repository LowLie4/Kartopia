-- Kartopía 0.13: precios de los colores nuevos (ejecutar una vez en Supabase → SQL Editor)
insert into public.shop_prices (item, price) values
  ('p:10', 120), ('p:11', 120), ('p:12', 120), ('p:13', 120), ('p:14', 120), ('p:15', 120),
  ('p:16', 120), ('p:17', 120), ('p:18', 100), ('p:19', 120), ('p:20', 120), ('p:21', 100),
  ('p:22', 250), ('p:23', 300)
on conflict (item) do update set price = excluded.price;
