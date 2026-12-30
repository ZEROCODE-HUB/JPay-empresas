import { brand } from "@/brand/brand";
import { limpiarIdentificador } from "@/lib/comprobante";
import { getPais } from "@/shared/pais";
import { validarClabe } from "@/shared/validadores";

/** Datos de la carátula: solo los que tiene el sistema; nunca saldos. */
export type DatosCaratula = {
  /** Razón social con la que se dio de alta la cuenta. */
  beneficiario: string;
  rfc?: string | null;
  clabe: string;
  emitida?: Date;
};

/**
 * Textos de la carátula. La página 1 es solo marca (logo y formas); todo el contenido va en la
 * página 2.
 */
export type ContenidoCaratula = {
  titulo: string;
  bajada: string;
  etiquetaFecha: string;
  fecha: string;
  etiquetaClabe: string;
  /** CLABE agrupada para leerla y dictarla sin errores. */
  clabe: string;
  notaClabe: string;
  /** Beneficiario (siempre primero), RFC si existe, tipo de cuenta y moneda. */
  campos: [string, string][];
  tituloPasos: string;
  pasos: string[];
  aviso: string;
  /** Pie legal. */
  entidad: string;
  archivo: string;
};

/** CLABE en grupos: banco (3) · plaza (3) · cuenta (11) · dígito de control (1). */
export const agruparClabe = (c: string) => c.replace(/(\d{3})(\d{3})(\d{11})(\d)/, "$1 $2 $3 $4");

/** Persona moral o física: la razón social que se envió al abrir la cuenta. */
export function beneficiarioDeCliente(c: { nombre_legal?: string | null; nombre?: string | null }) {
  return (c.nombre_legal || c.nombre || "").trim();
}

const fechaLarga = (d: Date) => d.toLocaleDateString(getPais().locale, { dateStyle: "long" });

/** Textos de la carátula a partir de los datos de la cuenta. Falla si la CLABE no es válida. */
export function contenidoCaratula(d: DatosCaratula): ContenidoCaratula {
  const clabe = limpiarIdentificador(d.clabe);
  const error = validarClabe(clabe);
  if (error) throw new Error(error);
  const beneficiario = d.beneficiario.trim();
  if (!beneficiario) throw new Error("Falta el nombre del beneficiario");
  const rfc = limpiarIdentificador(d.rfc);

  const fecha = fechaLarga(d.emitida ?? new Date());
  const entidad = `${brand.name} · ${brand.company.legalName}`;

  const campos: [string, string][] = [["Beneficiario", beneficiario]];
  if (rfc) campos.push(["RFC", rfc]);
  campos.push(["Tipo de cuenta", "CLABE interbancaria"], ["Moneda", "Pesos mexicanos (MXN)"]);

  return {
    titulo: "Datos de cuenta para transferencias SPEI",
    bajada: "Comparte estos datos para que te envíen una transferencia SPEI desde cualquier banco.",
    etiquetaFecha: "Fecha de emisión",
    fecha,
    etiquetaClabe: "CLABE interbancaria",
    clabe: agruparClabe(clabe),
    notaClabe: "18 dígitos",
    campos,
    tituloPasos: "Cómo hacer la transferencia",
    pasos: [
      "En la app o banca en línea de tu banco elige «Transferir» a otro banco (SPEI).",
      "Escribe la CLABE completa de 18 dígitos.",
      "Pon como beneficiario el nombre de arriba, el monto y un concepto que te identifique.",
    ],
    aviso: "Revisa la CLABE y el nombre antes de enviar. Este documento no es un estado de cuenta.",
    entidad,
    archivo: `datos-spei-${clabe.slice(-4)}.pdf`,
  };
}
