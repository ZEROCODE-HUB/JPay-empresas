import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { esActualizable, esReembolsable, type CobroProveedor } from "@/shared/cobros-proveedor";
import { CobrosProveedorTabla } from "./cobros-proveedor-tabla";

vi.mock("@/lib/supabase", () => ({ requireSupabase: vi.fn() }));

afterEach(cleanup);

const cobro = (o: Partial<CobroProveedor> = {}): CobroProveedor => ({
  id: "p1",
  creadoAt: "2026-12-11T17:00:00Z",
  pagadoAt: null,
  metodo: "card",
  estado: "pagado",
  monto: 100,
  moneda: "MXN",
  reembolsado: 0,
  comision: null,
  pagador: "Ana",
  motivo: null,
  ordenId: "ord_1",
  contracargo: null,
  ...o,
});

const conQuery = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("acciones de un cobro", () => {
  it("solo se reembolsa tarjeta pagada con saldo disponible", () => {
    expect(esReembolsable(cobro())).toBe(true);
    expect(esReembolsable(cobro({ metodo: "oxxo" }))).toBe(false);
    expect(esReembolsable(cobro({ estado: "pendiente" }))).toBe(false);
    expect(esReembolsable(cobro({ reembolsado: 100 }))).toBe(false);
  });

  it("solo se vuelve a consultar un cobro abierto con orden", () => {
    expect(esActualizable(cobro({ estado: "creado" }))).toBe(true);
    expect(esActualizable(cobro({ estado: "pendiente" }))).toBe(true);
    expect(esActualizable(cobro({ estado: "creado", ordenId: null }))).toBe(false);
    expect(esActualizable(cobro())).toBe(false);
  });
});

describe("CobrosProveedorTabla", () => {
  it("muestra Reembolsar en un pago y Actualizar estado en uno abierto", () => {
    conQuery(<CobrosProveedorTabla cobros={[cobro(), cobro({ id: "p2", estado: "creado" })]} />);
    expect(screen.getAllByText("Reembolsar")).toHaveLength(1);
    expect(screen.getAllByText("Actualizar estado")).toHaveLength(1);
  });

  it("el motivo técnico y la orden solo se ven con detalleTecnico (admin)", () => {
    const rechazado = cobro({
      estado: "rechazado",
      motivo: "The amount is less than the minimum allowed",
    });
    conQuery(<CobrosProveedorTabla cobros={[rechazado]} />);
    expect(screen.queryByText(/minimum allowed/)).toBeNull();
    expect(screen.queryByText(/ord_1/)).toBeNull();
    cleanup();
    conQuery(<CobrosProveedorTabla cobros={[rechazado]} detalleTecnico />);
    expect(screen.getByText(/minimum allowed/)).toBeTruthy();
    expect(screen.getByText("Orden ord_1")).toBeTruthy();
  });
});
