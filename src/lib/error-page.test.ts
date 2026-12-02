import { describe, expect, it } from "vitest";
import { renderErrorPage } from "./error-page";

describe("renderErrorPage", () => {
  it("se declara en español de México para que el navegador no la traduzca", () => {
    const html = renderErrorPage();
    expect(html).toContain('<html lang="es-MX">');
    expect(html).toContain("No se pudo cargar la página");
    expect(html).not.toMatch(/Try again|Go home/);
  });
});
