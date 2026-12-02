import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfirmDialog } from "./confirm-dialog";
import { FormDialog } from "./form-dialog";

afterEach(cleanup);

/** Hace lo mismo que el traductor de Chrome: cambia cada texto suelto por un <font> con el texto. */
function traducirComoChrome(raiz: HTMLElement) {
  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const textos: Text[] = [];
  while (recorrido.nextNode()) textos.push(recorrido.currentNode as Text);
  for (const texto of textos) {
    const font = document.createElement("font");
    font.textContent = texto.data;
    texto.replaceWith(font);
  }
}

const sinTerminar = () => new Promise<void>(() => {});

describe("diálogos con la página traducida por Chrome", () => {
  it("FormDialog muestra el spinner al guardar sin tumbar la página", async () => {
    const { container } = render(
      <FormDialog open onClose={() => {}} title="Nueva comisión" onSubmit={sinTerminar}>
        <input aria-label="campo" />
      </FormDialog>,
    );
    traducirComoChrome(container);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    });

    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();
  });

  it("ConfirmDialog muestra el spinner al confirmar sin tumbar la página", async () => {
    const { container } = render(
      <ConfirmDialog
        open
        onClose={() => {}}
        onConfirm={sinTerminar}
        title="Habilitar comisión"
        message="¿Seguro?"
        confirmLabel="Habilitar"
      />,
    );
    traducirComoChrome(container);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Habilitar" }));
    });

    expect(screen.getByRole("button", { name: "Habilitar" })).toBeDisabled();
  });
});
