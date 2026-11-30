import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/portal-shell";
import { ActivaCuentaSpeiAviso } from "@/features/integraciones/components/ActivaCuentaSpeiAviso";
import { FuncionNoActiva } from "@/features/integraciones/components/FuncionNoActiva";
import { EnviarDolaresCard } from "@/features/dolares/components/EnviarDolaresCard";
import { EnviosDolaresCard } from "@/features/dolares/components/MovimientosDolares";
import { useCuentaSpei, useTransferencias } from "@/hooks/useCobre";
import { Cargando, ErrorCarga, EstadoConsulta } from "@/shared/ui/estado-carga";

export const Route = createFileRoute("/app/enviar/dolares")({
  head: () => ({ meta: [{ title: "Envíos en dólares" }] }),
  component: Page,
});

function Page() {
  const { cuenta, subcuentas, destinatarios } = useCuentaSpei();
  const transferencias = useTransferencias("USD");
  const error = cuenta.error ?? subcuentas.error ?? destinatarios.error;
  // Dólares: con la cuenta de la plataforma o, en cuenta propia, cuando se activan sus Balances.
  const sinDolares = !!cuenta.data?.cuenta && cuenta.data.dolares === false;
  const habilitada = !!cuenta.data?.cuenta && !sinDolares;
  return (
    <>
      <PageHeader
        title="Envíos en dólares"
        description="Paga a cuentas en Estados Unidos (Fedwire) o en otros países (SWIFT) con tu saldo en dólares."
      />
      {cuenta.isLoading || subcuentas.isLoading || destinatarios.isLoading ? (
        <Cargando className="block h-40 w-full" />
      ) : error ? (
        <ErrorCarga
          error={error}
          onRetry={() =>
            void Promise.all([cuenta.refetch(), subcuentas.refetch(), destinatarios.refetch()])
          }
        />
      ) : !cuenta.data?.cuenta ? (
        <ActivaCuentaSpeiAviso cuenta={cuenta.data} para="enviar dólares" />
      ) : (
        <div className="space-y-4">
          {sinDolares && (
            <FuncionNoActiva
              servicio="dolares"
              titulo="Cuenta en dólares"
              descripcion="Convierte pesos a dólares y paga a cuentas en Estados Unidos (Fedwire) o en otros países (SWIFT)."
              ejemplo="Por ejemplo: a qué países pagarías y cuánto al mes"
            />
          )}
          <EnviarDolaresCard
            subcuentas={subcuentas.data ?? []}
            destinatarios={destinatarios.data ?? []}
            habilitada={habilitada}
          />
          <EstadoConsulta q={transferencias}>
            {(t) => <EnviosDolaresCard envios={t} />}
          </EstadoConsulta>
        </div>
      )}
    </>
  );
}
