import * as XLSX from "xlsx";
import { formatMoney } from "@/shared/format";
import { crearPdfMarca } from "@/shared/pdf-marca";
import {
  formatFechaLinea,
  labelTipoLinea,
  prettyTipo,
  type Linea,
  type TotalesHistorial,
} from "./utils";

const nombreArchivo = (ext: string) =>
  `historial-movimientos-${new Date().toISOString().slice(0, 10)}.${ext}`;

/** Excel de las lineas filtradas: resumen arriba y una fila por linea. */
export function exportarHistorialExcel(lineas: Linea[], t: TotalesHistorial) {
  const body = lineas.map((l) => ({
    "Número de cliente": l.legajo,
    TXID: l.idTxn,
    Tipo: labelTipoLinea(l.tipoLinea),
    Operacion: prettyTipo(l.tipoOperacion),
    CLABE: l.cvu ?? "",
    Email: l.email ?? "",
    Nombre: l.nombre ?? "",
    Nombre_destino: l.nombreDestino ?? "",
    RFC: l.cuit ?? "",
    Monto: l.monto,
    Moneda: l.moneda,
    Fecha: formatFechaLinea(l.fecha),
    Estado: l.estado,
  }));
  const ws = XLSX.utils.json_to_sheet([
    { Resumen: "Ingresos", Valor: formatMoney(t.totalIngresos, { moneda: t.moneda }) },
    { Resumen: "Egresos", Valor: formatMoney(t.totalEgresos, { moneda: t.moneda }) },
    { Resumen: "Neto", Valor: formatMoney(t.totalIngresos - t.totalEgresos, { moneda: t.moneda }) },
    ...(t.lineasOtra
      ? [
          {
            Resumen: t.moneda === "USD" ? "Neto en pesos" : "Neto en dólares",
            Valor: formatMoney(t.netoOtra, { moneda: t.moneda === "USD" ? "MXN" : "USD" }),
          },
        ]
      : []),
    { Resumen: "Pendientes/Rechazados", Valor: String(t.totalPendientes) },
    {},
    ...body,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Movimientos");
  XLSX.writeFile(wb, nombreArchivo("xlsx"));
}

/** PDF de las lineas filtradas con el encabezado de marca y el numero de serie. */
export async function exportarHistorialPdf(lineas: Linea[], t: TotalesHistorial, serie: string) {
  const pdf = await crearPdfMarca({ titulo: "Reporte de movimientos", subtitulo: serie });
  let y = pdf.tabla({
    startY: pdf.inicioY,
    head: [["Ingresos", "Egresos", "Neto", "Pendientes/Rechazados"]],
    body: [
      [
        formatMoney(t.totalIngresos, { moneda: t.moneda }),
        formatMoney(t.totalEgresos, { moneda: t.moneda }),
        formatMoney(t.totalIngresos - t.totalEgresos, { moneda: t.moneda }) +
          (t.lineasOtra
            ? ` (${formatMoney(t.netoOtra, { signo: true, moneda: t.moneda === "USD" ? "MXN" : "USD" })})`
            : ""),
        String(t.totalPendientes),
      ],
    ],
  });
  y = pdf.tabla({
    startY: y,
    head: [["TXID", "Fecha", "Tipo", "Operación", "Nombre destino", "RFC", "Monto", "Estado"]],
    body: lineas.map((l) => [
      l.idTxn,
      formatFechaLinea(l.fecha),
      labelTipoLinea(l.tipoLinea),
      prettyTipo(l.tipoOperacion),
      l.nombreDestino ?? "-",
      l.cuit ?? "-",
      formatMoney(l.monto, { moneda: l.moneda }),
      l.estado,
    ]),
    styles: { fontSize: 7 },
  });
  pdf.guardar(nombreArchivo("pdf"));
}
