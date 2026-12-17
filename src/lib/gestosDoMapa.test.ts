import { describe, expect, it } from "vitest";
import { gestosDoMapaParaToque } from "./gestosDoMapa";

describe("gestos do mapa no toque", () => {
  it("desliga o arrasto de um dedo quando o mapa nao deve prender a pagina", () => {
    expect(gestosDoMapaParaToque(false).dragPan).toBe(false);
    expect(gestosDoMapaParaToque(false).touchZoomRotate).toBe(true);
  });

  it("mantem o arrasto quando solicitado", () => {
    expect(gestosDoMapaParaToque(true).dragPan).toBe(true);
  });
});
