import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SubcuentaSpei } from "@/lib/api/cobre";
import { LoteSpeiCard } from "./LoteSpeiCard";

vi.mock("@/lib/supabase", () => ({ supabase: null, requireSupabase: vi.fn() }));

afterEach(cleanup);

const pesos: SubcuentaSpei = {
  id: "s1",
  nombre: "Operativa",
  tipo: "Operativa",
  moneda: "MXN",
  saldoDisponible: 100,
  saldoRetenido: 0,
  clabe: "000000000000000001",
};

const montar = (habilitada: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LoteSpeiCard subcuentas={[pesos]} destinatarios={[]} lotes={[]} habilitada={habilitada} />
    </QueryClientProvider>,
  );

describe("LoteSpeiCard", () => {
  it("carga el archivo con un botón principal que abre el selector", () => {
    montar(true);
    const input = screen.getByLabelText("Archivo del lote") as HTMLInputElement;
    const abrir = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: /cargar archivo del lote/i }));
    expect(abrir).toHaveBeenCalled();
  });

  it("sin la cuenta activa no ofrece cargar archivos", () => {
    montar(false);
    expect(screen.queryByRole("button", { name: /cargar archivo del lote/i })).toBeNull();
  });
});
