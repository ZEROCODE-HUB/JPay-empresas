-- Monto mínimo de los links de pago (11/12/2026).
--
-- Ecart Pay rechaza los cobros chicos al pagar («The amount is less than the minimum allowed»):
-- el 11/12 tres pagos de $5 MXN en sandbox fallaron así y uno de $10 MXN del 1/12 se cobró.
-- Ecart Pay no publica la cifra exacta, así que el mínimo queda configurable por país y
-- proveedor (por defecto $10, el menor monto confirmado). Solo aplica a links en pesos y a lo
-- que hace el cliente desde el portal (igual que 1081); el checkout también lo valida para los
-- pagos parciales. Aditiva.

alter table public.configuracion_pagos
  add column if not exists monto_minimo_link numeric(14, 2) not null default 10
    check (monto_minimo_link >= 0);
comment on column public.configuracion_pagos.monto_minimo_link is
  'Monto mínimo (en pesos) de un link de pago y de cada pago parcial. 0 = sin mínimo.';

-- SECURITY DEFINER: el checkout público (anon) y el portal la consultan sin leer la tabla.
create or replace function public.monto_minimo_link()
returns numeric
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(
    (select monto_minimo_link from public.configuracion_pagos
      where pais = 'MX' and proveedor = 'ecartpay'),
    10
  );
$$;

revoke all on function public.monto_minimo_link() from public;
grant execute on function public.monto_minimo_link() to anon, authenticated, service_role;

create or replace function public.tg_links_pago_validar_minimo()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_minimo numeric;
begin
  if not (current_user in ('authenticated', 'anon') and not public.is_admin()) then
    return new;
  end if;
  -- `crear_link_pago` inserta con monto 0 y lo actualiza al sumar los productos.
  if coalesce(new.monto, 0) <= 0 or coalesce(new.moneda, 'MXN') <> 'MXN' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.monto is not distinct from old.monto then
    return new;
  end if;
  v_minimo := public.monto_minimo_link();
  if new.monto < v_minimo then
    raise exception 'El monto mínimo es $% MXN', to_char(v_minimo, 'FM999,999,990.00')
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- El nombre hace que corra después de `links_pago_proteger` (los triggers van en orden alfabético).
drop trigger if exists links_pago_validar_minimo on public.cliente_links_pago;
create trigger links_pago_validar_minimo
  before insert or update of monto, moneda on public.cliente_links_pago
  for each row execute function public.tg_links_pago_validar_minimo();
