import { describe, expect, it } from "vitest";
import { errorMontoMinimo } from "./monto-minimo";

describe("errorMontoMinimo", () => {
  it("rechaza pesos por debajo del mínimo con el mismo mensaje que el servidor", () => {
    expect(errorMontoMinimo(5, 10, "MXN")).toBe("El monto mínimo es $10.00 MXN");
  });

  it("deja pasar el mínimo exacto, otra moneda o sin mínimo configurado", () => {
    expect(errorMontoMinimo(10, 10, "MXN")).toBeNull();
    expect(errorMontoMinimo(1, 10, "USD")).toBeNull();
    expect(errorMontoMinimo(1, 0, "MXN")).toBeNull();
  });
});
