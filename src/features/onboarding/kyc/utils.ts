import type {
  DatosEmpresa,
  DatosPersonales,
  FileRef,
  Registro,
  TipoCuenta,
} from "@/lib/onboarding-store";
import type {
  ClienteDatosEmpresa,
  ClienteDatosPersonales,
  DocumentoKyc,
} from "@/lib/api/onboarding";

/** Pasos del KYC; el primero es el documento de identidad del país (INE). */
export const pasosKyc = (documento: string) => [documento, "Comprobante", "Selfie", "Domicilio"];

export const CLAVES_ARCHIVOS = ["dniFrente", "dniDorso", "servicio", "selfie"] as const;

export type ArchivosKyc = Record<(typeof CLAVES_ARCHIVOS)[number], FileRef>;

export type Domicilio = {
  direccion: string;
  direccion2: string;
  ciudad: string;
  provincia: string;
  cp: string;
};

export const ARCHIVOS_VACIOS: ArchivosKyc = {
  dniFrente: null,
  dniDorso: null,
  servicio: null,
  selfie: null,
};

const TIPO_DOCUMENTO: Record<string, keyof ArchivosKyc> = {
  id_frente: "dniFrente",
  id_dorso: "dniDorso",
  servicio: "servicio",
  selfie: "selfie",
};

/** Documentos ya enviados → valores de FileUpload (sin `file` = ya cargado). */
export function archivosDesdeDocumentos(docs: DocumentoKyc[]): ArchivosKyc {
  const next: ArchivosKyc = { ...ARCHIVOS_VACIOS };
  for (const d of docs) {
    const key = TIPO_DOCUMENTO[d.tipo];
    if (!key) continue;
    // FileUpload espera {name, url}; sin file significa ya cargado
    next[key] = {
      name: d.label || (d.url as string).split("/").pop() || d.tipo,
      url: d.signedUrl ?? undefined,
    };
  }
  return next;
}

/** Si el paso actual tiene lo necesario para avanzar. */
export function puedeAvanzar(step: number, files: ArchivosKyc): boolean {
  return Boolean(
    (step === 0 && files.dniFrente && files.dniDorso) ||
    (step === 1 && files.servicio) ||
    (step === 2 && files.selfie) ||
    step === 3,
  );
}

/** Errores del domicilio (vacío = válido). */
export function validarDomicilio(
  addr: Domicilio,
  largoCp: number | null = null,
): Record<string, string> {
  const e: Record<string, string> = {};
  if (!addr.direccion.trim()) e.direccion = "Requerido";
  if (!addr.ciudad.trim()) e.ciudad = "Requerido";
  if (!addr.provincia) e.provincia = "Requerido";
  const cp = addr.cp.trim();
  if (!cp) e.cp = "Requerido";
  else if (largoCp && (cp.length !== largoCp || !/^\d+$/.test(cp))) {
    e.cp = `Debe tener ${largoCp} dígitos`;
  }
  return e;
}

