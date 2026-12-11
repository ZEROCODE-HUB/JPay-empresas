import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { GraficaBarras } from "./grafica-barras";

// jsdom no trae ResizeObserver (lo usa ResponsiveContainer de recharts).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

describe("GraficaBarras", () => {
  it("la leyenda muestra el total de cada serie en pesos", () => {
    render(
      <GraficaBarras
        data={[
          { etiqueta: "01/12", monto: 1500 },
          { etiqueta: "02/12", monto: 250.5 },
        ]}
        series={[{ key: "monto", label: "Cobrado", color: "red" }]}
      />,
    );
    expect(screen.getByText("Cobrado")).toBeTruthy();
    expect(screen.getByText("$1,750.50")).toBeTruthy();
  });

  it("sin filas muestra el aviso en vez de una gráfica vacía", () => {
    render(<GraficaBarras data={[]} series={[]} vacio="Sin cobros." />);
    expect(screen.getByText("Sin cobros.")).toBeTruthy();
  });
});
