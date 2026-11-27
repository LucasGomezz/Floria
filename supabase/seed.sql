-- =============================================================================
-- Floria · Datos de ejemplo (solo desarrollo local)
-- Contraseña de todos los usuarios: floria1234
--
--   admin@floria.test           super admin de la plataforma
--   duena@rosasdelsur.test      owner  · Rosas del Sur (con envío)
--   staff@rosasdelsur.test      staff  · Rosas del Sur
--   duena@jazmin.test           owner  · Jazmín Florería (solo retiro)
--   duena@lirios.test           owner  · Lirios Blancos (suspendida)
--
-- Los pedidos se crean con public.place_order() y se mueven con
-- public.change_order_status(): el seed ejercita la misma lógica que la app.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Usuarios
-- -----------------------------------------------------------------------------
create function pg_temp.seed_user(p_id uuid, p_email text, p_name text)
returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('floria1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
end;
$$;

select pg_temp.seed_user('00000000-0000-4000-a000-000000000001', 'admin@floria.test',      'Admin Floria');
select pg_temp.seed_user('00000000-0000-4000-a000-000000000011', 'duena@rosasdelsur.test', 'Marta Rosales');
select pg_temp.seed_user('00000000-0000-4000-a000-000000000012', 'staff@rosasdelsur.test', 'Tomás Ibarra');
select pg_temp.seed_user('00000000-0000-4000-a000-000000000021', 'duena@jazmin.test',      'Lucía Ferreyra');
select pg_temp.seed_user('00000000-0000-4000-a000-000000000031', 'duena@lirios.test',      'Carla Benítez');

insert into public.platform_admins (user_id) values ('00000000-0000-4000-a000-000000000001');

-- -----------------------------------------------------------------------------
-- Planes
-- -----------------------------------------------------------------------------
insert into public.plans (id, code, name, price_monthly, limits) values
  ('00000000-0000-4000-b000-000000000001', 'semilla', 'Semilla', 0,     '{"max_staff": 1, "max_orders_month": 50}'),
  ('00000000-0000-4000-b000-000000000002', 'jardin',  'Jardín',  15000, '{"max_staff": 3, "max_orders_month": 500}'),
  ('00000000-0000-4000-b000-000000000003', 'vivero',  'Vivero',  30000, '{"max_staff": 10, "max_orders_month": null}');

-- -----------------------------------------------------------------------------
-- Florerías
-- -----------------------------------------------------------------------------
insert into public.florists (id, name, slug, description, primary_color, accent_color, address, city, maps_url,
                             phone, whatsapp, email, socials, plan_id, subscription_status, order_prefix, status)
values
  ('00000000-0000-4000-c000-000000000001', 'Rosas del Sur', 'rosas-del-sur',
   'Flores frescas todos los días, armadas con amor en Palermo.',
   '#b4536f', '#f3d9df', 'Gorriti 4521', 'Palermo, CABA', 'https://maps.google.com/?q=Gorriti+4521+CABA',
   '011 4000-0001', '5491100000001', 'hola@rosasdelsur.test',
   '{"instagram": "rosasdelsur.flores"}', '00000000-0000-4000-b000-000000000002', 'active', 'RS', 'active'),
  ('00000000-0000-4000-c000-000000000002', 'Jazmín Florería', 'jazmin',
   'Ramos silvestres y de estación. Retiro en el local.',
   '#5b7a5a', '#e3ecdf', 'Bv. Oroño 950', 'Rosario, Santa Fe', null,
   '0341 400-0002', '5493410000002', 'hola@jazmin.test',
   '{"instagram": "jazmin.floreria"}', '00000000-0000-4000-b000-000000000001', 'trialing', 'JZ', 'active'),
  ('00000000-0000-4000-c000-000000000003', 'Lirios Blancos', 'lirios-blancos',
   'Florería de prueba suspendida.',
   '#4a5a8a', null, 'Calle Falsa 123', 'La Plata', null,
   null, null, null, '{}', '00000000-0000-4000-b000-000000000001', 'past_due', 'LB', 'suspended');

insert into public.memberships (user_id, florist_id, role) values
  ('00000000-0000-4000-a000-000000000011', '00000000-0000-4000-c000-000000000001', 'owner'),
  ('00000000-0000-4000-a000-000000000012', '00000000-0000-4000-c000-000000000001', 'staff'),
  ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-c000-000000000002', 'owner'),
  ('00000000-0000-4000-a000-000000000031', '00000000-0000-4000-c000-000000000003', 'owner');

-- Settings (la fila la crea el trigger; acá la completamos)
update public.florist_settings set
  delivery_enabled = true, min_order_amount = 10000, min_lead_minutes = 120, slot_minutes = 120,
  slot_capacity = 6, max_days_ahead = 14, min_flowers = 3, max_flowers = 60,
  payment_methods = '{cash,transfer}', transfer_alias = 'rosasdelsur.flores', transfer_holder = 'Marta Rosales',
  welcome_message = '¡Hola! Estas son las flores que llegaron hoy 🌷',
  pickup_instructions = 'Retirá por el mostrador con tu código de pedido.'
where florist_id = '00000000-0000-4000-c000-000000000001';

update public.florist_settings set
  delivery_enabled = false, min_order_amount = 0, min_lead_minutes = 60, slot_minutes = 60,
  max_days_ahead = 7, min_flowers = 3, max_flowers = 40,
  payment_methods = '{cash,transfer}', transfer_alias = 'jazmin.flores.ros', transfer_holder = 'Lucía Ferreyra',
  welcome_message = 'Armá tu ramo con lo que llegó hoy del mercado.'
where florist_id = '00000000-0000-4000-c000-000000000002';

-- Horarios: Rosas del Sur lunes a sábado 9-20, domingo 10-14.
insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-c000-000000000001'::uuid, d, '09:00'::time, '20:00'::time from generate_series(1, 6) d
union all select '00000000-0000-4000-c000-000000000001'::uuid, 0, '10:00'::time, '14:00'::time;

-- Jazmín: lunes a sábado, horario cortado 9-13 y 16-20. Domingo cerrado.
insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-c000-000000000002'::uuid, d, '09:00'::time, '13:00'::time from generate_series(1, 6) d
union all
select '00000000-0000-4000-c000-000000000002'::uuid, d, '16:00'::time, '20:00'::time from generate_series(1, 6) d;

insert into public.delivery_zones (id, florist_id, name, cost, sort) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-c000-000000000001', 'Palermo y Villa Crespo', 2500, 1),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-c000-000000000001', 'Belgrano, Colegiales y Núñez', 3500, 2),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-c000-000000000001', 'Resto de CABA', 5000, 3);

