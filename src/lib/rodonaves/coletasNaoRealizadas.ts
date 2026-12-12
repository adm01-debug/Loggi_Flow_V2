// Reexport do alerta de coleta nao realizada (fonte: edge _shared).
export {
  coletasNaoRealizadas,
  coletaRecebida,
  mensagemDoAlerta,
  mensagemParaTransportadora,
  prazoDaColeta,
  HORA_FIM_DO_EXPEDIENTE,
  TIPOS_DE_BAIXA_RECEBIDA,
} from '../../../supabase/functions/_shared/coletasNaoRealizadas.ts';
export type {
  AlertaDeColeta,
  ColetaParaAlerta,
} from '../../../supabase/functions/_shared/coletasNaoRealizadas.ts';
