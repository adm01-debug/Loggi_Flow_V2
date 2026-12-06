import { describe, expect, it } from "vitest";
import type { WidgetDefinition } from "@/hooks/analytics/useDashboardWidgets";
import { AVAILABLE_WIDGETS } from "@/hooks/analytics/useDashboardWidgets";
import { ORDEM_PADRAO_WIDGETS, widgetsDisponiveis } from "./widgetOrder";

const def = (id: string): WidgetDefinition => ({
  id,
  title: id,
  description: id,
  defaultSize: { w: 3, h: 2 },
  category: "kpi",
});

describe("widgetsDisponiveis", () => {
  it("oferece o widget removido do dashboard", () => {
    const catalogo = [def("kpi-pendentes"), def("system-health")];
    const ordemSemSaude = ["kpi-pendentes"];

    const disponiveis = widgetsDisponiveis(catalogo, ordemSemSaude, [
      "kpi-pendentes",
      "system-health",
    ]);

    expect(disponiveis.map((w) => w.id)).toEqual(["system-health"]);
  });

  it("nao oferece widget que a pagina nao sabe renderizar", () => {
    const catalogo = [def("widget-fantasma")];

    expect(widgetsDisponiveis(catalogo, [], ["kpi-pendentes"])).toEqual([]);
  });
});

describe("ORDEM_PADRAO_WIDGETS", () => {
  it("tem entrada no catalogo para todo widget padrao, senao nao volta depois de removido", () => {
    const idsCatalogo = AVAILABLE_WIDGETS.map((w) => w.id);

    expect(
      ORDEM_PADRAO_WIDGETS.filter((id) => !idsCatalogo.includes(id)),
    ).toEqual([]);
  });
});
