-- =============================================================================
-- Floria · Esquema base (multi-tenant)
-- Todas las tablas de negocio llevan florist_id. Las FKs compuestas
-- (id, florist_id) impiden que una fila apunte a datos de otra florería.
-- Precios en pesos enteros (ARS, sin centavos).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.florist_status       as enum ('active', 'suspended');
create type public.subscription_status  as enum ('trialing', 'active', 'past_due', 'canceled');
create type public.member_role          as enum ('owner', 'staff');
create type public.domain_type          as enum ('subdomain', 'custom');
create type public.fulfillment_type     as enum ('pickup', 'delivery');
create type public.order_status         as enum ('new', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled');
create type public.payment_method       as enum ('cash', 'transfer', 'mercadopago');
create type public.payment_status       as enum ('pending', 'receipt_uploaded', 'paid', 'refunded');
create type public.extra_category       as enum ('wrapping', 'ribbon', 'card', 'box', 'gift', 'other');
create type public.order_item_kind      as enum ('bouquet', 'custom');
create type public.stock_reason         as enum ('load', 'adjust', 'order', 'cancel');
create type public.notification_channel as enum ('email', 'whatsapp_link', 'whatsapp_api');
create type public.notification_status  as enum ('pending', 'sent', 'failed', 'skipped');

-- -----------------------------------------------------------------------------
-- Utilidades
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Token aleatorio url-safe (24 caracteres, 144 bits)
create or replace function public.random_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
$$;

-- -----------------------------------------------------------------------------
-- Plataforma
-- -----------------------------------------------------------------------------
create table public.plans (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name          text not null,
  price_monthly integer not null default 0 check (price_monthly >= 0),
  limits        jsonb not null default '{}'::jsonb,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.florists (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (length(trim(name)) between 2 and 80),
  slug                text not null unique
                        check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 48)
                        check (slug not in ('admin', 'superadmin', 'auth', 'api', 'login', 'logout',
                                            'app', 'www', 'static', 'public', 'floria', 'pedido',
                                            'pedidos', 'ayuda', 'soporte', 'precios', '_next')),
  description         text,
  logo_url            text,
  cover_url           text,
  primary_color       text not null default '#b4536f' check (primary_color ~* '^#[0-9a-f]{6}$'),
  accent_color        text check (accent_color ~* '^#[0-9a-f]{6}$'),
  address             text,
  city                text,
  maps_url            text,
  phone               text,
  whatsapp            text check (whatsapp ~ '^[0-9]{8,15}$'), -- formato internacional sin "+": 5491122334455
  email               text,
  socials             jsonb not null default '{}'::jsonb,  -- { instagram, facebook, tiktok, website }
  timezone            text not null default 'America/Argentina/Buenos_Aires',
  status              public.florist_status not null default 'active',
  plan_id             uuid references public.plans(id),
  subscription_status public.subscription_status not null default 'trialing',
  trial_ends_at       timestamptz default (now() + interval '30 days'),
  order_prefix        text not null default 'FL' check (order_prefix ~ '^[A-Z]{1,4}$'),
  order_seq           integer not null default 0,
  last_activity_at    timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger florists_updated_at before update on public.florists
  for each row execute function public.set_updated_at();

-- Dominios propios / subdominios (preparado para fase futura)
create table public.florist_domains (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  hostname   text not null unique check (hostname = lower(hostname)),
  type       public.domain_type not null,
  verified   boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.florist_domains (florist_id);

create table public.florist_settings (
  florist_id          uuid primary key references public.florists(id) on delete cascade,
  delivery_enabled    boolean not null default false,
  min_order_amount    integer not null default 0 check (min_order_amount >= 0),
  min_lead_minutes    integer not null default 120 check (min_lead_minutes between 0 and 10080),
  slot_minutes        integer not null default 120 check (slot_minutes between 30 and 480),
  slot_capacity       integer check (slot_capacity > 0),           -- null = sin cupo
  max_days_ahead      integer not null default 14 check (max_days_ahead between 0 and 90),
  min_flowers         integer not null default 3 check (min_flowers >= 1),
  max_flowers         integer not null default 60,
  payment_methods     public.payment_method[] not null default '{cash}'
                        check (cardinality(payment_methods) > 0),
  transfer_alias      text,
  transfer_cbu        text,
  transfer_holder     text,
  welcome_message     text,
  pickup_instructions text,
  updated_at          timestamptz not null default now(),
  check (max_flowers >= min_flowers)
);
create trigger florist_settings_updated_at before update on public.florist_settings
  for each row execute function public.set_updated_at();

-- 0 = domingo … 6 = sábado. Varias filas por día permiten horario cortado.
create table public.opening_hours (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  opens_at   time not null,
  closes_at  time not null,
  check (closes_at > opens_at)
);
create index on public.opening_hours (florist_id, weekday);

create table public.closures (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  date       date not null,
  reason     text,
  unique (florist_id, date)
);

create table public.delivery_zones (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  name       text not null,
  cost       integer not null check (cost >= 0),
  active     boolean not null default true,
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, florist_id)
);
create index on public.delivery_zones (florist_id);

-- -----------------------------------------------------------------------------
-- Usuarios y membresías
-- -----------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  phone      text,
  created_at timestamptz not null default now()
);

create table public.memberships (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  florist_id uuid not null references public.florists(id) on delete cascade,
  role       public.member_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, florist_id)
);
create index on public.memberships (florist_id);

