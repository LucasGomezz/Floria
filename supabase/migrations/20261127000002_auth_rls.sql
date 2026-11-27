-- =============================================================================
-- Floria · Auth helpers, triggers de protección y Row Level Security
-- Los helpers viven en el schema "private" (no expuesto por la API).
-- =============================================================================

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Helpers de autorización (security definer: leen memberships sin pasar por RLS)
-- -----------------------------------------------------------------------------
create or replace function private.is_super_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- Miembro (owner o staff) de la florería. El super admin también pasa.
create or replace function private.is_member(p_florist_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and florist_id = p_florist_id
  ) or private.is_super_admin();
$$;

create or replace function private.is_owner(p_florist_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and florist_id = p_florist_id and role = 'owner'
  ) or private.is_super_admin();
$$;

create or replace function private.is_florist_active(p_florist_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.florists where id = p_florist_id and status = 'active');
$$;

-- "Hoy" en la zona horaria de la florería
create or replace function public.florist_today(p_florist_id uuid)
returns date
language sql stable security definer
set search_path = ''
as $$
  select (now() at time zone f.timezone)::date from public.florists f where f.id = p_florist_id;
$$;

-- ¿Comparten florería el usuario actual y otro usuario? (para ver perfiles del equipo)
create or replace function private.shares_florist(p_user_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on b.florist_id = a.florist_id
    where a.user_id = auth.uid() and b.user_id = p_user_id
  );
$$;

-- uuid seguro a partir de texto (para rutas de storage)
create or replace function private.try_uuid(p text)
returns uuid
language plpgsql immutable
set search_path = ''
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

grant execute on all functions in schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Triggers de integridad
-- -----------------------------------------------------------------------------

-- Perfil automático al crear un usuario de Auth
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Settings por defecto al crear una florería
create or replace function private.handle_new_florist()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.florist_settings (florist_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger on_florist_created after insert on public.florists
  for each row execute function private.handle_new_florist();

-- Un owner no puede tocar estado, plan, facturación ni el contador de pedidos.
-- (Las funciones security definer corren como "postgres" y no pasan por este control.)
create or replace function private.protect_florist_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and not private.is_super_admin() then
    if new.status              is distinct from old.status
    or new.plan_id             is distinct from old.plan_id
    or new.subscription_status is distinct from old.subscription_status
    or new.trial_ends_at       is distinct from old.trial_ends_at
    or new.order_seq           is distinct from old.order_seq
    or new.slug                is distinct from old.slug then
      raise exception 'Solo el administrador de la plataforma puede cambiar estos datos'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger florists_protect_columns before update on public.florists
  for each row execute function private.protect_florist_columns();

-- Siempre tiene que quedar al menos un owner por florería
create or replace function private.keep_one_owner()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.florists where id = old.florist_id)
     and not exists (
       select 1 from public.memberships
       where florist_id = old.florist_id and role = 'owner' and id <> old.id
     ) then
    raise exception 'La florería tiene que tener al menos un dueño' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger memberships_keep_one_owner before update or delete on public.memberships
  for each row execute function private.keep_one_owner();

-- -----------------------------------------------------------------------------
-- RLS: activar en todas las tablas
-- -----------------------------------------------------------------------------
alter table public.plans                enable row level security;
alter table public.florists             enable row level security;
alter table public.florist_domains      enable row level security;
alter table public.florist_settings     enable row level security;
alter table public.opening_hours        enable row level security;
alter table public.closures             enable row level security;
alter table public.delivery_zones       enable row level security;
alter table public.profiles             enable row level security;
alter table public.memberships          enable row level security;
alter table public.platform_admins      enable row level security;
alter table public.flowers              enable row level security;
alter table public.daily_stock          enable row level security;
alter table public.extras               enable row level security;
alter table public.bouquets             enable row level security;
alter table public.bouquet_recipe_items enable row level security;
alter table public.customers            enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_item_flowers   enable row level security;
alter table public.order_item_extras    enable row level security;
alter table public.order_status_history enable row level security;
alter table public.stock_movements      enable row level security;
alter table public.notifications        enable row level security;
alter table public.payments             enable row level security;

-- -----------------------------------------------------------------------------
-- Plataforma
-- -----------------------------------------------------------------------------
create policy "plans: lectura pública de planes activos" on public.plans
  for select to anon, authenticated using (active or (select private.is_super_admin()));
create policy "plans: super admin gestiona (alta)" on public.plans
  for insert to authenticated with check ((select private.is_super_admin()));
