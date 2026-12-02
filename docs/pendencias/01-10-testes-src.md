# 1.10 — Testes src/test

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: validateCNPJ.test.ts, useDocumentUpload.test.ts, queryConfig.test.ts.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (execução 2026-12-02) — 20 casos novos nos 3 alvos
- **Evidência (2026-11-29)**: src/test/ tem só renderWithQuery.tsx, setup.ts, supabaseMock.ts e testInfra.smoke.test.ts (PR #312). Em src/ e tests/, nenhum _.test._ ou _.spec._ cita validateCNPJ, QUERY_STALE_TIME, QUERY_REFETCH ou useDocumentUpload. As funções existem: validateCNPJDigits em src/lib/validations.ts:9, QUERY_STALE_TIME em src/lib/queryConfig.ts:9 e QUERY_REFETCH_INTERVAL em :35. O que avançou: src/hooks/data/useDocumentUpload.ts:3 importa matchesMagicBytes de src/lib/fileSignature.ts, que é testado em src/lib/fileSignature.test.ts. Lado do documento: docs/PLANO_MELHORIAS_2026.md:110-114 (PR #330) já admite que os três arquivos não existem, mas diz em seguida que 'o conteúdo equivalente vive em src/lib/validations.test.ts'. Isso é falso: esse arquivo só importa e testa isValidEmail (:3, :9) e tem 0 ocorrências de 'cnpj'. Além disso, docs/PLANO_MELHORIAS_2026.md:67 continua prometendo '✅ 6.1 Testes Unitários (CNPJ validation, query config, document upload, ...)'.
- **Falta (2026-11-29)**: Faltam testes de validateCNPJDigits (src/lib/validations.ts:9), de QUERY_STALE_TIME/QUERY_REFETCH_INTERVAL (src/lib/queryConfig.ts:9,35) e do próprio hook src/hooks/data/useDocumentUpload.ts (hoje só a função pura de magic bytes tem teste). Ou então corrigir os documentos: docs/PLANO_MELHORIAS_2026.md:67-68 e a frase falsa em :112-113 sobre src/lib/validations.test.ts.

## Execução (2026-12-02) — RESOLVIDO

Os três itens ganharam teste, em vez de corrigir o documento:

| Alvo                                              | Teste                                             | Casos                                                                                                                                         |
| ------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `validateCNPJDigits` (`src/lib/validations.ts:9`) | `src/lib/validations.test.ts`                     | 6 (inclui os 10 repetidos, que fecham a conta dos verificadores e só o guarda de padrão recusa)                                               |
| `QUERY_STALE_TIME` / `QUERY_REFETCH_INTERVAL`     | `src/lib/queryConfig.test.ts` (novo)              | 6 (ordem volátil→estável, refetch mais lento que o staleTime)                                                                                 |
| `useDocumentUpload`                               | `src/hooks/data/useDocumentUpload.test.ts` (novo) | 8 (tamanho, MIME, magic byte falsificado, URL assinada e nunca a pública, erro do storage sem vazar mensagem, extração do caminho na remoção) |

**Verificado**: `npx vitest run` → 1155 passed (os 20 casos novos incluídos);
`npm run lint:budget` 78/80, 0 erro.
