import { useDbRegressionAlerts } from "../hooks/useDbRegressionAlerts";

/**
 * Monta o alerta de regressão de query num ponto global.
 *
 * Antes o `useDbRegressionAlerts` só era chamado em `src/pages/admin/DbHealth.tsx`:
 * o cron `db-regression-monitor-15m` gravava a notificação a cada 15 min, mas o
 * admin só via o toast se **já estivesse** com o painel de saúde do banco aberto —
 * exatamente a tela onde o alerta é menos necessário. Montado aqui (dentro do
 * `LazyProviders`, portanto em todas as rotas e dentro do Router), o alerta chega
 * em qualquer tela. O hook já se restringe a admin, então usuário comum não
 * assina nada.
 */
export function DbRegressionAlerts() {
  useDbRegressionAlerts();
  return null;
}
