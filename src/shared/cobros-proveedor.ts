import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requireSupabase } from "@/lib/supabase";
import { DataAccessError } from "@/lib/api/errors";

/**
 * Cobros con tarjeta, SPEI y OXXO del procesador (tabla `pagos`, proveedor `ecartpay`) y sus
 * acciones: reembolsar (Edge Function `ecartpay-reembolsos`) y volver a consultar el estado de la
 * orden (`ecartpay-checkout` → `confirmar`). El portal ve los de su comercio y el admin los de
 * cualquiera (RLS). Archivo compartido entre los dos repos.
 */

export type CobroProveedor = {
  id: string;
  creadoAt: string;
  pagadoAt: string | null;
  metodo: string | null;
  estado: string;
  monto: number;
  moneda: string;
  reembolsado: number;
  comision: number | null;
  pagador: string | null;
  /** Motivo técnico de un rechazo o error (puede traer el texto del proveedor: solo admin). */
  motivo: string | null;
  ordenId: string | null;
  /** Contracargo abierto o resuelto sobre este cobro (el más reciente). */
  contracargo: { estado: string; venceAt: string | null } | null;
};

export type FiltroCobros = { linkId?: string; limite?: number };

export type MotivoReembolso = "requested" | "duplicate" | "fraudulent";

export const MOTIVOS_REEMBOLSO: { id: MotivoReembolso; label: string }[] = [
  { id: "requested", label: "Lo pidió el cliente" },
  { id: "duplicate", label: "Pago duplicado" },
  { id: "fraudulent", label: "Posible fraude" },
];

export const METODOS_COBRO: Record<string, string> = {
  spei: "SPEI",
  oxxo: "OXXO",
  card: "Tarjeta",
};

export type TonoCobro = "success" | "warn" | "danger" | "neutral";

export const ESTADOS_COBRO: Record<string, { label: string; tone: TonoCobro }> = {
  pagado: { label: "Pagado", tone: "success" },
  pendiente: { label: "Pendiente", tone: "warn" },
  creado: { label: "Sin pagar", tone: "neutral" },
  rechazado: { label: "Rechazado", tone: "danger" },
  cancelado: { label: "Cancelado", tone: "neutral" },
  reembolsado: { label: "Reembolsado", tone: "neutral" },
  parcialmente_reembolsado: { label: "Reembolso parcial", tone: "warn" },
  error: { label: "No se pudo iniciar", tone: "danger" },
};

/** Solo los pagos con tarjeta se reembolsan (SPEI no admite y OXXO es efectivo). */
export const esReembolsable = (
  c: Pick<CobroProveedor, "estado" | "metodo" | "monto" | "reembolsado">,
) =>
  (c.estado === "pagado" || c.estado === "parcialmente_reembolsado") &&
  c.metodo !== "spei" &&
  c.metodo !== "oxxo" &&
  Math.round((c.monto - c.reembolsado) * 100) > 0;

/** Un cobro sin estado final puede haber cambiado en el procesador: se puede volver a consultar. */
export const esActualizable = (c: Pick<CobroProveedor, "estado" | "ordenId">) =>
  !!c.ordenId && (c.estado === "creado" || c.estado === "pendiente");

/** Cobros (sin los que dieron error al iniciarse, salvo en un link), los más recientes primero. */
export async function listCobrosProveedor(filtro: FiltroCobros = {}): Promise<CobroProveedor[]> {
  const sb = requireSupabase();
  let q = sb
    .from("pagos")
    .select(
      "id, created_at, pagado_at, metodo, estado, monto, moneda, monto_reembolsado, comision_proveedor, pagador_nombre, pagador_email, motivo, proveedor_orden_id",
    )
    .eq("proveedor", "ecartpay");
  q = filtro.linkId ? q.eq("link_id", filtro.linkId) : q.neq("estado", "error");
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .limit(filtro.limite ?? 50);
  if (error) throw new DataAccessError(error);
  const ids = (data ?? []).map((p) => p.id);
  const { data: cb } = ids.length
    ? await sb
        .from("contracargos_proveedor")
        .select("pago_id, estado, vence_at, updated_at")
        .in("pago_id", ids)
        .order("updated_at", { ascending: false })
    : { data: [] };
  const contracargo = new Map<string, { estado: string; venceAt: string | null }>();
  for (const c of cb ?? []) {
    if (c.pago_id && !contracargo.has(c.pago_id)) {
      contracargo.set(c.pago_id, { estado: c.estado, venceAt: c.vence_at });
    }
  }
  return (data ?? []).map((p) => ({
    id: p.id,
    creadoAt: p.created_at,
    pagadoAt: p.pagado_at,
    metodo: p.metodo,
    estado: p.estado,
    monto: Number(p.monto),
    moneda: p.moneda ?? "MXN",
    reembolsado: Number(p.monto_reembolsado ?? 0),
    comision: p.comision_proveedor != null ? Number(p.comision_proveedor) : null,
    pagador: p.pagador_nombre ?? p.pagador_email,
    motivo: p.motivo,
    ordenId: p.proveedor_orden_id,
    contracargo: contracargo.get(p.id) ?? null,
  }));
}

async function invocar<T>(funcion: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke<T>(funcion, { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const cuerpo =
      ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    throw new DataAccessError(cuerpo?.error ? new Error(cuerpo.error) : error);
  }
  return data as T;
}

export function reembolsarCobro(v: {
  pagoId: string;
  monto: number;
  motivo: MotivoReembolso;
  nota?: string;
}): Promise<{ estado_pago: string | null }> {
  return invocar("ecartpay-reembolsos", {
    pago_id: v.pagoId,
    monto: v.monto,
    motivo: v.motivo,
    nota: v.nota,
  });
}

/** Vuelve a consultar la orden en el procesador y actualiza el estado del cobro. */
export function actualizarCobro(pagoId: string): Promise<{ estado: string }> {
  return invocar("ecartpay-checkout", { accion: "confirmar", pago_id: pagoId });
}

const KEY = ["cobros-proveedor"] as const;

export function useCobrosProveedor(filtro: FiltroCobros, habilitado = true) {
  return useQuery({
    queryKey: [...KEY, filtro.linkId ?? "todos", filtro.limite ?? 50],
    queryFn: () => listCobrosProveedor(filtro),
    enabled: habilitado,
    refetchInterval: 30_000,
  });
}

export function useAccionesCobro() {
  const qc = useQueryClient();
  const refrescar = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    reembolsar: useMutation({ mutationFn: reembolsarCobro, onSettled: refrescar }),
    actualizar: useMutation({ mutationFn: actualizarCobro, onSettled: refrescar }),
  };
}