create table public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Catálogo y stock
-- -----------------------------------------------------------------------------
create table public.flowers (
  id          uuid primary key default gen_random_uuid(),
  florist_id  uuid not null references public.florists(id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 60),
  color_name  text,
  color_hex   text check (color_hex ~* '^#[0-9a-f]{6}$'),
  photo_url   text,
  base_price  integer not null check (base_price >= 0),
  active      boolean not null default true,
  sort        integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, florist_id)
);
create index on public.flowers (florist_id);
create trigger flowers_updated_at before update on public.flowers
  for each row execute function public.set_updated_at();

-- El corazón del sistema: qué hay de cada flor en un día y a qué precio.
create table public.daily_stock (
  id            uuid primary key default gen_random_uuid(),
  florist_id    uuid not null,
  flower_id     uuid not null,
  date          date not null,
  qty_loaded    integer not null default 0 check (qty_loaded >= 0),
  qty_available integer not null default 0 check (qty_available >= 0),  -- garantía final anti-sobreventa
  price         integer not null check (price >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (flower_id, date),
  foreign key (flower_id, florist_id) references public.flowers(id, florist_id) on delete cascade
);
create index on public.daily_stock (florist_id, date);
create trigger daily_stock_updated_at before update on public.daily_stock
  for each row execute function public.set_updated_at();

create table public.extras (
  id          uuid primary key default gen_random_uuid(),
  florist_id  uuid not null references public.florists(id) on delete cascade,
  name        text not null,
  category    public.extra_category not null default 'other',
  description text,
  price       integer not null check (price >= 0),
  stock       integer check (stock >= 0),  -- null = no se controla stock
  photo_url   text,
  active      boolean not null default true,
  sort        integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, florist_id)
);
create index on public.extras (florist_id);
create trigger extras_updated_at before update on public.extras
  for each row execute function public.set_updated_at();

create table public.bouquets (
  id            uuid primary key default gen_random_uuid(),
  florist_id    uuid not null references public.florists(id) on delete cascade,
  name          text not null,
  description   text,
  photo_url     text,
  price         integer not null check (price >= 0),
  enabled_today boolean not null default true,   -- switch manual "disponible hoy"
  track_stock   boolean not null default true,   -- descuenta flores según receta
  active        boolean not null default true,
  sort          integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, florist_id)
);
create index on public.bouquets (florist_id);
create trigger bouquets_updated_at before update on public.bouquets
  for each row execute function public.set_updated_at();

create table public.bouquet_recipe_items (
  bouquet_id uuid not null,
  flower_id  uuid not null,
  florist_id uuid not null,
  qty        integer not null check (qty > 0),
  primary key (bouquet_id, flower_id),
  foreign key (bouquet_id, florist_id) references public.bouquets(id, florist_id) on delete cascade,
  foreign key (flower_id, florist_id)  references public.flowers(id, florist_id) on delete restrict
);
create index on public.bouquet_recipe_items (florist_id);
create index on public.bouquet_recipe_items (flower_id);

