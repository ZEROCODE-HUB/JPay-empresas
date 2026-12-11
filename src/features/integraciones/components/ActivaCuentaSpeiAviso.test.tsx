import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { CuentaCobre } from "@/lib/api/cobre";
import { ActivaCuentaSpeiAviso } from "./ActivaCuentaSpeiAviso";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/app/integraciones">{children}</a>
  ),
}));
vi.mock("./SolicitudActivacion", () => ({ SolicitudActivacion: () => <button>Solicitar</button> }));

describe("ActivaCuentaSpeiAviso", () => {
  // Hoja de pruebas del cliente (#8 y #9): sin cuenta SPEI no se veían ni lotes ni envíos con
  // aprobación y no quedaba claro por qué.
  it("explica qué habilita la cuenta y cómo pedirla, sin nombrar al proveedor", () => {
    render(
      <ActivaCuentaSpeiAviso
        cuenta={{ cuenta: null } as unknown as CuentaCobre}
        para="enviar transferencias SPEI, una a una o en lote (las grandes pasan por aprobación)"
      />,
    );
    expect(screen.getByText("Activa tu cuenta SPEI")).toBeTruthy();
    expect(document.body.textContent).toMatch(/en lote .*aprobación/);
    expect(document.body.textContent).not.toMatch(/cobre/i);
  });
});
