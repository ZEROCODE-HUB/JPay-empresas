import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { CobreError } from "./cobre.ts";
import type { ConexionCobre } from "./cobre-servidor.ts";
import { emitirCobroR2p, MOTIVO_SIN_R2P, rechazoDefinitivo } from "./cobre-r2p.ts";

Deno.test("r2p: rechazo definitivo vs. sin respuesta clara", () => {
  assertEquals(rechazoDefinitivo(new CobreError(422, "x", "MM002")), true);
  assertEquals(rechazoDefinitivo(new CobreError(500, "x", "G005")), true);
  assertEquals(rechazoDefinitivo(new CobreError(503, "x")), false);
  assertEquals(rechazoDefinitivo(new CobreError(429, "x")), false);
  assertEquals(rechazoDefinitivo(new Error("x")), false);
});

// Bug del 15/12/2026: la cuenta del cliente no tenía los cobros con CLABE (G005) y el cobro se
// quedó en «Generando CLABE» reintentándose cada 5 minutos.
Deno.test("r2p: con G005 el cobro queda «No generado» y se anota el permiso", async () => {
  const updates: unknown[] = [];
  const rpc: unknown[] = [];
  const sb = {
    from: () => ({
      update: (v: unknown) => {
        updates.push(v);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
    rpc: (fn: string, args: unknown) => {
      rpc.push({ fn, args });
      return Promise.resolve({ data: null, error: null });
    },
  } as unknown as SupabaseClient;
  const conexion = {
    modo: "prueba",
    instanciaId: "inst-1",
    cliente: {
      post: () => Promise.reject(new CobreError(500, "feature not active", "G005")),
    },
  } as unknown as ConexionCobre;
  const fila = {
    id: "c1",
    external_id: "R2P1",
    estado: "creando",
    contraparte_externa_id: "cp_1",
    cuenta_destino_externa_id: "acc_1",
    monto: 10,
    concepto: "Cobro",
    valido_hasta: new Date(Date.now() + 3_600_000).toISOString(),
  };

  await assertRejects(() => emitirCobroR2p(sb, conexion, fila), CobreError);

  assertEquals(rpc, [
    {
      fn: "cobre_permisos_fijar",
      args: { p_modo: "prueba", p_conexion: "inst-1", p_permisos: { r2p: false } },
    },
  ]);
  const marca = updates[0] as Record<string, unknown>;
  assertEquals([marca.estado, marca.codigo, marca.motivo], ["error_envio", "G005", MOTIVO_SIN_R2P]);
});
