import { Card } from "@/components/portal-shell";
import { useCobrosProveedor } from "@/shared/cobros-proveedor";
import { CobrosProveedorTabla } from "@/shared/ui/cobros-proveedor-tabla";
import { InfoTip } from "@/shared/ui/info-tip";

/** Cobros del comercio con tarjeta, SPEI y OXXO y reembolsos (solo tarjeta). */
export function CobrosEcartPayCard() {
  const { data = [], isLoading, error } = useCobrosProveedor({});

  return (
    <Card>
      <h2 className="font-semibold">
        Cobros recibidos
        <InfoTip className="ml-1">
          Tus 50 cobros con tarjeta más recientes (sin los que dieron error), con su estado actual.
          Debajo del monto ves lo ya reembolsado.
        </InfoTip>
      </h2>
      <p className="text-xs text-black-400 mt-1">
        Cobros de tus links de pago con tarjeta, SPEI y OXXO. Los pagos con tarjeta se pueden
        reembolsar; los de SPEI y OXXO no.
      </p>
      {isLoading ? (
        <p className="mt-4 text-sm text-black-400">Cargando…</p>
      ) : error ? (
        <p className="mt-4 text-sm text-danger-600">No se pudieron cargar los cobros.</p>
      ) : data.length === 0 ? (
        <p className="mt-4 text-sm text-black-400">Todavía no recibiste cobros.</p>
      ) : (
        <div className="mt-4">
          <CobrosProveedorTabla cobros={data} />
        </div>
      )}
    </Card>
  );
}
