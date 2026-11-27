-- =============================================================================
-- Aislamiento multi-tenant: una florería nunca ve ni toca datos de otra.
-- Correr con: npx supabase test db
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- -----------------------------------------------------------------------------
-- Fixtures (como postgres)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('10000000-0000-4000-a000-000000000001', 'owner-a@test.local'),
  ('10000000-0000-4000-a000-000000000002', 'staff-a@test.local'),
  ('10000000-0000-4000-a000-000000000003', 'owner-b@test.local'),
  ('10000000-0000-4000-a000-000000000004', 'super@test.local'),
  ('10000000-0000-4000-a000-000000000005', 'outsider@test.local');

insert into public.platform_admins (user_id) values ('10000000-0000-4000-a000-000000000004');

insert into public.florists (id, name, slug, status) values
  ('10000000-0000-4000-c000-00000000000a', 'Test A', 'test-a', 'active'),
  ('10000000-0000-4000-c000-00000000000b', 'Test B', 'test-b', 'active'),
  ('10000000-0000-4000-c000-00000000000c', 'Test S', 'test-s', 'suspended');

insert into public.memberships (user_id, florist_id, role) values
  ('10000000-0000-4000-a000-000000000001', '10000000-0000-4000-c000-00000000000a', 'owner'),
  ('10000000-0000-4000-a000-000000000002', '10000000-0000-4000-c000-00000000000a', 'staff'),
  ('10000000-0000-4000-a000-000000000003', '10000000-0000-4000-c000-00000000000b', 'owner');

update public.florist_settings set min_lead_minutes = 0, min_order_amount = 0
 where florist_id in ('10000000-0000-4000-c000-00000000000a', '10000000-0000-4000-c000-00000000000b');

insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select f, d, '00:00'::time, '23:59'::time
from unnest(array['10000000-0000-4000-c000-00000000000a', '10000000-0000-4000-c000-00000000000b']::uuid[]) f,
     generate_series(0, 6) d;

insert into public.flowers (id, florist_id, name, base_price) values
  ('10000000-0000-4000-e000-00000000000a', '10000000-0000-4000-c000-00000000000a', 'Rosa A', 1000),
  ('10000000-0000-4000-e000-00000000000b', '10000000-0000-4000-c000-00000000000b', 'Rosa B', 1000),
  ('10000000-0000-4000-e000-00000000000c', '10000000-0000-4000-c000-00000000000c', 'Rosa S', 1000);

insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
select florist_id, id, public.florist_today(florist_id) - g, 50, 50, 1000
from public.flowers, generate_series(0, 1) g
where florist_id in ('10000000-0000-4000-c000-00000000000a', '10000000-0000-4000-c000-00000000000b',
                     '10000000-0000-4000-c000-00000000000c');

insert into public.bouquets (id, florist_id, name, price) values
  ('10000000-0000-4000-f000-00000000000a', '10000000-0000-4000-c000-00000000000a', 'Ramo A', 5000);

-- Un pedido en A y otro en B (creados por la función pública)
create temp table fx (k text primary key, v jsonb);
-- Ejecuta una sentencia con los permisos del rol actual y devuelve filas afectadas
create function pg_temp.affected(q text) returns int language plpgsql as $f$
declare n int; begin execute q; get diagnostics n = row_count; return n; end $f$;
grant all on fx to anon, authenticated;
insert into fx
select 'order_a', public.place_order('10000000-0000-4000-c000-00000000000a', jsonb_build_object(
  'customer', jsonb_build_object('name', 'Cliente A', 'phone', '1155550001'),
  'fulfillment', 'pickup', 'payment_method', 'cash',
  'scheduled_date', public.florist_today('10000000-0000-4000-c000-00000000000a') + 1,
  'slot_start', '10:00', 'slot_end', '12:00',
  'items', jsonb_build_array(jsonb_build_object('kind', 'custom', 'flowers',
    jsonb_build_array(jsonb_build_object('flower_id', '10000000-0000-4000-e000-00000000000a', 'qty', 3))))));
