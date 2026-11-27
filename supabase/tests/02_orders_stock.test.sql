-- =============================================================================
-- Pedidos y stock: reserva, validaciones, precios del servidor y reposición.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Fixtures -------------------------------------------------------------------
insert into auth.users (id, email) values ('20000000-0000-4000-a000-000000000001', 'owner@stock.local');

insert into public.florists (id, name, slug, order_prefix) values
  ('20000000-0000-4000-c000-00000000000a', 'Stock A', 'stock-a', 'SA'),
  ('20000000-0000-4000-c000-00000000000b', 'Solo Retiro', 'solo-retiro', 'SR');
insert into public.memberships (user_id, florist_id, role)
values ('20000000-0000-4000-a000-000000000001', '20000000-0000-4000-c000-00000000000a', 'owner');

update public.florist_settings
   set min_lead_minutes = 0, min_order_amount = 0, min_flowers = 3, max_flowers = 30,
       delivery_enabled = true, payment_methods = '{cash,transfer}'
 where florist_id = '20000000-0000-4000-c000-00000000000a';
update public.florist_settings
   set min_lead_minutes = 0, delivery_enabled = false, payment_methods = '{cash}'
 where florist_id = '20000000-0000-4000-c000-00000000000b';

insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select f, d, '09:00'::time, '20:00'::time
from unnest(array['20000000-0000-4000-c000-00000000000a', '20000000-0000-4000-c000-00000000000b']::uuid[]) f,
     generate_series(0, 6) d;

insert into public.delivery_zones (id, florist_id, name, cost)
values ('20000000-0000-4000-d000-00000000000a', '20000000-0000-4000-c000-00000000000a', 'Centro', 3000);

insert into public.flowers (id, florist_id, name, base_price) values
  ('20000000-0000-4000-e000-000000000001', '20000000-0000-4000-c000-00000000000a', 'Rosa', 2000),
  ('20000000-0000-4000-e000-000000000002', '20000000-0000-4000-c000-00000000000a', 'Tulipán', 3000),
  ('20000000-0000-4000-e000-000000000003', '20000000-0000-4000-c000-00000000000a', 'Peonía', 6000),
  ('20000000-0000-4000-e000-000000000009', '20000000-0000-4000-c000-00000000000b', 'Margarita', 900);

-- Rosa: 10 hoy (precio del día 2500). Tulipán: 5. Peonía: solo ayer (no hay hoy).
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price) values
  ('20000000-0000-4000-c000-00000000000a', '20000000-0000-4000-e000-000000000001', public.florist_today('20000000-0000-4000-c000-00000000000a'), 10, 10, 2500),
  ('20000000-0000-4000-c000-00000000000a', '20000000-0000-4000-e000-000000000002', public.florist_today('20000000-0000-4000-c000-00000000000a'), 5, 5, 3000),
  ('20000000-0000-4000-c000-00000000000a', '20000000-0000-4000-e000-000000000003', public.florist_today('20000000-0000-4000-c000-00000000000a') - 1, 4, 4, 6000),
  ('20000000-0000-4000-c000-00000000000b', '20000000-0000-4000-e000-000000000009', public.florist_today('20000000-0000-4000-c000-00000000000b'), 20, 20, 900);

insert into public.extras (id, florist_id, name, price, stock) values
  ('20000000-0000-4000-e100-000000000001', '20000000-0000-4000-c000-00000000000a', 'Caja', 5000, 1);

insert into public.bouquets (id, florist_id, name, price) values
  ('20000000-0000-4000-f000-000000000001', '20000000-0000-4000-c000-00000000000a', 'Ramo de rosas', 12000);
insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty) values
  ('20000000-0000-4000-f000-000000000001', '20000000-0000-4000-e000-000000000001', '20000000-0000-4000-c000-00000000000a', 4);

-- Arma un pedido de prueba con la franja de mañana 10-12
create function pg_temp.o(p_extra jsonb) returns jsonb language sql as $$
  select jsonb_build_object(
    'customer', jsonb_build_object('name', 'Ana', 'phone', '11 5555-1234', 'email', 'ana@example.com'),
    'fulfillment', 'pickup', 'payment_method', 'cash',
    'scheduled_date', public.florist_today('20000000-0000-4000-c000-00000000000a') + 1,
    'slot_start', '10:00', 'slot_end', '12:00'
  ) || p_extra;
$$;
create function pg_temp.stock(p_flower uuid) returns int language sql as $$
  select qty_available from public.daily_stock
  where flower_id = p_flower and date = public.florist_today(florist_id);
$$;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;

-- Crear pedido -----------------------------------------------------------------
-- El cliente manda un precio falso: tiene que ignorarse.
insert into r select 'o1', public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
  "items": [{"kind": "custom", "unit_price": 1,
             "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000001", "qty": 3, "price": 1},
                         {"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 2}],
             "extras": [{"extra_id": "20000000-0000-4000-e100-000000000001", "qty": 1}]}]
}'));

