-- =============================================================================
-- Floria · Fase 5: envío a domicilio y configuración
--   - orders.recipient_name / recipient_phone: quién recibe (las flores suelen
--     ser para otra persona). place_order() los toma de p_order.delivery.
--   - get_order_by_token(): suma referencia y destinatario.
--   - save_opening_hours(): reemplaza los horarios de la semana en una
--     transacción, validando rangos y superposiciones.
-- =============================================================================

alter table public.orders
  add column if not exists recipient_name  text,
  add column if not exists recipient_phone text;

create or replace function public.place_order(p_florist_id uuid, p_order jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_f            public.florists;
  v_s            public.florist_settings;
  v_today        date;
  v_now_local    timestamp;
  v_fulfillment  public.fulfillment_type;
  v_payment      public.payment_method;
  v_date         date;
  v_slot_start   time;
  v_slot_end     time;
  v_zone         public.delivery_zones;
  v_delivery     integer := 0;
  v_name         text;
  v_phone        text;
  v_email        text;
  v_customer_id  uuid;
  v_order_id     uuid;
  v_code         text;
  v_token        text;
  v_subtotal     integer := 0;
  v_items        jsonb;
  v_item         jsonb;
  v_el           jsonb;
  v_item_id      uuid;
  v_qty          integer;
  v_unit         integer;
  v_extras_unit  integer;
  v_flower_total integer;
  v_bouquet      public.bouquets;
  v_need         record;
  v_stock        public.daily_stock;
  v_flower       public.flowers;
  v_extra        public.extras;
begin
  -- Lock de la florería: serializa los pedidos de un mismo local y reserva el correlativo.
  update public.florists
     set order_seq = order_seq + 1, last_activity_at = now()
   where id = p_florist_id and status = 'active'
  returning * into v_f;
  if not found then
    perform private.fail('florist_unavailable', 'La florería no está disponible en este momento');
  end if;

  select * into v_s from public.florist_settings where florist_id = p_florist_id;
  v_today     := (now() at time zone v_f.timezone)::date;
  v_now_local := (now() at time zone v_f.timezone);

  -- Cliente
  v_name  := trim(p_order->'customer'->>'name');
  v_phone := regexp_replace(coalesce(p_order->'customer'->>'phone', ''), '[^0-9]', '', 'g');
  v_email := nullif(lower(trim(p_order->'customer'->>'email')), '');
  if v_name is null or length(v_name) not between 2 and 80 then
    perform private.fail('invalid_customer', 'Ingresá tu nombre');
  end if;
  if length(v_phone) not between 8 and 15 then
    perform private.fail('invalid_customer', 'Ingresá un teléfono válido');
  end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail('invalid_customer', 'El email no es válido');
  end if;

  -- Pago
  begin
    v_payment := (p_order->>'payment_method')::public.payment_method;
  exception when others then
    perform private.fail('invalid_payment', 'Elegí un método de pago');
  end;
  if v_payment is null or not (v_payment = any (v_s.payment_methods)) then
    perform private.fail('invalid_payment', 'Este método de pago no está disponible');
  end if;

  -- Retiro / envío
  begin
    v_fulfillment := (p_order->>'fulfillment')::public.fulfillment_type;
  exception when others then
    perform private.fail('invalid_fulfillment', 'Elegí retiro o envío');
  end;
  if v_fulfillment is null then
    perform private.fail('invalid_fulfillment', 'Elegí retiro o envío');
  end if;
  if v_fulfillment = 'delivery' then
    if not v_s.delivery_enabled then
      perform private.fail('delivery_disabled', 'Esta florería no hace envíos');
    end if;
    select * into v_zone from public.delivery_zones
     where id = private.try_uuid(p_order->'delivery'->>'zone_id')
       and florist_id = p_florist_id and active;
    if not found then
      perform private.fail('invalid_zone', 'Elegí una zona de envío válida');
    end if;
    if length(trim(coalesce(p_order->'delivery'->>'address', ''))) < 5 then
      perform private.fail('invalid_address', 'Ingresá la dirección de entrega');
    end if;
    if length(trim(p_order->'delivery'->>'address')) > 200
       or length(coalesce(p_order->'delivery'->>'reference', '')) > 200
       or length(coalesce(p_order->'delivery'->>'recipient_name', '')) > 80 then
      perform private.fail('invalid_address', 'Los datos de entrega son demasiado largos');
    end if;
    if nullif(regexp_replace(coalesce(p_order->'delivery'->>'recipient_phone', ''), '[^0-9]', '', 'g'), '') is not null
       and length(regexp_replace(p_order->'delivery'->>'recipient_phone', '[^0-9]', '', 'g')) not between 8 and 15 then
      perform private.fail('invalid_address', 'El teléfono de quien recibe no es válido');
    end if;
    v_delivery := v_zone.cost;
  end if;

  -- Fecha y franja
  begin
    v_date       := (p_order->>'scheduled_date')::date;
    v_slot_start := (p_order->>'slot_start')::time;
    v_slot_end   := (p_order->>'slot_end')::time;
  exception when others then
    perform private.fail('invalid_slot', 'Elegí fecha y horario');
  end;
  if v_date is null or v_slot_start is null or v_slot_end is null or v_slot_end <= v_slot_start then
    perform private.fail('invalid_slot', 'Elegí fecha y horario');
  end if;
  if v_date < v_today or v_date > v_today + v_s.max_days_ahead then
    perform private.fail('invalid_slot', 'La fecha elegida no está disponible');
  end if;
  if exists (select 1 from public.closures where florist_id = p_florist_id and date = v_date) then
    perform private.fail('invalid_slot', 'La florería está cerrada ese día');
  end if;
  if not exists (
    select 1 from public.opening_hours
     where florist_id = p_florist_id
       and weekday = extract(dow from v_date)
       and opens_at <= v_slot_start and v_slot_end <= closes_at
  ) then
    perform private.fail('invalid_slot', 'El horario elegido está fuera del horario de atención');
  end if;
  if (v_date + v_slot_start) < v_now_local + make_interval(mins => v_s.min_lead_minutes) then
    perform private.fail('invalid_slot', 'Ese horario ya no llega: elegí uno más adelante');
  end if;
  if v_s.slot_capacity is not null and (
    select count(*) from public.orders
     where florist_id = p_florist_id and scheduled_date = v_date
       and slot_start = v_slot_start and status <> 'cancelled'
  ) >= v_s.slot_capacity then
    perform private.fail('slot_full', 'Esa franja horaria ya está completa');
  end if;

  -- Ítems: estructura básica
  v_items := p_order->'items';
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) not between 1 and 20 then
    perform private.fail('invalid_items', 'El pedido no tiene productos');
  end if;

  -- Flores del ramo personalizado: tienen que ser de esta florería y estar activas
  if exists (
    select 1
      from jsonb_array_elements(v_items) it,
           jsonb_array_elements(coalesce(it->'flowers', '[]'::jsonb)) fl
     where it->>'kind' = 'custom'
       and not exists (
         select 1 from public.flowers f
          where f.id = private.try_uuid(fl->>'flower_id') and f.florist_id = p_florist_id and f.active
       )
  ) then
    perform private.fail('invalid_items', 'Una de las flores elegidas ya no está disponible');
  end if;

  -- Cliente (deduplicado por teléfono dentro de la florería)
  insert into public.customers (florist_id, name, phone, email)
  values (p_florist_id, v_name, v_phone, v_email)
  on conflict (florist_id, phone) do update
     set name = excluded.name, email = coalesce(excluded.email, public.customers.email)
  returning id into v_customer_id;

  -- Pedido (totales se completan al final)
  v_code := v_f.order_prefix || '-' || lpad(v_f.order_seq::text, 4, '0');
  insert into public.orders (
    florist_id, seq, code, customer_id, customer_name, customer_phone, customer_email,
    fulfillment, delivery_address, delivery_reference, zone_id, zone_name, delivery_cost,
    recipient_name, recipient_phone,
    scheduled_date, slot_start, slot_end, card_message, customer_notes,
    subtotal, total, payment_method
  ) values (
    p_florist_id, v_f.order_seq, v_code, v_customer_id, v_name, v_phone, v_email,
    v_fulfillment,
    case when v_fulfillment = 'delivery' then trim(p_order->'delivery'->>'address') end,
    case when v_fulfillment = 'delivery' then nullif(trim(p_order->'delivery'->>'reference'), '') end,
    case when v_fulfillment = 'delivery' then v_zone.id end,
    case when v_fulfillment = 'delivery' then v_zone.name end,
    v_delivery,
    case when v_fulfillment = 'delivery' then nullif(trim(p_order->'delivery'->>'recipient_name'), '') end,
    case when v_fulfillment = 'delivery'
         then nullif(regexp_replace(coalesce(p_order->'delivery'->>'recipient_phone', ''), '[^0-9]', '', 'g'), '') end,
    v_date, v_slot_start, v_slot_end,
    nullif(trim(p_order->>'card_message'), ''),
    nullif(trim(p_order->>'customer_notes'), ''),
    0, 0, v_payment
  )
  returning id, tracking_token into v_order_id, v_token;

  -- ---------------------------------------------------------------------------
  -- Reserva de flores: se agregan las necesidades de todos los ítems y se
  -- bloquean las filas de stock de hoy en orden (evita deadlocks).
  -- ---------------------------------------------------------------------------
  for v_need in
    with items as (select value as it from jsonb_array_elements(v_items)),
    needs as (
      select private.try_uuid(fl->>'flower_id') as flower_id, (fl->>'qty')::integer as qty
        from items, jsonb_array_elements(coalesce(it->'flowers', '[]'::jsonb)) fl
       where it->>'kind' = 'custom'
      union all
      select r.flower_id, r.qty * greatest((it->>'qty')::integer, 0)
        from items
        join public.bouquets b on b.id = private.try_uuid(it->>'bouquet_id')
                              and b.florist_id = p_florist_id and b.track_stock
        join public.bouquet_recipe_items r on r.bouquet_id = b.id
       where it->>'kind' = 'bouquet'
    )
    select flower_id, sum(qty)::integer as qty from needs group by flower_id order by flower_id
  loop
    if v_need.flower_id is null or v_need.qty is null or v_need.qty <= 0 then
      perform private.fail('invalid_items', 'Hay una flor inválida en el pedido');
    end if;

    select ds.* into v_stock
      from public.daily_stock ds
     where ds.flower_id = v_need.flower_id and ds.florist_id = p_florist_id and ds.date = v_today
       for update;

    if not found or v_stock.qty_available < v_need.qty then
      select * into v_flower from public.flowers where id = v_need.flower_id;
      perform private.fail('out_of_stock', format(
        'No alcanza el stock de %s: quedan %s',
        coalesce(v_flower.name || coalesce(' ' || v_flower.color_name, ''), 'una flor'),
        coalesce(v_stock.qty_available, 0)
      ));
    end if;

    update public.daily_stock set qty_available = qty_available - v_need.qty where id = v_stock.id;
    insert into public.stock_movements (florist_id, flower_id, daily_stock_id, order_id, delta, reason)
    values (p_florist_id, v_need.flower_id, v_stock.id, v_order_id, -v_need.qty, 'order');
  end loop;

  -- Reserva de extras con stock controlado
  for v_need in
    with items as (select value as it from jsonb_array_elements(v_items)),
    needs as (
      select private.try_uuid(ex->>'extra_id') as extra_id,
             (ex->>'qty')::integer * case when it->>'kind' = 'bouquet' then greatest((it->>'qty')::integer, 0) else 1 end as qty
        from items, jsonb_array_elements(coalesce(it->'extras', '[]'::jsonb)) ex
    )
    select extra_id, sum(qty)::integer as qty from needs group by extra_id order by extra_id
  loop
    select * into v_extra from public.extras
     where id = v_need.extra_id and florist_id = p_florist_id and active
       for update;
    if not found or v_need.qty is null or v_need.qty <= 0 then
      perform private.fail('invalid_items', 'Hay un extra inválido en el pedido');
    end if;
    if v_extra.stock is not null then
      if v_extra.stock < v_need.qty then
        perform private.fail('out_of_stock', format('No alcanza el stock de %s: quedan %s', v_extra.name, v_extra.stock));
      end if;
      update public.extras set stock = stock - v_need.qty where id = v_extra.id;
      insert into public.stock_movements (florist_id, extra_id, order_id, delta, reason)
      values (p_florist_id, v_extra.id, v_order_id, -v_need.qty, 'order');
    end if;
  end loop;

  -- ---------------------------------------------------------------------------
  -- Ítems con snapshot de precios (los precios del cliente se ignoran)
  -- ---------------------------------------------------------------------------
  for v_item in select value from jsonb_array_elements(v_items)
  loop
    v_extras_unit := 0;

    if v_item->>'kind' = 'bouquet' then
      v_qty := coalesce((v_item->>'qty')::integer, 0);
      if v_qty not between 1 and 20 then
        perform private.fail('invalid_items', 'Cantidad inválida');
      end if;
      select * into v_bouquet from public.bouquets
       where id = private.try_uuid(v_item->>'bouquet_id') and florist_id = p_florist_id and active;
      if not found or not v_bouquet.enabled_today then
        perform private.fail('bouquet_unavailable', 'Uno de los ramos ya no está disponible hoy');
      end if;

      insert into public.order_items (order_id, florist_id, kind, bouquet_id, name, unit_price, qty, line_total)
      values (v_order_id, p_florist_id, 'bouquet', v_bouquet.id, v_bouquet.name, 0, v_qty, 0)
      returning id into v_item_id;
      v_unit := v_bouquet.price;

    elsif v_item->>'kind' = 'custom' then
      v_qty := 1;
      if jsonb_typeof(v_item->'flowers') <> 'array' then
        perform private.fail('invalid_items', 'El ramo no tiene flores');
      end if;
      select coalesce(sum((fl->>'qty')::integer), 0) into v_flower_total
        from jsonb_array_elements(v_item->'flowers') fl;
      if v_flower_total < v_s.min_flowers then
        perform private.fail('min_flowers', format('Tu ramo tiene que tener al menos %s flores', v_s.min_flowers));
      end if;
      if v_flower_total > v_s.max_flowers then
        perform private.fail('max_flowers', format('Tu ramo puede tener hasta %s flores', v_s.max_flowers));
      end if;

      insert into public.order_items (order_id, florist_id, kind, name, unit_price, qty, line_total)
      values (v_order_id, p_florist_id, 'custom', 'Ramo personalizado', 0, 1, 0)
      returning id into v_item_id;

      -- Snapshot de flores con el precio del día
      insert into public.order_item_flowers (order_item_id, florist_id, flower_id, name, color_name, color_hex, qty, unit_price)
      select v_item_id, p_florist_id, f.id, f.name, f.color_name, f.color_hex, x.qty, ds.price
        from (
          select private.try_uuid(fl->>'flower_id') as flower_id, sum((fl->>'qty')::integer)::integer as qty
            from jsonb_array_elements(v_item->'flowers') fl
           group by 1
        ) x
        join public.flowers f on f.id = x.flower_id and f.florist_id = p_florist_id
        join public.daily_stock ds on ds.flower_id = f.id and ds.date = v_today;

      select coalesce(sum(qty * unit_price), 0)::integer into v_unit
        from public.order_item_flowers where order_item_id = v_item_id;
    else
      perform private.fail('invalid_items', 'Tipo de producto inválido');
    end if;

    -- Extras del ítem (precio por unidad de ítem)
    if jsonb_typeof(v_item->'extras') = 'array' then
      for v_el in select value from jsonb_array_elements(v_item->'extras')
      loop
        if coalesce((v_el->>'qty')::integer, 0) not between 1 and 20 then
          perform private.fail('invalid_items', 'Cantidad de extra inválida');
        end if;
        select * into v_extra from public.extras
         where id = private.try_uuid(v_el->>'extra_id') and florist_id = p_florist_id;
        insert into public.order_item_extras (order_item_id, florist_id, extra_id, name, qty, unit_price)
        values (v_item_id, p_florist_id, v_extra.id, v_extra.name, (v_el->>'qty')::integer, v_extra.price);
        v_extras_unit := v_extras_unit + v_extra.price * (v_el->>'qty')::integer;
      end loop;
    end if;

    v_unit := v_unit + v_extras_unit;
    update public.order_items set unit_price = v_unit, line_total = v_unit * v_qty where id = v_item_id;
    v_subtotal := v_subtotal + v_unit * v_qty;
  end loop;

  if v_subtotal < v_s.min_order_amount then
    perform private.fail('min_order_amount', format('El pedido mínimo es de $ %s',
      replace(to_char(v_s.min_order_amount, 'FM999G999G999'), ',', '.')));
  end if;

  update public.orders
     set subtotal = v_subtotal, total = v_subtotal + v_delivery
   where id = v_order_id;

  insert into public.order_status_history (order_id, florist_id, from_status, to_status)
  values (v_order_id, p_florist_id, null, 'new');

  if v_email is not null then
    insert into public.notifications (florist_id, order_id, channel, template, recipient)
    values (p_florist_id, v_order_id, 'email', 'order_received', v_email);
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'code', v_code,
    'tracking_token', v_token,
    'subtotal', v_subtotal,
    'delivery_cost', v_delivery,
    'total', v_subtotal + v_delivery
  );
