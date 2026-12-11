import { assertEquals } from "jsr:@std/assert@1";
import { errorMontoMinimo } from "./montos.ts";

Deno.test("errorMontoMinimo: rechaza pesos por debajo del mínimo", () => {
  assertEquals(errorMontoMinimo(5, 10, "MXN"), "El monto mínimo es $10.00 MXN");
  assertEquals(errorMontoMinimo(9.99, 10, "MXN"), "El monto mínimo es $10.00 MXN");
});

Deno.test("errorMontoMinimo: deja pasar el mínimo exacto, otra moneda o sin mínimo", () => {
  assertEquals(errorMontoMinimo(10, 10, "MXN"), null);
  assertEquals(errorMontoMinimo(1, 10, "USD"), null);
  assertEquals(errorMontoMinimo(1, 0, "MXN"), null);
});
