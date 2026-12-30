import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CuentaCobre } from "@/lib/api/cobre";
import { ClabesCard } from "./ClabesCard";

const descargar = vi.fn<(d: unknown) => Promise<void>>(() => Promise.resolve());
const cliente = vi.hoisted(() => ({
  actual: null as null | { nombre: string; nombre_legal: string | null; tax_id: string | null },
}));

vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("../caratula-pdf", () => ({ descargarCaratulaSpeiPdf: (d: unknown) => descargar(d) }));
vi.mock("@/hooks/useCobre", () => ({
  useCuentaSpeiMutaciones: () => ({ receptora: { isPending: false, mutate: vi.fn() } }),
}));
vi.mock("@/hooks/useCuenta", () => ({ useClienteSesion: () => ({ cliente: cliente.actual }) }));

afterEach(() => {
  cleanup();
  descargar.mockClear();
});

const cuenta: CuentaCobre = {
  modo: "prueba",
  instanciaPropia: false,
  faltan: [],
  alta: null,
  cuenta: {
    cuenta_externa_id: "c1",
    clabe: "002010077777777771",
    conectividad: "connected",
    subcuenta_id: null,
  },
};

const boton = () => screen.getByRole("button", { name: /descargar datos de la cuenta/i });

describe("ClabesCard · descargar datos de la cuenta", () => {
  it("descarga el PDF con la razón social, el RFC y la CLABE de la cuenta", () => {
    cliente.actual = {
      nombre: "Corto",
      nombre_legal: "Empresa Ejemplo SA",
      tax_id: "EEM010101AB1",
    };
    render(<ClabesCard cuenta={cuenta} subcuentas={[]} />);
    fireEvent.click(boton());
    expect(descargar).toHaveBeenCalledWith({
      beneficiario: "Empresa Ejemplo SA",
      rfc: "EEM010101AB1",
      clabe: "002010077777777771",
    });
  });

  it("sin los datos de la empresa el botón queda desactivado", () => {
    cliente.actual = null;
    render(<ClabesCard cuenta={cuenta} subcuentas={[]} />);
    expect(boton()).toHaveProperty("disabled", true);
  });

  it("sin CLABE asignada no ofrece el PDF", () => {
    render(
      <ClabesCard
        cuenta={{ ...cuenta, cuenta: { ...cuenta.cuenta!, clabe: null } }}
        subcuentas={[]}
      />,
    );
    expect(screen.queryByRole("button", { name: /descargar datos/i })).toBeNull();
  });
});
