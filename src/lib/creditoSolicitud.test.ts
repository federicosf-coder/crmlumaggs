import { describe, expect, it } from "vitest";
import { camposFaltantesSolicitud, datosAval } from "./creditoSolicitud";
import { buildTokens } from "./creditoTemplates";

const completa = {
  razon_social: "BC LOGISTICA INTERNACIONAL", rfc: "BLI010101AAA", antiguedad: "15 años",
  telefono: "6640000000", correo_contacto: "a@b.mx", domicilio_fiscal: "Calle 1", domicilio_comercial: "Calle 1",
  giro_comercial: "Logística", dias_credito: 30, rep_legal_nombre: "SERGIO MAR VALENZUELA", rep_legal_rfc: "MAVS700101AAA",
  referencias_comerciales: [{}, {}], datos_bancarios: [{}], requiere_aval: true, aval_es_distinto: false,
};

describe("Solicitud de crédito", () => {
  it("imprime al representante legal como aval cuando es la misma persona", () => {
    const form = { ...completa, aval_direccion: "Av. Uno 10", aval_ciudad: "Tijuana", aval_regimen_conyugal: "Separación de bienes" };
    expect(datosAval(form)).toEqual({
      nombre: "SERGIO MAR VALENZUELA", relacion: "Representante legal",
      direccion: "Av. Uno 10", ciudad: "Tijuana", regimen: "Separación de bienes",
    });
    const t = buildTokens(form);
    expect(t.aval_nombre).toBe("SERGIO MAR VALENZUELA");
    expect(t.aval_relacion).toBe("Representante legal");
    expect(t.aval_direccion).toBe("Av. Uno 10");
  });

  it("imprime los datos de quien viene como aval cuando es otra persona", () => {
    const form = { ...completa, aval_es_distinto: true, aval_nombre: "ANA LOPEZ", aval_relacion: "Socia", aval_direccion: "Calle 9", aval_ciudad: "Mexicali" };
    expect(datosAval(form)).toMatchObject({ nombre: "ANA LOPEZ", relacion: "Socia", direccion: "Calle 9", ciudad: "Mexicali" });
  });

  it("exige antigüedad y días de crédito para imprimir", () => {
    expect(camposFaltantesSolicitud(completa)).toEqual([]);
    expect(camposFaltantesSolicitud({ ...completa, antiguedad: " " })).toEqual(["antigüedad"]);
    expect(camposFaltantesSolicitud({ ...completa, dias_credito: null })).toEqual(["días de crédito"]);
  });
});
