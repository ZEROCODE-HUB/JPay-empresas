-- Cada usuario del backoffice lee los permisos de su propio rol (30/12/2026). Aditiva.
--
-- `recursos` y `permisos` solo los podía leer `is_admin()` (rol llamado literalmente «admin»).
-- El guard del admin arma la matriz del rol activo leyendo esas dos tablas, así que cualquier
-- otro rol (p. ej. `administrador_maestro`) las veía vacías y quedaba «sin permiso» en todas las
-- secciones, aunque su rol tuviera permisos cargados.
--
-- Ahora:
--   · `recursos` (catálogo de códigos de sección, sin datos de clientes) lo lee todo usuario
--     activo del backoffice (`es_backoffice()`); un cliente del portal sigue sin verlo.
--   · `permisos`: un usuario activo del backoffice lee solo las filas de SU rol; las de otros
--     roles siguen siendo solo del Admin.
--   · Crear, modificar y borrar sigue siendo solo del Admin (`recursos_modify`, `permisos_modify`).
-- No reabre nada de 1066/1070/1083: el alta de administradores sigue cerrada (solo `crear-admin`)
-- y un usuario desactivado no lee nada.

-- Rol del usuario del backoffice en sesión (null si no es backoffice o está desactivado).
create or replace function public.current_admin_rol_id()
returns uuid
language sql
stable
security definer
set search_path to ''
as $$
  select au.rol_id from public.admin_users au where au.id = auth.uid() and au.activo limit 1;
$$;

comment on function public.current_admin_rol_id() is
  'rol_id del admin_users activo en sesión. Null si no es backoffice o está desactivado (1086).';

revoke execute on function public.current_admin_rol_id() from public, anon;
grant execute on function public.current_admin_rol_id() to authenticated, service_role;

drop policy if exists recursos_select on public.recursos;
create policy recursos_select on public.recursos
  for select to authenticated
  using (public.es_backoffice());

drop policy if exists permisos_select on public.permisos;
create policy permisos_select on public.permisos
  for select to authenticated
  using (public.is_admin() or rol_id = (select public.current_admin_rol_id()));

-- Un anónimo no tiene nada que hacer en la matriz de roles (defensa en profundidad, como 1066).
revoke all on public.recursos from anon;
revoke all on public.permisos from anon;
revoke all on public.roles from anon;
