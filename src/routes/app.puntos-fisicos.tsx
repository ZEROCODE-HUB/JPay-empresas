import { createFileRoute } from "@tanstack/react-router";
import { RequiereEcartPay } from "@/features/integraciones/components/RequiereEcartPay";
import { PuntosFisicosPanel } from "@/shared/ui/puntos-fisicos-panel";

export const Route = createFileRoute("/app/puntos-fisicos")({
  head: () => ({ meta: [{ title: "Terminal Punto de Venta" }] }),
  component: Page,
});

function Page() {
  return (
    <RequiereEcartPay
      titulo="Terminal Punto de Venta"
      descripcion="Cobra con tarjeta en tu local."
      aviso="Para usar la terminal punto de venta primero activa los cobros con tarjeta en"
    >
      {(comercioId) => (
        <PuntosFisicosPanel
          comercioId={comercioId}
          titulo="Terminal Punto de Venta"
          descripcion="Cobra con tarjeta en tu local y ve lo que vendiste en cada sucursal y caja."
        />
      )}
    </RequiereEcartPay>
  );
}
