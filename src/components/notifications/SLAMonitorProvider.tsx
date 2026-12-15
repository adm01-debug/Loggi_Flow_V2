import { useSLANotifications } from "@/hooks/logistics/useSLANotifications";

/**
 * Mantem o monitor de SLA ligado no app inteiro.
 *
 * Antes, o unico consumidor de `useSLANotifications` era o painel de
 * configuracao do cabecalho — um `Popover` que so monta quando alguem abre. O
 * laco de 60s que compara `previsao_entrega`/`data_prevista_coleta` com agora
 * existia, mas so rodava com aquele painel aberto: entrega atrasando com a tela
 * fechada nao avisava ninguem. Ficha O-01 ("push dispara, mas nunca chega").
 *
 * Nao renderiza nada: quem mostra o alerta e o proprio hook (toast, som,
 * `Notification` do navegador e push via `push-send`).
 */
export function SLAMonitorProvider() {
  useSLANotifications({ monitorar: true });
  return null;
}
