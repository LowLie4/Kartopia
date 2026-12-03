-- Kartopía · base de datos de cuentas y tienda (Supabase / PostgreSQL)
-- Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este archivo → Run.
-- Se puede ejecutar varias veces sin romper nada.

-- ---------- perfiles (uno por cuenta) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null,
  coins       integer not null default 300 check (coins >= 0),
  owned       jsonb   not null default '[]'::jsonb,
  last_award  timestamptz,
  award_day   date,
  awarded_today integer not null default 0,
  created_at  timestamptz not null default now()
);
-- columnas añadidas en versiones posteriores (por si la tabla ya existía)
alter table public.profiles add column if not exists total_earned integer not null default 0;
alter table public.profiles add column if not exists missions jsonb not null default '[]'::jsonb;
-- logros y estadísticas ({ stats, done }); el navegador los mezcla con los suyos y los sube con save_achievements
alter table public.profiles add column if not exists achievements jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;
-- Cada jugador solo puede LEER su propio perfil. Nadie puede escribirlo directamente:
-- los cambios pasan por las funciones de abajo, que validan precios y límites.
drop policy if exists "leer mi perfil" on public.profiles;
create policy "leer mi perfil" on public.profiles for select using (auth.uid() = id);

-- ---------- precios (los mismos que js/shop.js) ----------
create table if not exists public.shop_prices (
  item  text primary key,
  price integer not null check (price > 0)
);
alter table public.shop_prices enable row level security;
drop policy if exists "precios públicos" on public.shop_prices;
create policy "precios públicos" on public.shop_prices for select using (true);

delete from public.shop_prices;
insert into public.shop_prices (item, price) values
  ('c:3', 500),
  ('c:5', 400),
  ('c:6', 400),
  ('c:7', 450),
  ('c:8', 500),
  ('c:9', 450),
  ('c:10', 550),
  ('c:11', 600),
  ('k:2', 350),
  ('k:3', 300),
  ('k:4', 300),
  ('k:5', 450),
  ('k:6', 500),
  ('k:7', 550),
  ('k:8', 650),
  ('w:2', 200),
  ('w:3', 200),
  ('p:4', 100),
  ('p:5', 100),
  ('p:6', 100),
  ('p:7', 120),
  ('p:8', 150),
  ('p:9', 150),
  ('p:10', 120),
  ('p:11', 120),
  ('p:12', 120),
  ('p:13', 120),
  ('p:14', 120),
  ('p:15', 120),
  ('p:16', 120),
  ('p:17', 120),
  ('p:18', 100),
  ('p:19', 120),
  ('p:20', 120),
  ('p:21', 100),
  ('p:22', 250),
  ('p:23', 300);