-- -----------------------------------------------------------------------------
-- Catálogo · Rosas del Sur
-- -----------------------------------------------------------------------------
insert into public.flowers (id, florist_id, name, color_name, color_hex, base_price, sort) values
  ('00000000-0000-4000-e001-000000000001', '00000000-0000-4000-c000-000000000001', 'Rosa',       'roja',     '#c0283c', 2500, 1),
  ('00000000-0000-4000-e001-000000000002', '00000000-0000-4000-c000-000000000001', 'Rosa',       'blanca',   '#f5f1ea', 2500, 2),
  ('00000000-0000-4000-e001-000000000003', '00000000-0000-4000-c000-000000000001', 'Rosa',       'rosada',   '#f2a7b8', 2600, 3),
  ('00000000-0000-4000-e001-000000000004', '00000000-0000-4000-c000-000000000001', 'Tulipán',    'amarillo', '#f4c430', 3200, 4),
  ('00000000-0000-4000-e001-000000000005', '00000000-0000-4000-c000-000000000001', 'Lisianthus', 'lila',     '#b39ddb', 2200, 5),
  ('00000000-0000-4000-e001-000000000006', '00000000-0000-4000-c000-000000000001', 'Gerbera',    'naranja',  '#f57c35', 1800, 6),
  ('00000000-0000-4000-e001-000000000007', '00000000-0000-4000-c000-000000000001', 'Girasol',    null,       '#f9b208', 3000, 7),
  ('00000000-0000-4000-e001-000000000008', '00000000-0000-4000-c000-000000000001', 'Lilium',     'blanco',   '#fbf8f0', 4000, 8),
  ('00000000-0000-4000-e001-000000000009', '00000000-0000-4000-c000-000000000001', 'Astromelia', 'fucsia',   '#d6336c', 1500, 9),
  ('00000000-0000-4000-e001-000000000010', '00000000-0000-4000-c000-000000000001', 'Eucalipto',  'verde',    '#8fa89b', 1200, 10),
  ('00000000-0000-4000-e001-000000000011', '00000000-0000-4000-c000-000000000001', 'Gypsophila', 'blanca',   '#f7f7f2', 1500, 11),
  ('00000000-0000-4000-e001-000000000012', '00000000-0000-4000-c000-000000000001', 'Peonía',     'rosa',     '#f4a6c0', 6500, 12);

