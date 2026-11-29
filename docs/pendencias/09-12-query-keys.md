# 9.12 — QUERY_KEYS factory

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:14.
- **Estado real**: ABERTO — `QUERY_KEYS` é definido em `src/lib/queryKeys.ts:4` e importado apenas por
  `src/hooks/analytics/useDashboardMetrics.tsx:5` (uso em `:59`,
  `queryKey: QUERY_KEYS.analytics.dashboard`); nenhum outro arquivo em `src/` importa `QUERY_KEYS` ou
  `queryKeys`. Um `grep -rn 'queryKey: \[' src/` conta 349 ocorrências literais (eram 346 em 2026-11-20).
  `docs/INVENTARIO_FUNCIONALIDADES.md:16` ainda anuncia "QUERY_KEYS Factory" como se fosse o padrão do
  projeto.
  **Falta**: migrar os hooks que fazem `queryKey: [...]` literal para `QUERY_KEYS`, ou corrigir
  `INVENTARIO_FUNCIONALIDADES.md:16` para não prometer uma factory usada por um único hook, e então decidir
  se `queryKeys.ts` continua como utilitário opcional ou é removido.
- **Status**: 2026-11-29 (reauditoria independente, confere com a classificação anterior) — ABERTO: só
  `useDashboardMetrics.tsx:5/59` usa `QUERY_KEYS`, há 349 `queryKey` literais em `src/` e
  `INVENTARIO_FUNCIONALIDADES.md:16` ainda promete a factory.
