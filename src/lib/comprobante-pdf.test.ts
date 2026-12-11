import { describe, expect, it } from "vitest";
import { seccionesComprobante } from "./comprobante-pdf";

const base = {
  fecha: "2026-12-11T17:00:00Z",
  monto: 150,
  txid: "TX-1",
  desde: { nombre: "Empresa", rfc: "abc-010101 xx1", clabe: "703180000000000001" },
  hacia: { nombre: "Proveedor", rfc: "XAXX010101000", clabe: "002180000000000002" },
};

describe("seccionesComprobante", () => {
  it("arma Desde, Hacia y Detalle con el RFC limpio", () => {
    const [desde, hacia, detalle] = seccionesComprobante(base);
    expect(desde.titulo).toBe("Desde");
    expect(desde.filas).toContainEqual(["RFC", "ABC010101XX1"]);
    expect(hacia.filas).toContainEqual(["CLABE", "002180000000000002"]);
    expect(detalle.filas).toContainEqual(["ID de transacción", "TX-1"]);
  });

  it("en dólares la cuenta destino no se llama CLABE y se ve la red", () => {
    const [, hacia, detalle] = seccionesComprobante({ ...base, moneda: "USD", red: "SWIFT" });
    expect(hacia.filas.map(([k]) => k)).toContain("Cuenta");
    expect(detalle.filas).toContainEqual(["Red", "SWIFT"]);
  });
});
