/**
 * PDFs con la marca: encabezado (logo, título, subtítulo y fecha de generación), pie (marca y
 * número de página) y tablas con los colores de `src/brand/`. Todos los PDFs que arma el
 * navegador (reportes, comprobantes, exportaciones) pasan por aquí; nada de marca a mano.
 *
 * Archivo compartido: es idéntico en los repos del panel admin y del portal empresas (`npm run shared:check`).
 */
import jsPDF from "jspdf";
import { autoTable, type UserOptions } from "jspdf-autotable";
import { brand } from "@/brand/brand";
import { resolveColor } from "@/brand/colors";
import { getPais } from "./pais";

export type OpcionesPdfMarca = {
  titulo: string;
  subtitulo?: string;
  horizontal?: boolean;
};

export type PdfMarca = {
  doc: jsPDF;
  /** Primera altura libre debajo del encabezado (mm). */
  inicioY: number;
  /** Ancho útil entre márgenes (mm). */
  ancho: number;
  margen: number;
  /** Tabla con el estilo de la marca; devuelve la altura libre debajo de ella. */
  tabla: (opts: UserOptions) => number;
  /** Agrega encabezado y pie a todas las páginas y descarga el archivo. */
  guardar: (archivo: string) => void;
};

const MARGEN = 14;
const ALTO_ENCABEZADO = 30;
const ALTO_PIE = 16;
const ALTO_LOGO = 9;

/**
 * Imagen de la marca en PNG (jsPDF no dibuja SVG); por defecto el logo. `altoPx` = resolución.
 * null si no se pudo cargar.
 */
export async function imagenPng(
  src: string = brand.assets.logo,
  altoPx = 180,
): Promise<{ data: string; proporcion: number } | null> {
  if (typeof document === "undefined") return null;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const proporcion = img.naturalWidth / img.naturalHeight || 3;
    const canvas = document.createElement("canvas");
    canvas.height = altoPx;
    canvas.width = Math.round(altoPx * proporcion);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL("image/png"), proporcion };
  } catch {
    return null;
  }
}

export function fechaGeneracion(d = new Date()): string {
  return d.toLocaleString(getPais().locale, { dateStyle: "short", timeStyle: "short" });
}

export async function crearPdfMarca(o: OpcionesPdfMarca): Promise<PdfMarca> {
  const doc = new jsPDF({ orientation: o.horizontal ? "landscape" : "portrait" });
  const logo = await imagenPng();
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const derecha = anchoPagina - MARGEN;
  const texto = resolveColor("foreground");
  const tenue = resolveColor("muted-foreground");
  const generado = `Generado: ${fechaGeneracion()}`;

  const encabezado = () => {
    if (logo) {
      doc.addImage(logo.data, "PNG", MARGEN, 10, ALTO_LOGO * logo.proporcion, ALTO_LOGO);
    } else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(...resolveColor("primary"));
      doc.text(brand.name, MARGEN, 17);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...texto);
    doc.text(o.titulo, derecha, 13, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...tenue);
    if (o.subtitulo) doc.text(o.subtitulo, derecha, 18, { align: "right" });
    doc.text(generado, derecha, o.subtitulo ? 22.5 : 18, { align: "right" });
    doc.setDrawColor(...resolveColor("primary"));
    doc.setLineWidth(0.8);
    doc.line(MARGEN, 25.5, derecha, 25.5);
  };

  const pie = (pagina: number, total: number) => {
    const y = altoPagina - 9;
    doc.setDrawColor(...resolveColor("border"));
    doc.setLineWidth(0.2);
    doc.line(MARGEN, y - 4, derecha, y - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...tenue);
    doc.text(`${brand.name} · ${brand.tagline}`, MARGEN, y);
    doc.text(`Página ${pagina} de ${total}`, derecha, y, { align: "right" });
  };

  const tabla = (opts: UserOptions): number => {
    autoTable(doc, {
      theme: "grid",
      margin: { top: ALTO_ENCABEZADO + 2, bottom: ALTO_PIE + 2, left: MARGEN, right: MARGEN },
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        cellPadding: 2.2,
        textColor: texto,
        lineColor: resolveColor("border"),
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: resolveColor("primary"),
        textColor: resolveColor("on-primary"),
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: resolveColor("primary-50") },
      ...opts,
    });
    const ultima = (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable;
    return (ultima?.finalY ?? ALTO_ENCABEZADO) + 8;
  };

  return {
    doc,
    inicioY: ALTO_ENCABEZADO + 4,
    ancho: anchoPagina - MARGEN * 2,
    margen: MARGEN,
    tabla,
    guardar: (archivo) => {
      const total = doc.getNumberOfPages();
      for (let p = 1; p <= total; p++) {
        doc.setPage(p);
        encabezado();
        pie(p, total);
      }
      doc.save(archivo);
    },
  };
}