end;
$$;

create or replace function public.get_order_by_token(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  o public.orders;
  f public.florists;
  s public.florist_settings;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select * into o from public.orders where tracking_token = p_token;
  if not found then
    return null;
  end if;
  select * into f from public.florists where id = o.florist_id;
  select * into s from public.florist_settings where florist_id = o.florist_id;

  return jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'fulfillment', o.fulfillment,
    'customer_name', o.customer_name,
    'delivery_address', o.delivery_address,
    'delivery_reference', o.delivery_reference,
    'recipient_name', o.recipient_name,
    'zone_name', o.zone_name,
    'delivery_cost', o.delivery_cost,
    'scheduled_date', o.scheduled_date,
    'slot_start', o.slot_start,
    'slot_end', o.slot_end,
    'card_message', o.card_message,
    'subtotal', o.subtotal,
    'total', o.total,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'has_receipt', o.receipt_path is not null,
    'created_at', o.created_at,
    'florist', jsonb_build_object(
      'name', f.name, 'slug', f.slug, 'logo_url', f.logo_url,
      'primary_color', f.primary_color, 'address', f.address, 'maps_url', f.maps_url,
      'phone', f.phone, 'whatsapp', f.whatsapp,
      'transfer_alias',  case when o.payment_method = 'transfer' then s.transfer_alias end,
      'transfer_cbu',    case when o.payment_method = 'transfer' then s.transfer_cbu end,
      'transfer_holder', case when o.payment_method = 'transfer' then s.transfer_holder end,
      'pickup_instructions', s.pickup_instructions
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', i.kind, 'name', i.name, 'qty', i.qty, 'unit_price', i.unit_price, 'line_total', i.line_total,
        'flowers', coalesce((
          select jsonb_agg(jsonb_build_object('name', fl.name, 'color_name', fl.color_name,
                                              'color_hex', fl.color_hex, 'qty', fl.qty) order by fl.name)
          from public.order_item_flowers fl where fl.order_item_id = i.id), '[]'::jsonb),
        'extras', coalesce((
          select jsonb_agg(jsonb_build_object('name', e.name, 'qty', e.qty) order by e.name)
          from public.order_item_extras e where e.order_item_id = i.id), '[]'::jsonb)
      ) order by i.created_at)
      from public.order_items i where i.order_id = o.id
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', h.to_status, 'at', h.created_at) order by h.created_at)
      from public.order_status_history h where h.order_id = o.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.save_opening_hours(p_florist_id uuid, p_hours jsonb)
returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_rows  jsonb;
  v_count integer;
begin
  if jsonb_typeof(p_hours) is distinct from 'array' then
    perform private.fail('invalid_hours', 'Horarios inválidos');
  end if;

  -- Normaliza a [{i, weekday, opens_at, closes_at}] (i distingue filas iguales)
  begin
    select coalesce(jsonb_agg(jsonb_build_object(
             'i', ord, 'weekday', (h->>'weekday')::smallint,
             'opens_at', (h->>'opens_at')::time, 'closes_at', (h->>'closes_at')::time)), '[]'::jsonb)
      into v_rows
      from jsonb_array_elements(p_hours) with ordinality as t(h, ord);
  exception when others then
    perform private.fail('invalid_hours', 'Horarios inválidos');
  end;

  if exists (
    select 1 from jsonb_array_elements(v_rows) r
     where (r->>'weekday')::int not between 0 and 6 or r->>'opens_at' is null or r->>'closes_at' is null
  ) then
    perform private.fail('invalid_hours', 'Horarios inválidos');
  end if;
  if exists (select 1 from jsonb_array_elements(v_rows) r where (r->>'closes_at')::time <= (r->>'opens_at')::time) then
    perform private.fail('invalid_hours', 'Cada horario tiene que cerrar después de abrir');
  end if;
  if exists (
    select 1
      from jsonb_array_elements(v_rows) a, jsonb_array_elements(v_rows) b
     where a->>'weekday' = b->>'weekday' and a->>'i' <> b->>'i'
       and (a->>'opens_at')::time < (b->>'closes_at')::time
       and (b->>'opens_at')::time < (a->>'closes_at')::time
  ) then
    perform private.fail('invalid_hours', 'Hay horarios que se superponen en el mismo día');
  end if;

  -- RLS (security invoker): solo el owner puede borrar e insertar.
  delete from public.opening_hours where florist_id = p_florist_id;
  insert into public.opening_hours (florist_id, weekday, opens_at, closes_at)
  select p_florist_id, (r->>'weekday')::smallint, (r->>'opens_at')::time, (r->>'closes_at')::time
    from jsonb_array_elements(v_rows) r
   order by 2, 3;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.save_opening_hours(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_opening_hours(uuid, jsonb) to authenticated, service_role;
