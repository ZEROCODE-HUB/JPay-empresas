// Tests del mensaje de claves rechazadas: `npx -y deno@2.9.5 test supabase/functions/_shared/`

import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { CobreError } from "./cobre.ts";
import { CLAVES_RECHAZADAS, motivoClavesRechazadas } from "./cobre-claves.ts";

Deno.test("claves inválidas (401/403 sin cuerpo): explica qué credenciales pedir", () => {
  assertEquals(
    motivoClavesRechazadas(new CobreError(403, "No se pudo obtener el token")),
    CLAVES_RECHAZADAS,
  );
  assertEquals(motivoClavesRechazadas(new CobreError(401, "x")), CLAVES_RECHAZADAS);
  assertStringIncludes(CLAVES_RECHAZADAS, "cli_");
});

Deno.test("otro rechazo de Cobre: se muestra su motivo", () => {
  assertEquals(
    motivoClavesRechazadas(new CobreError(409, "G001: usuario bloqueado")),
    "Cobre no aceptó las claves: G001: usuario bloqueado",
  );
});

Deno.test("Cobre caído o sin red: pide reintentar", () => {
  assertStringIncludes(motivoClavesRechazadas(new CobreError(503, "caído")), "no respondió");
  assertStringIncludes(motivoClavesRechazadas(new TypeError("fetch failed")), "no respondió");
});
