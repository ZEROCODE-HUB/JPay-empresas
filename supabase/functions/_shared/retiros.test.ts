import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  MENSAJE_RETIROS_EN_ACTIVACION,
  mensajeErrorRetiro,
  retirosEnActivacion,
} from "./retiros.ts";

Deno.test("retiros: sin el permiso del código la función está en activación", () => {
  assertEquals(retirosEnActivacion(["read_withdrawals", "write_payment_methods"]), true);
  assertEquals(retirosEnActivacion(null), true);
  assertEquals(retirosEnActivacion(["write_otp"]), false);
});

// Bug del 11/12/2026: el portal decía «Falta el permiso… vuelve a activar los cobros con tarjeta»,
// pero el permiso lo tiene que habilitar el procesador; reconectar no lo arregla.
Deno.test(
  "retiros: un 403 se explica sin el proveedor al comercio y con el motivo al admin",
  () => {
    const cliente = mensajeErrorRetiro(403, "Forbidden", false);
    assertEquals(cliente, MENSAJE_RETIROS_EN_ACTIVACION);
    assert(!/ecart/i.test(cliente));
    const admin = mensajeErrorRetiro(403, "Forbidden", true);
    assert(admin.includes("write_otp") && admin.includes("Forbidden"));
    assert(!/ecart/i.test(mensajeErrorRetiro(500, "boom", false)));
  },
);
