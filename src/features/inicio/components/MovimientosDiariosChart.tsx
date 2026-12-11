import { Card } from "@/components/portal-shell";
import { InfoTip } from "@/shared/ui/info-tip";
import { GraficaBarras, type SerieBarras } from "@/shared/ui/grafica-barras";
import type { FilaDia } from "../utils";
import { brand } from "@/brand/brand";

const SERIES: SerieBarras[] = [
  { key: "depositos", label: "Depósitos", color: "var(--brand-primary-500)" },
  { key: "linkPago", label: "Link de Pago", color: "var(--brand-secondary-500)" },
  { key: "total", label: "Total del día", color: "var(--warning)" },
];

export function MovimientosDiariosChart({
  data,
  periodLabel,
  loading = false,
}: {
  data: FilaDia[];
  periodLabel: string;
  loading?: boolean;
}) {
  return (
    <Card>
      <div className="mb-4 min-w-0">
        <h3 className="font-semibold text-black-800 flex items-center gap-1.5">
          <span className="truncate min-w-0">Movimientos diarios</span>
          <InfoTip>
            Por día del período elegido: depósitos y cobros con tarjeta de links de pago registrados
            en tu cuenta {brand.name}, en cualquier estado. «Total del día» es la suma de ambos; los
            retiros y las transferencias enviadas no aparecen aquí. Junto a cada serie ves su total
            del período.
          </InfoTip>
        </h3>
        <p className="text-xs text-black-400 truncate">{periodLabel}</p>
      </div>
      {loading ? (
        <div role="status" aria-label="Cargando" className="h-52 rounded bg-muted animate-pulse" />
      ) : (
        <GraficaBarras
          data={data.map((d) => ({ ...d, etiqueta: d.date, detalle: `Fecha: ${d.date}` }))}
          series={SERIES}
          vacio="No hay movimientos para el período seleccionado."
        />
      )}
    </Card>
  );
}