-- Stock de ayer y de hoy (la peonía no llegó hoy → su ramo queda "Agotado")
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
select f.florist_id, f.id, public.florist_today(f.florist_id) - 1, q.qty, greatest(q.qty - 7, 0), f.base_price
from public.flowers f
join (values (1, 40), (2, 25), (3, 30), (4, 20), (5, 24), (6, 18), (7, 12), (8, 10), (9, 30), (10, 40), (11, 20), (12, 10)) q(n, qty)
  on f.id = ('00000000-0000-4000-e001-' || lpad(q.n::text, 12, '0'))::uuid;

insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
select f.florist_id, f.id, public.florist_today(f.florist_id), q.qty, q.qty,
       case when f.name = 'Tulipán' then 3500 else f.base_price end  -- precio del día distinto al base
from public.flowers f
join (values (1, 60), (2, 30), (3, 36), (4, 25), (5, 20), (6, 3), (7, 15), (8, 8), (9, 40), (10, 50), (11, 25)) q(n, qty)
  on f.id = ('00000000-0000-4000-e001-' || lpad(q.n::text, 12, '0'))::uuid;

insert into public.extras (id, florist_id, name, category, price, stock, sort) values
  ('00000000-0000-4000-e002-000000000001', '00000000-0000-4000-c000-000000000001', 'Papel kraft',             'wrapping', 1500, null, 1),
  ('00000000-0000-4000-e002-000000000002', '00000000-0000-4000-c000-000000000001', 'Papel coreano rosa',      'wrapping', 2500, 30,   2),
  ('00000000-0000-4000-e002-000000000003', '00000000-0000-4000-c000-000000000001', 'Cinta de raso',           'ribbon',    800, null, 3),
  ('00000000-0000-4000-e002-000000000004', '00000000-0000-4000-c000-000000000001', 'Tarjeta con dedicatoria', 'card',     1000, null, 4),
  ('00000000-0000-4000-e002-000000000005', '00000000-0000-4000-c000-000000000001', 'Caja sombrerera',         'box',      9000, 5,    5),
  ('00000000-0000-4000-e002-000000000006', '00000000-0000-4000-c000-000000000001', 'Bombones artesanales x6', 'gift',     7500, 10,   6);

insert into public.bouquets (id, florist_id, name, description, price, enabled_today, sort) values
  ('00000000-0000-4000-e003-000000000001', '00000000-0000-4000-c000-000000000001', 'Clásico de rosas rojas',
   'Una docena de rosas rojas con eucalipto, en papel kraft.', 38000, true, 1),
  ('00000000-0000-4000-e003-000000000002', '00000000-0000-4000-c000-000000000001', 'Primavera',
   'Tulipanes amarillos, astromelias y gypsophila. Alegre y luminoso.', 29000, true, 2),
  ('00000000-0000-4000-e003-000000000003', '00000000-0000-4000-c000-000000000001', 'Girasoles al sol',
   'Tres girasoles con follaje de eucalipto.', 15000, true, 3),
  ('00000000-0000-4000-e003-000000000004', '00000000-0000-4000-c000-000000000001', 'Peonías de temporada',
   'Cinco peonías rosas. Solo cuando llegan del mercado.', 39000, true, 4),
  ('00000000-0000-4000-e003-000000000005', '00000000-0000-4000-c000-000000000001', 'Mini blanco',
   'Rosas blancas y gypsophila, ideal para regalar.', 19000, false, 5);

insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty)
select b::uuid, f::uuid, '00000000-0000-4000-c000-000000000001'::uuid, q from (values
  ('00000000-0000-4000-e003-000000000001', '00000000-0000-4000-e001-000000000001', 12),
  ('00000000-0000-4000-e003-000000000001', '00000000-0000-4000-e001-000000000010', 3),
  ('00000000-0000-4000-e003-000000000002', '00000000-0000-4000-e001-000000000004', 5),
  ('00000000-0000-4000-e003-000000000002', '00000000-0000-4000-e001-000000000009', 5),
  ('00000000-0000-4000-e003-000000000002', '00000000-0000-4000-e001-000000000011', 2),
  ('00000000-0000-4000-e003-000000000003', '00000000-0000-4000-e001-000000000007', 3),
  ('00000000-0000-4000-e003-000000000003', '00000000-0000-4000-e001-000000000010', 2),
  ('00000000-0000-4000-e003-000000000004', '00000000-0000-4000-e001-000000000012', 5),
  ('00000000-0000-4000-e003-000000000005', '00000000-0000-4000-e001-000000000002', 6),
  ('00000000-0000-4000-e003-000000000005', '00000000-0000-4000-e001-000000000011', 2)
) as r(b, f, q);

-- -----------------------------------------------------------------------------
-- Catálogo · Jazmín Florería
-- -----------------------------------------------------------------------------
insert into public.flowers (id, florist_id, name, color_name, color_hex, base_price, sort) values
  ('00000000-0000-4000-e004-000000000001', '00000000-0000-4000-c000-000000000002', 'Margarita',  'blanca',   '#fdfdf5', 900,  1),
  ('00000000-0000-4000-e004-000000000002', '00000000-0000-4000-c000-000000000002', 'Lisianthus', 'blanco',   '#f4f1f7', 2000, 2),
  ('00000000-0000-4000-e004-000000000003', '00000000-0000-4000-c000-000000000002', 'Rosa',       'durazno',  '#f6b89a', 2300, 3),
  ('00000000-0000-4000-e004-000000000004', '00000000-0000-4000-c000-000000000002', 'Lavanda',    'violeta',  '#9b8ec4', 1100, 4),
  ('00000000-0000-4000-e004-000000000005', '00000000-0000-4000-c000-000000000002', 'Clavel',     'rojo',     '#c62d42', 1000, 5),
  ('00000000-0000-4000-e004-000000000006', '00000000-0000-4000-c000-000000000002', 'Statice',    'lila',     '#a68cc7', 1200, 6),
  ('00000000-0000-4000-e004-000000000007', '00000000-0000-4000-c000-000000000002', 'Ruscus',     'verde',    '#5e7d4f', 700,  7);

-- Ayer: todas. Hoy: faltan lavanda y statice (sirve para probar "Copiar stock de ayer").
insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
select f.florist_id, f.id, public.florist_today(f.florist_id) - 1, 30, 18, f.base_price
from public.flowers f where f.florist_id = '00000000-0000-4000-c000-000000000002';

insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
select f.florist_id, f.id, public.florist_today(f.florist_id), 35, 35, f.base_price
from public.flowers f
where f.florist_id = '00000000-0000-4000-c000-000000000002' and f.name not in ('Lavanda', 'Statice');

insert into public.extras (id, florist_id, name, category, price, stock, sort) values
  ('00000000-0000-4000-e005-000000000001', '00000000-0000-4000-c000-000000000002', 'Papel madera', 'wrapping', 1200, null, 1),
  ('00000000-0000-4000-e005-000000000002', '00000000-0000-4000-c000-000000000002', 'Cinta de yute', 'ribbon',   600, null, 2),
  ('00000000-0000-4000-e005-000000000003', '00000000-0000-4000-c000-000000000002', 'Tarjeta',       'card',     800, null, 3);

insert into public.bouquets (id, florist_id, name, description, price, sort) values
  ('00000000-0000-4000-e006-000000000001', '00000000-0000-4000-c000-000000000002', 'Silvestre',
   'Margaritas, lisianthus y ruscus. Fresco y simple.', 16000, 1),
  ('00000000-0000-4000-e006-000000000002', '00000000-0000-4000-c000-000000000002', 'Durazno',
   'Rosas durazno con lisianthus blanco.', 24000, 2),
  ('00000000-0000-4000-e006-000000000003', '00000000-0000-4000-c000-000000000002', 'Provenza',
   'Lavanda y statice. Vuelve cuando llegue la lavanda.', 18000, 3);

insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty)
select b::uuid, f::uuid, '00000000-0000-4000-c000-000000000002'::uuid, q from (values
  ('00000000-0000-4000-e006-000000000001', '00000000-0000-4000-e004-000000000001', 6),
  ('00000000-0000-4000-e006-000000000001', '00000000-0000-4000-e004-000000000002', 3),
  ('00000000-0000-4000-e006-000000000001', '00000000-0000-4000-e004-000000000007', 3),
  ('00000000-0000-4000-e006-000000000002', '00000000-0000-4000-e004-000000000003', 6),
  ('00000000-0000-4000-e006-000000000002', '00000000-0000-4000-e004-000000000002', 3),
  ('00000000-0000-4000-e006-000000000003', '00000000-0000-4000-e004-000000000004', 10),
  ('00000000-0000-4000-e006-000000000003', '00000000-0000-4000-e004-000000000006', 4)
) as r(b, f, q);

-- -----------------------------------------------------------------------------
-- Pedidos de prueba
-- -----------------------------------------------------------------------------

-- Próximo día hábil (desde mañana) y su primera franja, según los horarios del local
create function pg_temp.next_slot(p_florist_id uuid)
returns jsonb language sql as $$
  select jsonb_build_object(
    'scheduled_date', d::date,
    'slot_start', to_char(oh.opens_at, 'HH24:MI'),
    'slot_end', to_char(oh.opens_at + make_interval(mins => s.slot_minutes), 'HH24:MI')
  )
  from generate_series(public.florist_today(p_florist_id) + 1, public.florist_today(p_florist_id) + 7, interval '1 day') d
  join public.opening_hours oh on oh.florist_id = p_florist_id and oh.weekday = extract(dow from d)
  join public.florist_settings s on s.florist_id = p_florist_id
  order by d, oh.opens_at
  limit 1;
$$;

-- Crea un pedido y opcionalmente lo lleva a un estado y lo mueve a "hoy"
create function pg_temp.seed_order(p_florist_id uuid, p_owner uuid, p_order jsonb, p_path text[], p_today boolean)
returns void language plpgsql as $$
declare
  v_res  jsonb;
  v_step text;
begin
  v_res := public.place_order(p_florist_id, p_order || pg_temp.next_slot(p_florist_id));
  -- Simular al owner logueado para cambiar estados
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_owner, 'role', 'authenticated')::text, true);
  foreach v_step in array p_path loop
    perform public.change_order_status((v_res->>'order_id')::uuid, v_step::public.order_status,
                                       case when v_step = 'cancelled' then 'El cliente canceló por teléfono' end);
  end loop;
  perform set_config('request.jwt.claims', '', true);
  if p_today then
    update public.orders set scheduled_date = public.florist_today(p_florist_id)
    where id = (v_res->>'order_id')::uuid;
  end if;
end;
$$;

do $$
declare
  rs    constant uuid := '00000000-0000-4000-c000-000000000001';
  rs_ow constant uuid := '00000000-0000-4000-a000-000000000011';
  jz    constant uuid := '00000000-0000-4000-c000-000000000002';
  jz_ow constant uuid := '00000000-0000-4000-a000-000000000021';
