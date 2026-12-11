-- Links de pago solo con Ecart Pay (11/12/2026).
--
-- Antes un comercio sin ningún medio de cobro podía crear links y quien pagaba veía «Pago no
-- disponible». Ahora el portal solo crea links (por `crear_link_pago` o insertando directo en
-- la tabla) para un comercio con su conexión de Ecart Pay vigente: conectada, con public_id y
-- con la clave guardada en Vault. Los links que generan los cobros masivos (`iniciar_lote`,
-- SECURITY DEFINER) y los que crea el backoffice no pasan por este control. Aditiva.

-- SECURITY INVOKER: el cliente solo ve las conexiones de sus comercios (RLS), así que no puede
-- usarla para consultar comercios ajenos.
create or replace function public.comercio_con_ecartpay(p_comercio_id uuid)
returns boolean
language sql
stable
set search_path to ''
as $$
  select exists (
    select 1
      from public.comercio_proveedores cp
     where cp.comercio_id = p_comercio_id
       and cp.proveedor = 'ecartpay'
       and cp.estado = 'conectado'
       and cp.public_id is not null
       and cp.secreto_ref is not null
  );
$$;

revoke all on function public.comercio_con_ecartpay(uuid) from public, anon;
grant execute on function public.comercio_con_ecartpay(uuid) to authenticated;

create or replace function public.tg_links_pago_proteger()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_cliente boolean := current_user in ('authenticated', 'anon') and not public.is_admin();
  v_origen text;
begin
  if tg_op = 'INSERT' then
    if v_cliente or new.codigo is null then
      new.codigo := public.nuevo_codigo_link();
      v_origen := substring(coalesce(new.url, '') from '^https?://[^/?#]+');
      new.url := coalesce(v_origen, '') || '/p/' || new.codigo;
    end if;
    if v_cliente then
      new.pagos := 0;
      new.vistas := 0;
      -- El comercio tiene que ser del mismo cliente (la RLS de `comercios` solo muestra los suyos).
      if new.comercio_id is not null
         and not exists (select 1 from public.comercios c where c.id = new.comercio_id) then
        raise exception 'Comercio inválido' using errcode = '42501';
      end if;
      if new.comercio_id is null or not public.comercio_con_ecartpay(new.comercio_id) then
        raise exception 'Para crear links de pago primero activa los cobros con tarjeta en Conexiones.'
          using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  if v_cliente then
    new.codigo := old.codigo;
    new.url := old.url;
    new.cliente_legajo := old.cliente_legajo;
    new.comercio_id := old.comercio_id;
    new.pagos := old.pagos;
    new.vistas := old.vistas;
    new.created_at := old.created_at;
    -- Un link con pagos no cambia de monto ni de moneda.
    if coalesce(old.pagos, 0) > 0 then
      new.monto := old.monto;
      new.moneda := old.moneda;
    end if;
  end if;
  return new;
end;
$$;

-- Igual que en 1069, más el control de Ecart Pay antes de insertar (mensaje claro sin depender
-- del trigger).
create or replace function public.crear_link_pago(p_link jsonb, p_productos jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_legajo text := public.legajo_de_sesion();
  v_comercio public.comercios;
  v_link public.cliente_links_pago;
  v_monto numeric := 0;
  v_item jsonb;
  v_prod public.productos;
  v_cant int;
begin
  if v_legajo is null then
    raise exception 'Sesión no disponible' using errcode = '42501';
  end if;
  if jsonb_typeof(p_productos) is distinct from 'array' or jsonb_array_length(p_productos) = 0 then
    raise exception 'Selecciona al menos un producto' using errcode = '22023';
  end if;
  select * into v_comercio from public.comercios where id = (p_link->>'comercio_id')::uuid;
  if v_comercio.id is null then
    raise exception 'Comercio inválido' using errcode = '42501';
  end if;
  if not public.comercio_con_ecartpay(v_comercio.id) then
    raise exception 'Para crear links de pago primero activa los cobros con tarjeta en Conexiones.'
      using errcode = '42501';
  end if;

  insert into public.cliente_links_pago (
    cliente_legajo, comercio_id, comercio_nombre, url, monto, estado, referencia, notas,
    expira_en, pagos_parciales, metodos_pago, moneda
  ) values (
    v_legajo, v_comercio.id, coalesce(v_comercio.nombre_comercio, ''), p_link->>'url_base', 0,
    coalesce(nullif(p_link->>'estado', ''), 'Activo'), nullif(p_link->>'referencia', ''),
    nullif(p_link->>'notas', ''), nullif(p_link->>'expira_en', '')::timestamptz,
    coalesce((p_link->>'pagos_parciales')::boolean, false), p_link->'metodos_pago',
    coalesce(nullif(p_link->>'moneda', ''), 'MXN')
  ) returning * into v_link;

  for v_item in select * from jsonb_array_elements(p_productos) loop
    select * into v_prod from public.productos
     where id = (v_item->>'producto_id')::uuid and cliente_legajo = v_legajo;
    if v_prod.id is null then
      raise exception 'Producto inexistente' using errcode = '22023';
    end if;
    v_cant := coalesce((v_item->>'cantidad')::int, 1);
    if v_cant < 1 or v_cant > 10000 then
      raise exception 'Cantidad inválida' using errcode = '22023';
    end if;
    insert into public.cliente_links_pago_detalle (link_id, producto_id, producto_nombre, cantidad, precio_unitario)
    values (v_link.id, v_prod.id, v_prod.nombre, v_cant, v_prod.precio);
    v_monto := v_monto + coalesce(v_prod.precio, 0) * v_cant;
  end loop;

  if v_monto <= 0 then
    raise exception 'El monto del link debe ser mayor a cero' using errcode = '22023';
  end if;
  update public.cliente_links_pago set monto = v_monto where id = v_link.id;

  return jsonb_build_object('id', v_link.id, 'url', v_link.url, 'codigo', v_link.codigo, 'monto', v_monto);
end;
$$;

revoke all on function public.crear_link_pago(jsonb, jsonb) from public, anon;
grant execute on function public.crear_link_pago(jsonb, jsonb) to authenticated;
