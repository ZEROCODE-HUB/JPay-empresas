import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ActivarRetirosAviso } from "./ActivarRetirosAviso";

let prep: { data: unknown } = { data: null };
const mutacion = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useIntegraciones", () => ({
  usePreparacionCuentaRetiro: () => prep,
  useCuentaRetiroMutaciones: () => ({ enviarCodigo: mutacion, crear: mutacion }),
}));

const datos = {
  titular: "Comercializadora Demo",
  rfc: "CDE010101AB1",
  vinculada: false,
  clabes: [{ clabe: "703180052304000049", subcuenta: null, banco: null }],
};

describe("ActivarRetirosAviso", () => {
  afterEach(cleanup);

  it("si el alta todavía no está habilitada, avisa sin botón ni nombre del procesador", () => {
    prep = { data: { ...datos, enActivacion: true } };
    render(<ActivarRetirosAviso />);
    expect(screen.getByText(/se está activando; te avisamos/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Activar" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/ecart|cobre|permiso/i);
  });

  it("si está habilitada, ofrece activar", () => {
    prep = { data: datos };
    render(<ActivarRetirosAviso />);
    expect(screen.getByRole("button", { name: "Activar" })).toBeTruthy();
  });
});
