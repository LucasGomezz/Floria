-- =============================================================================
-- Envío a domicilio (zonas, destinatario) y guardado de horarios.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('60000000-0000-4000-a000-000000000001', 'owner@envios-a.local'),
  ('60000000-0000-4000-a000-000000000002', 'staff@envios-a.local'),
  ('60000000-0000-4000-a000-000000000003', 'owner@envios-b.local');
insert into public.florists (id, name, slug) values
  ('60000000-0000-4000-c000-00000000000a', 'Envios A', 'envios-a'),
  ('60000000-0000-4000-c000-00000000000b', 'Envios B', 'envios-b');
insert into public.memberships (user_id, florist_id, role) values
  ('60000000-0000-4000-a000-000000000001', '60000000-0000-4000-c000-00000000000a', 'owner'),
  ('60000000-0000-4000-a000-000000000002', '60000000-0000-4000-c000-00000000000a', 'staff'),
  ('60000000-0000-4000-a000-000000000003', '60000000-0000-4000-c000-00000000000b', 'owner');

update public.florist_settings
   set delivery_enabled = true, min_lead_minutes = 0, min_order_amount = 0, min_flowers = 1, payment_methods = '{cash}'
 where florist_id in ('60000000-0000-4000-c000-00000000000a', '60000000-0000-4000-c000-00000000000b');
insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select f, d, '09:00'::time, '20:00'::time
  from unnest(array['60000000-0000-4000-c000-00000000000a', '60000000-0000-4000-c000-00000000000b']::uuid[]) f,
       generate_series(0, 6) d;

insert into public.delivery_zones (id, florist_id, name, cost, active) values
  ('60000000-0000-4000-d000-000000000001', '60000000-0000-4000-c000-00000000000a', 'Centro', 3000, true),
  ('60000000-0000-4000-d000-000000000002', '60000000-0000-4000-c000-00000000000a', 'Lejos', 9000, false),
  ('60000000-0000-4000-d000-000000000009', '60000000-0000-4000-c000-00000000000b', 'Ajena', 100, true);
insert into public.flowers (id, florist_id, name, base_price) values
  ('60000000-0000-4000-e000-000000000001', '60000000-0000-4000-c000-00000000000a', 'Rosa', 2000);
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price) values
  ('60000000-0000-4000-c000-00000000000a', '60000000-0000-4000-e000-000000000001',
   public.florist_today('60000000-0000-4000-c000-00000000000a'), 50, 50, 2000);

create function pg_temp.o(p_delivery jsonb) returns jsonb language sql as $$
  select jsonb_build_object(
    'customer', jsonb_build_object('name', 'Ana', 'phone', '1155551234'),
    'fulfillment', 'delivery', 'payment_method', 'cash',
    'scheduled_date', public.florist_today('60000000-0000-4000-c000-00000000000a') + 1,
    'slot_start', '10:00', 'slot_end', '12:00',
    'delivery', p_delivery,
    'items', jsonb_build_array(jsonb_build_object('kind', 'custom',
      'flowers', jsonb_build_array(jsonb_build_object('flower_id', '60000000-0000-4000-e000-000000000001', 'qty', 3)))));
$$;
create function pg_temp.as_user(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create temp table r (k text primary key, v jsonb);
grant all on r to anon, authenticated;

-- Envío ------------------------------------------------------------------------------
set local role anon;
insert into r select 'ok', public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
  '{"zone_id": "60000000-0000-4000-d000-000000000001", "address": "Av. Siempreviva 742",
    "reference": "Timbre 3B", "recipient_name": "Marge", "recipient_phone": "11 4444-5555"}'));
select is((select (v->>'delivery_cost')::int from r where k = 'ok'), 3000, 'suma el costo de la zona');
select is((select (v->>'total')::int from r where k = 'ok'), 3 * 2000 + 3000, 'total = flores + envío');

reset role;
select results_eq(
  $$ select fulfillment::text, zone_name, delivery_address, delivery_reference, recipient_name, recipient_phone
       from public.orders where id = (select (v->>'order_id')::uuid from r where k = 'ok') $$,
  $$ values ('delivery', 'Centro', 'Av. Siempreviva 742', 'Timbre 3B', 'Marge', '1144445555') $$,
  'guarda zona, dirección, referencia y destinatario (teléfono normalizado)');

