import * as XLSX from "xlsx";
import { toast } from "sonner";
import { formatMoney } from "@/shared/format";
import { crearPdfMarca } from "@/shared/pdf-marca";
import type { Mov, Sub } from "./types";

/** Copia la CLABE al portapapeles y avisa con un toast. */
export const copiarClabe = async (clabe: string) => {
  if (!clabe) {
    toast.error("La subcuenta no tiene CLABE asignada");
    return;
  }
  try {
    await navigator.clipboard.writeText(clabe);
    toast.success("CLABE copiada");
  } catch {
    toast.error("No se pudo copiar la CLABE");
  }
};

/** Descarga el reporte de movimientos de la subcuenta en Excel o PDF. */
export async function descargarReporteSubcuenta(sub: Sub, moves: Mov[], formato: "excel" | "pdf") {
  const nombre = (sub.n || sub.cbu || "subcuenta").replace(/\s+/g, "_");
  if (formato === "excel") {
    const ws = XLSX.utils.json_to_sheet([
      { Subcuenta: sub.n, CLABE: sub.cbu, Estado: sub.e, Tipo: sub.tipo, Email: sub.email },
      {},
      ...moves.map((m) => ({
        Fecha: m.fecha,
        Hora: m.hora,
        Tipo: m.tipo === "ingreso" ? "Ingreso" : "Egreso",
        Concepto: m.titulo,
        TXID: m.txid,
        "CLABE contraparte": m.cbu,
        Monto: m.monto,
      })),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Movimientos");
    XLSX.writeFile(wb, `subcuenta-${nombre}.xlsx`);
    toast.success("Reporte Excel descargado");
  } else {
    const pdf = await crearPdfMarca({
      titulo: `Subcuenta ${sub.n || sub.cbu}`,
      subtitulo: `Estado: ${sub.e} · CLABE: ${sub.cbu || "—"}`,
    });
    pdf.tabla({
      startY: pdf.inicioY,
      head: [["Fecha", "Hora", "Tipo", "Concepto", "TXID", "Monto"]],
      body: moves.map((m) => [
        m.fecha,
        m.hora,
        m.tipo === "ingreso" ? "Ingreso" : "Egreso",
        m.titulo,
        m.txid,
        formatMoney(m.monto),
      ]),
      styles: { fontSize: 7 },
    });
    pdf.guardar(`subcuenta-${nombre}.pdf`);
    toast.success("Reporte PDF descargado");
  }
}
