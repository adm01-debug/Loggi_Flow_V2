// Fallback de log das edges deste kit, no lugar do registrador global cru: o gate
// `validate-no-console` proibe acesso direto ao objeto de log em supabase/functions
// (PII no log da function). Usa o logger oficial de _shared, que redige PII.
// A costura `opts.logErro` continua: o teste injeta o proprio registrador.
import { log } from '../logger.ts';

export const logErroPadrao = (...partes: unknown[]) =>
  log.error('promo-tarefas: falha', { partes: partes.map(String) });
