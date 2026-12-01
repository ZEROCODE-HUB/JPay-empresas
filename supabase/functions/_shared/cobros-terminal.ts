// Cobros hechos en una terminal física de Ecart Pay (punto de venta). Nacen en Ecart Pay, no en
// JPay, y no llega aviso: la tarea `ecartpay-pendientes` los trae de GET /api/transactions
// (`source: "pos"`) y los deja en `pagos` como cobro con tarjeta, con su caja.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { clienteDeConexion, type ConexionActiva } from "./conexiones.ts";

type Tx = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v ? v : null);
const n = (
  v: unknown,
) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? NaN));

/** Fila de `pagos` para una transacción de terminal (o null si no es un cobro de terminal pagado). */
export function pagoDeTerminal(t: Tx) {
  if (t.source !== "pos" || t.type !== "payment" || t.status !== "paid") {
    return null;
  }
  const id = s(t.id);
  const orden = s(t.order_id);
  const total = n(t.total ?? t.amount);
  if (!id || !orden || !(total > 0)) return null;
  const neto = n(t.net);
  const cargo = Array.isArray(t.charges) ? ((t.charges[0] ?? {}) as Tx) : {};
  const metodo = (cargo.method ?? {}) as Tx;
  const pos = (t.pos_information ?? {}) as Tx;
  const tarjeta = [
    s(metodo.brand),
    s(metodo.last4) ? `•••• ${metodo.last4}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    orden,
    caja_externa: s(t.pos_sales_registers_id),
    fila: {
      proveedor: "ecartpay",
      proveedor_orden_id: orden,
      proveedor_transaccion_id: id,
      proveedor_pago_id: s(cargo.id),
      idempotency_key: `pos:${id}`,
      metodo: "card",
      monto: total,
      moneda: s(t.currency) ?? "MXN",
      estado: "pagado",
      estado_proveedor: "paid",
      neto_proveedor: Number.isFinite(neto) ? neto : null,
      comision_proveedor: Number.isFinite(neto)
        ? Math.round((total - neto) * 100) / 100
        : null,
      pagador_nombre: tarjeta || null,
      referencia: s(t.reference),
      pagado_at: s(t.created_at) ?? new Date().toISOString(),
      created_at: s(t.created_at) ?? new Date().toISOString(),
      respuesta: {
        origen: "terminal",
        terminal: s(pos.serial_number),
        modelo: s(pos.terminal_model),
        sucursal: s(pos.pos_branches_name),
        transaccion: s(t.transaction_id),
      },
    },
  };
}

/** Trae los cobros de terminal recientes de una conexión. Devuelve cuántos se registraron. */
export async function importarCobrosTerminal(
  sb: SupabaseClient,
  c: ConexionActiva & { clienteLegajo: string | null },
): Promise<number> {
  const ecart = await clienteDeConexion(sb, c);
  // Según la autorización, el listado viene en `data` o en `docs`.
  const r = await ecart.get<{ data?: unknown; docs?: unknown }>("/api/transactions", {
    type: "payment",
    page: 1,
    limit: 100,
  });
  const lista = (Array.isArray(r?.data) ? r.data : Array.isArray(r?.docs) ? r.docs : []) as Tx[];
  const nuevos = lista.map(pagoDeTerminal).filter((p) => p !== null);
  if (!nuevos.length) return 0;

  const { data: ya } = await sb
    .from("pagos")
    .select("proveedor_orden_id")
    .eq("proveedor", "ecartpay")
    .in("proveedor_orden_id", nuevos.map((p) => p.orden));
  const existentes = new Set((ya ?? []).map((p) => p.proveedor_orden_id));
  const faltan = nuevos.filter((p) => !existentes.has(p.orden));
  if (!faltan.length) return 0;

  const externas = [
    ...new Set(faltan.map((p) => p.caja_externa).filter(Boolean)),
  ] as string[];
  const { data: cajas } = externas.length
    ? await sb.from("cajas").select("id, id_externo").in("id_externo", externas)
    : { data: [] };
  const cajaPorExterna = new Map(
    (cajas ?? []).map((k) => [k.id_externo, k.id]),
  );

  const { error } = await sb.from("pagos").upsert(
    faltan.map((p) => ({
      ...p.fila,
      conexion_id: c.id,
      comercio_id: c.comercioId,
      cliente_legajo: c.clienteLegajo,
      entorno: c.entorno,
      caja_id: p.caja_externa
        ? (cajaPorExterna.get(p.caja_externa) ?? null)
        : null,
    })),
    { onConflict: "proveedor,proveedor_orden_id", ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
  return faltan.length;
}

/** Todas las conexiones de Ecart Pay activas, con el legajo del cliente dueño del comercio. */
export async function conexionesEcartPayActivas(sb: SupabaseClient) {
  const { data, error } = await sb
    .from("comercio_proveedores")
    .select("id, comercio_id, entorno, public_id, comercios(legajo)")
    .eq("proveedor", "ecartpay")
    .eq("estado", "conectado")
    .not("public_id", "is", null);
  if (error) throw new Error(error.message);
  return (data ?? []).map((d) => ({
    id: d.id as string,
    comercioId: d.comercio_id as string,
    entorno: d.entorno as ConexionActiva["entorno"],
    publicId: d.public_id as string,
    clienteLegajo:
      ((d.comercios as unknown as { legajo?: string } | null)?.legajo as
        | string
        | undefined) ??
        null,
  }));
}
