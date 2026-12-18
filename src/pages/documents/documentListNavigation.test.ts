import { describe, expect, it } from "vitest";
import { createDocumentsListState, getDocumentListNavigation } from "./documentListNavigation";

describe("navegación de la lista filtrada de documentos", () => {
  const ids = ["doc-1", "doc-2", "doc-3"];
  const state = createDocumentsListState(ids, "/documents?tipo=factura&q=TIJ");

  it("conserva la dirección de regreso y avanza al siguiente resultado", () => {
    expect(getDocumentListNavigation(state, "doc-1")).toMatchObject({
      returnTo: "/documents?tipo=factura&q=TIJ",
      previousId: null,
      nextId: "doc-2",
      position: 1,
      total: 3,
    });
  });

  it("permite ir al anterior y al siguiente en un resultado intermedio", () => {
    expect(getDocumentListNavigation(state, "doc-2")).toMatchObject({
      previousId: "doc-1",
      nextId: "doc-3",
      position: 2,
    });
  });

  it("detiene la navegación en el último resultado", () => {
    expect(getDocumentListNavigation(state, "doc-3")).toMatchObject({
      previousId: "doc-2",
      nextId: null,
      position: 3,
    });
  });

  it("no ofrece navegación si el documento no pertenece a la lista o el estado es inválido", () => {
    expect(getDocumentListNavigation(state, "otro-documento")).toBeNull();
    expect(getDocumentListNavigation(null, "doc-1")).toBeNull();
    expect(getDocumentListNavigation(createDocumentsListState(ids, "https://externo.example"), "doc-1")).toBeNull();
  });
});
