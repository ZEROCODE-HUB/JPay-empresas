import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { CuentaCobre } from "@/lib/api/cobre";

const realtime = vi.hoisted(() => ({
  tablas: [] as string[],
  avisos: [] as (() => void)[],
}));

vi.mock("@/lib/supabase", () => {
  const canal = {
    on: (_tipo: string, filtro: { table: string }, cb: () => void) => {
      realtime.tablas.push(filtro.table);
      realtime.avisos.push(cb);
      return canal;
    },
    subscribe: () => canal,
  };
  return {
    supabase: { channel: () => canal, removeChannel: vi.fn() },
    requireSupabase: vi.fn(),
  };
});

vi.mock("@/lib/api/cobre", () => ({ getCuentaCobre: vi.fn() }));

import { getCuentaCobre } from "@/lib/api/cobre";
import { useCambiosCuentaSpei, useEstadoCuentaSpei } from "./useCobre";

const sinCuenta: CuentaCobre = {
  modo: "prueba",
  instanciaPropia: false,
  faltan: [],
  alta: null,
  cuenta: null,
};
const conCuenta: CuentaCobre = {
  ...sinCuenta,
  instanciaPropia: true,
  cuenta: {
    cuenta_externa_id: "acc_1",
    clabe: "000000000000000001",
    conectividad: "connected",
    subcuenta_id: "s1",
  },
};

function Pantalla() {
  useCambiosCuentaSpei();
  const q = useEstadoCuentaSpei();
  if (!q.data) return null;
  return <p>{q.data.cuenta ? "Cuenta lista" : "Activa tu cuenta"}</p>;
}

const montar = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Pantalla />
    </QueryClientProvider>,
  );

beforeEach(() => {
  realtime.tablas.length = 0;
  realtime.avisos.length = 0;
  vi.mocked(getCuentaCobre).mockReset();
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
});

// Bug del 15/12/2026: el admin conectó la cuenta y el portal siguió con «Activa tu cuenta» hasta
// volver a entrar.
describe("estado de la cuenta SPEI", () => {
  it("cambia sola cuando el equipo conecta la cuenta (aviso en tiempo real)", async () => {
    vi.mocked(getCuentaCobre).mockResolvedValueOnce(sinCuenta).mockResolvedValueOnce(conCuenta);
    montar();
    expect(await screen.findByText("Activa tu cuenta")).toBeTruthy();
    expect(realtime.tablas).toEqual(["cambios_cliente"]);

    act(() => realtime.avisos[0]());

    expect(await screen.findByText("Cuenta lista")).toBeTruthy();
    expect(getCuentaCobre).toHaveBeenCalledTimes(2);
  });

  it("se vuelve a pedir al volver a la pestaña, por si se cortó el tiempo real", async () => {
    vi.mocked(getCuentaCobre).mockResolvedValueOnce(sinCuenta).mockResolvedValueOnce(conCuenta);
    montar();
    expect(await screen.findByText("Activa tu cuenta")).toBeTruthy();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() => expect(screen.getByText("Cuenta lista")).toBeTruthy());
  });
});
