import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/portal-shell";
import { ActivaCuentaSpeiAviso } from "@/features/integraciones/components/ActivaCuentaSpeiAviso";
import { FuncionNoActiva } from "@/features/integraciones/components/FuncionNoActiva";
import { ClabesCard } from "@/features/spei/components/ClabesCard";
import { CobrosR2pCard } from "@/features/spei/components/CobrosR2pCard";
import { DepositosSpeiCard } from "@/features/spei/components/MovimientosSpeiCard";
import { useCuentaSpei } from "@/hooks/useCobre";
import { Cargando, ErrorCarga, EstadoConsulta } from "@/shared/ui/estado-carga";

export const Route = createFileRoute("/app/cobrar/spei")({
  head: () => ({ meta: [{ title: "Cobros por SPEI" }] }),
  component: Page,
});

function Page() {
  const { cuenta, subcuentas, depositos } = useCuentaSpei();
  const error = cuenta.error ?? subcuentas.error;
  return (
    <>
      <PageHeader
        title="Cobros por SPEI"
        description="Recibe dinero en la CLABE de tu cuenta o genera una CLABE de un solo uso, por un monto y con vencimiento, para que te paguen por transferencia."
      />
      {cuenta.isLoading || subcuentas.isLoading ? (
        <Cargando className="block h-40 w-full" />
      ) : error ? (
        <ErrorCarga
          error={error}
          onRetry={() => void (cuenta.error ? cuenta.refetch() : subcuentas.refetch())}
        />
      ) : !cuenta.data?.cuenta ? (
        <ActivaCuentaSpeiAviso cuenta={cuenta.data} para="recibir pagos por SPEI" />
      ) : (
        <div className="space-y-4">
          <ClabesCard cuenta={cuenta.data!} subcuentas={subcuentas.data ?? []} />
          {cuenta.data!.permisos?.r2p === false ? (
            <FuncionNoActiva
              servicio="cobros_spei"
              titulo="Cobros con CLABE única"
              descripcion="Genera una CLABE de un solo uso, por un monto y con vencimiento, para que tu cliente te pague por transferencia y el pago se identifique solo."
              ejemplo="Por ejemplo: cuántos cobros harías al mes"
            />
          ) : (
            <CobrosR2pCard subcuentas={subcuentas.data ?? []} habilitada={!!cuenta.data?.cuenta} />
          )}
          <EstadoConsulta q={depositos}>
            {(d) => <DepositosSpeiCard depositos={d} />}
          </EstadoConsulta>
        </div>
      )}
    </>
  );
}
