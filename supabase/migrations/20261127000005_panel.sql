-- =============================================================================
-- Floria · Fase 2: funciones del panel (stock del día y ramos con receta)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Stock de hoy de una flor: sumar/restar (+/-), fijar la cantidad o el precio.
--
-- Trabaja sobre la fila bloqueada (FOR UPDATE), así no pisa una reserva que entró
-- al mismo tiempo. "Cargadas" se mueve igual que "disponibles", entonces
-- reservadas = cargadas - disponibles no cambia al ajustar.
-- Si la flor todavía no tiene fila hoy, la crea con el precio base.
-- -----------------------------------------------------------------------------
create or replace function public.update_today_stock(
  p_flower_id uuid,
  p_delta     integer default null,
  p_available integer default null,
  p_price     integer default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_flower public.flowers;
  v_today  date;
  v_row    public.daily_stock;
  v_new    integer;
  v_change integer;
begin
  select * into v_flower from public.flowers where id = p_flower_id;
  if not found or not private.is_member(v_flower.florist_id) then
    perform private.fail('flor_no_encontrada', 'Flor no encontrada');
  end if;
  if p_available is not null and p_available < 0 then
    perform private.fail('cantidad_invalida', 'La cantidad no puede ser negativa');
  end if;
  if p_price is not null and p_price < 0 then
    perform private.fail('precio_invalido', 'El precio no puede ser negativo');
  end if;

  v_today := public.florist_today(v_flower.florist_id);

  insert into public.daily_stock (florist_id, flower_id, date, qty_loaded, qty_available, price)
  values (v_flower.florist_id, p_flower_id, v_today, 0, 0, v_flower.base_price)
  on conflict (flower_id, date) do nothing;

  select * into v_row
  from public.daily_stock
  where flower_id = p_flower_id and date = v_today
  for update;

  v_new := coalesce(p_available, v_row.qty_available + coalesce(p_delta, 0));
  if v_new < 0 then
    perform private.fail(
      'stock_insuficiente',
      format('No se puede bajar más: quedan %s disponibles', v_row.qty_available)
    );
  end if;
  v_change := v_new - v_row.qty_available;

  update public.daily_stock
  set qty_available = v_new,
      qty_loaded    = qty_loaded + v_change,
      price         = coalesce(p_price, price)
  where id = v_row.id
  returning * into v_row;

  if v_change <> 0 then
    insert into public.stock_movements (florist_id, flower_id, daily_stock_id, delta, reason, created_by)
    values (
      v_flower.florist_id, p_flower_id, v_row.id, v_change,
      (case when v_change > 0 then 'load' else 'adjust' end)::public.stock_reason,
      auth.uid()
    );
  end if;

  update public.florists set last_activity_at = now() where id = v_flower.florist_id;

  return jsonb_build_object(
    'flower_id',     p_flower_id,
    'qty_loaded',    v_row.qty_loaded,
    'qty_available', v_row.qty_available,
    'price',         v_row.price
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Alta/edición de un ramo con su receta, en una sola transacción.
-- security invoker: las políticas RLS deciden quién puede; las FKs compuestas
-- impiden usar flores de otra florería.
--   p_bouquet: { name, description, photo_url, price, enabled_today, track_stock, active, sort }
--   p_recipe:  [ { flower_id, qty } ]
-- -----------------------------------------------------------------------------
create or replace function public.save_bouquet(
  p_florist_id uuid,
  p_bouquet    jsonb,
  p_recipe     jsonb,
  p_id         uuid default null   -- null = ramo nuevo
)
returns uuid
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if jsonb_typeof(p_recipe) is distinct from 'array' or jsonb_array_length(p_recipe) = 0 then
    perform private.fail('receta_vacia', 'El ramo necesita al menos una flor');
  end if;

  if v_id is null then
    insert into public.bouquets (florist_id, name, description, photo_url, price,
                                 enabled_today, track_stock, active, sort)
    values (
      p_florist_id,
      p_bouquet->>'name',
      nullif(p_bouquet->>'description', ''),
      nullif(p_bouquet->>'photo_url', ''),
      (p_bouquet->>'price')::integer,
      coalesce((p_bouquet->>'enabled_today')::boolean, true),
      coalesce((p_bouquet->>'track_stock')::boolean, true),
      coalesce((p_bouquet->>'active')::boolean, true),
      coalesce((p_bouquet->>'sort')::integer, 0)
    )
    returning id into v_id;
  else
    update public.bouquets
    set name          = p_bouquet->>'name',
        description   = nullif(p_bouquet->>'description', ''),
        photo_url     = nullif(p_bouquet->>'photo_url', ''),
        price         = (p_bouquet->>'price')::integer,
        enabled_today = coalesce((p_bouquet->>'enabled_today')::boolean, enabled_today),
        track_stock   = coalesce((p_bouquet->>'track_stock')::boolean, track_stock),
        active        = coalesce((p_bouquet->>'active')::boolean, active),
        sort          = coalesce((p_bouquet->>'sort')::integer, sort)
    where id = v_id and florist_id = p_florist_id;
    if not found then
      perform private.fail('ramo_no_encontrado', 'Ramo no encontrado');
    end if;
    delete from public.bouquet_recipe_items where bouquet_id = v_id;
  end if;

  insert into public.bouquet_recipe_items (bouquet_id, flower_id, florist_id, qty)
  select v_id, (r->>'flower_id')::uuid, p_florist_id, sum((r->>'qty')::integer)
  from jsonb_array_elements(p_recipe) r
  group by (r->>'flower_id')::uuid;

  return v_id;
end;
$$;

revoke execute on function
  public.update_today_stock(uuid, integer, integer, integer),
  public.save_bouquet(uuid, jsonb, jsonb, uuid)
from public, anon, authenticated;

grant execute on function
  public.update_today_stock(uuid, integer, integer, integer),
  public.save_bouquet(uuid, jsonb, jsonb, uuid)
to authenticated, service_role;
