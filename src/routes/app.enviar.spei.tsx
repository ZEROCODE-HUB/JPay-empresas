import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/portal-shell";
import { ActivaCuentaSpeiAviso } from "@/features/integraciones/components/ActivaCuentaSpeiAviso";
import { FuncionNoActiva } from "@/features/integraciones/components/FuncionNoActiva";
import { LoteSpeiCard } from "@/features/spei/components/LoteSpeiCard";
import { TransferenciasSpeiCard } from "@/features/spei/components/MovimientosSpeiCard";
import { TransferirSpeiCard } from "@/features/spei/components/TransferirSpeiCard";
import { useCuentaSpei, useTransferencias } from "@/hooks/useCobre";
import { Cargando, ErrorCarga, EstadoConsulta } from "@/shared/ui/estado-carga";

export const Route = createFileRoute("/app/enviar/spei")({
  head: () => ({ meta: [{ title: "Transferencias SPEI" }] }),
  component: Page,
});

function Page() {
  const { cuenta, subcuentas, destinatarios, lotes } = useCuentaSpei();
  const transferencias = useTransferencias("MXN");
  const error = cuenta.error ?? subcuentas.error ?? destinatarios.error;
  const habilitada = !!cuenta.data?.cuenta && cuenta.data.cuenta.conectividad !== "processing";
  return (
    <>
      <PageHeader
        title="Transferencias SPEI"
        description="Transfiere a cualquier banco de México, una a una o en lote, y guarda tus destinatarios."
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
        <ActivaCuentaSpeiAviso
          cuenta={cuenta.data}
          para="enviar transferencias SPEI, una a una o en lote (las grandes pasan por aprobación)"
        />
      ) : (
        <div className="space-y-4">
          <TransferirSpeiCard
            subcuentas={subcuentas.data ?? []}
            destinatarios={destinatarios.data ?? []}
            habilitada={habilitada}
          />
          {cuenta.data.permisos?.lotes === false ? (
            <FuncionNoActiva
              servicio="lotes_spei"
              titulo="Transferencias por lote"
              descripcion="Paga a muchos destinatarios a la vez subiendo un archivo, por ejemplo una nómina o pagos a proveedores."
              ejemplo="Por ejemplo: cuántas transferencias harías por lote y cada cuánto"
            />
          ) : (
            <EstadoConsulta q={lotes}>
              {(l) => (
                <LoteSpeiCard
                  subcuentas={subcuentas.data ?? []}
                  destinatarios={destinatarios.data ?? []}
                  lotes={l}
                  habilitada={habilitada}
                />
              )}
            </EstadoConsulta>
          )}
          <EstadoConsulta q={transferencias}>
            {(t) => <TransferenciasSpeiCard transferencias={t} />}
          </EstadoConsulta>
        </div>
      )}
    </>
  );
}
