// Monto mínimo de un cobro con link de pago (`configuracion_pagos.monto_minimo_link`, migración
// 1082). Ecart Pay rechaza los cobros chicos al pagar; el mínimo solo se aplica en pesos.

/** Mensaje de error si `monto` no alcanza el mínimo; null si se puede cobrar. */
export function errorMontoMinimo(monto: number, minimo: number, moneda: string): string | null {
  if (moneda !== "MXN" || !(minimo > 0) || monto >= minimo) return null;
  const cifra = minimo.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `El monto mínimo es $${cifra} MXN`;
}
