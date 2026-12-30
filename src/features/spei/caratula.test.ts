import { describe, expect, it } from "vitest";
import { brand } from "@/brand/brand";
import { agruparClabe, beneficiarioDeCliente, contenidoCaratula } from "./caratula";

// CLABE ficticia con dígito de control válido.
const CLABE = "002010077777777771";

describe("contenidoCaratula", () => {
  const c = contenidoCaratula({
    beneficiario: "  Empresa Ejemplo SA de CV ",
    rfc: "eem-010101 ab1",
    clabe: CLABE,
    emitida: new Date(2026, 11, 30),
  });

  it("la carátula lleva el título, la empresa en grande y la fecha", () => {
    expect(c.portada.titulo).toBe("Datos de cuenta para transferencias SPEI");
    expect(c.portada.beneficiario).toBe("Empresa Ejemplo SA de CV");
    expect(c.portada.fecha).toContain("2026");
    expect(c.portada.entidad).toContain(brand.company.legalName);
  });

  it("la página de datos muestra la CLABE agrupada, el beneficiario y el RFC limpio", () => {
    expect(c.datos.clabe).toBe("002 010 07777777777 1");
    expect(c.datos.campos[0]).toEqual(["Beneficiario", "Empresa Ejemplo SA de CV"]);
    expect(c.datos.campos).toContainEqual(["RFC", "EEM010101AB1"]);
    expect(c.datos.campos.map(([k]) => k)).toEqual([
      "Beneficiario",
      "RFC",
      "Tipo de cuenta",
      "Moneda",
    ]);
  });

  it("no inventa la institución ni muestra saldos", () => {
    const todo = JSON.stringify(c);
    expect(todo).not.toMatch(/banco receptor|instituci|saldo|disponible|\$/i);
  });

  it("el pie lleva la entidad legal y la fecha de emisión", () => {
    expect(c.datos.emision).toContain(brand.company.legalName);
    expect(c.datos.emision).toContain(c.portada.fecha);
    expect(c.archivo).toBe("datos-spei-7771.pdf");
  });

  it("sin RFC no deja el campo vacío", () => {
    const sin = contenidoCaratula({ beneficiario: "Ana", clabe: CLABE });
    expect(sin.datos.campos.map(([k]) => k)).not.toContain("RFC");
  });

  it("rechaza una CLABE inválida o sin beneficiario", () => {
    expect(() => contenidoCaratula({ beneficiario: "Ana", clabe: "002010077777777772" })).toThrow();
    expect(() => contenidoCaratula({ beneficiario: " ", clabe: CLABE })).toThrow();
  });
});

describe("agruparClabe / beneficiarioDeCliente", () => {
  it("agrupa 3-3-11-1", () => expect(agruparClabe(CLABE)).toBe("002 010 07777777777 1"));
  it("usa la razón social y, si falta, el nombre", () => {
    expect(beneficiarioDeCliente({ nombre_legal: "Legal SA", nombre: "Corto" })).toBe("Legal SA");
    expect(beneficiarioDeCliente({ nombre_legal: null, nombre: "Corto" })).toBe("Corto");
  });
});
