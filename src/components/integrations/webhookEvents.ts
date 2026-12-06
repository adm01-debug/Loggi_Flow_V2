/**
 * Eventos que a tela oferece ao cadastrar um webhook de cliente.
 *
 * Precisam casar com o filtro do dispatcher em
 * `supabase/functions/webhook-status/index.ts:79-86`, que aceita `*`,
 * `<entidade>.*`, `entrega.status_changed` / `coleta.status_changed` ou o valor
 * cru do status. A lista anterior (`entrega.created`, `entrega.updated`,
 * `entrega.delivered`, `coleta.created`, `coleta.completed`,
 * `ocorrencia.created`, `ocorrencia.resolved`) nao casava com nenhum deles nem
 * com os enums `entrega_status`/`coleta_status`: o webhook era aceito no
 * cadastro e nunca disparava.
 */
export const AVAILABLE_EVENTS: { value: string; label: string }[] = [
  { value: "entrega.status_changed", label: "Entrega mudou de status" },
  { value: "coleta.status_changed", label: "Coleta mudou de status" },
  { value: "*", label: "Todos os eventos" },
];