select is((select v->>'code' from r where k = 'o1'), 'SA-0001', 'el código usa el prefijo y correlativo de la florería');
select is((select (v->>'total')::int from r where k = 'o1'), 3 * 2500 + 2 * 3000 + 5000,
  'el total se calcula en el servidor con el precio DEL DÍA (ignora precios del cliente)');
select is(pg_temp.stock('20000000-0000-4000-e000-000000000001'), 7, 'se descuenta el stock de rosas');
select is(pg_temp.stock('20000000-0000-4000-e000-000000000002'), 3, 'se descuenta el stock de tulipanes');
select is((select stock from public.extras where id = '20000000-0000-4000-e100-000000000001'), 0, 'se descuenta el stock del extra');
select is((select count(*)::int from public.order_status_history
           where order_id = (select (v->>'order_id')::uuid from r where k = 'o1')), 1, 'queda registrado el estado inicial');

-- Ramo predefinido descuenta según receta
insert into r select 'o2', public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
  "items": [{"kind": "bouquet", "bouquet_id": "20000000-0000-4000-f000-000000000001", "qty": 1}]}'));
select is(pg_temp.stock('20000000-0000-4000-e000-000000000001'), 3, 'un ramo predefinido descuenta las flores de su receta');
select is((select available from public.get_bouquets_today('20000000-0000-4000-c000-00000000000a')), false,
  'el ramo pasa a agotado cuando no alcanzan las flores');
select is((select code from public.orders where id = (select (v->>'order_id')::uuid from r where k = 'o2')), 'SA-0002',
  'el correlativo avanza');

-- Validaciones -----------------------------------------------------------------
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
     "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000001", "qty": 4}]}]}')) $$,
  'No alcanza el stock de Rosa%', 'no se puede vender más de lo que hay (anti-sobreventa)');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
     "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000003", "qty": 3}]}]}')) $$,
  'No alcanza el stock de Peonía%', 'no se vende una flor sin stock cargado hoy');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
     "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 2}]}]}')) $$,
  '%al menos 3 flores%', 'se respeta el mínimo de flores');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000b', jsonb_build_object(
       'customer', jsonb_build_object('name', 'Ana', 'phone', '1155551234'),
       'fulfillment', 'delivery', 'payment_method', 'cash',
       'delivery', jsonb_build_object('address', 'Calle 123', 'zone_id', '20000000-0000-4000-d000-00000000000a'),
       'scheduled_date', public.florist_today('20000000-0000-4000-c000-00000000000b') + 1,
       'slot_start', '10:00', 'slot_end', '12:00',
       'items', '[{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000009", "qty": 3}]}]'::jsonb)) $$,
  'Esta florería no hace envíos', 'una florería solo-retiro rechaza envíos');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{"payment_method": "mercadopago",
     "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 3}]}]}')) $$,
  '%no está disponible', 'se rechaza un método de pago no habilitado');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{"slot_start": "21:00", "slot_end": "22:00",
     "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 3}]}]}')) $$,
  '%fuera del horario%', 'se rechaza una franja fuera del horario de atención');
select throws_like(
  $$ select public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o(jsonb_build_object(
       'scheduled_date', public.florist_today('20000000-0000-4000-c000-00000000000a') - 1,
       'items', '[{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 3}]}]'::jsonb))) $$,
  '%no está disponible', 'no se aceptan fechas pasadas');
select is(pg_temp.stock('20000000-0000-4000-e000-000000000002'), 3, 'los pedidos rechazados no tocan el stock');

-- Envío con costo de zona
insert into r select 'o3', public.place_order('20000000-0000-4000-c000-00000000000a', pg_temp.o('{
  "fulfillment": "delivery", "delivery": {"address": "Av. Siempre Viva 742", "zone_id": "20000000-0000-4000-d000-00000000000a"},
  "items": [{"kind": "custom", "flowers": [{"flower_id": "20000000-0000-4000-e000-000000000002", "qty": 3}]}]}'));
select is((select (v->>'total')::int from r where k = 'o3'), 3 * 3000 + 3000, 'el envío suma el costo de la zona');

-- Estados y reposición ---------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

select throws_like(
  format($$ select public.change_order_status(%L, 'ready') $$, (select v->>'order_id' from r where k = 'o3')),
  '%En camino%', 'un pedido con envío no puede pasar a "Listo para retirar"');

select lives_ok(
  format($$ select public.change_order_status(%L, 'cancelled', 'Se arrepintió') $$, (select v->>'order_id' from r where k = 'o1')),
  'el owner cancela un pedido');
select is(pg_temp.stock('20000000-0000-4000-e000-000000000001'), 6, 'cancelar repone las rosas');
select is((select stock from public.extras where id = '20000000-0000-4000-e100-000000000001'), 1, 'cancelar repone el extra');
select throws_like(
  format($$ select public.change_order_status(%L, 'confirmed') $$, (select v->>'order_id' from r where k = 'o1')),
  '%ya está cerrado', 'un pedido cancelado no se puede reabrir');

reset role;
select is(public.get_order_by_token((select v->>'tracking_token' from r where k = 'o1'))->>'status', 'cancelled',
  'el seguimiento refleja el nuevo estado');

select * from finish();
rollback;
