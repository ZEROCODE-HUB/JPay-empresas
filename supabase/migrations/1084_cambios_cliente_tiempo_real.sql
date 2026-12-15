-- Avisos en tiempo real al portal cuando el backoffice cambia la cuenta SPEI de un cliente
-- (15/12/2026). Aditiva.
--
-- Antes el portal no se enteraba de que el admin había conectado la cuenta (o habilitado
-- dólares, lotes o cobros con CLABE) hasta volver a pedir los datos, y el cliente seguía viendo
-- «Activa tu cuenta». Ahora cada cambio deja una marca en `cambios_cliente` (una fila por cliente
-- y tema, solo con la hora: sin datos de la cuenta) y el portal, suscrito por Realtime, vuelve a
-- pedir el estado. Realtime respeta RLS: cada cliente solo recibe sus marcas y las generales.
--   cliente_legajo null = afecta a todos los clientes (la conexión de la plataforma).
--
-- Además, al conectar la cuenta Cobre propia del cliente se encola el correo «Tu cuenta está
-- activa» (`cuenta_aprobada`, el mismo del alta como subcliente; sale una sola vez por cliente).

create table if not exists public.cambios_cliente (
  cliente_legajo text references public.clientes (legajo) on delete cascade,
  tema text not null check (tema in ('cuenta_spei')),
  cambiado_at timestamptz not null default now(),
  constraint cambios_cliente_key unique nulls not distinct (cliente_legajo, tema)
);
-- Sin clave primaria (el legajo puede ser null): Realtime necesita la fila completa en los updates.
alter table public.cambios_cliente replica identity full;

alter table public.cambios_cliente enable row level security;
revoke all on public.cambios_cliente from anon, authenticated;
grant select on public.cambios_cliente to authenticated;
drop policy if exists cambios_cliente_select on public.cambios_cliente;
create policy cambios_cliente_select on public.cambios_cliente for select to authenticated
  using (
    public.es_backoffice()
    or cliente_legajo is null
    or cliente_legajo = public.current_cliente_legajo()
  );

-- Marca el cambio (inserta o actualiza la hora: Realtime avisa en los dos casos).
create or replace function public._cambio_cliente(p_legajo text, p_tema text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into public.cambios_cliente (cliente_legajo, tema)
  values (p_legajo, p_tema)
  on conflict on constraint cambios_cliente_key do update set cambiado_at = now();
end;
$$;
revoke all on function public._cambio_cliente(text, text) from public, anon, authenticated;

-- Dueño de una instancia Cobre propia (null si no existe).
create or replace function public._legajo_de_instancia(p_instancia text)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select i.cliente_legajo from public.cobre_instancias i where i.id::text = p_instancia;
$$;
revoke all on function public._legajo_de_instancia(text) from public, anon, authenticated;

-- Cuentas: la del cliente (alta, cierre, CLABE, conectividad) y los Balances en dólares de su
-- instancia propia o, sin instancia, de la plataforma (afectan a todos).
create or replace function public._cambio_cobre_cuenta()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  f public.cobre_cuentas;
begin
  if tg_op = 'DELETE' then f := old; else f := new; end if;
  perform public._cambio_cliente(
    coalesce(f.cliente_legajo, public._legajo_de_instancia(f.instancia_id::text)), 'cuenta_spei');
  if tg_op <> 'DELETE' and f.tipo = 'cliente'
     and public._aviso_entro(tg_op, case when tg_op = 'UPDATE' then old.estado end, f.estado, array['activa']) then
    perform public._aviso_correo(f.cliente_legajo, 'cuenta_aprobada', f.cliente_legajo, '{}'::jsonb);
  end if;
  return null;
end;
$$;
drop trigger if exists cambio_cliente on public.cobre_cuentas;
create trigger cambio_cliente
  after insert or delete or update of estado, tipo, cliente_legajo, clabe, conectividad, subcuenta_id, instancia_id
  on public.cobre_cuentas
  for each row execute function public._cambio_cobre_cuenta();

-- Alta como subcliente (enviando, processing, approved, rechazada…).
create or replace function public._cambio_cobre_subcliente()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform public._cambio_cliente(new.cliente_legajo, 'cuenta_spei');
  return null;
end;
$$;
drop trigger if exists cambio_cliente on public.cobre_subclientes;
create trigger cambio_cliente after insert or update of estado on public.cobre_subclientes
  for each row execute function public._cambio_cobre_subcliente();

-- Instancia propia conectada o desconectada.
create or replace function public._cambio_cobre_instancia()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform public._cambio_cliente(new.cliente_legajo, 'cuenta_spei');
  return null;
end;
$$;
drop trigger if exists cambio_cliente on public.cobre_instancias;
create trigger cambio_cliente after insert or update of estado on public.cobre_instancias
  for each row execute function public._cambio_cobre_instancia();

-- Funciones habilitadas (dólares, lotes, cobros con CLABE): de la plataforma (todos) o de la
-- instancia propia de un cliente. Solo si cambian, no en cada revisión diaria.
create or replace function public._cambio_cobre_permisos()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform public._cambio_cliente(
    case when new.conexion = 'matriz' then null else public._legajo_de_instancia(new.conexion) end,
    'cuenta_spei');
  return null;
end;
$$;
drop trigger if exists cambio_cliente on public.cobre_permisos;
create trigger cambio_cliente after insert on public.cobre_permisos
  for each row execute function public._cambio_cobre_permisos();
drop trigger if exists cambio_cliente_update on public.cobre_permisos;
create trigger cambio_cliente_update after update of permisos on public.cobre_permisos
  for each row when (old.permisos is distinct from new.permisos)
  execute function public._cambio_cobre_permisos();

do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public'
                    and tablename = 'cambios_cliente') then
    alter publication supabase_realtime add table public.cambios_cliente;
  end if;
end $$;
