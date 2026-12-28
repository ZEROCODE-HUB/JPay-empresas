import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { datosAltaConFicha, faltaEnAlta, patronCorreoExacto } from "./alta-cliente.ts";

Deno.test("faltaEnAlta: empresa sin RFC pide los datos de la empresa, sin jerga", () => {
  const msg = faltaEnAlta({ tipoCuenta: "juridica", nombre: "ACME", taxId: "" });
  assertStringIncludes(msg ?? "", "Completa los datos de tu empresa");
  assertEquals(msg?.includes("tipoCuenta"), false);
});

Deno.test("faltaEnAlta: persona física sin RFC pide sus datos personales", () => {
  const msg = faltaEnAlta({ tipoCuenta: "fisica", nombre: "Ana", taxId: "" });
  assertStringIncludes(msg ?? "", "datos personales");
});

Deno.test("faltaEnAlta: sin tipo de cuenta lo explica", () => {
  assertStringIncludes(faltaEnAlta({ tipoCuenta: "", nombre: "x", taxId: "y" }) ?? "", "empresa");
});

Deno.test("faltaEnAlta: completo no devuelve error", () => {
  assertEquals(
    faltaEnAlta({ tipoCuenta: "juridica", nombre: "ACME", taxId: "AAA010101AAA" }),
    null,
  );
});

Deno.test("datosAltaConFicha: lo que falta en el envío se toma de la ficha guardada", () => {
  const d = datosAltaConFicha(
    { tipoCuenta: undefined, nombre: " ", taxId: "" },
    { tipo_persona: "juridica", nombre: "ACME SA", tax_id: "AAA010101AAA" },
  );
  assertEquals(d, { tipoCuenta: "juridica", nombre: "ACME SA", taxId: "AAA010101AAA" });
});

Deno.test("datosAltaConFicha: lo enviado manda sobre la ficha", () => {
  const d = datosAltaConFicha(
    { tipoCuenta: "juridica", nombre: "Nueva", taxId: "BBB010101BBB" },
    { tipo_persona: "juridica", nombre: "Vieja", tax_id: "AAA010101AAA" },
  );
  assertEquals(d.nombre, "Nueva");
  assertEquals(d.taxId, "BBB010101BBB");
});

Deno.test("patronCorreoExacto: escapa comodines y deja el resto igual", () => {
  assertEquals(patronCorreoExacto(" Ana_Lopez%1@Mail.com "), "Ana\\_Lopez\\%1@Mail.com");
  assertEquals(patronCorreoExacto("ana@mail.com"), "ana@mail.com");
});
