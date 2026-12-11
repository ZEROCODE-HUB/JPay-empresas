import { describe, expect, it } from "vitest";
import { resumenRango } from "./rango-fechas";

describe("resumenRango", () => {
  it("muestra el rango elegido y cuántos días abarca", () => {
    expect(resumenRango("2026-12-01", "2026-12-11")).toEqual({
      texto: "Del 01/12/2026 al 11/12/2026 · 11 días",
      error: false,
    });
    expect(resumenRango("2026-12-05", "2026-12-05")?.texto).toBe(
      "Del 05/12/2026 al 05/12/2026 · 1 día",
    );
  });

  it("avisa si falta una fecha o si están al revés", () => {
    expect(resumenRango("", "")).toBeNull();
    expect(resumenRango("2026-12-01", "")).toEqual({
      texto: "Elige las dos fechas.",
      error: false,
    });
    expect(resumenRango("2026-12-11", "2026-12-01")?.error).toBe(true);
  });
});