insert into fx
select 'order_b', public.place_order('10000000-0000-4000-c000-00000000000b', jsonb_build_object(
  'customer', jsonb_build_object('name', 'Cliente B', 'phone', '1155550002'),
  'fulfillment', 'pickup', 'payment_method', 'cash',
  'scheduled_date', public.florist_today('10000000-0000-4000-c000-00000000000b') + 1,
  'slot_start', '10:00', 'slot_end', '12:00',
  'items', jsonb_build_array(jsonb_build_object('kind', 'custom', 'flowers',
    jsonb_build_array(jsonb_build_object('flower_id', '10000000-0000-4000-e000-00000000000b', 'qty', 3))))));

-- -----------------------------------------------------------------------------
-- Anónimo (cliente final sin cuenta)
-- -----------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is((select count(*)::int from public.flowers where florist_id = '10000000-0000-4000-c000-00000000000a'), 1,
  'anon ve el catálogo de una florería activa');
select is((select count(*)::int from public.flowers where florist_id = '10000000-0000-4000-c000-00000000000c'), 0,
  'anon NO ve el catálogo de una florería suspendida');
select is((select count(*)::int from public.daily_stock where florist_id = '10000000-0000-4000-c000-00000000000a'), 1,
  'anon ve solo el stock de HOY (no el histórico)');
select is_empty($$ select 1 from public.orders $$,           'anon no lee pedidos');
select is_empty($$ select 1 from public.customers $$,        'anon no lee clientes');
select is_empty($$ select 1 from public.florist_settings $$, 'anon no lee settings directo');
select is_empty($$ select 1 from public.florists $$,         'anon no lee la tabla florists directo');
select is_empty($$ select 1 from public.memberships $$,      'anon no lee membresías');
select is(public.get_storefront('test-a')->>'status', 'active', 'get_storefront devuelve la tienda activa');
select ok(public.get_storefront('test-s') ? 'settings' = false
          and public.get_storefront('test-s')->>'status' = 'suspended',
  'una tienda suspendida devuelve solo datos mínimos');
select throws_ok(
  $$ insert into public.flowers (florist_id, name, base_price) values ('10000000-0000-4000-c000-00000000000a', 'X', 1) $$,
  '42501', null, 'anon no puede crear flores');
select throws_ok(
  $$ select public.copy_stock_from_previous('10000000-0000-4000-c000-00000000000a') $$,
  '42501', null, 'anon no puede ejecutar copy_stock_from_previous');
select throws_ok(
  format($$ select public.change_order_status(%L, 'confirmed') $$, (select v->>'order_id' from fx where k = 'order_a')),
  '42501', null, 'anon no puede cambiar estados de pedidos');
select is(public.get_order_by_token((select v->>'tracking_token' from fx where k = 'order_a'))->>'code', 'FL-0001',
  'anon ve su pedido con el token de seguimiento');
select is(public.get_order_by_token('token-inventado-que-no-existe'), null, 'un token inválido no devuelve nada');

-- -----------------------------------------------------------------------------
-- Owner de A
-- -----------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

select is((select count(*)::int from public.orders), 1, 'owner A ve solo los pedidos de A');
select is((select count(*)::int from public.customers where florist_id = '10000000-0000-4000-c000-00000000000b'), 0,
  'owner A no ve clientes de B');
select is((select count(*)::int from public.daily_stock where florist_id = '10000000-0000-4000-c000-00000000000a'), 2,
  'owner A ve el histórico de stock de su florería');
select is(
  pg_temp.affected($q$ update public.flowers set base_price = 1 where florist_id = '10000000-0000-4000-c000-00000000000b' $q$), 0,
  'owner A no puede modificar flores de B');
select throws_ok(
  $$ insert into public.flowers (florist_id, name, base_price) values ('10000000-0000-4000-c000-00000000000b', 'Intrusa', 1) $$,
  '42501', null, 'owner A no puede crear flores en B');
select is(
  pg_temp.affected($q$ update public.flowers set base_price = 1200 where id = '10000000-0000-4000-e000-00000000000a' $q$), 1,
  'owner A puede modificar sus flores');
