/**
 * Exportación del reporte de cobros (Excel con una hoja por corte y PDF con el resumen).
 *
 * Archivo compartido: es idéntico en los repos del panel admin y del portal empresas (`npm run shared:check`).
 */
import * as XLSX from "xlsx";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "./format";
import { crearPdfMarca } from "./pdf-marca";
import {
  etiquetaMetodo,
  etiquetaPunto,
  filasDetalleCobros,
  type ReporteCobros,
} from "./reporte-cobros";

const nombreArchivo = (r: ReporteCobros, ext: string) =>
  `reporte-cobros-${r.desde}-a-${r.hasta}.${ext}`;

function filasResumen(r: ReporteCobros) {
  const s = r.resumen;
  return [
    { Concepto: "Período", Valor: `${formatDate(r.desde)} al ${formatDate(r.hasta)}` },
    { Concepto: "Cobros", Valor: s.cantidad },
    { Concepto: "Cobrado", Valor: s.cobrado },
    { Concepto: "Comisión del proveedor", Valor: s.comision },
    { Concepto: "Neto", Valor: s.neto },
    { Concepto: "Reembolsado", Valor: s.reembolsado },
    { Concepto: "Contracargos", Valor: s.contracargos },
    { Concepto: "Monto en contracargos", Valor: s.contracargosMonto },
    { Concepto: "Pendientes de pago", Valor: s.pendientes },
    { Concepto: "Cobros sin conciliar", Valor: s.sinConciliar },
  ];
}

/** Excel con hojas Resumen, Por día, Por medio, Por punto, (Por comercio) y Detalle. */
export function exportarReporteCobrosExcel(r: ReporteCobros, conComercio = false) {
  const wb = XLSX.utils.book_new();
  const hoja = (nombre: string, filas: Record<string, unknown>[]) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filas), nombre);

  hoja("Resumen", filasResumen(r));
  hoja(
    "Por día",
    r.porDia.map((d) => ({
      Fecha: formatDate(d.fecha),
      Cobros: d.cantidad,
      Monto: d.monto,
      Comision: d.comision,
      Reembolsado: d.reembolsado,
    })),
  );
  hoja(
    "Por medio",
    r.porMetodo.map((m) => ({
      Medio: etiquetaMetodo(m.metodo),
      Cobros: m.cantidad,
      Monto: m.monto,
      Comision: m.comision,
      Reembolsado: m.reembolsado,
    })),
  );
  hoja(
    "Por punto",
    r.porSucursal.map((p) => ({
      Punto: etiquetaPunto(p.sucursal, p.caja),
      Cobros: p.cantidad,
      Monto: p.monto,
      Comision: p.comision,
    })),
  );
  if (conComercio) {
    hoja(
      "Por comercio",
      r.porComercio.map((c) => ({
        Comercio: c.comercio ?? "",
        Cobros: c.cantidad,
        Monto: c.monto,
        Comision: c.comision,
        Neto: c.neto,
        Reembolsado: c.reembolsado,
      })),
    );
  }
  hoja("Detalle", filasDetalleCobros(r.detalle, formatDateTime, conComercio));
  XLSX.writeFile(wb, nombreArchivo(r, "xlsx"));
}

/** PDF con el encabezado de marca, el resumen y los cortes por medio, punto y comercio. */
export async function exportarReporteCobrosPdf(r: ReporteCobros, conComercio = false) {
  const pdf = await crearPdfMarca({
    titulo: "Reporte de cobros",
    subtitulo: `${formatDate(r.desde)} al ${formatDate(r.hasta)}`,
  });
  const s = r.resumen;
  let y = pdf.inicioY;
  const tabla = (opts: Parameters<typeof pdf.tabla>[0]) => (y = pdf.tabla({ startY: y, ...opts }));

  tabla({
    head: [["Cobros", "Cobrado", "Comisión", "Neto", "Reembolsado", "Contracargos"]],
    body: [
      [
        formatNumber(s.cantidad),
        formatMoney(s.cobrado),
        formatMoney(s.comision),
        formatMoney(s.neto),
        formatMoney(s.reembolsado),
        formatNumber(s.contracargos),
      ],
    ],
  });
  tabla({
    head: [["Medio", "Cobros", "Monto", "Comisión", "Reembolsado"]],
    body: r.porMetodo.map((m) => [
      etiquetaMetodo(m.metodo),
      formatNumber(m.cantidad),
      formatMoney(m.monto),
      formatMoney(m.comision),
      formatMoney(m.reembolsado),
    ]),
  });
  tabla({
    head: [["Punto de cobro", "Cobros", "Monto", "Comisión"]],
    body: r.porSucursal.map((p) => [
      etiquetaPunto(p.sucursal, p.caja),
      formatNumber(p.cantidad),
      formatMoney(p.monto),
      formatMoney(p.comision),
    ]),
  });
  if (conComercio) {
    tabla({
      head: [["Comercio", "Cobros", "Monto", "Comisión", "Neto"]],
      body: r.porComercio.map((c) => [
        c.comercio ?? "—",
        formatNumber(c.cantidad),
        formatMoney(c.monto),
        formatMoney(c.comision),
        formatMoney(c.neto),
      ]),
    });
  }
  tabla({
    head: [["Fecha", "Cobros", "Monto", "Comisión", "Reembolsado"]],
    body: r.porDia
      .filter((d) => d.cantidad > 0 || d.reembolsado > 0)
      .map((d) => [
        formatDate(d.fecha),
        formatNumber(d.cantidad),
        formatMoney(d.monto),
        formatMoney(d.comision),
        formatMoney(d.reembolsado),
      ]),
  });
  pdf.guardar(nombreArchivo(r, "pdf"));
}
