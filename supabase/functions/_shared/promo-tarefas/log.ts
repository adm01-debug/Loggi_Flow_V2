import { log } from '../logger.ts';
export const logErroPadrao = (...partes: unknown[]) => log.error('promo-tarefas: falha', { partes: partes.map(String) });
