// Suscripciones (tarjeta) y domiciliaciones (CLABE) con Ecart Pay: lectura de las tablas (RLS:
// el comercio dueño o el backoffice) y acciones por las Edge Functions `ecartpay-suscripciones` y
// `ecartpay-domiciliaciones`. Lo usan el portal (su comercio) y el admin (el comercio elegido).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requireSupabase } from "@/lib/supabase";

export const INTERVALOS: { value: string; label: string; plural: string }[] = [
  { value: "daily", label: "Diario", plural: "días" },
  { value: "weekly", label: "Semanal", plural: "semanas" },
  { value: "monthly", label: "Mensual", plural: "meses" },
  { value: "quarterly", label: "Trimestral", plural: "trimestres" },
  { value: "semiannual", label: "Semestral", plural: "semestres" },
  { value: "yearly", label: "Anual", plural: "años" },
];
export const intervaloLabel = (v: string | null) =>
  INTERVALOS.find((i) => i.value === v)?.label ?? v ?? "—";

export type Suscripcion = {
  id: string;
  suscriptor_nombre: string;
  suscriptor_email: string;
  servicio: string;
  beneficios: string[];
  monto: number;
  moneda: string;
  intervalo: string;
  frecuencia: number;
  dias_prueba: number;
  ciclo_dia: number | null;
  fecha_fin: string | null;
  estado: string;
  checkout_link: string | null;
  intentos: number;
  proximo_cobro: string | null;
  ultimo_error: string | null;
  created_at: string;
  /** Última respuesta de Ecart Pay (de ahí sale si el suscriptor ya registró su tarjeta). */
  respuesta?: {
    card_ids?: unknown[];
    last_payment_date?: string | null;
    /** Alta en Ecart Pay: desde ahí corre la vigencia del link. */
    created_at?: string;
    /** Último cambio en Ecart Pay (p. ej. el último intento de cobro). */
    updated_at?: string;
  } | null;
};

/** El suscriptor ya agregó una tarjeta en el link de Ecart Pay. */
export const tieneTarjeta = (s: Suscripcion) =>
  Array.isArray(s.respuesta?.card_ids) && s.respuesta.card_ids.length > 0;

/** El link para agregar la tarjeta dura 24 h desde el alta (o desde el último link nuevo). */
export const linkReciente = (s: Suscripcion, ahora = Date.now()) =>
  ahora - Date.parse(s.respuesta?.created_at ?? s.created_at) < 24 * 60 * 60 * 1000;

/** Qué falta para que una suscripción sin tarjeta empiece a cobrar. */
export const avisoSinTarjeta = (s: Suscripcion, ahora = Date.now()) =>
  linkReciente(s, ahora)
    ? "Esperando que el suscriptor agregue su tarjeta en el link (dura 24 horas)"
    : "El link para agregar la tarjeta venció: genera uno nuevo y compártelo con el suscriptor";

export type Domiciliacion = {
  id: string;
  titular_nombre: string;
  titular_email: string;
  titular_rfc: string | null;
  clabe: string;
  concepto: string;
  monto: number;
  moneda: string;
  recurrente: boolean;
  intervalo: string | null;
  ciclo_dia: number | null;
  estado: string;
  referencia: string | null;
  proximo_cobro: string | null;
  ultimo_error: string | null;
  created_at: string;
};

export type CobroRecurrente = {
  id: string;
  tipo: "suscripcion" | "domiciliacion";
  suscripcion_id: string | null;
  domiciliacion_id: string | null;
  monto: number;
  moneda: string;
  estado: "pagado" | "fallido";
  motivo: string | null;
  cobrado_at: string;
};

export type EstadoCargo = "cobrado" | "rechazado" | "pendiente";

/** Un cargo de la suscripción: cobrado, rechazado o el próximo programado. */
export type FilaCargo = {
  id: string;
  fecha: string;
  estado: EstadoCargo;
  monto: number;
  moneda: string;
  /** Motivo en lenguaje claro y sin nombrar al procesador (para el comercio). */
  motivo: string | null;
  /** Texto original del procesador (solo para el backoffice). */
  motivoTecnico: string | null;
};

