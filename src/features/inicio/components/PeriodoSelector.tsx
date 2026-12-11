import { FileSpreadsheet, FileText } from "lucide-react";
import { BtnOutline, Card } from "@/components/portal-shell";
import type { PeriodoDashboard } from "../hooks/usePeriodoDashboard";
import { RangoFechas } from "@/shared/ui/rango-fechas";
import { QUICK, toKey, type PeriodKey } from "../utils";

const BOTONES: Array<{ k: PeriodKey; l: string }> = [
  ...QUICK,
  { k: "day", l: "Día específico" },
  { k: "range", l: "Rango" },
];

type Props = { p: PeriodoDashboard; onExport: (fmt: "xlsx" | "pdf") => void };

export function PeriodoSelector({ p, onExport }: Props) {
  const hoy = toKey(new Date());
  return (
    <Card className="mb-8">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-xs font-semibold text-black-400 uppercase tracking-wide shrink-0">
          Período
        </span>
        {BOTONES.map((b) => (
          <button
            key={b.k}
            onClick={() => p.setPeriod(b.k)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
              p.period === b.k
                ? "bg-secondary-50 text-secondary-600 border-transparent"
                : "bg-white hover:bg-black-50 border-black-100 text-black-500"
            }`}
          >
            {b.l}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-3">
        {p.period === "day" && (
          <label className="text-xs font-semibold text-black-400">
            Día
            <input
              type="date"
              value={p.day}
              max={hoy}
              onChange={(e) => e.target.value && p.setDay(e.target.value)}
              className="mt-1 block h-10 w-44 rounded-md border border-input bg-card px-3 text-sm text-foreground [color-scheme:light]"
            />
          </label>
        )}
        {p.period === "range" && (
          <RangoFechas
            className="w-full sm:w-auto"
            desde={p.desde}
            hasta={p.hasta}
            onDesde={p.setDesde}
            onHasta={p.setHasta}
            max={hoy}
          />
        )}
        <div
          className={`ml-auto flex gap-2 ${p.period === "day" || p.period === "range" ? "sm:mt-5" : ""}`}
        >
          <BtnOutline onClick={() => onExport("xlsx")}>
            <FileSpreadsheet size={14} /> Excel
          </BtnOutline>
          <BtnOutline onClick={() => onExport("pdf")}>
            <FileText size={14} /> PDF
          </BtnOutline>
        </div>
      </div>
    </Card>
  );
}
