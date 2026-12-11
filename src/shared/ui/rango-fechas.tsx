/**
 * Selector de fechas personalizadas («Desde» / «Hasta»): mismos tamaños en escritorio y celular,
 * etiquetas arriba, el rango elegido escrito debajo y aviso si las fechas están al revés.
 *
 * Archivo compartido: es idéntico en los repos del panel admin y del portal empresas (`npm run shared:check`).
 */
import { useId } from "react";
import { resumenRango } from "../rango-fechas";

const CAMPO =
  "mt-1 block h-10 w-full sm:w-44 rounded-md border border-input bg-card px-3 text-sm text-foreground [color-scheme:light] focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40";

export function RangoFechas({
  desde,
  hasta,
  onDesde,
  onHasta,
  max,
  className = "",
}: {
  desde: string;
  hasta: string;
  onDesde: (v: string) => void;
  onHasta: (v: string) => void;
  /** Fecha máxima elegible ("aaaa-mm-dd"), p. ej. hoy. */
  max?: string;
  className?: string;
}) {
  const id = useId();
  const resumen = resumenRango(desde, hasta);
  return (
    <div className={`min-w-0 ${className}`} role="group" aria-label="Fechas personalizadas">
      <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
        <label htmlFor={`${id}-desde`} className="text-xs font-semibold text-muted-foreground">
          Desde
          <input
            id={`${id}-desde`}
            type="date"
            className={CAMPO}
            value={desde}
            max={hasta || max}
            onChange={(e) => onDesde(e.target.value)}
          />
        </label>
        <label htmlFor={`${id}-hasta`} className="text-xs font-semibold text-muted-foreground">
          Hasta
          <input
            id={`${id}-hasta`}
            type="date"
            className={CAMPO}
            value={hasta}
            min={desde || undefined}
            max={max}
            onChange={(e) => onHasta(e.target.value)}
          />
        </label>
      </div>
      {resumen && (
        <p
          aria-live="polite"
          className={`mt-1.5 text-xs ${resumen.error ? "font-semibold text-danger-600" : "text-muted-foreground"}`}
        >
          {resumen.texto}
        </p>
      )}
    </div>
  );
}
