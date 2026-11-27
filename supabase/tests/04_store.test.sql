-- =============================================================================
-- Tienda: franjas horarias, disponibilidad de ramos y flores archivadas.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into public.florists (id, name, slug, status) values
  ('40000000-0000-4000-c000-00000000000a', 'Tienda A', 'tienda-a', 'active'),
  ('40000000-0000-4000-c000-00000000000b', 'Tienda B', 'tienda-b', 'suspended');
update public.florist_settings
   set slot_minutes = 120, slot_capacity = 1, min_lead_minutes = 2 * 1440, max_days_ahead = 5,
       min_order_amount = 0, min_flowers = 1, payment_methods = '{cash}'
 where florist_id = '40000000-0000-4000-c000-00000000000a';

insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select '40000000-0000-4000-c000-00000000000a', d, '09:00'::time, '20:00'::time from generate_series(0, 6) d;
insert into public.closures (florist_id, date)
values ('40000000-0000-4000-c000-00000000000a', public.florist_today('40000000-0000-4000-c000-00000000000a') + 4);

insert into public.flowers (id, florist_id, name, base_price, active) values
  ('40000000-0000-4000-e000-000000000001', '40000000-0000-4000-c000-00000000000a', 'Rosa', 1000, true),
  ('40000000-0000-4000-e000-000000000002', '40000000-0000-4000-c000-00000000000a', 'Fresia', 1000, false);
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price) values
  ('40000000-0000-4000-c000-00000000000a', '40000000-0000-4000-e000-000000000001', public.florist_today('40000000-0000-4000-c000-00000000000a'), 10, 10, 1000),
  ('40000000-0000-4000-c000-00000000000a', '40000000-0000-4000-e000-000000000002', public.florist_today('40000000-0000-4000-c000-00000000000a'), 0, 0, 1000);
insert into public.bouquets (id, florist_id, name, price) values
  ('40000000-0000-4000-f000-000000000001', '40000000-0000-4000-c000-00000000000a', 'Con fresias', 9000);
insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty) values
  ('40000000-0000-4000-f000-000000000001', '40000000-0000-4000-e000-000000000001', '40000000-0000-4000-c000-00000000000a', 2),
  ('40000000-0000-4000-f000-000000000001', '40000000-0000-4000-e000-000000000002', '40000000-0000-4000-c000-00000000000a', 2);

create function pg_temp.today() returns date language sql as $$
  select public.florist_today('40000000-0000-4000-c000-00000000000a');
$$;
grant execute on function pg_temp.today() to anon;

-- Franjas -------------------------------------------------------------------------
set local role anon;

select is(
  (select count(*)::int from public.get_slots('40000000-0000-4000-c000-00000000000a') where date < pg_temp.today() + 2),
  0, 'respeta la anticipación mínima (48 h: nada para hoy ni mañana)');
select is(
  (select count(*)::int from public.get_slots('40000000-0000-4000-c000-00000000000a') where date = pg_temp.today() + 3),
  6, 'un día completo de 9 a 20 en franjas de 2 h da 6 franjas');
select is(
  (select max(slot_end) from public.get_slots('40000000-0000-4000-c000-00000000000a') where date = pg_temp.today() + 3),
  '20:00'::time, 'la última franja se recorta al cierre');
select is(
  (select count(*)::int from public.get_slots('40000000-0000-4000-c000-00000000000a') where date = pg_temp.today() + 4),
  0, 'los días cerrados no tienen franjas');
select is(
  (select count(*)::int from public.get_slots('40000000-0000-4000-c000-00000000000b')),
  0, 'una florería suspendida no ofrece franjas');

-- Un pedido llena el cupo (1) de la primera franja de pasado mañana + 1
reset role;
select public.place_order('40000000-0000-4000-c000-00000000000a', jsonb_build_object(
  'customer', jsonb_build_object('name', 'Ana', 'phone', '1155551234'),
  'fulfillment', 'pickup', 'payment_method', 'cash',
  'scheduled_date', pg_temp.today() + 3, 'slot_start', '09:00', 'slot_end', '11:00',
  'items', jsonb_build_array(jsonb_build_object('kind', 'custom',
    'flowers', jsonb_build_array(jsonb_build_object('flower_id', '40000000-0000-4000-e000-000000000001', 'qty', 2))))));
set local role anon;

select is(
  (select available from public.get_slots('40000000-0000-4000-c000-00000000000a')
    where date = pg_temp.today() + 3 and slot_start = '09:00'),
  false, 'la franja con el cupo lleno figura como no disponible');
select is(
  (select available from public.get_slots('40000000-0000-4000-c000-00000000000a')
    where date = pg_temp.today() + 3 and slot_start = '11:00'),
  true, 'las demás siguen disponibles');

-- Ramos con flores archivadas -----------------------------------------------------------
select is(
  (select available from public.get_bouquets_today('40000000-0000-4000-c000-00000000000a')
    where id = '40000000-0000-4000-f000-000000000001'),
  false, 'un ramo cuya receta tiene una flor archivada sin stock figura agotado también para anon');
select is(
  (select count(*)::int from public.get_bouquets_today('40000000-0000-4000-c000-00000000000b')),
  0, 'anon no ve ramos de una florería suspendida');

select throws_ok(
  $$ select public.place_order('40000000-0000-4000-c000-00000000000a', jsonb_build_object(
       'customer', jsonb_build_object('name', 'Ana', 'phone', '1155551234'),
       'fulfillment', 'pickup', 'payment_method', 'cash',
       'scheduled_date', pg_temp.today() + 3, 'slot_start', '13:00', 'slot_end', '15:00',
       'items', jsonb_build_array(jsonb_build_object('kind', 'custom',
         'flowers', jsonb_build_array(jsonb_build_object('flower_id', '40000000-0000-4000-e000-000000000002', 'qty', 1)))))) $$,
  'P0001', 'Una de las flores elegidas ya no está disponible', 'no se puede pedir una flor archivada');

select * from finish();
rollback;
