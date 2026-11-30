import { Lock } from "lucide-react";
import { Card } from "@/components/portal-shell";
import type { ServicioContacto } from "@/lib/api/solicitudes";
import { brand } from "@/brand/brand";
import { SolicitudActivacion } from "./SolicitudActivacion";

/**
 * Función que la cuenta del cliente todavía no tiene habilitada (dólares, lotes, cobros con CLABE
 * única…): se muestra igual, con qué hace y el botón para pedir que la activen. La solicitud llega
 * al equipo de la plataforma (panel y correo).
 */
export function FuncionNoActiva({
  servicio,
  titulo,
  descripcion,
  ejemplo,
}: {
  servicio: ServicioContacto;
  /** Nombre de la función («Transferencias por lote»). */
  titulo: string;
  /** Qué permite hacer, en una o dos frases. */
  descripcion: string;
  ejemplo?: string;
}) {
  return (
    <Card className="border-primary-200 bg-primary-50">
      <div className="flex items-start gap-3">
        <Lock size={18} className="mt-0.5 shrink-0 text-black-500" aria-hidden />
        <div className="min-w-0">
          <h2 className="font-semibold">{titulo}</h2>
          <p className="mt-1 max-w-2xl text-sm text-black-500">
            {descripcion} Esta función todavía no está activa en tu cuenta: pídela y un ejecutivo de{" "}
            {brand.name} te contactará para activarla.
          </p>
          <div className="mt-3">
            <SolicitudActivacion
              servicio={servicio}
              etiqueta="Solicitar activación"
              titulo={`Activar ${titulo.toLowerCase()}`}
              descripcion={`Confirma tus datos y un ejecutivo de ${brand.name} te contactará para activar esta función.`}
              ejemplo={ejemplo}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
