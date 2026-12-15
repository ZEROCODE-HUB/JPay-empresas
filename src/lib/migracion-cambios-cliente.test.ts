import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "1084_cambios_cliente_tiempo_real.sql"),
  "utf8",
).replace(/--.*$/gm, "");

describe("migración 1084: avisos en tiempo real de la cuenta SPEI", () => {
  it("cada cliente solo lee sus marcas y las generales (RLS), y nadie escribe desde el portal", () => {
    expect(sql).toMatch(/alter table public\.cambios_cliente enable row level security/i);
    expect(sql).toMatch(/revoke all on public\.cambios_cliente from anon, authenticated/i);
    expect(sql).toMatch(/cliente_legajo = public\.current_cliente_legajo\(\)/i);
    expect(sql).not.toMatch(/grant (insert|update|delete|all)[^;]*cambios_cliente/i);
  });

  it("la tabla va en la publicación de Realtime con la fila completa", () => {
    expect(sql).toMatch(/alter publication supabase_realtime add table public\.cambios_cliente/i);
    expect(sql).toMatch(/replica identity full/i);
  });

  it("marca los cambios de cuentas, altas, instancias y permisos", () => {
    for (const tabla of [
      "cobre_cuentas",
      "cobre_subclientes",
      "cobre_instancias",
      "cobre_permisos",
    ]) {
      expect(sql).toMatch(
        new RegExp(`create trigger cambio_cliente[^;]*on public\\.${tabla}`, "i"),
      );
    }
  });

  it("la revisión diaria de permisos no avisa si nada cambió", () => {
    expect(sql).toMatch(/when \(old\.permisos is distinct from new\.permisos\)/i);
  });
});
