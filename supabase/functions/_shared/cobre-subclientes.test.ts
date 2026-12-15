import { assertEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { subcuentaReceptora } from "./cobre-subclientes.ts";

type Sub = { id: string; moneda: string | null };

/** Supabase mínimo: lista de subcuentas y la RPC que crea la «Operativa». */
function sbFalso(subs: Sub[]) {
  const rpc: { fn: string; args: unknown }[] = [];
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    order: () => Promise.resolve({ data: subs, error: null }),
  };
  const sb = {
    from: () => consulta,
    rpc: (fn: string, args: unknown) => {
      rpc.push({ fn, args });
      return Promise.resolve({ data: "sub-nueva", error: null });
    },
  } as unknown as SupabaseClient;
  return { sb, rpc };
}

Deno.test("receptora: usa la primera subcuenta en pesos del cliente", async () => {
  const { sb, rpc } = sbFalso([
    { id: "usd", moneda: "USD" },
    { id: "mxn", moneda: "MXN" },
  ]);
  assertEquals(await subcuentaReceptora(sb, "L1"), "mxn");
  assertEquals(rpc.length, 0);
});

// Bug del 15/12/2026: al conectar la cuenta propia de un cliente recién dado de alta (sin
// subcuentas) la CLABE quedaba sin subcuenta y el portal seguía diciendo que la cuenta no estaba
// activa.
Deno.test("receptora: si el cliente no tiene subcuentas crea la Operativa", async () => {
  const { sb, rpc } = sbFalso([]);
  assertEquals(await subcuentaReceptora(sb, "L1"), "sub-nueva");
  assertEquals(rpc, [{ fn: "_ensure_subaccount", args: { p_legajo: "L1", p_tipo: "Operativa" } }]);
});
