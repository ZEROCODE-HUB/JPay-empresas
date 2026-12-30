import jsPDF, { GState } from "jspdf";
import { brand } from "@/brand/brand";
import { resolveColor, type Rgb } from "@/brand/colors";
import { imagenPng } from "@/shared/pdf-marca";
import {
  contenidoCaratula,
  type DatosCaratula,
  type DatosPaginaCaratula,
  type PortadaCaratula,
} from "./caratula";

const BLANCO: Rgb = [255, 255, 255];
const MARGEN = 20;
/** Alto del bloque oscuro de la carátula (mm). */
const ALTO_BLOQUE = 200;

type Imagen = { data: string; proporcion: number } | null;
type Recursos = { logo: Imagen; logoClaro: Imagen; isotipo: Imagen };

function etiqueta(doc: jsPDF, texto: string, x: number, y: number, color: Rgb) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...color);
  doc.setCharSpace(0.6);
  doc.text(texto.toUpperCase(), x, y);
  doc.setCharSpace(0);
}

function dibujarPortada(doc: jsPDF, p: PortadaCaratula, r: Recursos) {
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const util = ancho - MARGEN * 2;

  doc.setFillColor(...resolveColor("navigation"));
  doc.rect(0, 0, ancho, ALTO_BLOQUE, "F");
  if (r.isotipo) {
    const lado = 120;
    doc.setGState(new GState({ opacity: 0.14 }));
    doc.addImage(r.isotipo.data, "PNG", ancho - lado * 0.72, -lado * 0.12, lado, lado);
    doc.setGState(new GState({ opacity: 1 }));
  }
  if (r.logoClaro) {
    doc.addImage(r.logoClaro.data, "PNG", MARGEN, 24, 13 * r.logoClaro.proporcion, 13);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...BLANCO);
    doc.text(brand.name, MARGEN, 34);
  }

  etiqueta(doc, p.sobretitulo, MARGEN, 112, resolveColor("primary"));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(32);
  doc.setTextColor(...BLANCO);
  const titulo = doc.splitTextToSize(p.titulo, util * 0.85);
  doc.text(titulo, MARGEN, 128, { lineHeightFactor: 1.15 });
  const yBarra = 128 + titulo.length * 13 - 4;
  doc.setFillColor(...resolveColor("primary"));
  doc.rect(MARGEN, yBarra, 28, 1.8, "F");
  doc.setFillColor(...resolveColor("highlight"));
  doc.rect(MARGEN + 28, yBarra, 10, 1.8, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...resolveColor("primary-100"));
  doc.text(p.bajada, MARGEN, yBarra + 12);

  etiqueta(doc, p.etiquetaBeneficiario, MARGEN, ALTO_BLOQUE + 26, resolveColor("muted-foreground"));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.setTextColor(...resolveColor("foreground"));
  const nombre = doc.splitTextToSize(p.beneficiario, util);
  doc.text(nombre, MARGEN, ALTO_BLOQUE + 38, { lineHeightFactor: 1.15 });

  const yFecha = ALTO_BLOQUE + 46 + nombre.length * 10;
  etiqueta(doc, p.etiquetaFecha, MARGEN, yFecha, resolveColor("muted-foreground"));
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...resolveColor("foreground"));
  doc.text(p.fecha, MARGEN, yFecha + 7);

  doc.setFontSize(8.5);
  doc.setTextColor(...resolveColor("muted-foreground"));
  doc.text(p.entidad, ancho - MARGEN, alto - 12, { align: "right" });
  doc.setFillColor(...resolveColor("primary"));
  doc.rect(0, alto - 4, ancho * 0.72, 4, "F");
  doc.setFillColor(...resolveColor("highlight"));
  doc.rect(ancho * 0.72, alto - 4, ancho * 0.28, 4, "F");
}

