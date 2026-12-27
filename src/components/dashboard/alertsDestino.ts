import type { RecentAlert } from "@/hooks/analytics/useDashboardMetrics";

/** Tela do item de um alerta do painel; `null` quando nao ha para onde ir. */
export function destinoDoAlerta(alerta: RecentAlert): string | null {
  // Cotacao nao tem ficha propria: abre a lista, na aba que mostra todas.
  if (alerta.entityType === "cotacao") return "/dashboard-cotacoes?tab=todas";
  if (!alerta.entityId) return null;
  if (alerta.entityType === "coleta") return `/coletas/${alerta.entityId}`;
  if (alerta.entityType === "entrega") return `/entregas/${alerta.entityId}`;
  return null;
}
