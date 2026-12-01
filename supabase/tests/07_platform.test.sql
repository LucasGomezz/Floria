-- =============================================================================
-- Plataforma: listado con métricas, alta de florería, equipo y límite por plan.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email, email_confirmed_at) values
  ('70000000-0000-4000-a000-000000000001', 'super@plataforma.local', now()),
  ('70000000-0000-4000-a000-000000000002', 'owner@plataforma-a.local', now()),
  ('70000000-0000-4000-a000-000000000003', 'staff@plataforma-a.local', now()),
  ('70000000-0000-4000-a000-000000000004', 'nueva@plataforma.local', null),
  ('70000000-0000-4000-a000-000000000005', 'otro@plataforma.local', now());
insert into public.platform_admins (user_id) values ('70000000-0000-4000-a000-000000000001');
insert into public.plans (id, code, name, limits) values
  ('70000000-0000-4000-b000-000000000001', 'test-chico', 'Chico', '{"max_staff": 1}'),
  ('70000000-0000-4000-b000-000000000002', 'test-libre', 'Libre', '{}');
insert into public.florists (id, name, slug, plan_id) values
  ('70000000-0000-4000-c000-00000000000a', 'Plataforma A', 'plataforma-a', '70000000-0000-4000-b000-000000000001');
insert into public.memberships (user_id, florist_id, role) values
  ('70000000-0000-4000-a000-000000000002', '70000000-0000-4000-c000-00000000000a', 'owner'),
  ('70000000-0000-4000-a000-000000000003', '70000000-0000-4000-c000-00000000000a', 'staff');

update public.florist_settings set min_lead_minutes = 0, min_order_amount = 0, min_flowers = 1, payment_methods = '{cash}'
 where florist_id = '70000000-0000-4000-c000-00000000000a';
insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select '70000000-0000-4000-c000-00000000000a', d, '09:00'::time, '20:00'::time from generate_series(0, 6) d;
insert into public.flowers (id, florist_id, name, base_price) values
  ('70000000-0000-4000-e000-000000000001', '70000000-0000-4000-c000-00000000000a', 'Rosa', 1000);
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price) values
  ('70000000-0000-4000-c000-00000000000a', '70000000-0000-4000-e000-000000000001',
   public.florist_today('70000000-0000-4000-c000-00000000000a'), 50, 50, 1000);

create function pg_temp.order_of(p_qty int) returns jsonb language sql as $$
  select public.place_order('70000000-0000-4000-c000-00000000000a', jsonb_build_object(
    'customer', jsonb_build_object('name', 'Ana', 'phone', '1155551234'),
    'fulfillment', 'pickup', 'payment_method', 'cash',
    'scheduled_date', public.florist_today('70000000-0000-4000-c000-00000000000a') + 1,
    'slot_start', '10:00', 'slot_end', '12:00',
    'items', jsonb_build_array(jsonb_build_object('kind', 'custom',
      'flowers', jsonb_build_array(jsonb_build_object('flower_id', '70000000-0000-4000-e000-000000000001', 'qty', p_qty))))));
$$;
select pg_temp.order_of(3);
select pg_temp.order_of(5);
update public.orders set status = 'cancelled'
 where florist_id = '70000000-0000-4000-c000-00000000000a' and total = 5000;

