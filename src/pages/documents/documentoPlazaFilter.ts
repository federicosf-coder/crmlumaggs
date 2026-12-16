export type DocumentoPlazaFilter =
  | { mode: "eq" | "eqOrNull"; plazaId: string }
  | null;

/**
 * Las facturas se limitan estrictamente a la plaza elegida. Los demás
 * documentos conservan el comportamiento previo para sus registros históricos
 * sin plaza asignada.
 */
export function getDocumentoPlazaFilter(
  tipoDocumento: string,
  plazaFilter: string,
): DocumentoPlazaFilter {
  if (!plazaFilter || plazaFilter === "all") return null;

  return {
    mode: tipoDocumento === "factura" ? "eq" : "eqOrNull",
    plazaId: plazaFilter,
  };
}
