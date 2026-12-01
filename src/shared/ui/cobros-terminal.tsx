import { useMemo, useState } from "react";
import { Badge, Card, Stat } from "@/components/portal-shell";
import { formatDateTime, formatMoney } from "@/shared/format";
import { useCobrosTerminal, type Sucursal } from "../puntos-fisicos";

const ZONA = "America/Mexico_City";
const dia = (v: string | Date) => new Date(v).toLocaleDateString("en-CA", { timeZone: ZONA });
const mes = (v: string | Date) => dia(v).slice(0, 7);

const ESTADO: Record<string, { texto: string; tono: "success" | "warn" | "neutral" | "danger" }> = {
  pagado: { texto: "Cobrado", tono: "success" },
  reembolsado: { texto: "Reembolsado", tono: "neutral" },
  parcialmente_reembolsado: { texto: "Reembolso parcial", tono: "warn" },
};

/**
 * Ingresos de las terminales del comercio: totales de hoy y del mes, y los últimos cobros con su
 * sucursal y caja. Se puede filtrar por sucursal.
 */
export function CobrosTerminalCard({
  comercioId,
  sucursales,
}: {
  comercioId: string;
  sucursales: Sucursal[];
}) {
  const { data, isLoading, error } = useCobrosTerminal(comercioId);
  const [sucursalId, setSucursalId] = useState("");

  const cajas = useMemo(() => {
    const m = new Map<string, { caja: string; sucursal: string; sucursalId: string }>();
    for (const s of sucursales) {
      for (const c of s.cajas)
        m.set(c.id, { caja: c.nombre, sucursal: s.nombre, sucursalId: s.id });
    }
    return m;
  }, [sucursales]);

  const cobros = (data ?? []).filter(
    (c) => !sucursalId || (c.cajaId && cajas.get(c.cajaId)?.sucursalId === sucursalId),
  );
  const hoy = dia(new Date());
  const esteMes = mes(new Date());
  const neto = (c: (typeof cobros)[number]) => c.monto - c.reembolsado;
  const delDia = cobros.filter((c) => dia(c.fecha) === hoy);
  const delMes = cobros.filter((c) => mes(c.fecha) === esteMes);
  const suma = (l: typeof cobros) => l.reduce((t, c) => t + neto(c), 0);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg">Ingresos</h2>
          <p className="text-xs text-muted-foreground">
            Lo que cobraste con tus terminales. Cada cobro aparece unos minutos después de hacerlo.
          </p>
        </div>
        {sucursales.length > 1 && (
          <select
            aria-label="Sucursal"
            className="h-10 px-3 rounded-sm border border-black-100 bg-white text-sm"
            value={sucursalId}
            onChange={(e) => setSucursalId(e.target.value)}
          >
            <option value="">Todas las sucursales</option>
            {sucursales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Hoy"
          value={formatMoney(suma(delDia))}
          sub={`${delDia.length} ${delDia.length === 1 ? "cobro" : "cobros"}`}
          loading={isLoading}
        />
        <Stat
          label="Este mes"
          value={formatMoney(suma(delMes))}
          sub={`${delMes.length} ${delMes.length === 1 ? "cobro" : "cobros"}`}
          loading={isLoading}
        />
        <Stat
          label="Ticket promedio del mes"
          value={formatMoney(delMes.length ? suma(delMes) / delMes.length : 0)}
          loading={isLoading}
        />
      </div>

      <Card className="p-0 overflow-hidden">
        {error ? (
          <p className="p-6 text-sm text-danger-600">No se pudieron cargar los cobros.</p>
        ) : !isLoading && cobros.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            Todavía no hay cobros con terminal. Cuando cobres, aparecen aquí.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th className="py-3 px-4 font-medium">Fecha</th>
                  <th className="py-3 px-4 font-medium">Sucursal</th>
                  <th className="py-3 px-4 font-medium">Caja</th>
                  <th className="py-3 px-4 font-medium">Tarjeta</th>
                  <th className="py-3 px-4 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cobros.slice(0, 50).map((c) => {
                  const lugar = c.cajaId ? cajas.get(c.cajaId) : undefined;
                  const e = ESTADO[c.estado] ?? { texto: c.estado, tono: "neutral" as const };
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4 whitespace-nowrap">{formatDateTime(c.fecha)}</td>
                      <td className="py-2.5 px-4">{lugar?.sucursal ?? "—"}</td>
                      <td className="py-2.5 px-4">{lugar?.caja ?? "—"}</td>
                      <td className="py-2.5 px-4 capitalize">{c.tarjeta ?? "—"}</td>
                      <td className="py-2.5 px-4">
                        <Badge tone={e.tono}>{e.texto}</Badge>
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold tabular-nums">
                        {formatMoney(c.monto)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </section>
  );
}
