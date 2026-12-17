import { getEmailUsuarioActual } from "@/lib/api/auth";
import {
  getClienteDatosEmpresa,
  getClienteDatosPersonales,
  getTipoCuentaActual,
} from "@/lib/api/onboarding";
import { useOnboarding } from "@/lib/onboarding-store";
import {
  datosEmpresaDesdeCliente,
  datosPersonalesDesdeCliente,
  pasoFaltante,
  type PasoFaltante,
} from "./utils";

/**
 * Antes de mostrar o enviar el alta, completa el store con lo que ya está en el servidor
 * (tipo de cuenta, datos de la empresa o personales guardados al avanzar) y dice a qué paso
 * hay que volver si aun así falta algo. El navegador puede no tenerlos: verificó el correo o
 * entró desde otro dispositivo, o borró los datos del sitio.
 */
export async function completarDatosAlta(): Promise<PasoFaltante> {
  const st = useOnboarding.getState();
  const tipo = st.tipoCuenta ?? (await getTipoCuentaActual().catch(() => null));
  if (tipo && !st.tipoCuenta) st.setTipo(tipo);
  if (!pasoFaltante(tipo, st.datosPersonales, st.datosEmpresa)) return null;

  const email = await getEmailUsuarioActual().catch(() => null);
  if (email && tipo === "juridica") {
    const cli = await getClienteDatosEmpresa(email).catch(() => null);
    if (cli) st.setDatosEmpresa(datosEmpresaDesdeCliente(cli));
  } else if (email && tipo === "fisica") {
    const cli = await getClienteDatosPersonales(email).catch(() => null);
    if (cli) st.setDatosPersonales(datosPersonalesDesdeCliente(cli));
  }
  const fresco = useOnboarding.getState();
  return pasoFaltante(tipo, fresco.datosPersonales, fresco.datosEmpresa);
}
