import { describe, expect, it, vi } from "vitest";
import {
  avisoSinTarjeta,
  historialCargos,
  motivoCargoClaro,
  type CobroRecurrente,
  type Suscripcion,
} from "./recurrentes";

vi.mock("@/lib/supabase", () => ({ requireSupabase: vi.fn() }));

const sus = (o: Partial<Suscripcion> = {}): Suscripcion => ({
  id: "s1",
  suscriptor_nombre: "Ana",
  suscriptor_email: "ana@correo.mx",
  servicio: "Gimnasio",
  beneficios: [],
  monto: 500,
  moneda: "MXN",
  intervalo: "monthly",
  frecuencia: 1,
  dias_prueba: 0,
  ciclo_dia: null,
  fecha_fin: null,
  estado: "activa",
  checkout_link: null,
  intentos: 0,
  proximo_cobro: "2027-01-11T00:00:00Z",
  ultimo_error: null,
  created_at: "2026-11-01T00:00:00Z",
  respuesta: { card_ids: ["card_1"] },
  ...o,
});

const cobro = (o: Partial<CobroRecurrente>): CobroRecurrente => ({
  id: "c1",
  tipo: "suscripcion",
  suscripcion_id: "s1",
  domiciliacion_id: null,
  monto: 500,
  moneda: "MXN",
  estado: "pagado",
  motivo: null,
  cobrado_at: "2026-12-11T10:00:00Z",
  ...o,
});

describe("motivoCargoClaro", () => {
  it("traduce los rechazos comunes sin nombrar al procesador", () => {
    expect(motivoCargoClaro("Insufficient funds")).toBe("Fondos insuficientes");
    expect(motivoCargoClaro("The amount is less than the minimum allowed")).toBe(
      "El monto es menor al mínimo permitido",
    );
    expect(motivoCargoClaro("Card expired")).toBe("La tarjeta está vencida");
    expect(motivoCargoClaro("Do not honor")).toBe("El banco rechazó el cargo");
    expect(motivoCargoClaro(null)).toBeNull();
  });
});

describe("historialCargos", () => {
  it("muestra el próximo cobro pendiente arriba y luego cobrados y rechazados", () => {
    const h = historialCargos(sus(), [
      cobro({ id: "a", cobrado_at: "2026-11-11T10:00:00Z" }),
      cobro({ id: "b", estado: "fallido", motivo: "insufficient funds" }),
    ]);
    expect(h.map((f) => f.estado)).toEqual(["pendiente", "rechazado", "cobrado"]);
    expect(h[1].motivo).toBe("Fondos insuficientes");
    expect(h[1].motivoTecnico).toBe("insufficient funds");
  });

  it("un intento fallido que no llegó como aviso se muestra como rechazado", () => {
    const h = historialCargos(sus({ intentos: 2, ultimo_error: "Card declined" }), []);
    expect(
      h.some((f) => f.estado === "rechazado" && f.motivo === "El banco rechazó el cargo"),
    ).toBe(true);
  });

  it("sin tarjeta o pausada no hay cobro pendiente", () => {
    expect(historialCargos(sus({ respuesta: { card_ids: [] } }), [])).toEqual([]);
    expect(historialCargos(sus({ estado: "pausada" }), [])).toEqual([]);
  });
});

describe("avisoSinTarjeta", () => {
  // Hoja de pruebas del cliente (#14): las suscripciones quedaban «esperando la tarjeta» con el
  // link ya vencido, sin decir que había que generar uno nuevo.
  it("dice que el link venció pasadas 24 horas", () => {
    const s = sus({ respuesta: { card_ids: [], created_at: "2026-12-01T00:00:00Z" } });
    expect(avisoSinTarjeta(s, Date.parse("2026-12-01T10:00:00Z"))).toMatch(/Esperando/);
    expect(avisoSinTarjeta(s, Date.parse("2026-12-03T00:00:00Z"))).toMatch(/venció/);
  });
});
