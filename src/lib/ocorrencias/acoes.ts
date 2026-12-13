/**
 * Etapas 095 e 105 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: o
 * proximo passo de cada tipo de ocorrencia e o cronometro do SAC.
 *
 * A regra mora em `supabase/functions/_shared/ocorrenciasAutomaticas.ts`, que e
 * o modulo que a `braspress-sync` usa para abrir e fechar ocorrencia. Reexportar
 * aqui evita duas listas de tipos divergindo: a tela mostra exatamente a acao
 * que o backend registrou.
 */
export {
  MARCA_FECHAMENTO,
  PASSO_POR_TIPO,
  passoDaOcorrencia,
  posicaoDoSac,
  prazoRespostaHoras,
  TIPOS_DE_OCORRENCIA,
} from "../../../supabase/functions/_shared/ocorrenciasAutomaticas.ts";
export type {
  AcaoDaOcorrencia,
  PassoDaOcorrencia,
  PosicaoDoSac,
  SituacaoDoSac,
  TipoDeOcorrencia,
} from "../../../supabase/functions/_shared/ocorrenciasAutomaticas.ts";

export {
  EMPRESA_PADRAO,
  linkMailto,
  linkWhatsapp,
  montarEmailSac,
  montarMensagemWhatsapp,
  montarPedidoDeComprovante,
} from "../../../supabase/functions/_shared/contatoSac.ts";
export type {
  DadosDeContato,
  TextoParaEnvio,
} from "../../../supabase/functions/_shared/contatoSac.ts";
