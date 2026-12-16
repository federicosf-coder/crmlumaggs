import { describe, expect, it } from "vitest";
import { getDocumentoPlazaFilter } from "./documentoPlazaFilter";

describe("filtro de documentos por plaza", () => {
  it("limita las facturas exclusivamente a la plaza seleccionada", () => {
    expect(getDocumentoPlazaFilter("factura", "plaza-tijuana")).toEqual({
      mode: "eq",
      plazaId: "plaza-tijuana",
    });
  });

  it("no limita las facturas cuando se eligen todas las plazas", () => {
    expect(getDocumentoPlazaFilter("factura", "all")).toBeNull();
  });
});
