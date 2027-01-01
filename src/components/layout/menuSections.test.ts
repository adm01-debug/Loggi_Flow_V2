import { describe, expect, it } from "vitest";
import { itensVisiveis, menuSections } from "./menuSections";

const financeiro = menuSections.find((s) => s.id === "finance");

describe("itensVisiveis", () => {
  it("Alertas Custo e adminOnly (leitura e admin-only no RLS)", () => {
    const alertas = menuSections
      .flatMap((s) => s.items)
      .find((i) => i.url === "/alertas-custo");
    expect(alertas?.adminOnly).toBe(true);
  });

  it("Pedir Corrida esta no menu, so para admin (E284)", () => {
    const pedir = menuSections
      .flatMap((secao) => secao.items)
      .find((item) => item.url === "/pedir-corrida");
    expect(pedir?.adminOnly).toBe(true);
  });

  it("esconde itens adminOnly de quem nao e admin", () => {
    const urls = itensVisiveis(financeiro?.items ?? [], false).map(
      (i) => i.url,
    );
    expect(urls).not.toContain("/alertas-custo");
    expect(urls).toContain("/custos");
  });

  it("admin ve todos os itens", () => {
    expect(itensVisiveis(financeiro?.items ?? [], true)).toEqual(
      financeiro?.items,
    );
  });
});
