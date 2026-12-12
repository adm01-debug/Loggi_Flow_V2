// Reexport da agenda de coletas (fonte: edge _shared).
export {
  montarAgenda,
  resumoDoDia,
  chaveDoDia,
  CAPACIDADE_DIARIA_PADRAO,
} from '../../../supabase/functions/_shared/agendaDeColetas.ts';
export type {
  ColetaDaAgenda,
  DiaDaAgenda,
  ConfiguracaoDaAgenda,
} from '../../../supabase/functions/_shared/agendaDeColetas.ts';