set local role anon;
select is(
  (public.get_order_by_token((select v->>'tracking_token' from r where k = 'ok'))->>'recipient_name'),
  'Marge', 'el seguimiento muestra a quién se entrega');

select throws_ok(
  $$ select public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
       '{"zone_id": "60000000-0000-4000-d000-000000000002", "address": "Av. Siempreviva 742"}')) $$,
  'P0001', 'Elegí una zona de envío válida', 'rechaza una zona inactiva');
select throws_ok(
  $$ select public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
       '{"zone_id": "60000000-0000-4000-d000-000000000009", "address": "Av. Siempreviva 742"}')) $$,
  'P0001', 'Elegí una zona de envío válida', 'rechaza una zona de otra florería');
select throws_ok(
  $$ select public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
       '{"zone_id": "60000000-0000-4000-d000-000000000001", "address": "abc"}')) $$,
  'P0001', 'Ingresá la dirección de entrega', 'exige la dirección');
select throws_ok(
  $$ select public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
       '{"zone_id": "60000000-0000-4000-d000-000000000001", "address": "Av. Siempreviva 742", "recipient_phone": "123"}')) $$,
  'P0001', 'El teléfono de quien recibe no es válido', 'valida el teléfono de quien recibe');

reset role;
update public.florist_settings set delivery_enabled = false where florist_id = '60000000-0000-4000-c000-00000000000a';
set local role anon;
select throws_ok(
  $$ select public.place_order('60000000-0000-4000-c000-00000000000a', pg_temp.o(
       '{"zone_id": "60000000-0000-4000-d000-000000000001", "address": "Av. Siempreviva 742"}')) $$,
  'P0001', 'Esta florería no hace envíos', 'con envíos apagados, no se aceptan');
reset role;

-- Horarios ----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('60000000-0000-4000-a000-000000000001');

select is(
  public.save_opening_hours('60000000-0000-4000-c000-00000000000a',
    '[{"weekday": 1, "opens_at": "09:00", "closes_at": "13:00"},
      {"weekday": 1, "opens_at": "16:00", "closes_at": "20:00"},
      {"weekday": 6, "opens_at": "10:00", "closes_at": "14:00"}]'),
  3, 'el owner guarda horario cortado');
select is(
  (select count(*)::int from public.opening_hours where florist_id = '60000000-0000-4000-c000-00000000000a'),
  3, 'reemplaza los horarios anteriores');

select throws_ok(
  $$ select public.save_opening_hours('60000000-0000-4000-c000-00000000000a',
       '[{"weekday": 2, "opens_at": "09:00", "closes_at": "14:00"}, {"weekday": 2, "opens_at": "13:00", "closes_at": "18:00"}]') $$,
  'P0001', 'Hay horarios que se superponen en el mismo día', 'rechaza superposiciones');
select throws_ok(
  $$ select public.save_opening_hours('60000000-0000-4000-c000-00000000000a', '[{"weekday": 2, "opens_at": "18:00", "closes_at": "09:00"}]') $$,
  'P0001', 'Cada horario tiene que cerrar después de abrir', 'rechaza rangos invertidos');

select pg_temp.as_user('60000000-0000-4000-a000-000000000002');
select throws_ok(
  $$ select public.save_opening_hours('60000000-0000-4000-c000-00000000000a', '[{"weekday": 0, "opens_at": "09:00", "closes_at": "10:00"}]') $$,
  '42501', null, 'el staff no puede cambiar horarios');

select pg_temp.as_user('60000000-0000-4000-a000-000000000003');
select throws_ok(
  $$ select public.save_opening_hours('60000000-0000-4000-c000-00000000000a', '[{"weekday": 0, "opens_at": "09:00", "closes_at": "10:00"}]') $$,
  '42501', null, 'el owner de otra florería tampoco');

reset role;
select is(
  (select count(*)::int from public.opening_hours where florist_id = '60000000-0000-4000-c000-00000000000a'),
  3, 'los intentos rechazados no tocaron nada');

select * from finish();
rollback;
