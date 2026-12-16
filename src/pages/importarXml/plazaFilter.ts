/** Recibe la plaza efectiva de la fila: selección manual antes que detección. */
export function coincidePlazaXml(plazaId: string | null, filtro: string): boolean {
  if (!filtro || filtro === "all") return true;
  if (filtro === "sin_plaza") return !plazaId;
  return plazaId === filtro;
}