/** Perfil, identificador fiscal y nombre que se envían en el alta según el tipo de cuenta. */
export function armarAlta(
  addr: Domicilio,
  tipoCuenta: TipoCuenta | null,
  registro: Partial<Registro>,
  datosPersonales: Partial<DatosPersonales>,
  datosEmpresa: Partial<DatosEmpresa>,
) {
  const perfil: Record<string, unknown> = {
    direccion: addr.direccion,
    direccion2: addr.direccion2,
    ciudad: addr.ciudad,
    provincia: addr.provincia,
    cp: addr.cp,
    fechaNacimiento: registro.fechaNac ?? null,
  };
  let taxId: string;
  if (tipoCuenta === "juridica") {
    taxId = datosEmpresa.taxId ?? "";
    perfil.regimenFiscal = datosEmpresa.regimenFiscal || null;
    perfil.cuentaBancaria = datosEmpresa.cuentaBancaria || null;
    perfil.tipoSociedad = datosEmpresa.tipoId;
    perfil.nombreLegal = datosEmpresa.nombreLegal;
    perfil.nombreFantasia = datosEmpresa.nombreFantasia;
    perfil.fechaInscripcion = datosEmpresa.fechaInscripcion;
    // Quien completa los datos personales de una cuenta jurídica es el representante legal
    // (lo pide Cobre para el alta del comercio; antes se descartaba).
    const idRep = (datosPersonales.idPersonal || datosPersonales.taxId || "").trim().toUpperCase();
    if (registro.nombre && idRep) {
      perfil.representante = {
        nombre: registro.nombre,
        apellido: registro.apellido ?? "",
        idTipo: datosPersonales.idPersonal ? "curp" : "rfc",
        idNumero: idRep,
        fechaNacimiento: registro.fechaNac ?? null,
      };
    }
  } else {
    taxId = datosPersonales.taxId ?? "";
    perfil.genero = datosPersonales.genero;
    perfil.idPersonal = datosPersonales.idPersonal || null;
    perfil.regimenFiscal = datosPersonales.regimenFiscal || null;
    perfil.cuentaBancaria = datosPersonales.cuentaBancaria || null;
    perfil.ocupacion = datosPersonales.ocupacion;
    perfil.origenFondos = datosPersonales.origenFondos;
    perfil.esPEP = datosPersonales.esPEP;
  }
  const nombre =
    tipoCuenta === "juridica"
      ? datosEmpresa.nombreLegal || registro.nombre
      : [registro.nombre, registro.apellido].filter(Boolean).join(" ");
  return { perfil, taxId, nombre };
}

/** Paso del alta al que hay que volver antes de poder finalizar (null = no falta nada). */
export type PasoFaltante = "datos-empresa" | "datos-personales" | null;

/**
 * Qué falta para poder enviar el alta. Una empresa necesita su RFC y razón social; una persona
 * física, su RFC. Sin tipo de cuenta conocido se vuelve a los datos personales (primer paso).
 */
export function pasoFaltante(
  tipoCuenta: TipoCuenta | null,
  datosPersonales: Partial<DatosPersonales>,
  datosEmpresa: Partial<DatosEmpresa>,
): PasoFaltante {
  if (tipoCuenta === "juridica") {
    return datosEmpresa.taxId?.trim() && datosEmpresa.nombreLegal?.trim() ? null : "datos-empresa";
  }
  if (tipoCuenta === "fisica") return datosPersonales.taxId?.trim() ? null : "datos-personales";
  return "datos-personales";
}

/** Datos de la empresa guardados en la ficha → forma del store (solo los que tienen valor). */
export function datosEmpresaDesdeCliente(cli: ClienteDatosEmpresa): Partial<DatosEmpresa> {
  return sinVacios({
    taxId: cli.tax_id,
    regimenFiscal: cli.regimen_fiscal,
    cuentaBancaria: cli.cuenta_bancaria,
    fechaInscripcion: cli.fecha_inscripcion,
    tipoId: cli.tipo_sociedad,
    nombreLegal: cli.nombre_legal,
    nombreFantasia: cli.nombre_fantasia,
  });
}

/** Datos personales guardados en la ficha → forma del store (solo los que tienen valor). */
export function datosPersonalesDesdeCliente(cli: ClienteDatosPersonales): Partial<DatosPersonales> {
  const { es_pep, ...texto } = cli;
  return {
    ...sinVacios({
      genero: texto.genero,
      taxId: texto.tax_id,
      idPersonal: texto.id_personal,
      regimenFiscal: texto.regimen_fiscal,
      cuentaBancaria: texto.cuenta_bancaria,
      ocupacion: texto.ocupacion,
      origenFondos: texto.origen_fondos,
    }),
    ...(es_pep === null ? {} : { esPEP: es_pep }),
  };
}

function sinVacios<K extends string>(o: Record<K, string | null>): Partial<Record<K, string>> {
  const res: Partial<Record<K, string>> = {};
  for (const k of Object.keys(o) as K[]) {
    const v = o[k];
    if (v) res[k] = v;
  }
  return res;
}
