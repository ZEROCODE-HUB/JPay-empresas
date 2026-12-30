import { resolveColor } from "@/brand/colors";
import { crearPdfMarca } from "@/shared/pdf-marca";
import { contenidoCaratula, type DatosCaratula } from "./caratula";

const ALTO_CAJA_CLABE = 30;

/** Descarga la carátula de la cuenta (una página) para que te paguen por SPEI. */
export async function descargarCaratulaSpeiPdf(d: DatosCaratula): Promise<void> {
  const c = contenidoCaratula(d);
  const pdf = await crearPdfMarca({ titulo: c.titulo, subtitulo: c.subtitulo });
  const { doc, margen, ancho } = pdf;
  const texto = resolveColor("foreground");
  const tenue = resolveColor("muted-foreground");
  let y = pdf.inicioY + 6;

  doc.setFillColor(...resolveColor("primary-50"));
  doc.setDrawColor(...resolveColor("primary-700"));
  doc.setLineWidth(0.6);
  doc.roundedRect(margen, y, ancho, ALTO_CAJA_CLABE, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...tenue);
  doc.text(c.etiquetaClabe, margen + 6, y + 8);
  doc.setFont("courier", "bold");
  doc.setFontSize(26);
  doc.setTextColor(...texto);
  doc.text(c.clabe, margen + ancho / 2, y + 22, { align: "center" });
  y += ALTO_CAJA_CLABE + 8;

  y = pdf.tabla({
    startY: y,
    body: c.filas,
    theme: "plain",
    styles: { fontSize: 11, cellPadding: { top: 3, bottom: 3, left: 2, right: 2 } },
    columnStyles: { 0: { cellWidth: 50, textColor: tenue }, 1: { fontStyle: "bold" } },
    alternateRowStyles: {},
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...texto);
  doc.text(c.tituloPasos, margen, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  c.pasos.forEach((paso, i) => {
    const lineas = doc.splitTextToSize(paso, ancho - 8);
    doc.text(`${i + 1}.`, margen, y);
    doc.text(lineas, margen + 6, y);
    y += lineas.length * 5 + 2;
  });
  y += 4;
  doc.setFontSize(9);
  doc.setTextColor(...tenue);
  doc.text(c.aviso, margen, y);

  const yEmision = doc.internal.pageSize.getHeight() - 24;
  doc.setFontSize(8.5);
  doc.text(c.emision, margen + ancho / 2, yEmision, { align: "center" });
  pdf.guardar(c.archivo);
}
