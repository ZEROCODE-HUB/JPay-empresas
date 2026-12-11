import { Download, FileSpreadsheet } from "lucide-react";
import { BtnOutline } from "@/components/portal-shell";
import { RangoFechas } from "@/shared/ui/rango-fechas";

const PRESETS = [
  { label: "7 días", days: 7 },
  { label: "15 días", days: 15 },
  { label: "30 días", days: 30 },
  { label: "60 días", days: 60 },
  { label: "90 días", days: 90 },
  { label: "Todos", days: 9999 },
];

/** Presets de período, rango personalizado y botones de exportación. */
export function DashboardFiltros({
  periodo,
  onPreset,
  desde,
  hasta,
  onDesde,
  onHasta,
  onExcel,
  onPdf,
}: {
  periodo: string;
  onPreset: (label: string, days: number) => void;
  desde: string;
  hasta: string;
  onDesde: (v: string) => void;
  onHasta: (v: string) => void;
  onExcel: () => void;
  onPdf: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start gap-2 mb-6">
      {PRESETS.map((p) => (
        <button
          key={p.days}
          onClick={() => onPreset(p.label, p.days)}
          className={
            "h-10 sm:mt-5 px-4 rounded-lg text-xs font-semibold border transition " +
            (periodo === p.label
              ? "bg-secondary-50 text-secondary-600 border-transparent"
              : "bg-card hover:bg-muted")
          }
        >
          {p.label}
        </button>
      ))}
      <RangoFechas
        className="w-full sm:w-auto sm:ml-auto"
        desde={desde}
        hasta={hasta}
        onDesde={onDesde}
        onHasta={onHasta}
      />
      <div className="flex gap-2 sm:mt-5">
        <BtnOutline className="h-9 px-3 text-xs" onClick={onExcel}>
          <FileSpreadsheet size={14} /> Excel
        </BtnOutline>
        <BtnOutline className="h-9 px-3 text-xs" onClick={onPdf}>
          <Download size={14} /> PDF
        </BtnOutline>
      </div>
    </div>
  );
}
