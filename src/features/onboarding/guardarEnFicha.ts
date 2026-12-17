import { getEmailUsuarioActual } from "@/lib/api/auth";
import { IdentificadorDuplicadoError } from "@/lib/api/onboarding";

/**
 * Guarda un paso del alta en la ficha del cliente con sesión. Devuelve el error para el campo
 * del RFC si ya lo usa otra cuenta. Cualquier otro fallo no frena el alta: los datos siguen en el
 * navegador y se envían completos al finalizar.
 */
export async function guardarEnFicha(
  guardar: (email: string) => Promise<void>,
  etiquetaFiscal: string,
): Promise<string | null> {
  try {
    const email = await getEmailUsuarioActual();
    if (email) await guardar(email);
    return null;
  } catch (e) {
    return e instanceof IdentificadorDuplicadoError
      ? `Ya existe una cuenta con ese ${etiquetaFiscal}`
      : null;
  }
}
