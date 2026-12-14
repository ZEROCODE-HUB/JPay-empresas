import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase", "migrations");
const migraciones = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();
const sinComentarios = (sql: string) => sql.replace(/--.*$/gm, "");

describe("migración 1083: solo los admin_users explícitos son backoffice", () => {
  const sql = sinComentarios(readFileSync(join(dir, "1083_admin_solo_explicito.sql"), "utf8"));

  it("quita el trigger que volvía administrador a cualquier usuario nuevo de Auth", () => {
    expect(sql).toMatch(/drop trigger if exists on_auth_admin_user_created on auth\.users/i);
  });

  it("deja la función sin efecto: no inserta en admin_users", () => {
    expect(sql).toMatch(/create or replace function public\.handle_new_admin_user\(\)/i);
    expect(sql).not.toMatch(/insert\s+into\s+public\.admin_users/i);
  });

  it("ninguna migración posterior vuelve a crear el trigger", () => {
    const posteriores = migraciones.filter((f) => f > "1083");
    for (const f of posteriores) {
      const texto = sinComentarios(readFileSync(join(dir, f), "utf8"));
      expect(texto, f).not.toMatch(
        /create\s+(or\s+replace\s+)?trigger\s+on_auth_admin_user_created/i,
      );
    }
  });
});
