-- =============================================================================
-- Floria · Fase 6: super admin y equipo de cada florería
--   - admin_florists():        listado con métricas (solo super admin)
--   - admin_create_florist():  alta de florería + owner en una transacción
--   - admin_user_id_by_email(): busca un usuario de Auth (solo service_role)
--   - get_team():              miembros con email y si la invitación está pendiente
--   - Límite de staff por plan (plans.limits->>'max_staff')
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Listado de florerías con métricas
-- -----------------------------------------------------------------------------
create or replace function public.admin_florists()
returns table (
  id                  uuid,
  name                text,
  slug                text,
  status              public.florist_status,
  plan_id             uuid,
  plan_name           text,
  subscription_status public.subscription_status,
  trial_ends_at       timestamptz,
  order_prefix        text,
  primary_color       text,
  created_at          timestamptz,
  last_activity_at    timestamptz,
  owner_email         text,
  owner_pending       boolean,
  members             integer,
  orders_total        integer,
  orders_30d          integer,
  revenue_30d         bigint
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    raise exception 'Solo el administrador de la plataforma' using errcode = '42501';
  end if;

  return query
  select
    f.id, f.name, f.slug, f.status, f.plan_id, p.name, f.subscription_status, f.trial_ends_at,
    f.order_prefix, f.primary_color, f.created_at, f.last_activity_at,
    o.email::text, o.pending,
    (select count(*)::int from public.memberships m where m.florist_id = f.id),
    coalesce(s.total, 0), coalesce(s.last30, 0), coalesce(s.revenue30, 0)
  from public.florists f
  left join public.plans p on p.id = f.plan_id
  left join lateral (
    select u.email, u.email_confirmed_at is null as pending
      from public.memberships m
      join auth.users u on u.id = m.user_id
     where m.florist_id = f.id and m.role = 'owner'
     order by m.created_at
     limit 1
  ) o on true
  left join lateral (
    select count(*)::int as total,
           (count(*) filter (where ord.created_at >= now() - interval '30 days'))::int as last30,
           coalesce(sum(ord.total) filter (where ord.created_at >= now() - interval '30 days'
                                             and ord.status <> 'cancelled'), 0)::bigint as revenue30
      from public.orders ord
     where ord.florist_id = f.id
  ) s on true
  order by f.created_at;
end;
$$;

revoke execute on function public.admin_florists() from public, anon, authenticated;
grant execute on function public.admin_florists() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Alta de florería: crea la florería y la membership del owner juntas.
-- El usuario ya existe (lo invita el servidor con auth.admin.inviteUserByEmail).
-- -----------------------------------------------------------------------------
create or replace function public.admin_create_florist(
  p_name     text,
  p_slug     text,
  p_prefix   text,
  p_color    text,
  p_plan_id  uuid,
  p_owner_id uuid
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.is_super_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Solo el administrador de la plataforma' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_owner_id) then
    perform private.fail('owner_not_found', 'No encontramos a la persona dueña');
  end if;
  if p_plan_id is not null and not exists (select 1 from public.plans where id = p_plan_id and active) then
    perform private.fail('plan_not_found', 'Elegí un plan válido');
  end if;
  if exists (select 1 from public.florists where slug = lower(trim(p_slug))) then
    perform private.fail('slug_taken', 'Ese link ya lo usa otra florería');
  end if;

  begin
    insert into public.florists (name, slug, order_prefix, primary_color, plan_id)
    values (trim(p_name), lower(trim(p_slug)), upper(trim(p_prefix)), lower(p_color), p_plan_id)
    returning id into v_id;
  exception
    when unique_violation then
      perform private.fail('slug_taken', 'Ese link ya lo usa otra florería');
    when check_violation then
      perform private.fail('invalid_florist', 'Revisá el nombre, el link, el prefijo y el color');
  end;

  insert into public.memberships (user_id, florist_id, role) values (p_owner_id, v_id, 'owner');
  return v_id;
end;
$$;

revoke execute on function public.admin_create_florist(text, text, text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_create_florist(text, text, text, text, uuid, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Buscar un usuario de Auth por email. Solo el servidor (service_role) lo usa,
-- para sumar a alguien que ya tiene cuenta. Nunca se expone al cliente.
-- -----------------------------------------------------------------------------
create or replace function public.admin_user_id_by_email(p_email text)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
$$;

revoke execute on function public.admin_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.admin_user_id_by_email(text) to service_role;

-- -----------------------------------------------------------------------------
-- Equipo: miembros con email (auth.users no se lee desde la API).
-- Owner de la florería o super admin.
-- -----------------------------------------------------------------------------
create or replace function public.get_team(p_florist_id uuid)
returns table (
  membership_id uuid,
  user_id       uuid,
  email         text,
  full_name     text,
  role          public.member_role,
  joined_at     timestamptz,
  pending       boolean
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_owner(p_florist_id) then
    raise exception 'Solo los dueños ven el equipo' using errcode = '42501';
  end if;

  return query
  select m.id, m.user_id, u.email::text, pr.full_name, m.role, m.created_at, u.email_confirmed_at is null
    from public.memberships m
    join auth.users u on u.id = m.user_id
    left join public.profiles pr on pr.id = m.user_id
   where m.florist_id = p_florist_id
   order by m.role, m.created_at;
end;
$$;

revoke execute on function public.get_team(uuid) from public, anon, authenticated;
grant execute on function public.get_team(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Límite de staff según el plan (limits.max_staff; null o ausente = sin límite)
-- -----------------------------------------------------------------------------
create or replace function private.check_team_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limit int;
begin
  if new.role <> 'staff' or (tg_op = 'UPDATE' and old.role = 'staff') then
    return new;
  end if;

  select (p.limits->>'max_staff')::int into v_limit
    from public.florists f
    join public.plans p on p.id = f.plan_id
   where f.id = new.florist_id;

  if v_limit is not null and (
    select count(*) from public.memberships
     where florist_id = new.florist_id and role = 'staff' and id <> new.id
  ) >= v_limit then
    perform private.fail('team_limit',
      case v_limit
        when 0 then 'Tu plan no incluye personas en el equipo'
        when 1 then 'Tu plan permite 1 persona en el equipo'
        else format('Tu plan permite hasta %s personas en el equipo', v_limit)
      end);
  end if;
  return new;
end;
$$;

create trigger memberships_team_limit before insert or update of role on public.memberships
  for each row execute function private.check_team_limit();
