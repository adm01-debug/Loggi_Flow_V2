/**
 * Adaptador do registrador de erro do kit para o logger de `_shared`.
 *
 * O kit (copia vendor) cai em `console.error` quando a edge nao injeta `logErro`,
 * e o gate `scripts/validate-no-console.mjs` proibe `console.*` em
 * `supabase/functions` (o log da function carrega dado pessoal). As edges deste
 * repositorio passam `logErro: logErroPadrao` no lugar do registrador cru, e o
 * logger oficial redige PII. Os arquivos do kit nao sao editados: quem muda o kit
 * volta a CI para o estado anterior.
 */
import { log } from '../logger.ts';

export const logErroPadrao = (...partes: unknown[]) =>
  log.error('promo-tarefas: falha', { partes: partes.map(String) });
