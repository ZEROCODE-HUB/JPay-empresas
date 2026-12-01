import { useState } from "react";
import { CreditCard, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge, BtnOutline, Card, PageHeader } from "@/components/portal-shell";
import { CobrosTerminalCard } from "./cobros-terminal";
import {
  usePuntosFisicos,
  usePuntosFisicosMutaciones,
  type Caja,
  type Sucursal,
} from "../puntos-fisicos";
import { ConfirmDialog } from "./confirm-dialog";
import { CajaDialog, SucursalDialog } from "./puntos-fisicos-formularios";
import { SucursalCard } from "./sucursal-card";

const PASOS = [
  ["1", "Crea tu sucursal", "El local donde cobras, con sus cajas."],
  ["2", "Asigna la terminal", "Elige en qué caja está cada terminal."],
  ["3", "Cobra", "Tus cobros aparecen aquí en unos minutos."],
] as const;

type Baja = { tipo: "sucursal"; s: Sucursal } | { tipo: "caja"; c: Caja };

/**
 * Sucursales, cajas (POS) y terminales de un comercio en Ecart Pay: alta, edición, baja,
 * vínculo de terminales y sincronización. Lo usan el portal (su comercio) y el admin (el comercio
 * elegido); el comercio tiene que tener Ecart Pay conectado.
 */
