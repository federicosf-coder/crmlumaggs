/** Escalas de precio vigentes (6). UF4 y R4 se conservan ocultas en la base y copian a la escala 3. */
export const ESCALAS_PRECIO = [
  { v: "UF1", rango: "1 a 10" },
  { v: "UF2", rango: "11 a 33" },
  { v: "UF3", rango: "34 o más" },
  { v: "R1", rango: "1 a 48" },
  { v: "R2", rango: "49 a 96" },
  { v: "R3", rango: "97 o más" },
] as const;

/** Rango de compra de una escala, p. ej. "1 a 10 unid. equiv./mes". Vacío si la escala no existe. */
export function rangoEscala(v: string | null | undefined): string {
  const clave = String(v ?? "").trim().toUpperCase();
  const escala = ESCALAS_PRECIO.find(e => e.v === clave);
  return escala ? `${escala.rango} unid. equiv./mes` : "";
}

type ProductoMargen = { precio_clasificacion_id?: string | null; linea_id?: string | null } | null | undefined;

/**
 * Márgenes que aplican a un producto: su clasificación de precio (activa y con margen UF1 > 0),
 * después la fila de su línea, después la fila general (linea_id null); null si no hay ninguna.
 */
export function resolverMargenes(producto: ProductoMargen, clasificaciones: any[] | null | undefined, lineas: any[] | null | undefined): any | null {
  const clasificacion = producto?.precio_clasificacion_id
    ? (clasificaciones || []).find(c => c.id === producto.precio_clasificacion_id)
    : null;
  if (clasificacion && clasificacion.activo && Number(clasificacion.margen_uf1) > 0) return clasificacion;
  const filas = lineas || [];
  if (producto?.linea_id) {
    const linea = filas.find(l => l.linea_id === producto.linea_id && l.activo !== false);
    if (linea) return linea;
  }
  return filas.find(l => l.linea_id == null) ?? null;
}
