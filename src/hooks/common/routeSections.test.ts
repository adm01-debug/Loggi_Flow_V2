import { describe, expect, it } from "vitest";
import { getRouteSection, routeSections } from "./routeSections";
import { menuSections } from "@/components/layout/menuSections";

describe("getRouteSection (etapa 045)", () => {
  it("retorna a secao quando a rota pertence a uma secao do menu", () => {
    expect(getRouteSection("/custos")).toBe("Financeiro");
    expect(getRouteSection("/central-rastreamento")).toBe("Rede Logística");
  });

  it("retorna undefined para rota sem secao, sem inventar um pai", () => {
    expect(getRouteSection("/rota-inexistente")).toBeUndefined();
  });
});

describe("routeSections alinhado a sidebar (etapa 047)", () => {
  // Etapa 047: categorias do breadcrumb divergiam da sidebar (ex.:
  // /central-rastreamento em "Operações" no breadcrumb antigo e "Rede
  // Logística" na AppSidebar). Este teste garante que toda rota do menu
  // (fonte unica, etapa 061) tenha a mesma secao em routeSections.
  const rotasDoMenu = [
    ...menuSections.flatMap((secao) =>
      secao.items.map((item) => ({ url: item.url, secao: secao.title })),
    ),
  ];

  it.each(rotasDoMenu)(
    "$url pertence a mesma secao da sidebar ($secao)",
    ({ url, secao }) => {
      expect(routeSections[url]).toBe(secao);
    },
  );
});
