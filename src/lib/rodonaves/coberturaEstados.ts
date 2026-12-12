/**
 * Etapa 093: reexport da regra de cobertura por UF usada na cotacao.
 */
export {
  DIAS_DE_REVISAO_DA_MALHA,
  ufDoCep,
  resumoDaMalha,
  bloqueioDaCotacao,
} from "../../../supabase/functions/_shared/coberturaEstados.ts";
export type {
  FaixaDaMalha,
  ResumoDaMalha,
} from "../../../supabase/functions/_shared/coberturaEstados.ts";