export function PuntosFisicosPanel({
  comercioId,
  titulo,
  descripcion,
}: {
  comercioId: string;
  titulo: string;
  descripcion: string;
}) {
  const { data, isLoading, error } = usePuntosFisicos(comercioId);
  const m = usePuntosFisicosMutaciones(comercioId);

  const [sucursalForm, setSucursalForm] = useState<{ s: Sucursal | null } | null>(null);
  const [cajaForm, setCajaForm] = useState<{ sucursalId: string; c: Caja | null } | null>(null);
  const [baja, setBaja] = useState<Baja | null>(null);
  const ocupado =
    m.guardarSucursal.isPending ||
    m.borrarSucursal.isPending ||
    m.guardarCaja.isPending ||
    m.borrarCaja.isPending ||
    m.vincular.isPending ||
    m.sincronizar.isPending;
  const avisar = (e: unknown) => toast.error((e as Error).message);

  const sincronizar = () =>
    m.sincronizar.mutate(undefined, {
      onSuccess: (r) =>
        toast.success(
          `Actualizado: ${r.sucursales} sucursales, ${r.cajas} cajas, ${r.terminales} terminales`,
        ),
      onError: avisar,
    });

  const sucursales = data?.sucursales ?? [];
  const terminales = data?.terminales ?? [];
  // Dónde está cada terminal (sucursal › caja).
  const ubicacion = new Map<string, { sucursal: string; caja: string }>();
  for (const s of sucursales) {
    for (const c of s.cajas) {
      if (c.terminal_id) ubicacion.set(c.terminal_id, { sucursal: s.nombre, caja: c.nombre });
    }
  }

  return (
    <>
      <PageHeader
        title={titulo}
        description={descripcion}
        action={
          <BtnOutline onClick={sincronizar} disabled={ocupado}>
            <RefreshCw size={15} className={m.sincronizar.isPending ? "animate-spin" : ""} />
            Actualizar
          </BtnOutline>
        }
      />

      {isLoading ? (
        <Card className="text-sm text-muted-foreground">Cargando…</Card>
      ) : error ? (
        <Card className="text-sm text-danger-600">No se pudo cargar la información.</Card>
      ) : (
        <div className="space-y-8">
          <ol className="grid gap-3 sm:grid-cols-3 text-sm">
            {PASOS.map(([n, t, d]) => (
              <li key={n} className="flex gap-3 rounded-md border border-black-100 bg-white p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-primary-foreground">
                  {n}
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="text-xs text-muted-foreground">{d}</span>
                </span>
              </li>
            ))}
          </ol>

          <CobrosTerminalCard comercioId={comercioId} sucursales={sucursales} />

          <section className="space-y-3">
            <div>
              <h2 className="font-semibold text-lg">Mis terminales</h2>
              <p className="text-xs text-muted-foreground">
                Las terminales de tu cuenta y la caja donde está cada una. Para cambiarla, elige
                otra caja en «Sucursales y cajas».
              </p>
            </div>
            <Card className="p-0">
              {terminales.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">
                  Todavía no tienes terminales. Cuando te entreguen una, toca «Actualizar».
                </p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {terminales.map((t) => {
                    const lugar = ubicacion.get(t.id);
                    return (
                      <li
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <span className="flex items-center gap-3">
                          <CreditCard size={18} className="text-black-400" />
                          <span>
                            <span className="block font-medium">
                              Terminal {t.serie ?? t.id_externo}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {lugar
                                ? `${lugar.sucursal} › ${lugar.caja}`
                                : "Sin asignar a una caja"}
                            </span>
                          </span>
                        </span>
                        <Badge tone={lugar ? "success" : "warn"}>
                          {lugar ? "Lista para cobrar" : "Falta asignarla"}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold text-lg">Sucursales y cajas</h2>
                <p className="text-xs text-muted-foreground">
                  Tus locales y sus cajas. En cada caja eliges la terminal que usa.
                </p>
              </div>
              <BtnOutline onClick={() => setSucursalForm({ s: null })} disabled={ocupado}>
                <Plus size={15} /> Nueva sucursal
              </BtnOutline>
            </div>
            {sucursales.length === 0 && (
              <Card className="text-sm text-muted-foreground">
                Todavía no tienes sucursales. Crea la primera con «Nueva sucursal».
              </Card>
            )}
            {sucursales.map((s) => (
              <SucursalCard
                key={s.id}
                sucursal={s}
                terminales={terminales}
                ocupado={ocupado}
                onEditar={() => setSucursalForm({ s })}
                onBorrar={() => setBaja({ tipo: "sucursal", s })}
                onNuevaCaja={() => setCajaForm({ sucursalId: s.id, c: null })}
                onEditarCaja={(c) => setCajaForm({ sucursalId: s.id, c })}
                onBorrarCaja={(c) => setBaja({ tipo: "caja", c })}
                onVincular={(c, terminalId) =>
                  m.vincular.mutate(
                    { cajaId: c.id, terminalId },
                    {
                      onSuccess: () =>
                        toast.success(
                          terminalId ? "Terminal asignada" : "Terminal quitada de la caja",
                        ),
                      onError: avisar,
                    },
                  )
                }
              />
            ))}
          </section>
        </div>
      )}

      <SucursalDialog
        open={!!sucursalForm}
        sucursal={sucursalForm?.s ?? null}
        guardando={m.guardarSucursal.isPending}
        onClose={() => setSucursalForm(null)}
        onGuardar={(s) =>
          m.guardarSucursal.mutate(s, {
            onSuccess: () => {
              toast.success(s.id ? "Sucursal actualizada" : "Sucursal creada");
              setSucursalForm(null);
            },
            onError: avisar,
          })
        }
      />
      <CajaDialog
        open={!!cajaForm}
        sucursalId={cajaForm?.sucursalId ?? null}
        caja={cajaForm?.c ?? null}
        guardando={m.guardarCaja.isPending}
        onClose={() => setCajaForm(null)}
        onGuardar={(c) =>
          m.guardarCaja.mutate(c, {
            onSuccess: () => {
              toast.success(c.id ? "Caja actualizada" : "Caja creada");
              setCajaForm(null);
            },
            onError: avisar,
          })
        }
      />
      <ConfirmDialog
        open={!!baja}
        onClose={() => setBaja(null)}
        variant="danger"
        closeOnConfirm
        title={baja?.tipo === "sucursal" ? "Dar de baja la sucursal" : "Dar de baja la caja"}
        confirmLabel="Dar de baja"
        message={
          baja?.tipo === "sucursal"
            ? `Se da de baja "${baja.s.nombre}" y sus cajas, también en tu cuenta de cobros con tarjeta.`
            : `Se da de baja "${baja?.tipo === "caja" ? baja.c.nombre : ""}", también en tu cuenta de cobros con tarjeta.`
        }
        onConfirm={async () => {
          if (!baja) return;
          try {
            if (baja.tipo === "sucursal") await m.borrarSucursal.mutateAsync(baja.s.id);
            else await m.borrarCaja.mutateAsync(baja.c.id);
            toast.success("Dado de baja");
          } catch (e) {
            avisar(e);
            throw e;
          }
        }}
      />
    </>
  );
}
