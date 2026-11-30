-- =============================================================================
-- Outbox de notificaciones: aviso a la florería y claim sin duplicados.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

update public.notifications set status = 'skipped';  -- aislar de los datos del seed

insert into public.florists (id, name, slug, email) values
  ('50000000-0000-4000-c000-00000000000a', 'Notif A', 'notif-a', 'hola@notif-a.test'),
  ('50000000-0000-4000-c000-00000000000b', 'Notif B', 'notif-b', null);
insert into public.orders (florist_id, seq, code, customer_name, customer_phone, customer_email, fulfillment,
                           scheduled_date, slot_start, slot_end, subtotal, total, payment_method)
values
  ('50000000-0000-4000-c000-00000000000a', 1, 'NA-0001', 'Ana', '1155551234', null, 'pickup', current_date, '10:00', '12:00', 100, 100, 'cash'),
  ('50000000-0000-4000-c000-00000000000b', 1, 'NB-0001', 'Beto', '1155551235', null, 'pickup', current_date, '10:00', '12:00', 100, 100, 'cash');

select is(
  (select count(*)::int from public.notifications n join public.orders o on o.id = n.order_id
    where o.code = 'NA-0001' and n.template = 'new_order_florist' and n.recipient = 'hola@notif-a.test'),
  1, 'un pedido nuevo avisa por email a la florería');
select is(
  (select count(*)::int from public.notifications n join public.orders o on o.id = n.order_id where o.code = 'NB-0001'),
  0, 'sin email de la florería no se encola nada');

create temp table c1 as select * from public.claim_notifications(10);
create temp table c2 as select * from public.claim_notifications(10);
select is((select count(*)::int from c1), 1, 'el primer claim toma la pendiente');
select is((select count(*)::int from c2), 0, 'un segundo claim no vuelve a tomarla (bloqueada)');
select is((select attempts from public.notifications where id = (select id from c1)), 1, 'cuenta el intento');

set local role authenticated;
select throws_ok($$ select * from public.claim_notifications(10) $$, '42501', null,
  'solo el servidor (service_role) puede reclamar notificaciones');
reset role;

select * from finish();
rollback;
