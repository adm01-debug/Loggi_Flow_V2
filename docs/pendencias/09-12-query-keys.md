# 9.12 — QUERY_KEYS factory

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:14.
- **Estado real**: RESOLVIDO — decisão registrada em 2026-12-02: as chaves continuam literais por hook e
  `QUERY_KEYS` é utilitário opcional (não o padrão); `docs/INVENTARIO_FUNCIONALIDADES.md:16` já diz isso.
  Retrato de 2026-11-20: `QUERY_KEYS` é definido em `src/lib/queryKeys.ts:4` e importado apenas por
  `src/hooks/analytics/useDashboardMetrics.tsx:5` (uso em `:59`,
  `queryKey: QUERY_KEYS.analytics.dashboard`); nenhum outro arquivo em `src/` importa `QUERY_KEYS` ou
  `queryKeys`. Um `grep -rn 'queryKey: \[' src/` conta 349 ocorrências literais (eram 346 em 2026-11-20).
  `docs/INVENTARIO_FUNCIONALIDADES.md:16` ainda anuncia "QUERY_KEYS Factory" como se fosse o padrão do
  projeto.
  **Falta**: migrar os hooks que fazem `queryKey: [...]` literal para `QUERY_KEYS`, ou corrigir
  `INVENTARIO_FUNCIONALIDADES.md:16` para não prometer uma factory usada por um único hook, e então decidir
  se `queryKeys.ts` continua como utilitário opcional ou é removido.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: src/lib/queryKeys.ts:4 define QUERY_KEYS; grep -rn 'from.*queryKeys|QUERY_KEYS' src/ só retorna src/hooks/analytics/useDashboardMetrics.tsx:5 (import) e :59 (uso em queryKey). grep -rn 'queryKey: \[' src/ conta 349 ocorrências. docs/INVENTARIO_FUNCIONALIDADES.md:16 = '- **Estado/Dados**: TanStack Query v5 (React Query), QUERY_KEYS Factory.'
- **Falta (2026-11-29)**: Migrar os demais hooks para QUERY_KEYS, ou corrigir INVENTARIO_FUNCIONALIDADES.md:16 para não prometer uma factory usada por um único hook, e decidir o destino de queryKeys.ts.
- **Decisão (2026-12-02)**: caminho (2) da própria ficha — a promessa foi corrigida, a factory fica como
  utilitário opcional. Migrar as 349 chaves literais seria reescrita de massa com risco de regressão
  silenciosa (chave divergente = cache que não invalida, bug que nenhum teste pega), contra a regra de
  diff mínimo do `AGENTS.md`. Aplicado:
  - `docs/INVENTARIO_FUNCIONALIDADES.md:16` não anuncia mais "QUERY_KEYS Factory" como padrão de estado;
    diz que as chaves são literais por hook e que `QUERY_KEYS` serve a invalidação cruzada entre módulos.
  - `src/lib/queryKeys.ts` ganhou o cabeçalho que registra a decisão, para o próximo agente não "migrar
    tudo" achando que é dívida.
  - `queryKeys.ts` **fica** no repo (continua em uso em `useDashboardMetrics.tsx:59`).
