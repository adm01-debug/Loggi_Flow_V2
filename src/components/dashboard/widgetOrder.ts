import type { WidgetDefinition } from "@/hooks/analytics/useDashboardWidgets";

/**
 * Ordem padrao do dashboard: e a unica fonte da verdade do que aparece e em que
 * sequencia (chave "dashboard-widget-order" em src/pages/Index.tsx). O layout
 * em grade do hook (`dashboard-layout`/`dashboard-active-widgets`) nao e lido
 * por nenhuma tela, por isso adicionar, remover e resetar passam por aqui.
 */
export const ORDEM_PADRAO_WIDGETS: string[] = [
  "xp-progress",
  "logistics-map",
  "kpi-pendentes",
  "kpi-transito",
  "kpi-finalizadas",
  "kpi-problemas",
  "intelligence-widget",
  "system-health",
  "alerts-panel",
  "chart-performance",
  "quick-actions",
  "quick-quote",
];

/**
 * Widgets que o usuario ainda pode adicionar: os do catalogo que nao estao na
 * ordem atual e que a pagina sabe renderizar. Sem o filtro de renderizaveis o
 * menu ofereceria um widget que entra na ordem e nunca aparece na tela.
 */
export function widgetsDisponiveis(
  catalogo: WidgetDefinition[],
  ordemAtual: string[],
  renderizaveis: string[],
): WidgetDefinition[] {
  return catalogo.filter(
    (widget) =>
      !ordemAtual.includes(widget.id) && renderizaveis.includes(widget.id),
  );
}
