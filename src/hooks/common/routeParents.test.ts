import { describe, expect, it } from "vitest";
import { getDeclaredParent } from "./routeParents";

describe("getDeclaredParent (etapa 032)", () => {
  it("leva a pagina de detalhe para a lista, nao para o segmento da URL", () => {
    expect(getDeclaredParent("/rastreamento/abc-123")).toBe("/rastreamento");
    expect(getDeclaredParent("/entregas/42")).toBe("/entregas");
    expect(getDeclaredParent("/conciliacao/2026-12")).toBe("/conciliacao");
  });

  it("so vale para sub-rotas: a propria pagina nao e filha de si mesma", () => {
    expect(getDeclaredParent("/conciliacao")).toBeNull();
    expect(getDeclaredParent("/rastreamento")).toBeNull();
    expect(getDeclaredParent("/dashboard")).toBeNull();
  });

  it("admin/* com varios segmentos cai no pai declarado", () => {
    expect(getDeclaredParent("/admin/usuarios/7")).toBe("/gerenciamento-usuarios");
  });
});

describe("fichas de detalhe com rota (etapas 068-070)", () => {
  it.each([
    ["/envios/abc", "/envios"],
    ["/coletas/abc", "/coletas"],
    ["/ocorrencias/abc", "/ocorrencias"],
  ])("%s volta para %s", (rota, pai) => {
    expect(getDeclaredParent(rota)).toBe(pai);
  });
});
