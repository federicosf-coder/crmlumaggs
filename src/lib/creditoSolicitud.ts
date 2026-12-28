/**
 * Reglas compartidas de la Solicitud de Crédito: campos obligatorios para imprimir
 * y datos del aval que se muestran en el formato.
 * La función del portal (credito-portal) y credit_request_completeness replican los mismos criterios.
 */

export const DIAS_CREDITO_DEFAULT = 30;

const has = (v: any) => v !== null && v !== undefined && String(v).trim() !== "";
const arr = (v: any) => (Array.isArray(v) ? v : []);

/** Campos que faltan para poder imprimir la solicitud. Vacío = completa. */
export function camposFaltantesSolicitud(r: any): string[] {
  const out: string[] = [];
  if (!has(r?.razon_social)) out.push("razón social");
  if (!has(r?.rfc)) out.push("RFC");
  if (!has(r?.antiguedad)) out.push("antigüedad");
  if (!has(r?.telefono)) out.push("teléfono");
  if (!has(r?.correo_contacto)) out.push("correo de contacto");
  if (!has(r?.domicilio_fiscal)) out.push("domicilio fiscal");
  if (!has(r?.domicilio_comercial)) out.push("domicilio comercial");
  if (!has(r?.giro_comercial)) out.push("giro comercial");
  if (!has(r?.dias_credito) || !(Number(r?.dias_credito) > 0)) out.push("días de crédito");
  if (!has(r?.rep_legal_nombre)) out.push("nombre del representante legal");
  if (!has(r?.rep_legal_rfc)) out.push("RFC del representante legal");
  if (arr(r?.referencias_comerciales).length < 2) out.push("al menos 2 referencias comerciales");
  if ((r?.aval_es_distinto ?? true) && !has(r?.aval_nombre)) out.push("datos del aval");
  if (arr(r?.datos_bancarios).length < 1) out.push("al menos 1 cuenta bancaria");
  return out;
}

export type DatosAval = {
  nombre: string;
  direccion: string;
  ciudad: string;
  relacion: string;
  regimen: string;
};

/** Relación que se imprime cuando el aval es el mismo representante legal / solicitante. */
export function relacionAvalMismaPersona(form: any): string {
  const tipo = form?.tipo_persona || form?.csf_tipo_persona || "moral";
  return tipo === "fisica" ? "Solicitante" : "Representante legal";
}

/**
 * Datos del aval para el formato impreso.
 * - Aval distinto: los datos capturados del aval.
 * - Mismo representante legal / solicitante: su nombre y relación salen solos;
 *   dirección, ciudad y régimen conyugal son los capturados en la sección del aval.
 */
export function datosAval(form: any): DatosAval {
  const capturado: DatosAval = {
    nombre: form?.aval_nombre || "",
    direccion: form?.aval_direccion || "",
    ciudad: form?.aval_ciudad || "",
    relacion: form?.aval_relacion || "",
    regimen: form?.aval_regimen_conyugal || "",
  };
  const mismaPersona = form?.requiere_aval !== false && form?.aval_es_distinto === false;
  if (!mismaPersona) return capturado;
  return {
    ...capturado,
    nombre: form?.rep_legal_nombre || form?.razon_social || form?.csf_razon_social || "",
    relacion: relacionAvalMismaPersona(form),
  };
}
