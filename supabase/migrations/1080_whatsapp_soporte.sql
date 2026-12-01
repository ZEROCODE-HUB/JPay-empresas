-- WhatsApp de atención (01/12/2026). Aditiva.
--
-- El admin configura un número de WhatsApp. En los formularios de «Solicitar activación» /
-- «Contactar a soporte» el cliente, además de dejar la solicitud, puede mandarla por WhatsApp a
-- ese número (y lo ve escrito para escribir cuando quiera).

insert into public.parametros_globales (clave, valor, descripcion)
values ('whatsapp_soporte', '',
        'Número de WhatsApp de atención a clientes (solo dígitos, con lada de país; p. ej. 5215512345678). Vacío: no se muestra.')
on conflict (clave) do nothing;

-- Lo lee cualquier usuario con sesión (portal y admin).
create or replace function public.whatsapp_soporte()
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select nullif(trim(valor), '') from public.parametros_globales where clave = 'whatsapp_soporte';
$$;
revoke all on function public.whatsapp_soporte() from public, anon;
grant execute on function public.whatsapp_soporte() to authenticated;

-- Solo backoffice. Guarda solo dígitos; 10 dígitos se toman como número de México (+52).
create or replace function public.whatsapp_soporte_fijar(p_numero text)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v text := regexp_replace(coalesce(p_numero, ''), '\D', '', 'g');
begin
  if not public.es_backoffice() then
    raise exception 'Solo para administradores' using errcode = '42501';
  end if;
  if length(v) = 10 then
    v := '52' || v;
  end if;
  if v <> '' and (length(v) < 11 or length(v) > 15) then
    raise exception 'Escribe un número de 10 dígitos o con lada de país' using errcode = '22023';
  end if;
  insert into public.parametros_globales (clave, valor, descripcion, updated_at)
  values ('whatsapp_soporte', v, 'Número de WhatsApp de atención a clientes', now())
  on conflict (clave) do update set valor = excluded.valor, updated_at = now();
  return nullif(v, '');
end;
$$;
revoke all on function public.whatsapp_soporte_fijar(text) from public, anon;
grant execute on function public.whatsapp_soporte_fijar(text) to authenticated;
