/**
 * Texto bajo el selector de rango: qué fechas quedaron elegidas o qué falta corregir.
 * Fechas "aaaa-mm-dd" (las del `<input type="date">`).
 *
 * Archivo compartido: es idéntico en los repos del panel admin y del portal empresas (`npm run shared:check`).
 */
import { formatDate, formatNumber } from "./format";

export type ResumenRango = { texto: string; error: boolean };

const DIA_MS = 86_400_000;

const aFecha = (v: string) => new Date(`${v}T00:00:00`);

export function resumenRango(desde: string, hasta: string): ResumenRango | null {
  if (!desde && !hasta) return null;
  if (!desde || !hasta) return { texto: "Elige las dos fechas.", error: false };
  if (hasta < desde) {
    return { texto: "La fecha final no puede ser anterior a la inicial.", error: true };
  }
  const dias = Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA_MS) + 1;
  return {
    texto: `Del ${formatDate(aFecha(desde))} al ${formatDate(aFecha(hasta))} · ${formatNumber(dias)} ${dias === 1 ? "día" : "días"}`,
    error: false,
  };
}
