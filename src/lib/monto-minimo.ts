import { formatMoney } from "@/shared/format";

/**
 * Monto mínimo de un link de pago y de cada pago parcial (`monto_minimo_link()`, migración 1082):
 * el procesador rechaza los cobros chicos. Solo aplica en pesos. Mismo mensaje que el servidor.
 */
export function errorMontoMinimo(monto: number, minimo: number, moneda: string): string | null {
  if (moneda !== "MXN" || !(minimo > 0) || monto >= minimo) return null;
  return `El monto mínimo es ${formatMoney(minimo)} MXN`;
}
