import { describe, expect, it } from "vitest";
import { GL1, LISTAS_PRECIO, agruparLista, buildListaPreciosPdf, mesesDesde, type ProductoLista } from "./generateListaPreciosPdf";

const p = (codigo: string, x: Partial<ProductoLista> = {}): ProductoLista => ({
  codigo, nombre: "MEROPA 220", marca: "Chevron", presentacion: "Cubeta 19L (5G)", tipo: "Motor", subtipo: "Diésel",
  precios: [100, 95, 90, 88, 85, 80], ultimaCompra: "1 m", hayExistencia: true, ...x,
});

describe("lista de precios", () => {
  it("cuenta los meses desde la última compra", () => {
    const hoy = new Date(2026, 11, 30);
    expect(mesesDesde("2026-12-01", hoy)).toBe("<1 m");
    expect(mesesDesde("2026-01-22", hoy)).toBe("11 m");
    expect(mesesDesde(null, hoy)).toBe("–");
  });

  it("repite GL-1 y Delo de transmisión pesada en Ejes y diferenciales", () => {
    const g = agruparLista([
      p("1", { tipo: "Transmisión", subtipo: GL1 }),
      p("2", { tipo: "Transmisión", subtipo: "Manual", nombre: "DELO SYN-TRANS HD 50" }),
      p("3", { tipo: "Transmisión", subtipo: "Manual" }),
    ], "tipo");
    const codigos = (t: string) => g.find(x => x.titulo === t)!.subgrupos.flatMap(s => s.rows.map(r => r.codigo)).sort();
    expect(codigos("Transmisión")).toEqual(["1", "2", "3"]);
    expect(codigos("Ejes y diferenciales")).toEqual(["1", "2"]);
  });

  it("no pierde productos sin tipo y ordena por nombre", () => {
    const g = agruparLista([p("1", { tipo: "", subtipo: "" }), p("2", { nombre: "B 100" }), p("3", { nombre: "B 46" })], "tipo");
    expect(g.map(x => x.titulo)).toEqual(["Motor", "Sin clasificar"]);
    expect(g[0].subgrupos[0].rows.map(r => r.codigo)).toEqual(["3", "2"]);
  });

  it("genera el PDF con cada selección de columnas", () => {
    const rows = Array.from({ length: 120 }, (_, i) => p(String(i), { presentacion: `Caja ${i % 9}` }));
    for (const columnas of ["todas", "UF", "R"] as const) {
      const doc = buildListaPreciosPdf(rows, { lista: LISTAS_PRECIO[0], por: "presentacion", columnas, usuario: "Prueba" });
      expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    }
  });
});
