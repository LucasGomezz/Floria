-- =============================================================================
-- Floria · Fase 4: pedidos en el panel y notificaciones
--   - Aviso por email a la florería cuando entra un pedido (además del que ya
--     recibe el cliente).
--   - Outbox con "claim": el despachador toma lotes sin que dos procesos manden
--     el mismo email (locked_until + FOR UPDATE SKIP LOCKED).
-- =============================================================================

alter table public.notifications
  add column if not exists locked_until timestamptz,
  add column if not exists updated_at   timestamptz not null default now();

create index if not exists notifications_pending_idx
  on public.notifications (created_at)
  where status = 'pending';

-- Pedido nuevo → email a la florería (si tiene email de contacto)
create or replace function private.queue_new_order_notifications()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  select email into v_email from public.florists where id = new.florist_id;
  if v_email is not null and v_email <> '' then
    insert into public.notifications (florist_id, order_id, channel, template, recipient)
    values (new.florist_id, new.id, 'email', 'new_order_florist', v_email);
  end if;
  return new;
end;
$$;

create trigger orders_queue_new_order_notifications
  after insert on public.orders
  for each row execute function private.queue_new_order_notifications();

-- Toma hasta p_limit notificaciones pendientes y las bloquea 2 minutos.
-- Solo la usa el servidor (service_role).
create or replace function public.claim_notifications(p_limit integer default 20)
returns setof public.notifications
language sql
set search_path = ''
as $$
  update public.notifications n
     set attempts = n.attempts + 1,
         locked_until = now() + interval '2 minutes',
         updated_at = now()
   where n.id in (
     select id from public.notifications
      where status = 'pending'
        and attempts < 5
        and (locked_until is null or locked_until < now())
      order by created_at
      limit greatest(1, least(p_limit, 100))
      for update skip locked
   )
  returning n.*;
$$;

revoke execute on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;