create policy "plans: super admin gestiona (edición)" on public.plans
  for update to authenticated using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "plans: super admin gestiona (baja)" on public.plans
  for delete to authenticated using ((select private.is_super_admin()));

-- florists: el público NO lee la tabla directo (usa get_storefront()).
create policy "florists: miembros leen la suya" on public.florists
  for select to authenticated using ((select private.is_member(id)));
create policy "florists: owner actualiza la suya" on public.florists
  for update to authenticated
  using ((select private.is_owner(id))) with check ((select private.is_owner(id)));
create policy "florists: super admin crea" on public.florists
  for insert to authenticated with check ((select private.is_super_admin()));
create policy "florists: super admin borra" on public.florists
  for delete to authenticated using ((select private.is_super_admin()));

create policy "florist_domains: miembros leen" on public.florist_domains
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "florist_domains: super admin gestiona (alta)" on public.florist_domains
  for insert to authenticated with check ((select private.is_super_admin()));
create policy "florist_domains: super admin gestiona (edición)" on public.florist_domains
  for update to authenticated using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "florist_domains: super admin gestiona (baja)" on public.florist_domains
  for delete to authenticated using ((select private.is_super_admin()));

create policy "florist_settings: miembros leen" on public.florist_settings
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "florist_settings: owner actualiza" on public.florist_settings
  for update to authenticated
  using ((select private.is_owner(florist_id))) with check ((select private.is_owner(florist_id)));

-- Horarios, cierres y zonas: públicos si la florería está activa; config solo owner.
create policy "opening_hours: lectura" on public.opening_hours
  for select to anon, authenticated
  using ((select private.is_florist_active(florist_id)) or (select private.is_member(florist_id)));
create policy "opening_hours: owner gestiona (alta)" on public.opening_hours
  for insert to authenticated with check ((select private.is_owner(florist_id)));
create policy "opening_hours: owner gestiona (edición)" on public.opening_hours
  for update to authenticated using ((select private.is_owner(florist_id))) with check ((select private.is_owner(florist_id)));
create policy "opening_hours: owner gestiona (baja)" on public.opening_hours
  for delete to authenticated using ((select private.is_owner(florist_id)));

create policy "closures: lectura" on public.closures
  for select to anon, authenticated
  using ((select private.is_florist_active(florist_id)) or (select private.is_member(florist_id)));
create policy "closures: owner gestiona (alta)" on public.closures
  for insert to authenticated with check ((select private.is_owner(florist_id)));
create policy "closures: owner gestiona (edición)" on public.closures
  for update to authenticated using ((select private.is_owner(florist_id))) with check ((select private.is_owner(florist_id)));
create policy "closures: owner gestiona (baja)" on public.closures
  for delete to authenticated using ((select private.is_owner(florist_id)));

create policy "delivery_zones: lectura" on public.delivery_zones
  for select to anon, authenticated
  using (((select private.is_florist_active(florist_id)) and active) or (select private.is_member(florist_id)));
create policy "delivery_zones: owner gestiona (alta)" on public.delivery_zones
  for insert to authenticated with check ((select private.is_owner(florist_id)));
create policy "delivery_zones: owner gestiona (edición)" on public.delivery_zones
  for update to authenticated using ((select private.is_owner(florist_id))) with check ((select private.is_owner(florist_id)));
create policy "delivery_zones: owner gestiona (baja)" on public.delivery_zones
  for delete to authenticated using ((select private.is_owner(florist_id)));

-- -----------------------------------------------------------------------------
-- Usuarios
-- -----------------------------------------------------------------------------
create policy "profiles: propio, equipo o super admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.shares_florist(id)) or (select private.is_super_admin()));
create policy "profiles: editar el propio" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "memberships: la propia o owner de la florería" on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_owner(florist_id)));
create policy "memberships: owner gestiona (alta)" on public.memberships
  for insert to authenticated with check ((select private.is_owner(florist_id)));
create policy "memberships: owner gestiona (edición)" on public.memberships
  for update to authenticated using ((select private.is_owner(florist_id))) with check ((select private.is_owner(florist_id)));
create policy "memberships: owner gestiona (baja)" on public.memberships
  for delete to authenticated using ((select private.is_owner(florist_id)));

create policy "platform_admins: ver la propia" on public.platform_admins
  for select to authenticated using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Catálogo: público si la florería está activa; owner y staff gestionan
-- -----------------------------------------------------------------------------
create policy "flowers: lectura" on public.flowers
  for select to anon, authenticated
  using (((select private.is_florist_active(florist_id)) and active) or (select private.is_member(florist_id)));
