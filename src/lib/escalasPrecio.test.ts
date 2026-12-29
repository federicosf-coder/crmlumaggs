import { describe, expect, it } from "vitest";
import { ESCALAS_PRECIO, rangoEscala, resolverMargenes } from "./escalasPrecio";

const general = { id: "g", linea_id: null, margen_uf1: 10 };
const linea = { id: "l", linea_id: "L1", activo: true, margen_uf1: 20 };
const clasif = { id: "C1", activo: true, margen_uf1: 30 };

describe("escalas de precio", () => {
  it("solo existen seis escalas, sin UF4 ni R4", () => {
    expect(ESCALAS_PRECIO.map(e => e.v)).toEqual(["UF1", "UF2", "UF3", "R1", "R2", "R3"]);
  });

  it("describe el rango de cada escala", () => {
    expect(rangoEscala("UF1")).toBe("1 a 10 unid. equiv./mes");
    expect(rangoEscala("UF3")).toBe("34 o más unid. equiv./mes");
    expect(rangoEscala("R2")).toBe("49 a 96 unid. equiv./mes");
    expect(rangoEscala("UF4")).toBe("");
  });
});

describe("resolverMargenes", () => {
  it("usa primero la clasificación activa con margen UF1 mayor a cero", () => {
    expect(resolverMargenes({ precio_clasificacion_id: "C1", linea_id: "L1" }, [clasif], [linea, general])).toBe(clasif);
  });

  it("ignora la clasificación inactiva o sin margen y usa la línea", () => {
    const p = { precio_clasificacion_id: "C1", linea_id: "L1" };
    expect(resolverMargenes(p, [{ ...clasif, activo: false }], [linea, general])).toBe(linea);
    expect(resolverMargenes(p, [{ ...clasif, margen_uf1: 0 }], [linea, general])).toBe(linea);
  });

  it("cae a la fila general cuando la línea no tiene márgenes", () => {
    expect(resolverMargenes({ precio_clasificacion_id: null, linea_id: "L9" }, [clasif], [linea, general])).toBe(general);
    expect(resolverMargenes({ linea_id: null }, [], [linea, general])).toBe(general);
  });

  it("regresa null cuando no hay ninguna regla", () => {
    expect(resolverMargenes({ linea_id: "L9" }, [], [linea])).toBeNull();
  });
});
