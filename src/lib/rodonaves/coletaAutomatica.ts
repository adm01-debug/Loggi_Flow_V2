// Reexport da coleta automatica pos-faturamento (fonte: edge _shared).
export {
  HORA_DE_CORTE_PADRAO,
  proximaDataDeColeta,
  decidirColetaAposFaturamento,
  agruparPedidosEmColetas,
  modoDeAprovacao,
} from '../../../supabase/functions/_shared/coletaAutomatica.ts';
export type {
  DecisaoDeColeta,
  FaturamentoParaColeta,
  PedidoFaturado,
  ColetaAgrupada,
  ModoDeAprovacao,
} from '../../../supabase/functions/_shared/coletaAutomatica.ts';
