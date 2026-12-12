/**
 * Etapa 094: reexport da regra de prazo real por rota.
 */
export {
  ufDoEndereco,
  mediasPorDestino,
  fatorDeHalls,
  compararPrazo,
} from "../../../supabase/functions/_shared/prazoRealista.ts";
export type {
  EntregaDoHistorico,
  MediaDaRota,
} from "../../../supabase/functions/_shared/prazoRealista.ts";