-- ---------- funciones ----------
-- Devuelve mi perfil (y lo crea la primera vez).
create or replace function public.get_profile(p_name text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
begin
  if uid is null then raise exception 'not logged in'; end if;
  select * into p from public.profiles where id = uid;
  if not found then
    insert into public.profiles (id, name)
    values (uid, left(coalesce(nullif(trim(p_name), ''),
                               (select u.raw_user_meta_data ->> 'name' from auth.users u where u.id = uid),
                               'Piloto'), 16))
    returning * into p;
  end if;
  return json_build_object('name', p.name, 'coins', p.coins, 'owned', p.owned, 'missions', p.missions, 'achievements', p.achievements);
end $$;

-- Guarda los logros y estadísticas del jugador (ya mezclados en el navegador con los del servidor).
-- No dan monedas: las monedas de los logros pasan por award_coins, con sus límites.
create or replace function public.save_achievements(p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not logged in'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 30000 then raise exception 'bad data'; end if;
  update public.profiles set achievements = p_data where id = uid;
end $$;

-- Compra un objeto: el precio lo pone el servidor, no el navegador.
create or replace function public.buy_item(p_item text)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cost integer;
  p public.profiles;
begin
  if uid is null then raise exception 'not logged in'; end if;
  select price into cost from public.shop_prices where item = p_item;
  if cost is null then raise exception 'item not for sale'; end if;
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'no profile'; end if;
  if p.owned ? p_item then raise exception 'already owned'; end if;
  if p.coins < cost then raise exception 'not enough coins'; end if;
  update public.profiles
     set coins = coins - cost, owned = owned || to_jsonb(p_item)
   where id = uid
   returning * into p;
  return json_build_object('name', p.name, 'coins', p.coins, 'owned', p.owned);
end $$;

-- Suma las monedas ganadas en una carrera. Límites anti-trampas:
-- máximo 600 por carrera, una carrera cada 30 s como mínimo y 6000 al día.
create or replace function public.award_coins(p_amount integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
  today date := (now() at time zone 'utc')::date;
begin
  if uid is null then raise exception 'not logged in'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 600 then raise exception 'invalid amount'; end if;
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'no profile'; end if;
  if p.last_award is not null and now() - p.last_award < interval '30 seconds' then raise exception 'too soon'; end if;
  if p.award_day is distinct from today then p.awarded_today := 0; end if;
  p_amount := least(p_amount, greatest(0, 6000 - p.awarded_today));
  update public.profiles
     set coins = coins + p_amount, total_earned = total_earned + p_amount,
         last_award = now(), award_day = today, awarded_today = p.awarded_today + p_amount
   where id = uid
   returning * into p;
  return json_build_object('name', p.name, 'coins', p.coins, 'owned', p.owned, 'awarded', p_amount);
end $$;

-- ---------- contrarreloj: récords y fantasmas ----------
create table if not exists public.records (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  track      text not null,
  time_ms    integer not null check (time_ms > 0),
  build      jsonb,
  ghost      jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, track)
);
alter table public.records enable row level security; -- sin políticas: solo se accede por las funciones

-- Guarda mi tiempo si mejora el que tenía. Devuelve mi puesto en ese circuito.
create or replace function public.submit_record(p_track text, p_time integer, p_build jsonb, p_ghost jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  old integer;
  pos integer;
begin
  if uid is null then raise exception 'not logged in'; end if;
  if p_track !~ '^[a-z0-9_]{2,20}$' then raise exception 'bad track'; end if;
  if p_time is null or p_time < 20000 or p_time > 1800000 then raise exception 'bad time'; end if;
  if length(coalesce(p_ghost::text, '')) > 250000 then p_ghost := null; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'no profile'; end if;
  select time_ms into old from public.records where user_id = uid and track = p_track;
  if old is null then
    insert into public.records (user_id, track, time_ms, build, ghost) values (uid, p_track, p_time, p_build, p_ghost);
  elsif p_time < old then
    update public.records set time_ms = p_time, build = p_build, ghost = p_ghost, updated_at = now()
     where user_id = uid and track = p_track;
  end if;
  select count(*) + 1 into pos from public.records r
   where r.track = p_track and r.time_ms < (select time_ms from public.records where user_id = uid and track = p_track);
  return json_build_object('improved', old is null or p_time < old, 'best', least(coalesce(old, p_time), p_time), 'pos', pos);
end $$;

-- Los 20 mejores tiempos de un circuito (público).
create or replace function public.get_ranking(p_track text)
returns json language sql security definer stable set search_path = public as $$
  select coalesce(json_agg(x order by x.time_ms), '[]'::json) from (
    select p.name, r.time_ms, (r.user_id = auth.uid()) as me
      from public.records r join public.profiles p on p.id = r.user_id
     where r.track = p_track
     order by r.time_ms limit 20) x;
$$;

-- Fantasma del récord del circuito (público).
create or replace function public.get_ghost(p_track text)
returns json language sql security definer stable set search_path = public as $$
  select json_build_object('name', p.name, 'time_ms', r.time_ms, 'build', r.build, 'ghost', r.ghost)
    from public.records r join public.profiles p on p.id = r.user_id
   where r.track = p_track and r.ghost is not null
   order by r.time_ms limit 1;
$$;

-- Ranking de monedas ganadas en total (público).
create or replace function public.get_coin_ranking()
returns json language sql security definer stable set search_path = public as $$
  select coalesce(json_agg(x order by x.total_earned desc), '[]'::json) from (
    select name, total_earned, (id = auth.uid()) as me from public.profiles
     where total_earned > 0 order by total_earned desc limit 20) x;
$$;

-- ---------- misiones diarias ----------
-- Cobra una misión: p_key = 'AAAA-MM-DD:n'. Máximo 250 monedas por misión, 3 misiones al día y cada una una sola vez.
create or replace function public.claim_mission(p_key text, p_amount integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
  today text := to_char((now() at time zone 'utc')::date, 'YYYY-MM-DD');
begin
  if uid is null then raise exception 'not logged in'; end if;
  if p_key !~ '^\d{4}-\d{2}-\d{2}:[0-2]$' then raise exception 'bad mission'; end if;
  -- se admite el día de ayer o mañana por las zonas horarias
  if abs(to_date(left(p_key, 10), 'YYYY-MM-DD') - to_date(today, 'YYYY-MM-DD')) > 1 then raise exception 'mission expired'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 250 then raise exception 'invalid amount'; end if;
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'no profile'; end if;
  if p.missions ? p_key then raise exception 'mission already claimed'; end if;
  update public.profiles
     set coins = coins + p_amount, total_earned = total_earned + p_amount,
         -- se guardan solo las de los últimos días
         missions = (select coalesce(jsonb_agg(m), '[]'::jsonb) from jsonb_array_elements_text(p.missions) m
                      where to_date(left(m, 10), 'YYYY-MM-DD') >= (now() at time zone 'utc')::date - 3) || to_jsonb(p_key)
   where id = uid
   returning * into p;
  return json_build_object('name', p.name, 'coins', p.coins, 'owned', p.owned, 'missions', p.missions);
end $$;

-- Solo los usuarios con sesión pueden llamar a las funciones.
revoke all on function public.get_profile(text)    from public, anon;
revoke all on function public.buy_item(text)       from public, anon;
revoke all on function public.award_coins(integer) from public, anon;
grant execute on function public.get_profile(text)    to authenticated;
grant execute on function public.buy_item(text)       to authenticated;
grant execute on function public.award_coins(integer) to authenticated;
revoke all on function public.submit_record(text, integer, jsonb, jsonb) from public, anon;
revoke all on function public.claim_mission(text, integer) from public, anon;
grant execute on function public.submit_record(text, integer, jsonb, jsonb) to authenticated;
grant execute on function public.claim_mission(text, integer) to authenticated;
revoke all on function public.save_achievements(jsonb) from public, anon;
grant execute on function public.save_achievements(jsonb) to authenticated;
-- los rankings y el fantasma del récord se pueden ver sin cuenta
grant execute on function public.get_ranking(text) to anon, authenticated;
grant execute on function public.get_ghost(text)   to anon, authenticated;
grant execute on function public.get_coin_ranking() to anon, authenticated;
