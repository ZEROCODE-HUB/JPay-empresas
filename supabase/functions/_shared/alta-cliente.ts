// Datos mínimos para completar el alta de un cliente (crear-cliente). Solo del portal: no se comparte
// con el admin.

export type DatosAlta = { tipoCuenta: unknown; nombre: string; taxId: string };

/** Lo que manda el portal, completado con lo que ya está guardado en la ficha del cliente. */
export function datosAltaConFicha(
  pedido: DatosAlta,
  ficha: { tipo_persona?: string | null; nombre?: string | null; tax_id?: string | null } | null,
): DatosAlta {
  return {
    tipoCuenta: pedido.tipoCuenta || ficha?.tipo_persona || null,
    nombre: pedido.nombre.trim() || ficha?.nombre?.trim() || "",
    taxId: pedido.taxId.trim() || ficha?.tax_id?.trim() || "",
  };
}

/** Mensaje para el cliente si falta algo para terminar el alta (null = está completo). */
export function faltaEnAlta(d: DatosAlta): string | null {
  if (d.tipoCuenta !== "juridica" && d.tipoCuenta !== "fisica") {
    return "No pudimos saber si tu cuenta es de empresa o de persona física. Cierra sesión, vuelve a entrar y completa tu alta.";
  }
  if (d.nombre && d.taxId) return null;
  return d.tipoCuenta === "juridica"
    ? "Completa los datos de tu empresa (RFC y razón social) para terminar tu alta."
    : "Completa tus datos personales (RFC) para terminar tu alta.";
}

/**
 * Patrón para buscar un correo con `ilike` sin distinguir mayúsculas (la base tiene único
 * `lower(correo)`): escapa los comodines para que `_` y `%` del correo se lean literales.
 */
export function patronCorreoExacto(correo: string): string {
  return correo.trim().replace(/[\\%_]/g, "\\$&");
}
