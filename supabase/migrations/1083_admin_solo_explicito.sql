-- Solo son backoffice los administradores dados de alta a propósito (14/12/2026).
--
-- El trigger `on_auth_admin_user_created` (auth.users) metía en `admin_users`, con rol Reader y
-- activo, a todo usuario de Auth creado sin `admin_via_edge` en su metadata. Como el registro
-- público de Supabase Auth estaba abierto, cualquiera con la anon key (pública) podía registrarse y
-- quedar como backoffice (`es_backoffice()`), con acceso a datos de clientes.
--
-- Nadie depende del trigger: el portal registra con `registrar-cliente` y el admin con
-- `crear-admin`, los dos por la API de servicio, y `crear-admin` inserta su propia fila en
-- `admin_users`. Se quita el trigger y la función queda sin efecto (no se borra por si algo viejo
-- la referencia). Además se cerró el registro público en Supabase Auth (disable_signup).

drop trigger if exists on_auth_admin_user_created on auth.users;

create or replace function public.handle_new_admin_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  -- Desactivada (1083): los administradores solo se crean con la función `crear-admin`.
  return new;
end;
$$;

comment on function public.handle_new_admin_user() is
  'Sin efecto desde 1083: los administradores solo se crean con crear-admin.';

revoke execute on function public.handle_new_admin_user() from public, anon, authenticated;