const MOTIVOS_CARGO: [RegExp, string][] = [
  [/insufficient|fondos insuficientes|\bnsf\b/i, "Fondos insuficientes"],
  [/expired|expirad|vencid/i, "La tarjeta está vencida"],
  [
    /less than the minimum|minimum allowed|monto m[ií]nimo/i,
    "El monto es menor al mínimo permitido",
  ],
  [/stolen|lost card|robad|extraviad/i, "La tarjeta está reportada como robada o extraviada"],
  [/3ds|3-?d ?secure|authenticat/i, "No se completó la verificación del banco (3D Secure)"],
  [/limit|l[ií]mite/i, "La tarjeta superó su límite"],
  [
    /invalid card|card number|cvv|cvc|n[uú]mero de tarjeta/i,
    "Los datos de la tarjeta no son válidos",
  ],
  [/fraud|risk|riesgo/i, "Bloqueado por prevención de fraude"],
  [
    /no card|without card|sin tarjeta|payment method/i,
    "El suscriptor no tiene una tarjeta registrada",
  ],
];

/** Motivo de un cargo rechazado en palabras simples (cualquier otro: «El banco rechazó el cargo»). */
export function motivoCargoClaro(texto: string | null): string | null {
  if (!texto?.trim()) return null;
  return MOTIVOS_CARGO.find(([re]) => re.test(texto))?.[1] ?? "El banco rechazó el cargo";
}

/**
 * Historial de cargos de una suscripción, del más nuevo al más viejo: el próximo cobro
 * programado (si está activa y con tarjeta), los cobrados y los rechazados. Si el procesador
 * informa intentos fallidos que no llegaron como aviso, se muestra el último con su motivo.
 */
export function historialCargos(s: Suscripcion, cobros: CobroRecurrente[]): FilaCargo[] {
  const filas: FilaCargo[] = cobros
    .filter((c) => c.suscripcion_id === s.id)
    .map((c) => ({
      id: c.id,
      fecha: c.cobrado_at,
      estado: c.estado === "pagado" ? ("cobrado" as const) : ("rechazado" as const),
      monto: Number(c.monto),
      moneda: c.moneda,
      motivo:
        c.estado === "pagado" ? null : (motivoCargoClaro(c.motivo) ?? "El banco rechazó el cargo"),
      motivoTecnico: c.estado === "pagado" ? null : c.motivo,
    }));
  if (s.intentos > 0 && s.ultimo_error && !filas.some((f) => f.estado === "rechazado")) {
    filas.push({
      id: `${s.id}:ultimo-intento`,
      fecha: s.respuesta?.updated_at ?? s.created_at,
      estado: "rechazado",
      monto: Number(s.monto),
      moneda: s.moneda,
      motivo: motivoCargoClaro(s.ultimo_error),
      motivoTecnico: s.ultimo_error,
    });
  }
  filas.sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  if (s.estado === "activa" && tieneTarjeta(s) && s.proximo_cobro) {
    filas.unshift({
      id: `${s.id}:proximo`,
      fecha: s.proximo_cobro,
      estado: "pendiente",
      monto: Number(s.monto),
      moneda: s.moneda,
      motivo: null,
      motivoTecnico: null,
    });
  }
  return filas;
}

