import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { paymentMethods, type PaymentLink, type Product } from "@/data/links-pago";
import type { ClienteActual } from "@/lib/api/links-pago";
import {
  useBanderasActivasComercio,
  useComerciosUsuario,
  useCrearLinkPago,
  useMontoMinimoLink,
} from "@/hooks/useLinksPago";
import { errorMontoMinimo } from "@/lib/monto-minimo";
import { buildResolvableUrl } from "@/lib/pay-url";
import { formatDate } from "@/shared/format";
import { getPais } from "@/shared/pais";
import {
  banderasUnicas as calcularBanderasUnicas,
  expiraEnDmy,
  expiraEnIso,
  montoProductos,
  type ComercioBandera,
} from "../utils";

const metodosHabilitados = () => paymentMethods.filter((m) => m.enabled).map((m) => m.id);

/** Formulario "Generar link de pago" a partir de los productos seleccionados. */
export function useGenerarLink({
  cliente,
  products,
  selected,
  onCreado,
  onRefrescar,
}: {
  cliente: ClienteActual | null | undefined;
  products: Product[];
  selected: string[];
  /** Se llama apenas se crea el link (antes de releer la lista). */
  onCreado: (link: PaymentLink) => void;
  onRefrescar: () => Promise<void>;
}) {
  const legajo = cliente?.legajo ?? "";
  const { data: userComercios = [] } = useComerciosUsuario(cliente?.legajo, cliente?.mail);
  const crearLink = useCrearLinkPago();
  const { data: montoMinimo = 0 } = useMontoMinimoLink();

  const [open, setOpen] = useState(false);
  const [partial, setPartial] = useState(false);
  const [methods, setMethods] = useState<string[]>(metodosHabilitados);
  const [expires, setExpires] = useState("");
  const [status, setStatus] = useState<string>("Activo");
  const [reference, setReference] = useState("");
  // Moneda del cobro: pesos del país; en México también dólares (Ecart Pay, solo tarjeta).
  const [moneda, setMoneda] = useState(getPais().moneda);
  const [notes, setNotes] = useState("");
  const [comercioId, setComercioId] = useState<string>("");

  const { data: banderasComercio } = useBanderasActivasComercio(comercioId || undefined);
  const banderasUnicas = useMemo(
    () => (banderasComercio ? calcularBanderasUnicas(banderasComercio) : undefined),
    [banderasComercio],
  );
  const comercioBanderas: ComercioBandera[] = (comercioId && banderasUnicas) || [];

  // Al cargar las banderas del comercio elegido se preseleccionan todos sus métodos.
  useEffect(() => {
    if (banderasUnicas) setMethods(banderasUnicas.map((b) => b.methodId));
  }, [banderasUnicas]);

  const total = montoProductos(products.filter((p) => selected.includes(p.id)));
  const errorMinimo = errorMontoMinimo(total, montoMinimo, moneda);

  const toggleMethod = (id: string) => {
    setMethods((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const abrir = () => {
    if (selected.length === 0) {
      toast.error("Selecciona productos primero");
      return;
    }
    setPartial(false);
    setMethods(metodosHabilitados());
    setExpires("");
    setStatus("Activo");
    setReference("");
    setNotes("");
    setOpen(true);
  };

  const cerrar = () => {
    setOpen(false);
    setComercioId("");
  };

  const generarLink = async () => {
    const selProducts = products.filter((p) => selected.includes(p.id));
    if (selProducts.length === 0) {
      toast.error("Selecciona al menos un producto");
      return;
    }
    if (!legajo) {
      toast.error("Sesión no disponible");
      return;
    }
    if (!comercioId) {
      toast.error("Selecciona un comercio");
      return;
    }
    if (errorMinimo) {
      toast.error(errorMinimo);
      return;
    }
    const selectedComercio = userComercios.find((c) => c.id === comercioId);
    // URL resoluble real: VITE_APP_URL > VITE_PAY_URL > window.location.origin (ver @/lib/pay-url).
    const insertLink = {
      comercio_id: comercioId,
      // Solo el origen cuenta: el código lo genera el servidor.
      url_base: buildResolvableUrl("nuevo"),
      estado: status,
      referencia: reference || null,
      notas: notes || null,
      expira_en: expiraEnIso(expires),
      pagos_parciales: partial,
      metodos_pago: methods,
      moneda,
    };
    let inserted: { id: string; url: string; monto: number };
    try {
      inserted = await crearLink.mutateAsync({
        link: insertLink,
        productos: selProducts.map((p) => ({ producto_id: p.id, cantidad: p.qty })),
      });
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "No se pudo generar el link");
      return;
    }
    onCreado({
      id: inserted.id,
      url: inserted.url,
      products: selProducts,
      status: status as PaymentLink["status"],
      partialPayments: partial,
      methods,
      reference: reference || undefined,
      notes: notes || undefined,
      createdAt: formatDate(new Date()),
      // Mismo formato que al leer de la API ("DD/MM/YYYY"): si no, la tabla
      // muestra el ISO y `linkDisplayStatus` no detecta el vencimiento.
      expiresAt: insertLink.expira_en ? expiraEnDmy(insertLink.expira_en) : undefined,
      views: 0,
      payments: 0,
      comercioId,
      comercioNombre: selectedComercio?.nombre_comercio ?? undefined,
    });
    setOpen(false);
    setReference("");
    setNotes("");
    setExpires("");
    setPartial(false);
    setMethods([]);
    setStatus("Activo");
    setComercioId("");
    toast.success("Link generado con éxito");
    await onRefrescar();
  };

  // Evita el doble clic: mientras se genera, el botón queda bloqueado.
  const [generando, setGenerando] = useState(false);
  const generar = async () => {
    if (generando) return;
    setGenerando(true);
    try {
      await generarLink();
    } finally {
      setGenerando(false);
    }
  };

  return {
    total,
    errorMinimo,
    generando,
    open,
    abrir,
    cerrar,
    generar,
    userComercios,
    comercioId,
    setComercioId,
    comercioBanderas,
    partial,
    setPartial,
    methods,
    toggleMethod,
    expires,
    setExpires,
    status,
    setStatus,
    reference,
    setReference,
    moneda,
    setMoneda,
    notes,
    setNotes,
  };
}

export type GenerarLink = ReturnType<typeof useGenerarLink>;
