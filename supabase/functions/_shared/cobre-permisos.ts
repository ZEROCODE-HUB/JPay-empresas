// Revisa qué funciones tiene habilitadas una cuenta Cobre (tabla `cobre_permisos`, migración 1079).
// Cada prueba manda un pedido que no crea nada (ids inexistentes o datos inválidos a propósito):
// Cobre revisa el permiso antes de validar, así que G005 = no habilitado y cualquier otro error =
// habilitado. La verificación de titular no se prueba así (con datos inválidos Cobre falla antes
// de revisar el permiso): se aprende de su uso real (cada destinatario nuevo se verifica).
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { CobreError, type PermisoCobre } from "./cobre.ts";
import type { ConexionCobre } from "./cobre-servidor.ts";

export type PermisosCobre = Partial<Record<PermisoCobre, boolean>>;

const clave = () => `PERMISO${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`;

/** true = habilitado; false = G005; undefined = no se pudo saber (sin respuesta). */
async function probar(f: () => Promise<unknown>): Promise<boolean | undefined> {
  try {
    await f();
    return true;
  } catch (e) {
    if (!(e instanceof CobreError)) return undefined;
    if (e.codigo === "G005") return false;
    return e.status >= 500 && !e.codigo ? undefined : true;
  }
}

export async function revisarPermisosCobre(
  sb: SupabaseClient,
  conexion: ConexionCobre,
): Promise<PermisosCobre> {
  const c = conexion.cliente;
  let permisos: PermisosCobre;
  if (conexion.modo === "simulado") {
    permisos = { dolares: true, lotes: true, r2p: true, subclientes: true };
  } else {
    const [cotizacion, global, fedwire, lotes, r2p, subclientes] = await Promise.all([
      probar(() =>
        c.post("/fx_quotes", {
          currency_pair: "mxn/usd",
          source_amount: 10000,
          type: "static_quote",
        }),
      ),
      probar(() =>
        c.post("/accounts", {
          provider_id: "pr_global_cobre",
          action: "create",
          subclient_id: "sub_noexiste0",
        }),
      ),
      probar(() => c.post("/counterparties", { geo: "usa", type: "fedwire" })),
      probar(() =>
        c.post(
          "/bulk_money_movements",
          { source_id: "acc_noexiste0", external_id: clave(), money_movements: [] },
          clave(),
        ),
      ),
      probar(() =>
        c.post("/counterparties", {
          geo: "mex",
          type: "r2p_spei",
          alias: "permiso",
          metadata: {
            counterparty_fullname: "permiso",
            counterparty_id_type: "zzz",
            counterparty_id_number: "0",
          },
        }),
      ),
      probar(() => c.post("/subclients", {}, undefined, { "Idempotency-Key": clave() })),
    ]);
    const usd = [cotizacion, global, fedwire];
    permisos = {
      ...(usd.includes(false)
        ? { dolares: false }
        : usd.every((v) => v === true)
          ? { dolares: true }
          : {}),
      ...(lotes !== undefined ? { lotes } : {}),
      ...(r2p !== undefined ? { r2p } : {}),
      ...(subclientes !== undefined ? { subclientes } : {}),
    };
  }
  const { data, error } = await sb.rpc("cobre_permisos_fijar", {
    p_modo: conexion.modo,
    p_conexion: conexion.instanciaId ?? "matriz",
    p_permisos: permisos,
    p_revisado: true,
  });
  if (error) throw new Error(error.message);
  return (data ?? permisos) as PermisosCobre;
}

/** Permisos guardados de una conexión ({} = sin revisar: se asume que tiene todo). */
export async function permisosGuardados(
  sb: SupabaseClient,
  conexion: Pick<ConexionCobre, "modo" | "instanciaId">,
): Promise<{ permisos: PermisosCobre; revisadoAt: string | null }> {
  const { data } = await sb
    .from("cobre_permisos")
    .select("permisos, revisado_at")
    .eq("modo", conexion.modo)
    .eq("conexion", conexion.instanciaId ?? "matriz")
    .maybeSingle();
  return {
    permisos: (data?.permisos ?? {}) as PermisosCobre,
    revisadoAt: (data?.revisado_at as string | null) ?? null,
  };
}
