// Retiros del comercio en Ecart Pay: permisos y mensajes de error (portal sin nombres de
// proveedor; admin con el motivo real).

/** Permiso OAuth para mandar el código de un solo uso que pide el alta de la cuenta de retiro. */
export const PERMISO_CODIGO_RETIRO = "write_otp";

export const MENSAJE_RETIROS_EN_ACTIVACION =
  "Esta función se está activando; te avisamos cuando esté lista.";

/** La conexión no trae el permiso para mandar el código: el alta de la cuenta no se puede hacer. */
export const retirosEnActivacion = (scopes: unknown): boolean =>
  !Array.isArray(scopes) || !scopes.includes(PERMISO_CODIGO_RETIRO);

/**
 * Mensaje para un error del procesador al dar de alta la cuenta de retiro. Un 403 es un permiso
 * que el procesador todavía no le dio a la plataforma: el comercio no puede resolverlo.
 */
export function mensajeErrorRetiro(status: number, detalle: string, admin: boolean): string {
  if (status === 403)
    return admin
      ? `Ecart Pay negó el permiso (403: ${detalle}). La conexión OAuth no tiene «${PERMISO_CODIGO_RETIRO}»: hay que pedirle a Ecart Pay que lo habilite para la app.`
      : MENSAJE_RETIROS_EN_ACTIVACION;
  return admin
    ? `Ecart Pay respondió ${status}: ${detalle}`
    : `No se pudo completar la operación: ${detalle}`;
}
