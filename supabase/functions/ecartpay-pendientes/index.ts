// Edge Function PÚBLICA (desplegar con --no-verify-jwt), Fase 5.
//
// - Sin body: reconsulta en Ecart Pay los pagos `creado`/`pendiente` con orden (de entre 2
//   minutos y 7 días de antigüedad), por si se perdió un aviso. La dispara pg_cron cada 5
//   minutos. No recibe datos ni devuelve información sensible, y corre como máximo una vez cada
//   4 minutos (`reservar_tarea`), así que no hace falta un secreto para llamarla.
// - { evento_id }: reprocesa un aviso de `webhook_eventos` (botón "Reprocesar"; solo admins).

import {
  esAdmin,
  handler,
  HttpError,
  json,
  readJson,
  serviceClient,
} from "../_shared/http.ts";
import {
  conexionesEcartPayActivas,
  importarCobrosTerminal,
} from "../_shared/cobros-terminal.ts";
import { confirmarPago, procesarEvento } from "../_shared/pagos.ts";
import {
  contextoDeFila,
  sincronizarDomiciliacion,
  sincronizarSuscripcion,
} from "../_shared/recurrentes.ts";

const LOTE = 25;

Deno.serve(
  handler(async (req) => {
    const body = req.headers.get("content-length") === "0"
      ? {}
      : await readJson<{ evento_id?: string }>(req).catch(() => ({}));
    const sb = serviceClient();

    if (body.evento_id) {
      if (!(await esAdmin(req))) {
        throw new HttpError(403, "Solo para administradores");
      }
      const { data: ev, error } = await sb
        .from("webhook_eventos")
        .select("id, id_externo, firma_valida")
        .eq("id", body.evento_id)
        .maybeSingle();
      if (error) throw new HttpError(500, error.message);
      if (!ev) throw new HttpError(404, "Evento inexistente");
      if (ev.firma_valida === false) {
        throw new HttpError(409, "El aviso tiene la firma inválida");
      }
      await procesarEvento(sb, ev.id, ev.id_externo);
      return json({ ok: true });
    }

    const { data: libre, error: errTarea } = await sb.rpc("reservar_tarea", {
      p_nombre: "ecartpay-pendientes",
      p_intervalo: "4 minutes",
    });
    if (errTarea) throw new HttpError(500, errTarea.message);
    if (!libre) {
      return json({ ok: true, omitida: "corrió hace menos de 4 minutos" });
    }

    const ahora = Date.now();
    const { data: pagos, error } = await sb
      .from("pagos")
      .select("id")
      .eq("proveedor", "ecartpay")
      .in("estado", ["creado", "pendiente"])
      .not("proveedor_orden_id", "is", null)
      .lt("created_at", new Date(ahora - 2 * 60_000).toISOString())
      .gt("created_at", new Date(ahora - 7 * 86_400_000).toISOString())
      .order("updated_at")
      .limit(LOTE);
    if (error) throw new HttpError(500, error.message);

    // Pagos con un reembolso sin respuesta clara: la orden dice si Ecart Pay lo hizo.
    const { data: dudosos } = await sb
      .from("reembolsos")
      .select("pago_id")
      .eq("estado", "solicitado")
      .lt("created_at", new Date(ahora - 10 * 60_000).toISOString())
      .limit(LOTE);
    const ids = [
      ...new Set([
        ...(pagos ?? []).map((p) => p.id as string),
        ...(dudosos ?? []).map((d) => d.pago_id as string),
      ]),
    ];

    const resumen: Record<string, number> = {};
    for (const id of ids) {
      let clave: string;
      try {
        clave = (await confirmarPago(sb, id)).estado;
      } catch {
        clave = "error";
        // Se corre al final de la fila: un pago que falla siempre (p. ej. conexión desconectada)
        // no tapa a los demás.
        await sb.from("pagos").update({ updated_at: new Date().toISOString() })
          .eq("id", id);
      }
      resumen[clave] = (resumen[clave] ?? 0) + 1;
    }
    // Suscripciones y domiciliaciones: las que quedaron sin respuesta al crearse y las abiertas que
    // no se sincronizan hace más de 6 horas (por si se perdió un aviso).
    const hace6h = new Date(ahora - 6 * 3_600_000).toISOString();
    for (
      const [tabla, abiertos] of [
        ["suscripciones", ["activa", "pausada"]],
        ["domiciliaciones", ["created", "active", "pending"]],
      ] as const
    ) {
      const { data: filas } = await sb
        .from(tabla)
        .select("*")
        .or(
          `estado.eq.creando,and(estado.in.(${
            abiertos.join(",")
          }),or(sincronizada_at.is.null,sincronizada_at.lt.${hace6h}))`,
        )
        .lt("created_at", new Date(ahora - 2 * 60_000).toISOString())
        .order("updated_at")
        .limit(LOTE);
      for (const fila of filas ?? []) {
        try {
          const ctx = await contextoDeFila(sb, fila);
          if (tabla === "suscripciones") {
            await sincronizarSuscripcion(ctx, fila);
          } else await sincronizarDomiciliacion(ctx, fila);
          resumen[tabla] = (resumen[tabla] ?? 0) + 1;
        } catch {
          resumen[`${tabla}_error`] = (resumen[`${tabla}_error`] ?? 0) + 1;
          await sb.from(tabla).update({ updated_at: new Date().toISOString() })
            .eq("id", fila.id);
        }
      }
    }

    // Cobros hechos en terminales físicas (no llega aviso: se traen de Ecart Pay).
    let errorTerminal: string | undefined;
    try {
      for (const c of await conexionesEcartPayActivas(sb)) {
        try {
          resumen.cobros_terminal = (resumen.cobros_terminal ?? 0) +
            (await importarCobrosTerminal(sb, c));
        } catch (e) {
          resumen.cobros_terminal_error = (resumen.cobros_terminal_error ?? 0) +
            1;
          errorTerminal = String((e as Error).message ?? e).slice(0, 200);
        }
      }
    } catch (e) {
      errorTerminal = String((e as Error).message ?? e).slice(0, 200);
    }

    const resultado = {
      revisados: ids.length,
      ...resumen,
      ...(errorTerminal ? { errorTerminal } : {}),
    };
    await sb.from("tareas_programadas").update({ resultado }).eq(
      "nombre",
      "ecartpay-pendientes",
    );
    return json({ ok: true, ...resultado });
  }),
);
