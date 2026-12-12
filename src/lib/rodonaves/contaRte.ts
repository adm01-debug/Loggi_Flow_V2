// Reexport da situacao da conta RTE (fonte: edge _shared).
export {
  CONTA_RTE_ESPERADA,
  DIAS_PARA_REVISAO,
  divergenciasDaConta,
  diasDesde,
  precisaRevisao,
  resumoDaConta,
} from '../../../supabase/functions/_shared/contaRte.ts';
export type { SituacaoDaConta } from '../../../supabase/functions/_shared/contaRte.ts';