async function listar<T>(tabla: string, comercioId: string): Promise<T[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from(tabla as "suscripciones")
    .select("*")
    .eq("comercio_id", comercioId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as T[];
}

export const listSuscripciones = (comercioId: string) =>
  listar<Suscripcion>("suscripciones", comercioId);
export const listDomiciliaciones = (comercioId: string) =>
  listar<Domiciliacion>("domiciliaciones", comercioId);

export async function listCobrosRecurrentes(comercioId: string): Promise<CobroRecurrente[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from("cobros_recurrentes")
    .select("id, tipo, suscripcion_id, domiciliacion_id, monto, moneda, estado, motivo, cobrado_at")
    .eq("comercio_id", comercioId)
    .order("cobrado_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CobroRecurrente[];
}

/** Llama a la Edge Function y devuelve el mensaje del servidor si falla. */
async function invocar<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const sb = requireSupabase();
  const { data, error } = await sb.functions.invoke<T>(fn, { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const cuerpo = ctx ? await ctx.json().catch(() => null) : null;
    throw new Error(cuerpo?.error ? String(cuerpo.error) : error.message);
  }
  return data as T;
}

export type NuevaSuscripcionInput = {
  nombre: string;
  email: string;
  telefono?: string;
  servicio: string;
  beneficios: string[];
  monto: number;
  moneda: "MXN" | "USD";
  intervalo: string;
  frecuencia: number;
  dias_prueba: number;
  ciclo_dia: number | null;
  fecha_fin: string | null;
  compromiso_periodos: number | null;
};

export type NuevaDomiciliacionInput = {
  nombre: string;
  email: string;
  telefono?: string;
  rfc: string | null;
  clabe: string;
  alias: string;
  concepto: string;
  monto: number;
  recurrente: boolean;
  intervalo: string | null;
  ciclo_dia: number | null;
  fecha_fin: string | null;
};

const KEY = ["recurrentes"] as const;

export function useSuscripciones(comercioId: string | null) {
  return useQuery({
    queryKey: [...KEY, "suscripciones", comercioId],
    queryFn: () => listSuscripciones(comercioId as string),
    enabled: !!comercioId,
  });
}

export function useDomiciliaciones(comercioId: string | null) {
  return useQuery({
    queryKey: [...KEY, "domiciliaciones", comercioId],
    queryFn: () => listDomiciliaciones(comercioId as string),
    enabled: !!comercioId,
  });
}

export function useCobrosRecurrentes(comercioId: string | null) {
  return useQuery({
    queryKey: [...KEY, "cobros", comercioId],
    queryFn: () => listCobrosRecurrentes(comercioId as string),
    enabled: !!comercioId,
  });
}

/** Acciones; todas refrescan los listados. Cada alta lleva su clave de intento (idempotencia). */
export function useRecurrentesMutaciones(comercioId: string | null) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: KEY });
  const base = () => {
    if (!comercioId) throw new Error("No hay comercio seleccionado");
    return { comercio_id: comercioId };
  };
  return {
    crearSuscripcion: useMutation({
      mutationFn: (v: NuevaSuscripcionInput & { idempotency_key: string }) =>
        invocar<Suscripcion>("ecartpay-suscripciones", { ...base(), accion: "crear", ...v }),
      onSuccess,
    }),
    accionSuscripcion: useMutation({
      mutationFn: (v: {
        id: string;
        accion: "sincronizar" | "pausar" | "reanudar" | "cancelar" | "reintentar" | "descartar";
      }) => invocar<Suscripcion>("ecartpay-suscripciones", { ...base(), ...v }),
      onSuccess,
    }),
    /** Link nuevo para el suscriptor (el del alta caduca). */
    renovarLink: useMutation({
      mutationFn: (id: string) =>
        invocar<{ suscripcion: Suscripcion; link: string | null }>("ecartpay-suscripciones", {
          ...base(),
          id,
          accion: "renovar_link",
        }),
      onSuccess,
    }),
    crearDomiciliacion: useMutation({
      mutationFn: (v: NuevaDomiciliacionInput & { idempotency_key: string }) =>
        invocar<Domiciliacion>("ecartpay-domiciliaciones", { ...base(), accion: "crear", ...v }),
      onSuccess,
    }),
    accionDomiciliacion: useMutation({
      mutationFn: (v: { id: string; accion: "sincronizar" | "cancelar" }) =>
        invocar<Domiciliacion>("ecartpay-domiciliaciones", { ...base(), ...v }),
      onSuccess,
    }),
  };
}

/** Clave nueva por intento de alta (si se reintenta el mismo envío, Ecart Pay no duplica). */
export const nuevaClave = () => crypto.randomUUID();