-- -----------------------------------------------------------------------------
-- Clientes y pedidos
-- -----------------------------------------------------------------------------
create table public.customers (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  name       text not null,
  phone      text not null,
  email      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (florist_id, phone),
  unique (id, florist_id)
);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  florist_id         uuid not null references public.florists(id) on delete cascade,
  seq                integer not null,
  code               text not null,
  tracking_token     text not null unique default public.random_token(),
  customer_id        uuid,
  customer_name      text not null,
  customer_phone     text not null,
  customer_email     text,
  fulfillment        public.fulfillment_type not null,
  delivery_address   text,
  delivery_reference text,
  zone_id            uuid,
  zone_name          text,
  delivery_cost      integer not null default 0 check (delivery_cost >= 0),
  scheduled_date     date not null,
  slot_start         time not null,
  slot_end           time not null,
  card_message       text check (length(card_message) <= 500),
  customer_notes     text check (length(customer_notes) <= 500),
  internal_notes     text,
  subtotal           integer not null check (subtotal >= 0),
  total              integer not null check (total >= 0),
  payment_method     public.payment_method not null,
  payment_status     public.payment_status not null default 'pending',
  receipt_path       text,
  status             public.order_status not null default 'new',
  cancel_reason      text,
  confirmed_at       timestamptz,
  ready_at           timestamptz,
  delivered_at       timestamptz,
  cancelled_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (florist_id, seq),
  unique (florist_id, code),
  unique (id, florist_id),
  foreign key (customer_id, florist_id) references public.customers(id, florist_id),
  foreign key (zone_id, florist_id)     references public.delivery_zones(id, florist_id),
  check (slot_end > slot_start),
  check (fulfillment = 'pickup' or (delivery_address is not null and zone_id is not null))
);
create index on public.orders (florist_id, status);
create index on public.orders (florist_id, scheduled_date);
create index on public.orders (florist_id, created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null,
  florist_id uuid not null,
  kind       public.order_item_kind not null,
  bouquet_id uuid,
  name       text not null,
  unit_price integer not null check (unit_price >= 0),
  qty        integer not null check (qty > 0),
  line_total integer not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  unique (id, florist_id),
  foreign key (order_id, florist_id)   references public.orders(id, florist_id) on delete cascade,
  foreign key (bouquet_id, florist_id) references public.bouquets(id, florist_id) on delete set null (bouquet_id)
);
create index on public.order_items (order_id);
create index on public.order_items (florist_id);

-- Snapshot de flores de un ramo personalizado
create table public.order_item_flowers (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null,
  florist_id    uuid not null,
  flower_id     uuid,
  name          text not null,
  color_name    text,
  color_hex     text,
  qty           integer not null check (qty > 0),
  unit_price    integer not null check (unit_price >= 0),
  foreign key (order_item_id, florist_id) references public.order_items(id, florist_id) on delete cascade,
  foreign key (flower_id, florist_id)     references public.flowers(id, florist_id) on delete set null (flower_id)
);
create index on public.order_item_flowers (order_item_id);
create index on public.order_item_flowers (florist_id);

create table public.order_item_extras (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null,
  florist_id    uuid not null,
  extra_id      uuid,
  name          text not null,
  qty           integer not null check (qty > 0),
  unit_price    integer not null check (unit_price >= 0),
  foreign key (order_item_id, florist_id) references public.order_items(id, florist_id) on delete cascade,
  foreign key (extra_id, florist_id)      references public.extras(id, florist_id) on delete set null (extra_id)
);
create index on public.order_item_extras (order_item_id);
create index on public.order_item_extras (florist_id);

create table public.order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null,
  florist_id  uuid not null,
  from_status public.order_status,
  to_status   public.order_status not null,
  changed_by  uuid references auth.users(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now(),
  foreign key (order_id, florist_id) references public.orders(id, florist_id) on delete cascade
);
create index on public.order_status_history (order_id, created_at);
create index on public.order_status_history (florist_id);

-- Auditoría de stock: permite reponer exactamente lo descontado al cancelar.
create table public.stock_movements (
  id             uuid primary key default gen_random_uuid(),
  florist_id     uuid not null references public.florists(id) on delete cascade,
  flower_id      uuid references public.flowers(id) on delete cascade,
  extra_id       uuid references public.extras(id) on delete cascade,
  daily_stock_id uuid references public.daily_stock(id) on delete set null,
  order_id       uuid references public.orders(id) on delete cascade,
  delta          integer not null,
  reason         public.stock_reason not null,
  created_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  check (num_nonnulls(flower_id, extra_id) = 1)
);
create index on public.stock_movements (florist_id, created_at desc);
create index on public.stock_movements (order_id);

-- Outbox de notificaciones (canales desacoplados)
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  florist_id uuid not null references public.florists(id) on delete cascade,
  order_id   uuid references public.orders(id) on delete cascade,
  channel    public.notification_channel not null,
  template   text not null,
  recipient  text,
  payload    jsonb not null default '{}'::jsonb,
  status     public.notification_status not null default 'pending',
  attempts   integer not null default 0,
  last_error text,
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (status, created_at) where status = 'pending';
create index on public.notifications (florist_id);
create index on public.notifications (order_id);

-- Pagos (manual, transferencia, Mercado Pago en fase 7)
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  florist_id  uuid not null references public.florists(id) on delete cascade,
  order_id    uuid not null references public.orders(id) on delete cascade,
  provider    text not null,
  external_id text,
  amount      integer not null check (amount >= 0),
  status      text not null,
  raw         jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (provider, external_id)
);
create index on public.payments (order_id);
create index on public.payments (florist_id);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();
