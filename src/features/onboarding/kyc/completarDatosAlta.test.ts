import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOnboarding } from "@/lib/onboarding-store";
import { completarDatosAlta } from "./completarDatosAlta";

const api = vi.hoisted(() => ({
  getTipoCuentaActual: vi.fn(),
  getClienteDatosEmpresa: vi.fn(),
  getClienteDatosPersonales: vi.fn(),
}));
vi.mock("@/lib/api/onboarding", () => api);
vi.mock("@/lib/api/auth", () => ({ getEmailUsuarioActual: async () => "empresa@prueba.mx" }));

const fichaEmpresa = {
  tax_id: "AAA010101AAA",
  regimen_fiscal: "601",
  cuenta_bancaria: null,
  fecha_inscripcion: "2020-01-01",
  tipo_sociedad: "S.A. de C.V.",
  nombre_legal: "ACME",
  nombre_fantasia: "Acme",
};
const fichaVacia = { ...fichaEmpresa, tax_id: null, nombre_legal: null, regimen_fiscal: null };

describe("completarDatosAlta", () => {
  beforeEach(() => {
    useOnboarding.getState().reset();
    vi.clearAllMocks();
  });

  it("empresa trabada (verificó el correo en otro navegador y su ficha no tiene RFC): vuelve a los datos de la empresa", async () => {
    useOnboarding.getState().setDatosPersonales({ taxId: "GODE561231GR8" });
    api.getTipoCuentaActual.mockResolvedValue("juridica");
    api.getClienteDatosEmpresa.mockResolvedValue(fichaVacia);
    expect(await completarDatosAlta()).toBe("datos-empresa");
    expect(useOnboarding.getState().tipoCuenta).toBe("juridica");
  });

  it("empresa con los datos guardados en el servidor: los recupera y deja finalizar", async () => {
    api.getTipoCuentaActual.mockResolvedValue("juridica");
    api.getClienteDatosEmpresa.mockResolvedValue(fichaEmpresa);
    expect(await completarDatosAlta()).toBeNull();
    expect(useOnboarding.getState().datosEmpresa).toMatchObject({
      taxId: "AAA010101AAA",
      nombreLegal: "ACME",
    });
  });

  it("con todo en el navegador no consulta la ficha", async () => {
    const st = useOnboarding.getState();
    st.setTipo("juridica");
    st.setDatosEmpresa({ taxId: "AAA010101AAA", nombreLegal: "ACME" });
    expect(await completarDatosAlta()).toBeNull();
    expect(api.getTipoCuentaActual).not.toHaveBeenCalled();
    expect(api.getClienteDatosEmpresa).not.toHaveBeenCalled();
  });

  it("persona física sin RFC en ningún lado: vuelve a los datos personales", async () => {
    api.getTipoCuentaActual.mockResolvedValue("fisica");
    api.getClienteDatosPersonales.mockResolvedValue(null);
    expect(await completarDatosAlta()).toBe("datos-personales");
  });

  it("si no se sabe el tipo de cuenta, vuelve al primer paso", async () => {
    api.getTipoCuentaActual.mockRejectedValue(new Error("sin red"));
    expect(await completarDatosAlta()).toBe("datos-personales");
  });
});
