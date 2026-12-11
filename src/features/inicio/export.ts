import * as XLSX from "xlsx";
import { toast } from "sonner";
import { formatMoney } from "@/shared/format";
import { crearPdfMarca } from "@/shared/pdf-marca";
import type { FilaDia, KpisDashboard } from "./utils";

/** Filas de resumen (las mismas cifras que las tarjetas del Inicio). */
function resumen(kpis: KpisDashboard): [string, string][] {
  return [
    ["Saldo total (pesos)", formatMoney(kpis.saldo)],
    ...(kpis.hayUsd
      ? ([["Saldo en dólares", formatMoney(kpis.saldoUsd, { moneda: "USD" })]] as [
          string,
          string,
        ][])
      : []),
    ["Depósitos", formatMoney(kpis.depositos)],
    ["Salidas", formatMoney(kpis.salidas)],
    ["Comisiones e IVA", formatMoney(kpis.comisiones)],
    [
      kpis.tarjetaPruebas ? "Cobros con tarjeta (de prueba)" : "Cobros con tarjeta",
      formatMoney(kpis.cobrosLink),
    ],
    ["Cuentas", String(kpis.cuentas)],
  ];
}

/** Exporta los KPIs y los totales por día del período a Excel o PDF. */
export async function exportarDashboard(
  fmt: "xlsx" | "pdf",
  filas: FilaDia[],
  kpis: KpisDashboard,
  periodLabel: string,
) {
  const rows = filas.map((f) => ({
    Fecha: f.date,
    Depósitos: f.depositos,
    "Cobros con tarjeta": f.linkPago,
    Total: f.total,
  }));
  if (fmt === "xlsx") {
    const ws = XLSX.utils.json_to_sheet([
      ...resumen(kpis).map(([Resumen, Valor]) => ({ Resumen, Valor })),
      {},
      ...rows,
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Dashboard");
    XLSX.writeFile(wb, `dashboard-movimientos-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Excel descargado");
  } else {
    const pdf = await crearPdfMarca({ titulo: "Resumen de movimientos", subtitulo: periodLabel });
    const y = pdf.tabla({
      startY: pdf.inicioY,
      head: [["Indicador", "Valor"]],
      body: resumen(kpis),
    });
    pdf.tabla({
      startY: y,
      head: [["Fecha", "Depósitos", "Cobros con tarjeta", "Total"]],
      body: rows.map((r) => [
        r.Fecha,
        formatMoney(r.Depósitos),
        formatMoney(r["Cobros con tarjeta"]),
        formatMoney(r.Total),
      ]),
      styles: { fontSize: 7 },
    });
    pdf.guardar(`dashboard-movimientos-${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success("PDF descargado");
  }
}
