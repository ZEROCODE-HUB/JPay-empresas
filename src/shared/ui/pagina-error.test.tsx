import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PaginaError, PaginaNoEncontrada } from "./pagina-error";

afterEach(cleanup);

const restosEnIngles = /page|found|home|try again|went wrong|didn't|doesn't|moved/i;

describe("páginas de error", () => {
  it("la página no encontrada está toda en español", () => {
    const { container } = render(<PaginaNoEncontrada />);
    expect(screen.getByText("Página no encontrada")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir al inicio" }).getAttribute("href")).toBe("/");
    expect(container.textContent).not.toMatch(restosEnIngles);
  });

  it("la página de error está toda en español y Reintentar avisa", () => {
    const onRetry = vi.fn();
    const { container } = render(<PaginaError onRetry={onRetry} />);
    expect(screen.getByText("No se pudo cargar la página")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(container.textContent).not.toMatch(restosEnIngles);
  });
});
