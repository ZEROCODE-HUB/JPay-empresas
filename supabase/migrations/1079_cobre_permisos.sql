-- Permisos (features) habilitados en cada cuenta Cobre (30/11/2026). Aditiva.
--
-- Cobre responde G005 («feature not active for this client») cuando la cuenta no tiene habilitada
-- una función. Se guarda qué tiene cada conexión (la matriz de JPay o la instancia propia de un
-- comercio) para que el portal muestre lo que falta con el botón «Solicitar activación».
--   permisos: { verificacion, dolares, lotes, r2p, subclientes } → true / false (sin la clave = sin revisar)
-- Lo llenan `revisarPermisosCobre` (al conectar, con «Revisar permisos» y una vez al día) y cada
-- respuesta G005 de Cobre (marca false al momento).

create table if not exists public.cobre_permisos (
  modo text not null check (modo in ('simulado', 'prueba', 'produccion')),
  -- 'matriz' o el id de la instancia propia del comercio.
  conexion text not null,
  permisos jsonb not null default '{}'::jsonb,
  revisado_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (modo, conexion)
);
alter table public.cobre_permisos enable row level security;
revoke all on public.cobre_permisos from anon, authenticated;
grant select on public.cobre_permisos to authenticated;
drop policy if exists cobre_permisos_select on public.cobre_permisos;
create policy cobre_permisos_select on public.cobre_permisos for select to authenticated
  using (public.es_backoffice());

-- Fija uno o varios permisos de una conexión (merge). `p_revisado` = vino de una revisión completa.
create or replace function public.cobre_permisos_fijar(
  p_modo text, p_conexion text, p_permisos jsonb, p_revisado boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v jsonb;
begin
  insert into public.cobre_permisos (modo, conexion, permisos, revisado_at)
  values (p_modo, p_conexion, coalesce(p_permisos, '{}'::jsonb), case when p_revisado then now() end)
  on conflict (modo, conexion) do update
    set permisos = public.cobre_permisos.permisos || excluded.permisos,
        revisado_at = case when p_revisado then now() else public.cobre_permisos.revisado_at end,
        updated_at = now()
  returning permisos into v;
  return v;
end;
$$;
revoke all on function public.cobre_permisos_fijar(text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.cobre_permisos_fijar(text, text, jsonb, boolean) to service_role;

-- Solicitudes de activación de las funciones nuevas.
alter table public.solicitudes_contacto drop constraint if exists solicitudes_contacto_servicio_check;
alter table public.solicitudes_contacto add constraint solicitudes_contacto_servicio_check
  check (servicio = any (array['domiciliacion', 'cobros_tarjeta', 'cuenta_spei', 'soporte',
                               'dolares', 'lotes_spei', 'cobros_spei']));

CREATE OR REPLACE FUNCTION public.solicitar_contacto(p_servicio text, p_nombre text, p_telefono text, p_correo text, p_mensaje text DEFAULT NULL::text, p_comercio_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_legajo text := public.current_cliente_legajo();
  v_id uuid;
begin
  if v_legajo is null then
    raise exception 'Cliente no encontrado' using errcode = '42501';
  end if;
  if p_servicio is null
     or p_servicio not in ('domiciliacion', 'cobros_tarjeta', 'cuenta_spei', 'soporte',
                         'dolares', 'lotes_spei', 'cobros_spei') then
    raise exception 'Servicio invÃ¡lido';
  end if;
  if p_comercio_id is not null and not exists (
    select 1 from public.comercios c where c.id = p_comercio_id and c.legajo = v_legajo
  ) then
    raise exception 'El comercio no pertenece a tu cuenta' using errcode = '42501';
  end if;

  -- Si ya tiene una abierta (nueva) del mismo servicio y comercio, se actualiza en vez de duplicar.
  select id into v_id from public.solicitudes_contacto
   where cliente_legajo = v_legajo and servicio = p_servicio and estado = 'nueva'
     and comercio_id is not distinct from p_comercio_id
   order by created_at desc limit 1
   for update;
  if v_id is not null then
    update public.solicitudes_contacto
       set nombre = btrim(p_nombre), telefono = btrim(p_telefono), correo = lower(btrim(p_correo)),
           mensaje = nullif(btrim(coalesce(p_mensaje, '')), ''), updated_at = now()
     where id = v_id;
    return v_id;
  end if;
  insert into public.solicitudes_contacto
    (cliente_legajo, servicio, comercio_id, nombre, telefono, correo, mensaje)
  values (v_legajo, p_servicio, p_comercio_id, btrim(p_nombre), btrim(p_telefono),
          lower(btrim(p_correo)), nullif(btrim(coalesce(p_mensaje, '')), ''))
  returning id into v_id;
  return v_id;
end;
$function$;