create function pg_temp.as_user(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create temp table r (k text primary key, v uuid);
grant all on r to authenticated;

-- Listado ----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('70000000-0000-4000-a000-000000000001');

select results_eq(
  $$ select plan_name, owner_email, owner_pending, members, orders_total, orders_30d, revenue_30d
       from public.admin_florists() where slug = 'plataforma-a' $$,
  $$ values ('Chico', 'owner@plataforma-a.local', false, 2, 2, 2, 3000::bigint) $$,
  'el super admin ve plan, dueño, equipo y métricas (la facturación no cuenta cancelados)');

select pg_temp.as_user('70000000-0000-4000-a000-000000000002');
select throws_ok($$ select * from public.admin_florists() $$, '42501', null, 'un owner no ve el listado de la plataforma');

-- Alta ------------------------------------------------------------------------------
select throws_ok(
  $$ select public.admin_create_florist('Intrusa', 'intrusa', 'IN', '#112233', null, '70000000-0000-4000-a000-000000000002') $$,
  '42501', null, 'un owner no puede crear florerías');

select pg_temp.as_user('70000000-0000-4000-a000-000000000001');
insert into r select 'nueva', public.admin_create_florist(
  ' Flores Nuevas ', 'Flores-Nuevas', 'fn', '#AA3366', '70000000-0000-4000-b000-000000000002', '70000000-0000-4000-a000-000000000004');

reset role;
select results_eq(
  $$ select name, slug, order_prefix, primary_color, status::text, subscription_status::text
       from public.florists where id = (select v from r where k = 'nueva') $$,
  $$ values ('Flores Nuevas', 'flores-nuevas', 'FN', '#aa3366', 'active', 'trialing') $$,
  'crea la florería normalizada, activa y en prueba');
select is(
  (select role::text from public.memberships
    where florist_id = (select v from r where k = 'nueva') and user_id = '70000000-0000-4000-a000-000000000004'),
  'owner', 'con la persona invitada como dueña');
select is(
  (select count(*)::int from public.florist_settings where florist_id = (select v from r where k = 'nueva')),
  1, 'y su configuración por defecto');

set local role authenticated;
select pg_temp.as_user('70000000-0000-4000-a000-000000000001');
select is(
  (select owner_pending from public.admin_florists() where slug = 'flores-nuevas'),
  true, 'la invitación figura pendiente hasta que la acepte');

select throws_ok(
  $$ select public.admin_create_florist('Otra', 'plataforma-a', 'OT', '#112233', null, '70000000-0000-4000-a000-000000000005') $$,
  'P0001', 'Ese link ya lo usa otra florería', 'rechaza un link repetido');
select throws_ok(
  $$ select public.admin_create_florist('Otra', 'admin', 'OT', '#112233', null, '70000000-0000-4000-a000-000000000005') $$,
  'P0001', 'Revisá el nombre, el link, el prefijo y el color', 'rechaza un link reservado');
select throws_ok(
  $$ select public.admin_create_florist('Otra', 'otra-mas', 'OT', '#112233', null, gen_random_uuid()) $$,
  'P0001', 'No encontramos a la persona dueña', 'exige que la persona exista');

-- Buscar usuario por email: solo el servidor ---------------------------------------
select throws_ok(
  $$ select public.admin_user_id_by_email('otro@plataforma.local') $$,
  '42501', null, 'el cliente no puede buscar usuarios por email (ni siendo super admin)');
reset role;
set local role service_role;
select is(public.admin_user_id_by_email(' OTRO@plataforma.local '), '70000000-0000-4000-a000-000000000005'::uuid,
  'service_role encuentra al usuario sin importar mayúsculas');
reset role;

-- Equipo -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('70000000-0000-4000-a000-000000000002');
select results_eq(
  $$ select email, role::text, pending from public.get_team('70000000-0000-4000-c000-00000000000a') $$,
  $$ values ('owner@plataforma-a.local', 'owner', false), ('staff@plataforma-a.local', 'staff', false) $$,
  'el owner ve a su equipo con emails');

select pg_temp.as_user('70000000-0000-4000-a000-000000000003');
select throws_ok($$ select * from public.get_team('70000000-0000-4000-c000-00000000000a') $$,
  '42501', null, 'el staff no ve el equipo');
select pg_temp.as_user('70000000-0000-4000-a000-000000000004');
select throws_ok($$ select * from public.get_team('70000000-0000-4000-c000-00000000000a') $$,
  '42501', null, 'el owner de otra florería tampoco');

-- Límite del plan (Chico: 1 staff, ya lo tiene) -----------------------------------
select pg_temp.as_user('70000000-0000-4000-a000-000000000002');
select throws_ok(
  $$ insert into public.memberships (user_id, florist_id, role)
     values ('70000000-0000-4000-a000-000000000005', '70000000-0000-4000-c000-00000000000a', 'staff') $$,
  'P0001', 'Tu plan permite 1 persona en el equipo', 'el plan limita el staff');
select lives_ok(
  $$ insert into public.memberships (user_id, florist_id, role)
     values ('70000000-0000-4000-a000-000000000005', '70000000-0000-4000-c000-00000000000a', 'owner') $$,
  'otro dueño no cuenta para el límite');
select throws_ok(
  $$ update public.memberships set role = 'staff'
      where user_id = '70000000-0000-4000-a000-000000000005' and florist_id = '70000000-0000-4000-c000-00000000000a' $$,
  'P0001', 'Tu plan permite 1 persona en el equipo', 'pasar un dueño a staff también respeta el límite');

-- Con un plan más grande, entra
select pg_temp.as_user('70000000-0000-4000-a000-000000000001');
update public.florists set plan_id = '70000000-0000-4000-b000-000000000002' where id = '70000000-0000-4000-c000-00000000000a';
select lives_ok(
  $$ update public.memberships set role = 'staff'
      where user_id = '70000000-0000-4000-a000-000000000005' and florist_id = '70000000-0000-4000-c000-00000000000a' $$,
  'al cambiar a un plan sin límite, se puede sumar staff');

select * from finish();
rollback;
