import { useState } from "react";
import { toast } from "sonner";
import { Badge, Input, Label } from "@/components/portal-shell";
import {
  ESTADOS_COBRO,
  METODOS_COBRO,
  MOTIVOS_REEMBOLSO,
  esActualizable,
  esReembolsable,
  useAccionesCobro,
  type CobroProveedor,
  type MotivoReembolso,
} from "@/shared/cobros-proveedor";
import { formatDateTime, formatMoney, parseMonto } from "@/shared/format";
import { FormDialog } from "@/shared/ui/form-dialog";

/**
 * Tabla de cobros del procesador con sus acciones: reembolsar (solo tarjeta) y volver a consultar
 * el estado de los que siguen abiertos. `detalleTecnico` (solo admin) muestra el motivo real de
 * un rechazo y el id de la orden, que pueden nombrar al proveedor.
 */
export function CobrosProveedorTabla({
  cobros,
  detalleTecnico = false,
}: {
  cobros: CobroProveedor[];
  detalleTecnico?: boolean;
}) {
  const acciones = useAccionesCobro();
  const [cobro, setCobro] = useState<CobroProveedor | null>(null);
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState<MotivoReembolso>("requested");
  const [nota, setNota] = useState("");

  // En centavos: 100.10 − 33.40 en coma flotante da 66.6999… y rechazaría 66.70.
  const disponible = cobro ? Math.round((cobro.monto - cobro.reembolsado) * 100) / 100 : 0;

  const abrir = (c: CobroProveedor) => {
    setCobro(c);
    setMonto((Math.round((c.monto - c.reembolsado) * 100) / 100).toFixed(2));
    setMotivo("requested");
    setNota("");
  };

  const reembolsar = () => {
    if (!cobro) return;
    const m = parseMonto(monto);
    if (!(m > 0) || Math.round(m * 100) > Math.round(disponible * 100)) {
      toast.error(`El monto debe ser mayor a 0 y hasta ${formatMoney(disponible)}`);
      return;
    }
    acciones.reembolsar.mutate(
      { pagoId: cobro.id, monto: m, motivo, nota: nota.trim() || undefined },
      {
        onSuccess: () => {
          toast.success("Reembolso solicitado");
          setCobro(null);
        },
        onError: (e) => toast.error((e as Error).message),
      },
    );
  };

  const actualizar = (c: CobroProveedor) =>
    acciones.actualizar.mutate(c.id, {
      onSuccess: (r) =>
        toast.success(`Estado actual: ${ESTADOS_COBRO[r.estado]?.label ?? r.estado}`),
      onError: (e) => toast.error((e as Error).message),
    });

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground text-left">
            <tr>
              <th className="py-2 pr-4">Fecha</th>
              <th className="py-2 pr-4">Pagador</th>
              <th className="py-2 pr-4">Medio</th>
              <th className="py-2 pr-4 text-right">Monto</th>
              <th className="py-2 pr-4">Estado</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {cobros.map((c) => {
              const e = ESTADOS_COBRO[c.estado] ?? { label: c.estado, tone: "neutral" as const };
              return (
                <tr key={c.id} className="border-t border-border align-top">
                  <td className="py-2 pr-4 text-xs whitespace-nowrap">
                    {formatDateTime(c.pagadoAt ?? c.creadoAt)}
                  </td>
                  <td className="py-2 pr-4">{c.pagador ?? "—"}</td>
                  <td className="py-2 pr-4">
                    {METODOS_COBRO[c.metodo ?? ""] ?? c.metodo ?? "Tarjeta"}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {formatMoney(c.monto, { moneda: c.moneda })}
                    {c.reembolsado > 0 && (
                      <span className="block text-xs text-muted-foreground">
                        −{formatMoney(c.reembolsado, { moneda: c.moneda })}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    <Badge tone={e.tone}>{e.label}</Badge>
                    {c.contracargo && <AvisoContracargo {...c.contracargo} />}
                    {detalleTecnico && c.motivo && (
                      <span className="block mt-1 text-[11px] text-danger-600 break-words max-w-xs">
                        {c.motivo}
                      </span>
                    )}
                    {detalleTecnico && c.ordenId && (
                      <span className="block mt-0.5 text-[11px] font-mono text-muted-foreground">
                        Orden {c.ordenId}
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right whitespace-nowrap space-x-3">
                    {esActualizable(c) && (
                      <button
                        type="button"
                        className="text-xs font-semibold text-secondary hover:underline disabled:opacity-50"
                        disabled={acciones.actualizar.isPending}
                        onClick={() => actualizar(c)}
                      >
                        Actualizar estado
                      </button>
                    )}
                    {esReembolsable(c) && (
                      <button
                        type="button"
                        className="text-xs font-semibold text-danger-600 hover:underline"
                        onClick={() => abrir(c)}
                      >
                        Reembolsar
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FormDialog
        open={!!cobro}
        onClose={() => setCobro(null)}
        title="Reembolsar cobro"
        description={
          cobro
            ? `Disponible para reembolsar: ${formatMoney(disponible, { moneda: cobro.moneda })}`
            : undefined
        }
        submitLabel={acciones.reembolsar.isPending ? "Enviando…" : "Reembolsar"}
        isSubmitting={acciones.reembolsar.isPending}
        onSubmit={reembolsar}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="reemb-monto">Monto</Label>
            <Input
              id="reemb-monto"
              className="mt-1"
              inputMode="decimal"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="reemb-motivo">Motivo</Label>
            <select
              id="reemb-motivo"
              className="mt-1 w-full h-10 px-3 rounded-md border border-input bg-card text-sm"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value as MotivoReembolso)}
            >
              {MOTIVOS_REEMBOLSO.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="reemb-nota">Nota interna (opcional)</Label>
            <Input
              id="reemb-nota"
              className="mt-1"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </div>
        </div>
      </FormDialog>
    </>
  );
}

const CONTRACARGO: Record<string, string> = {
  created: "Contracargo abierto",
  pending: "Contracargo pendiente",
  in_review: "Contracargo en revisión",
  won: "Contracargo ganado",
  lost: "Contracargo perdido",
};

/** Aviso de contracargo: mientras esté abierto, el plazo para presentar pruebas. */
function AvisoContracargo({ estado, venceAt }: { estado: string; venceAt: string | null }) {
  const abierto = estado === "created" || estado === "pending";
  return (
    <span className="block mt-1 text-[11px] font-semibold">
      <Badge tone={estado === "won" ? "success" : abierto || estado === "lost" ? "danger" : "warn"}>
        {CONTRACARGO[estado] ?? `Contracargo ${estado}`}
      </Badge>
      {abierto && venceAt && (
        <span className="block text-danger-600 mt-0.5">
          Presenta pruebas antes del {formatDateTime(venceAt)}
        </span>
      )}
    </span>
  );
}
