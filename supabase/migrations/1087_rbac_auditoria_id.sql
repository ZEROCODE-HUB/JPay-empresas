-- La auditoría de roles y permisos rompía todo cambio en esas tablas (30/12/2026). Aditiva.
--
-- `fn_rbac_audit` (disparador de `roles`, `permisos` y `recursos`, heredado) sacaba el id con
-- `coalesce(new, old)->>'id'`, que no es válido sobre un registro: Postgres responde
-- «operator does not exist: roles ->> unknown» y cancela el INSERT, UPDATE o DELETE. Por eso
-- desde el backoffice no se podía crear un rol ni guardar la matriz de permisos.
-- Se toma el id del JSON que ya arma la función; lo demás queda igual.

create or replace function public.fn_rbac_audit()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_admin uuid := auth.uid();
  v_antes jsonb := null;
  v_despues jsonb := null;
begin
  if tg_op = 'UPDATE' then
    v_antes := to_jsonb(old);
    v_despues := to_jsonb(new);
  elsif tg_op = 'INSERT' then
    v_despues := to_jsonb(new);
  elsif tg_op = 'DELETE' then
    v_antes := to_jsonb(old);
  end if;

  insert into public.rbac_audit (tabla, operacion, fila_id, datos_antes, datos_despues, admin_user_id)
  values (tg_table_name, tg_op, coalesce(v_despues, v_antes)->>'id', v_antes, v_despues, v_admin);

  return coalesce(new, old);
end;
$$;
