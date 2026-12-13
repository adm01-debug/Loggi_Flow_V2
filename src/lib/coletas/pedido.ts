/**
 * Etapas 108, 110 e 112 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
 * A regra mora em `supabase/functions/_shared/pedidoColeta.ts` (modulo puro,
 * testado em deno); reexportar evita duas versoes do pedido divergindo.
 */
export {
  agruparPedidosDoDia,
  coletaNaoFeita,
  montarPedidoDeColeta,
} from "../../../supabase/functions/_shared/pedidoColeta.ts";
export type {
  ColetaParaAgrupar,
  DadosDoPedidoDeColeta,
  PedidoAgrupado,
  PedidoDeColetaTexto,
} from "../../../supabase/functions/_shared/pedidoColeta.ts";
