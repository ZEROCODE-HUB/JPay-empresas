import { crearPdfMarca } from "@/shared/pdf-marca";
import {
  formatearMonto,
  formatearFechaComprobante,
  limpiarIdentificador,
  nombreArchivoComprobante,
  type DatosComprobante,
} from "./comprobante";
import { resolveColor } from "@/brand/colors";

type Seccion = { titulo: string; filas: [string, string][] };

/** Secciones del comprobante (las mismas que la imagen que se comparte). */
export function seccionesComprobante(d: DatosComprobante): Seccion[] {
  const moneda = d.moneda ?? "MXN";
  const detalle: [string, string][] = [
    ["Estado", d.estado || "—"],
    ["ID de transacción", d.txid || "—"],
  ];
  if (d.comision) detalle.push(["Comisión", formatearMonto(d.comision, moneda)]);
  if (d.impuesto) detalle.push(["IVA", formatearMonto(d.impuesto, moneda)]);
  if (d.red) detalle.push(["Red", d.red]);
  if (d.claveRastreo) detalle.push(["Clave de rastreo", d.claveRastreo]);
  if (d.uetr) detalle.push(["UETR (SWIFT)", d.uetr]);
  if (d.concepto) detalle.push(["Concepto", d.concepto]);

  const desde: [string, string][] = [
    ["Nombre", d.desde.nombre || "—"],
    ["RFC", limpiarIdentificador(d.desde.rfc) || "—"],
  ];
  if (d.desde.clabe) desde.push(["CLABE", d.desde.clabe]);
  const hacia: [string, string][] = [
    ["Nombre", d.hacia.nombre || "—"],
    ["RFC", limpiarIdentificador(d.hacia.rfc) || "—"],
    [moneda === "USD" ? "Cuenta" : "CLABE", d.hacia.clabe || "—"],
  ];
  if (d.hacia.banco) hacia.push(["Banco", d.hacia.banco]);

  return [
    { titulo: "Desde", filas: desde },
    { titulo: "Hacia", filas: hacia },
    { titulo: "Detalle", filas: detalle },
  ];
}

/** Descarga el comprobante en PDF con el encabezado y el pie de la marca. */
export async function descargarComprobantePdf(d: DatosComprobante): Promise<void> {
  const pdf = await crearPdfMarca({
    titulo: "Comprobante de transferencia",
    subtitulo: formatearFechaComprobante(d.fecha),
  });
  const { doc, margen, ancho } = pdf;
  const derecha = margen + ancho;
  let y = pdf.inicioY + 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...resolveColor("muted-foreground"));
  doc.text("Enviaste dinero", margen, y);
  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...resolveColor("primary-700"));
  doc.text(formatearMonto(d.monto, d.moneda), margen, y);
  y += 8;

  for (const s of seccionesComprobante(d)) {
    y = pdf.tabla({
      startY: y,
      head: [[{ content: s.titulo, colSpan: 2 }]],
      body: s.filas,
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 55 } },
    });
  }

  if (d.cep?.startsWith("https://")) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...resolveColor("foreground"));
    doc.text("Comprobante oficial (CEP):", margen, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...resolveColor("secondary"));
    doc.textWithLink("Ver en Banxico", derecha - doc.getTextWidth("Ver en Banxico"), y, {
      url: d.cep,
    });
    y += 10;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...resolveColor("muted-foreground"));
  doc.text("Comprobante no válido como factura", margen + ancho / 2, y, { align: "center" });
  pdf.guardar(nombreArchivoComprobante(d, "pdf"));
}
