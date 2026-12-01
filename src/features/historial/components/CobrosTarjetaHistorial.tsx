import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Card, Stat } from "@/components/portal-shell";
import { requireSupabase } from "@/lib/supabase";
import { DataAccessError } from "@/lib/api/errors";
import { formatDateTime, formatMoney } from "@/shared/format";
import { ErrorCarga } from "@/shared/ui/estado-carga";

/**
 * Cobros con tarjeta, OXXO y terminal (Ecart Pay). Es otro dinero que el de la cuenta SPEI: queda
 * en la cuenta de cobros con tarjeta del comercio y se saca con «Retiros a tu banco», por eso se
 * muestra aparte y con sus propios totales (no se suma al saldo).
 */

type Periodo = "mes" | "mes_pasado" | "90";
const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "mes", label: "Este mes" },
  { id: "mes_pasado", label: "Mes pasado" },
  { id: "90", label: "Últimos 90 días" },
];

function rango(p: Periodo): { desde: string; hasta: string | null } {
  const hoy = new Date();
  if (p === "90")
    return { desde: new Date(Date.now() - 90 * 86_400_000).toISOString(), hasta: null };
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  if (p === "mes") return { desde: inicioMes.toISOString(), hasta: null };
  return {
    desde: new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1).toISOString(),
    hasta: inicioMes.toISOString(),
  };
}

const METODO: Record<string, string> = {
  card: "Tarjeta",
  tarjeta: "Tarjeta",
  oxxo: "Efectivo OXXO",
  paycash: "Efectivo",
  spei: "SPEI",
};

const ESTADO: Record<string, { texto: string; tono: "success" | "warn" | "neutral" }> = {
  pagado: { texto: "Cobrado", tono: "success" },
  reembolsado: { texto: "Reembolsado", tono: "neutral" },
  parcialmente_reembolsado: { texto: "Reembolso parcial", tono: "warn" },
};

type Fila = {
  id: string;
  fecha: string;
  origen: string;
  detalle: string | null;
  medio: string;
  monto: number;
  reembolsado: number;
  comision: number | null;
  estado: string;
};

async function listar(p: Periodo): Promise<Fila[]> {
  const { desde, hasta } = rango(p);
  let q = requireSupabase()
    .from("pagos")
    .select(
      "id, created_at, pagado_at, metodo, estado, monto, monto_reembolsado, comision_proveedor, pagador_nombre, pagador_email, idempotency_key, link_id, link_pago_id, cajas(nombre, sucursales(nombre))",
    )
    .eq("proveedor", "ecartpay")
    .in("estado", Object.keys(ESTADO))
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (hasta) q = q.lt("created_at", hasta);
  const { data, error } = await q;
  if (error) throw new DataAccessError(error);
  return (data ?? []).map((p) => {
    const terminal = p.idempotency_key.startsWith("pos:");
    const caja = p.cajas as { nombre: string; sucursales: { nombre: string } | null } | null;
    return {
      id: p.id,
      fecha: p.pagado_at ?? p.created_at,
      origen: terminal
        ? "Terminal"
        : p.link_id || p.link_pago_id
          ? "Link de pago"
          : "Cobro en línea",
      detalle: terminal
        ? caja
          ? `${caja.sucursales?.nombre ?? ""} › ${caja.nombre}`
          : null
        : (p.pagador_nombre ?? p.pagador_email),
      medio: terminal
        ? (p.pagador_nombre ?? "Tarjeta")
        : (METODO[p.metodo ?? ""] ?? p.metodo ?? "—"),
      monto: Number(p.monto),
      reembolsado: Number(p.monto_reembolsado ?? 0),
      comision: p.comision_proveedor != null ? Number(p.comision_proveedor) : null,
      estado: p.estado,
    };
  });
}

export function CobrosTarjetaHistorial() {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["historial-cobros-tarjeta", periodo],
    queryFn: () => listar(periodo),
  });
  const filas = data ?? [];
  const cobrado = filas.reduce((t, f) => t + f.monto - f.reembolsado, 0);
  const comisiones = filas.reduce((t, f) => t + (f.comision ?? 0), 0);
  const terminal = filas.filter((f) => f.origen === "Terminal");

  return (
    <>
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Período:</span>
          <select
            aria-label="Período"
            className="h-9 px-3 rounded-md border bg-card text-sm"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as Periodo)}
          >
            {PERIODOS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <span className="ml-auto text-xs text-muted-foreground">
            Este dinero queda en tu cuenta de cobros con tarjeta y lo pasas a tu banco desde
            «Retiros a tu banco». No se suma al saldo de tu cuenta SPEI.
          </span>
        </div>
      </Card>

      {error ? (
        <div className="mb-6">
          <ErrorCarga error={error} onRetry={() => void refetch()} />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-4 mb-6">
          <Stat
            label="Cobrado"
            value={formatMoney(cobrado)}
            sub={`${filas.length} ${filas.length === 1 ? "cobro" : "cobros"}`}
            loading={isLoading}
          />
          <Stat label="Comisiones" value={formatMoney(comisiones)} loading={isLoading} />
          <Stat label="Neto" value={formatMoney(cobrado - comisiones)} loading={isLoading} />
          <Stat
            label="Con terminal"
            value={formatMoney(terminal.reduce((t, f) => t + f.monto - f.reembolsado, 0))}
            sub={`${terminal.length} ${terminal.length === 1 ? "cobro" : "cobros"}`}
            loading={isLoading}
          />
        </div>
      )}

      <Card className="p-0 overflow-hidden">
        {!isLoading && filas.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No hay cobros en este período.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th className="py-3 px-4 font-medium">Fecha</th>
                  <th className="py-3 px-4 font-medium">Origen</th>
                  <th className="py-3 px-4 font-medium">Detalle</th>
                  <th className="py-3 px-4 font-medium">Medio</th>
                  <th className="py-3 px-4 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium text-right">Monto</th>
                  <th className="py-3 px-4 font-medium text-right">Comisión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filas.slice(0, 200).map((f) => {
                  const e = ESTADO[f.estado] ?? { texto: f.estado, tono: "neutral" as const };
                  return (
                    <tr key={f.id}>
                      <td className="py-2.5 px-4 whitespace-nowrap">{formatDateTime(f.fecha)}</td>
                      <td className="py-2.5 px-4">{f.origen}</td>
                      <td className="py-2.5 px-4">{f.detalle ?? "—"}</td>
                      <td className="py-2.5 px-4 capitalize">{f.medio}</td>
                      <td className="py-2.5 px-4">
                        <Badge tone={e.tono}>{e.texto}</Badge>
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold tabular-nums">
                        {formatMoney(f.monto)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-muted-foreground">
                        {f.comision != null ? formatMoney(f.comision) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
