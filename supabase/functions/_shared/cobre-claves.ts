// Mensaje para el administrador cuando Cobre no acepta las claves de la cuenta propia de un
// cliente (`cobre-instancias` › `conectar_cliente`). Cobre responde 401/403 sin cuerpo a unas claves
// inválidas: sin esto el panel solo mostraba «No se pudo obtener el token».

import { CobreError } from "./cobre.ts";

export const CLAVES_RECHAZADAS =
  "Cobre rechazó el User ID o la clave secreta. Pide al cliente sus credenciales de API " +
  "(User ID «cli_…» y su clave secreta, no el correo y la contraseña con que entra a Cobre), " +
  "de su cuenta productiva de México y no de una de pruebas, y pégalas completas, sin espacios.";

const SIN_RESPUESTA = "Cobre no respondió. Inténtalo de nuevo en unos minutos.";

export function motivoClavesRechazadas(e: unknown): string {
  if (e instanceof CobreError) {
    if (e.status === 401 || e.status === 403) return CLAVES_RECHAZADAS;
    if (e.status >= 500) return `${SIN_RESPUESTA} Detalle: ${e.message}`;
    return `Cobre no aceptó las claves: ${e.message}`;
  }
  return SIN_RESPUESTA;
}
