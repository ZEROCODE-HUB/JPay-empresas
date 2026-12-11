import { describe, expect, it, vi } from "vitest";
import { brand } from "@/brand/brand";
import { crearPdfMarca } from "./pdf-marca";

describe("crearPdfMarca", () => {
  it("pone encabezado y pie con la marca y el número de página en cada hoja", async () => {
    const pdf = await crearPdfMarca({ titulo: "Reporte de prueba", subtitulo: "01/12 al 11/12" });
    pdf.tabla({
      startY: pdf.inicioY,
      head: [["Fecha", "Monto"]],
      body: Array.from({ length: 90 }, (_, i) => [`Día ${i + 1}`, "$10.00"]),
    });
    const save = vi.spyOn(pdf.doc, "save").mockImplementation(() => pdf.doc);
    pdf.guardar("reporte.pdf");

    const paginas = pdf.doc.getNumberOfPages();
    expect(paginas).toBeGreaterThan(1);
    expect(save).toHaveBeenCalledWith("reporte.pdf");
    const contenido = pdf.doc.output();
    expect(contenido).toContain("Reporte de prueba");
    expect(contenido).toContain(`${brand.name} · ${brand.tagline}`);
    expect(contenido).toContain(`Página ${paginas} de ${paginas}`);
  });
});
