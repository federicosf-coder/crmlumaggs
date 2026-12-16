import { describe, expect, it } from "vitest";
import { coincidePlazaXml } from "./plazaFilter";

describe("filtro por plaza de la bandeja XML", () => {
  it("muestra exclusivamente la plaza seleccionada", () => {
    expect(["tijuana", "mexicali", null].filter((id) => coincidePlazaXml(id, "tijuana"))).toEqual(["tijuana"]);
  });
  it("muestra todas las plazas, incluidas las no detectadas", () => {
    expect(["tijuana", "mexicali", null].filter((id) => coincidePlazaXml(id, "all"))).toEqual(["tijuana", "mexicali", null]);
  });
  it("permite revisar solo facturas sin plaza", () => {
    expect(["tijuana", null].filter((id) => coincidePlazaXml(id, "sin_plaza"))).toEqual([null]);
  });
});