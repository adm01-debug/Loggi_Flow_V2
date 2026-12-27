/**
 * Limites e formatos do corpo do `resend-email`, num arquivo SEM import nenhum.
 *
 * Existe porque a constante tem de ser unica e os dois lados que a leem rodam em
 * grafos diferentes:
 *
 * - `contract.ts` e carregado pelo NODE (`scripts/contracts/gen-openapi.mjs:42-53`
 *   importa todo `<fn>/contract.ts` com type stripping). Medido em 2026-12-26:
 *   enquanto `contract.ts` importava `./parse.ts`, o Node arrastava
 *   `_shared/validate.ts` e o processo inteiro morria com
 *   `SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript parameter
 *   property is not supported in strip-only mode` em `_shared/validate.ts:7`
 *   (`constructor(public field: string, ...)`) — `npm run openapi:check` e
 *   `npm run openapi:gen` saiam com exit 1 para TODAS as funcoes, nao so esta.
 * - `parse.ts` e carregado pelo VITEST
 *   (`tests/contracts/resend-email-contrato.spec.ts:9`), que nao resolve o
 *   import remoto `https://deno.land/x/zod@v3.22.4/mod.ts` de `contract.ts`.
 *
 * Com os valores aqui, nenhum dos dois grafos puxa o do outro e continua sem
 * copia: `parse.ts` reexporta estes nomes (quem ja importava de la nao muda) e
 * `contract.ts` importa daqui.
 */

export const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/;
// "Nome <email>" ou email puro: o `from` vai para o provedor e nao pode levar
// quebra de linha (injecao de cabecalho).
export const FROM =
  /^[^\r\n<>]*<[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+>$|^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/;

export const MAX_EMAIL_LENGTH = 320;
export const MAX_RECIPIENTS = 50;
export const MAX_SUBJECT_LENGTH = 200;
export const MAX_HTML_LENGTH = 100_000;