select throws_ok(
  $$ update public.florists set status = 'active', plan_id = null, order_seq = 999 where id = '10000000-0000-4000-c000-00000000000a' $$,
  '42501', null, 'owner A no puede tocar plan, estado ni correlativo');
select throws_ok(
  $$ update public.orders set status = 'delivered', total = 1 $$,
  '42501', null, 'owner A no puede cambiar estado ni montos de un pedido directo');
select lives_ok(
  $$ update public.orders set internal_notes = 'Llamar antes' $$,
  'owner A puede editar notas internas');
select throws_like(
  format($$ select public.change_order_status(%L, 'confirmed') $$, (select v->>'order_id' from fx where k = 'order_b')),
  'Pedido no encontrado', 'owner A no puede cambiar el estado de un pedido de B');
select throws_ok(
  $$ insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty)
     values ('10000000-0000-4000-f000-00000000000a', '10000000-0000-4000-e000-00000000000b', '10000000-0000-4000-c000-00000000000a', 1) $$,
  '23503', null, 'un ramo de A no puede usar una flor de B (FK compuesta)');
select is((select count(*)::int from public.memberships), 2, 'owner A ve el equipo de A y nada de B');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('media', '10000000-0000-4000-c000-00000000000a/flores/x.jpg') $$,
  'owner A puede subir fotos a su carpeta');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('media', '10000000-0000-4000-c000-00000000000b/flores/x.jpg') $$,
  '42501', null, 'owner A no puede subir fotos a la carpeta de B');
select throws_like(
  $$ update public.memberships set role = 'staff' where user_id = '10000000-0000-4000-a000-000000000001' $$,
  '%al menos un dueño%', 'no se puede quedar una florería sin owner');

-- -----------------------------------------------------------------------------
-- Staff de A
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000002","role":"authenticated"}', true);

select is(
  pg_temp.affected($q$ update public.florist_settings set delivery_enabled = true $q$), 0,
  'staff no puede tocar la configuración');
select is(
  pg_temp.affected($q$ update public.florists set name = 'Hackeada' $q$), 0,
  'staff no puede editar los datos de la florería');
select lives_ok(
  $$ update public.daily_stock set qty_available = 40
     where florist_id = '10000000-0000-4000-c000-00000000000a' and date = public.florist_today(florist_id) $$,
  'staff puede cargar stock');
select lives_ok(
  format($$ select public.change_order_status(%L, 'confirmed') $$, (select v->>'order_id' from fx where k = 'order_a')),
  'staff puede gestionar pedidos');
select is((select count(*)::int from public.memberships), 1, 'staff ve solo su propia membresía');
select throws_ok(
  $$ insert into public.memberships (user_id, florist_id, role)
     values ('10000000-0000-4000-a000-000000000005', '10000000-0000-4000-c000-00000000000a', 'owner') $$,
  '42501', null, 'staff no puede sumar usuarios');

-- -----------------------------------------------------------------------------
-- Owner de B y usuario sin florería
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.order_status_history
           where florist_id = '10000000-0000-4000-c000-00000000000a'), 0,
  'owner B no ve el historial de pedidos de A');
select is((select count(*)::int from public.order_items
           where florist_id = '10000000-0000-4000-c000-00000000000a'), 0,
  'owner B no ve ítems de pedidos de A');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
select is_empty($$ select 1 from public.orders $$,   'un usuario sin florería no ve pedidos');
select is_empty($$ select 1 from public.florists $$, 'un usuario sin florería no ve florerías');

-- -----------------------------------------------------------------------------
-- Super admin
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.orders
           where florist_id in ('10000000-0000-4000-c000-00000000000a', '10000000-0000-4000-c000-00000000000b')), 2,
  'el super admin ve pedidos de todas las florerías');
select lives_ok(
  $$ update public.florists set status = 'suspended' where id = '10000000-0000-4000-c000-00000000000b' $$,
  'el super admin puede suspender una florería');

reset role;
select * from finish();
rollback;