begin
  -- Rosas del Sur ---------------------------------------------------------------
  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Valentina Gómez", "phone": "11 5555-0101", "email": "valen@example.com"},
    "fulfillment": "pickup", "payment_method": "cash",
    "card_message": "¡Feliz cumple, ma! Te quiero mucho.",
    "items": [{"kind": "custom",
               "flowers": [{"flower_id": "00000000-0000-4000-e001-000000000003", "qty": 6},
                           {"flower_id": "00000000-0000-4000-e001-000000000005", "qty": 4},
                           {"flower_id": "00000000-0000-4000-e001-000000000011", "qty": 2}],
               "extras": [{"extra_id": "00000000-0000-4000-e002-000000000002", "qty": 1},
                          {"extra_id": "00000000-0000-4000-e002-000000000004", "qty": 1}]}]
  }', '{}', true);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Martín Suárez", "phone": "11 5555-0102", "email": "martin@example.com"},
    "fulfillment": "delivery", "payment_method": "transfer",
    "delivery": {"address": "Honduras 5800, 3° B", "reference": "Timbre que no anda, llamar", "zone_id": "00000000-0000-4000-d000-000000000001"},
    "card_message": "Para la mujer más linda. M.",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e003-000000000001", "qty": 1,
               "extras": [{"extra_id": "00000000-0000-4000-e002-000000000006", "qty": 1}]}]
  }', '{confirmed}', true);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Sofía Pereyra", "phone": "11 5555-0103"},
    "fulfillment": "pickup", "payment_method": "cash",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e003-000000000002", "qty": 1}]
  }', '{confirmed,preparing}', true);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Joaquín Méndez", "phone": "11 5555-0104", "email": "joaco@example.com"},
    "fulfillment": "pickup", "payment_method": "transfer",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e003-000000000003", "qty": 2}]
  }', '{confirmed,preparing,ready}', true);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Camila Torres", "phone": "11 5555-0105", "email": "cami@example.com"},
    "fulfillment": "delivery", "payment_method": "cash",
    "delivery": {"address": "Av. Cabildo 2100, 8° A", "zone_id": "00000000-0000-4000-d000-000000000002"},
    "items": [{"kind": "custom",
               "flowers": [{"flower_id": "00000000-0000-4000-e001-000000000007", "qty": 5},
                           {"flower_id": "00000000-0000-4000-e001-000000000006", "qty": 3}],
               "extras": [{"extra_id": "00000000-0000-4000-e002-000000000001", "qty": 1}]}]
  }', '{confirmed,preparing,out_for_delivery,delivered}', false);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Lucas Romero", "phone": "11 5555-0106"},
    "fulfillment": "pickup", "payment_method": "cash",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e003-000000000001", "qty": 1}]
  }', '{cancelled}', false);

  perform pg_temp.seed_order(rs, rs_ow, '{
    "customer": {"name": "Agustina Ríos", "phone": "11 5555-0107", "email": "agus@example.com"},
    "fulfillment": "delivery", "payment_method": "transfer",
    "delivery": {"address": "Thames 1500", "zone_id": "00000000-0000-4000-d000-000000000001"},
    "card_message": "Feliz aniversario 💐",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e003-000000000002", "qty": 1,
               "extras": [{"extra_id": "00000000-0000-4000-e002-000000000004", "qty": 1}]}]
  }', '{}', false);

  -- Jazmín ----------------------------------------------------------------------
  perform pg_temp.seed_order(jz, jz_ow, '{
    "customer": {"name": "Paula Acosta", "phone": "341 555-0201", "email": "paula@example.com"},
    "fulfillment": "pickup", "payment_method": "cash",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e006-000000000001", "qty": 1}]
  }', '{}', true);

  perform pg_temp.seed_order(jz, jz_ow, '{
    "customer": {"name": "Federico Luna", "phone": "341 555-0202"},
    "fulfillment": "pickup", "payment_method": "transfer",
    "card_message": "Gracias por todo.",
    "items": [{"kind": "custom",
               "flowers": [{"flower_id": "00000000-0000-4000-e004-000000000003", "qty": 5},
                           {"flower_id": "00000000-0000-4000-e004-000000000001", "qty": 5}],
               "extras": [{"extra_id": "00000000-0000-4000-e005-000000000001", "qty": 1}]}]
  }', '{confirmed}', true);

  perform pg_temp.seed_order(jz, jz_ow, '{
    "customer": {"name": "Rocío Vera", "phone": "341 555-0203", "email": "rocio@example.com"},
    "fulfillment": "pickup", "payment_method": "cash",
    "items": [{"kind": "bouquet", "bouquet_id": "00000000-0000-4000-e006-000000000002", "qty": 1}]
  }', '{confirmed,preparing,ready}', false);
end;
$$;

-- Las notificaciones del seed no se envían
update public.notifications set status = 'skipped';