function dibujarDatos(doc: jsPDF, d: DatosPaginaCaratula, r: Recursos) {
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const util = ancho - MARGEN * 2;
  const texto = resolveColor("foreground");
  const tenue = resolveColor("muted-foreground");
  const borde = resolveColor("border");
  const tinta = resolveColor("primary-700");

  if (r.logo) doc.addImage(r.logo.data, "PNG", MARGEN, 16, 8 * r.logo.proporcion, 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...tenue);
  doc.text(d.encabezado, ancho - MARGEN, 21.5, { align: "right" });
  doc.setDrawColor(...resolveColor("primary"));
  doc.setLineWidth(0.8);
  doc.line(MARGEN, 30, ancho - MARGEN, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...texto);
  doc.text(d.titulo, MARGEN, 48);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...tenue);
  doc.text(d.bajada, MARGEN, 56);

  let y = 66;
  const altoClabe = 46;
  doc.setFillColor(...resolveColor("primary-50"));
  doc.setDrawColor(...tinta);
  doc.setLineWidth(0.5);
  doc.roundedRect(MARGEN, y, util, altoClabe, 3, 3, "FD");
  doc.setFillColor(...tinta);
  doc.rect(MARGEN, y + 6, 2.2, altoClabe - 12, "F");
  etiqueta(doc, d.etiquetaClabe, MARGEN + 10, y + 12, tenue);
  doc.setFont("courier", "bold");
  doc.setFontSize(30);
  doc.setTextColor(...texto);
  doc.text(d.clabe, MARGEN + 10, y + 29);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...tenue);
  doc.text(d.notaClabe, MARGEN + 10, y + 38);
  y += altoClabe + 8;

  const [primero, ...resto] = d.campos;
  const caja = (x: number, w: number, [k, v]: [string, string], alto: number) => {
    doc.setDrawColor(...borde);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, w, alto, 2, 2, "S");
    etiqueta(doc, k, x + 6, y + 9, tenue);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(...texto);
    doc.text(doc.splitTextToSize(v, w - 12), x + 6, y + 17);
  };
  doc.setFontSize(12.5);
  const lineasNombre = doc.splitTextToSize(primero[1], util - 12).length;
  const altoNombre = 22 + (lineasNombre - 1) * 6;
  caja(MARGEN, util, primero, altoNombre);
  y += altoNombre + 5;
  const gap = 5;
  const w = (util - gap * (resto.length - 1)) / resto.length;
  resto.forEach((campo, i) => caja(MARGEN + i * (w + gap), w, campo, 26));
  y += 26 + 14;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...texto);
  doc.text(d.tituloPasos, MARGEN, y);
  y += 10;
  d.pasos.forEach((paso, i) => {
    doc.setFillColor(...tinta);
    doc.circle(MARGEN + 4, y - 1.4, 4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...BLANCO);
    doc.text(String(i + 1), MARGEN + 4, y + 0.2, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...texto);
    const lineas = doc.splitTextToSize(paso, util - 14);
    doc.text(lineas, MARGEN + 13, y);
    y += Math.max(12, lineas.length * 5.5 + 6);
  });

  y += 4;
  doc.setFillColor(...resolveColor("secondary-50"));
  doc.roundedRect(MARGEN, y, util, 16, 2, 2, "F");
  doc.setFillColor(...resolveColor("highlight"));
  doc.rect(MARGEN, y + 3, 1.6, 10, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...texto);
  doc.text(d.aviso, MARGEN + 7, y + 9.6);

  const yPie = alto - 14;
  doc.setDrawColor(...borde);
  doc.setLineWidth(0.2);
  doc.line(MARGEN, yPie - 5, ancho - MARGEN, yPie - 5);
  doc.setFontSize(8.5);
  doc.setTextColor(...tenue);
  doc.text(d.emision, MARGEN, yPie);
  doc.text(brand.tagline, ancho - MARGEN, yPie, { align: "right" });
}

/** Descarga la carátula (página 1) y los datos de la cuenta (página 2) para recibir SPEI. */
export async function descargarCaratulaSpeiPdf(d: DatosCaratula): Promise<void> {
  const c = contenidoCaratula(d);
  const [logo, logoClaro, isotipo] = await Promise.all([
    imagenPng(brand.assets.logo),
    imagenPng(brand.assets.logoLight),
    imagenPng(brand.assets.isotipo, 600),
  ]);
  const recursos = { logo, logoClaro, isotipo };
  const doc = new jsPDF({ compress: true });
  dibujarPortada(doc, c.portada, recursos);
  doc.addPage();
  dibujarDatos(doc, c.datos, recursos);
  doc.save(c.archivo);
}
