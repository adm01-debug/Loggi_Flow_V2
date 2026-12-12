// Reexport da regra de validacao do recebedor (fonte: edge _shared).
export {
  normalizarNome,
  compararRecebedor,
  descricaoDaValidacao,
} from '../../../supabase/functions/_shared/comprovanteValidacao.ts';
export type {
  SituacaoValidacao,
  ResultadoValidacao,
} from '../../../supabase/functions/_shared/comprovanteValidacao.ts';
