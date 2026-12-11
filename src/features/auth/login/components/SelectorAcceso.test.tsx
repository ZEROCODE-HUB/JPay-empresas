import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SelectorAcceso } from "./SelectorAcceso";

describe("SelectorAcceso", () => {
  // Hoja de pruebas del cliente (#1): los tipos de persona van con los términos de México.
  it("ofrece persona física y persona moral, en minúscula", () => {
    render(
      <SelectorAcceso
        tab="register"
        setTab={vi.fn()}
        tipoCuenta="fisica"
        setTipoCuenta={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Persona física" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Persona moral" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/jurídica/i);
  });
});
