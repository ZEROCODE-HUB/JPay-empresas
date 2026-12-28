-- Los correos de clientes se guardan siempre en minúsculas y sin espacios (28/12/2026).
--
-- Auth guarda el correo en minúsculas y casi todo el sistema (portal, backoffice, funciones)
-- busca al cliente por el correo de la sesión. Un cliente registrado como «Nombre@correo.com»
-- quedaba guardado tal cual y esas búsquedas no lo encontraban: fallaba «Finalizar» el alta y
-- el backoffice decía «No existe un cliente con ese correo» al cargarle una comisión.

create or replace function public.tg_correo_minusculas()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  new.correo := lower(btrim(new.correo));
  return new;
end;
$$;

drop trigger if exists a0_clientes_correo_minusculas on public.clientes;
create trigger a0_clientes_correo_minusculas
  before insert or update of correo on public.clientes
  for each row execute function public.tg_correo_minusculas();

drop trigger if exists a0_verificaciones_correo_minusculas on public.verificaciones_correo;
create trigger a0_verificaciones_correo_minusculas
  before insert or update of correo on public.verificaciones_correo
  for each row execute function public.tg_correo_minusculas();

update public.clientes set correo = lower(btrim(correo)) where correo <> lower(btrim(correo));
update public.verificaciones_correo
  set correo = lower(btrim(correo))
  where correo <> lower(btrim(correo));
