-- =============================================================================
-- Panel: stock del día (+/-, cantidad, precio) y ramos con receta.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Fixtures -------------------------------------------------------------------
insert into auth.users (id, email) values
  ('30000000-0000-4000-a000-000000000001', 'staff@panel-a.local'),
  ('30000000-0000-4000-a000-000000000002', 'owner@panel-b.local');

insert into public.florists (id, name, slug) values
  ('30000000-0000-4000-c000-00000000000a', 'Panel A', 'panel-a'),
  ('30000000-0000-4000-c000-00000000000b', 'Panel B', 'panel-b');
insert into public.memberships (user_id, florist_id, role) values
  ('30000000-0000-4000-a000-000000000001', '30000000-0000-4000-c000-00000000000a', 'staff'),
  ('30000000-0000-4000-a000-000000000002', '30000000-0000-4000-c000-00000000000b', 'owner');

insert into public.flowers (id, florist_id, name, base_price) values
  ('30000000-0000-4000-e000-000000000001', '30000000-0000-4000-c000-00000000000a', 'Rosa', 2000),
  ('30000000-0000-4000-e000-000000000002', '30000000-0000-4000-c000-00000000000a', 'Tulipán', 3000),
  ('30000000-0000-4000-e000-000000000009', '30000000-0000-4000-c000-00000000000b', 'Margarita', 900);

create function pg_temp.ds(p_flower uuid) returns public.daily_stock language sql as $$
  select * from public.daily_stock
  where flower_id = p_flower and date = public.florist_today(florist_id);
$$;
create function pg_temp.as_user(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;
grant execute on function pg_temp.ds(uuid) to authenticated;

-- Stock del día ------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('30000000-0000-4000-a000-000000000001');

insert into r select 'a', public.update_today_stock('30000000-0000-4000-e000-000000000001', p_delta => 10);
select is((select (v->>'qty_available')::int from r where k = 'a'), 10, '+10 crea la fila de hoy con 10 disponibles');
select is((select (v->>'price')::int from r where k = 'a'), 2000, 'la fila nueva toma el precio base');

select is(
  (public.update_today_stock('30000000-0000-4000-e000-000000000001', p_delta => -3)->>'qty_available')::int,
  7, '-3 resta');
select is((pg_temp.ds('30000000-0000-4000-e000-000000000001')).qty_loaded, 7,
  'cargadas acompaña a disponibles al ajustar');

select throws_ok(
  $$ select public.update_today_stock('30000000-0000-4000-e000-000000000001', p_delta => -8) $$,
  'P0001', 'No se puede bajar más: quedan 7 disponibles', 'no deja quedar en negativo');

select is(
  (public.update_today_stock('30000000-0000-4000-e000-000000000001', p_available => 24, p_price => 2600)->>'qty_available')::int,
  24, 'fijar la cantidad escrita');
select is((pg_temp.ds('30000000-0000-4000-e000-000000000001')).price, 2600, 'precio del día actualizado');

select is(
  (select array_agg(delta order by delta) from public.stock_movements
   where flower_id = '30000000-0000-4000-e000-000000000001'),
  array[-3, 10, 17], 'cada cambio queda en stock_movements');
select is(
  (select array_agg(reason::text order by delta) from public.stock_movements
   where flower_id = '30000000-0000-4000-e000-000000000001'),
  array['adjust', 'load', 'load'], 'motivo: carga si suma, ajuste si resta');

-- (misma transacción = mismo now(): se ordena por delta)
-- Una reserva en el medio no se pisa: reservadas = cargadas - disponibles se mantiene
reset role;
update public.daily_stock set qty_available = qty_available - 4
 where flower_id = '30000000-0000-4000-e000-000000000001' and date = public.florist_today(florist_id);
set local role authenticated;
select pg_temp.as_user('30000000-0000-4000-a000-000000000001');
select is(
  (public.update_today_stock('30000000-0000-4000-e000-000000000001', p_delta => 1)->>'qty_available')::int,
  21, 'el +1 se aplica sobre lo que realmente queda (24 - 4 reservadas + 1)');
select is(
  (select qty_loaded - qty_available from pg_temp.ds('30000000-0000-4000-e000-000000000001')),
  4, 'las reservadas siguen siendo 4');

select throws_ok(
  $$ select public.update_today_stock('30000000-0000-4000-e000-000000000009', p_delta => 5) $$,
  'P0001', 'Flor no encontrada', 'no puede tocar el stock de otra florería');

reset role;
select is((select count(*)::int from public.daily_stock where flower_id = '30000000-0000-4000-e000-000000000009'),
  0, 'la flor ajena no se tocó');

set local role anon;
select throws_ok(
  $$ select public.update_today_stock('30000000-0000-4000-e000-000000000001', p_delta => 5) $$,
  '42501', null, 'anon no puede ejecutar update_today_stock');
reset role;

-- Ramos con receta -------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('30000000-0000-4000-a000-000000000001');

insert into r select 'b', to_jsonb(public.save_bouquet(
  '30000000-0000-4000-c000-00000000000a',
  '{"name": "Clásico", "price": 15000}',
  '[{"flower_id": "30000000-0000-4000-e000-000000000001", "qty": 6},
    {"flower_id": "30000000-0000-4000-e000-000000000002", "qty": 3}]'));
select is(
  (select count(*)::int from public.bouquet_recipe_items where bouquet_id = (select (v#>>'{}')::uuid from r where k = 'b')),
  2, 'staff crea un ramo con su receta');

select lives_ok(
  $$ select public.save_bouquet('30000000-0000-4000-c000-00000000000a',
       '{"name": "Clásico rojo", "price": 16000, "enabled_today": false}',
       '[{"flower_id": "30000000-0000-4000-e000-000000000001", "qty": 12}]',
       (select (v#>>'{}')::uuid from r where k = 'b')) $$,
  'editar reemplaza la receta');
select results_eq(
  $$ select b.name, b.price, b.enabled_today, ri.qty from public.bouquets b
     join public.bouquet_recipe_items ri on ri.bouquet_id = b.id
     where b.id = (select (v#>>'{}')::uuid from r where k = 'b') $$,
  $$ values ('Clásico rojo', 16000, false, 12) $$,
  'datos y receta nuevos');

select throws_ok(
  $$ select public.save_bouquet('30000000-0000-4000-c000-00000000000a',
       '{"name": "Trampa", "price": 1}',
       '[{"flower_id": "30000000-0000-4000-e000-000000000009", "qty": 1}]') $$,
  '23503', null, 'no puede usar una flor de otra florería en la receta');
select is((select count(*)::int from public.bouquets where name = 'Trampa'), 0,
  'y el ramo no queda creado a medias');

select pg_temp.as_user('30000000-0000-4000-a000-000000000002');
select throws_ok(
  $$ select public.save_bouquet('30000000-0000-4000-c000-00000000000a',
       '{"name": "Intruso", "price": 1}',
       '[{"flower_id": "30000000-0000-4000-e000-000000000001", "qty": 1}]') $$,
  '42501', null, 'el owner de otra florería no puede crear ramos acá');

select * from finish();
rollback;