create policy "flowers: miembros gestionan (alta)" on public.flowers
  for insert to authenticated with check ((select private.is_member(florist_id)));
create policy "flowers: miembros gestionan (edición)" on public.flowers
  for update to authenticated using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));
create policy "flowers: miembros gestionan (baja)" on public.flowers
  for delete to authenticated using ((select private.is_member(florist_id)));

-- El público solo ve el stock de HOY.
create policy "daily_stock: lectura" on public.daily_stock
  for select to anon, authenticated
  using (
    ((select private.is_florist_active(florist_id)) and date = public.florist_today(florist_id))
    or (select private.is_member(florist_id))
  );
create policy "daily_stock: miembros gestionan (alta)" on public.daily_stock
  for insert to authenticated with check ((select private.is_member(florist_id)));
create policy "daily_stock: miembros gestionan (edición)" on public.daily_stock
  for update to authenticated using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));
create policy "daily_stock: miembros gestionan (baja)" on public.daily_stock
  for delete to authenticated using ((select private.is_member(florist_id)));

create policy "extras: lectura" on public.extras
  for select to anon, authenticated
  using (((select private.is_florist_active(florist_id)) and active) or (select private.is_member(florist_id)));
create policy "extras: miembros gestionan (alta)" on public.extras
  for insert to authenticated with check ((select private.is_member(florist_id)));
create policy "extras: miembros gestionan (edición)" on public.extras
  for update to authenticated using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));
create policy "extras: miembros gestionan (baja)" on public.extras
  for delete to authenticated using ((select private.is_member(florist_id)));

create policy "bouquets: lectura" on public.bouquets
  for select to anon, authenticated
  using (((select private.is_florist_active(florist_id)) and active) or (select private.is_member(florist_id)));
create policy "bouquets: miembros gestionan (alta)" on public.bouquets
  for insert to authenticated with check ((select private.is_member(florist_id)));
create policy "bouquets: miembros gestionan (edición)" on public.bouquets
  for update to authenticated using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));
create policy "bouquets: miembros gestionan (baja)" on public.bouquets
  for delete to authenticated using ((select private.is_member(florist_id)));

create policy "bouquet_recipe_items: lectura" on public.bouquet_recipe_items
  for select to anon, authenticated
  using ((select private.is_florist_active(florist_id)) or (select private.is_member(florist_id)));
create policy "bouquet_recipe_items: miembros gestionan (alta)" on public.bouquet_recipe_items
  for insert to authenticated with check ((select private.is_member(florist_id)));
create policy "bouquet_recipe_items: miembros gestionan (edición)" on public.bouquet_recipe_items
  for update to authenticated using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));
create policy "bouquet_recipe_items: miembros gestionan (baja)" on public.bouquet_recipe_items
  for delete to authenticated using ((select private.is_member(florist_id)));

-- -----------------------------------------------------------------------------
-- Clientes y pedidos: solo miembros. El público usa place_order() y
-- get_order_by_token(); nunca lee estas tablas directo.
-- -----------------------------------------------------------------------------
create policy "customers: miembros leen" on public.customers
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "customers: miembros editan" on public.customers
  for update to authenticated
  using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));

create policy "orders: miembros leen" on public.orders
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "orders: miembros editan campos permitidos" on public.orders
  for update to authenticated
  using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));

-- El estado, los montos y el cliente se cambian solo vía funciones.
revoke insert, update, delete on public.orders from anon, authenticated;
grant update (internal_notes, payment_status) on public.orders to authenticated;

create policy "order_items: miembros leen" on public.order_items
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "order_item_flowers: miembros leen" on public.order_item_flowers
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "order_item_extras: miembros leen" on public.order_item_extras
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "order_status_history: miembros leen" on public.order_status_history
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "stock_movements: miembros leen" on public.stock_movements
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "payments: miembros leen" on public.payments
  for select to authenticated using ((select private.is_member(florist_id)));

create policy "notifications: miembros leen" on public.notifications
  for select to authenticated using ((select private.is_member(florist_id)));
create policy "notifications: miembros actualizan" on public.notifications
  for update to authenticated
  using ((select private.is_member(florist_id))) with check ((select private.is_member(florist_id)));

-- Tablas de solo lectura para clientes de la API
revoke insert, update, delete on
  public.order_items, public.order_item_flowers, public.order_item_extras,
  public.order_status_history, public.stock_movements, public.payments, public.platform_admins
from anon, authenticated;
revoke insert, delete on public.customers, public.notifications from anon, authenticated;
