# 1.25 — docs/HOOKS_COMPONENTS_API.md com caminhos de import errados

- **Origem**: sweep de documentação 2026-11-29 (achado novo, fora da auditoria 2026-11-20).
- **Estado real**: RESOLVIDO — confirmado que 4 hooks são documentados com caminho de arquivo e `import` que
  não resolvem no repositório atual.
- **Status**: RESOLVIDO (reconciliação 2026-11-29) — os 4 blocos já corrigidos nesta revisão.
- **Evidência (2026-11-29)**: `docs/HOOKS_COMPONENTS_API.md:22,73` diz "Arquivo: `src/hooks/useFilters.ts`"
  e `import { useFilters } from "@/hooks/useFilters";` — o arquivo real é `src/hooks/common/useFilters.ts`
  (só acessível via `@/hooks/common/useFilters` ou pelo barrel `@/hooks`, `src/hooks/index.ts:8`).
  `:112,159` mesmo problema para `usePagination` (real: `src/hooks/common/usePagination.ts`). `:191,225`
  mesmo problema para `useSorting` (real: `src/hooks/common/useSorting.ts`). `:249,270,460,501` diz que
  `useSelection` é exportado por `src/components/common/BulkActions.tsx` — lido o arquivo inteiro (167
  linhas): só exporta `BulkAction`, `BulkActionsProps` e `BulkActions`, nenhuma menção a `useSelection`.
  O hook real está em `src/hooks/common/useSelection.ts`, arquivo separado, usado em 11 lugares
  (`AuditTrailViewer.tsx:39`, `FreightTableManager.tsx:34`, `Clientes.tsx`, `Envios.tsx`, `Fornecedores.tsx`
  etc. via `@/hooks/common/useSelection`). As assinaturas dos 4 hooks batem com o código real — só o
  caminho/local de import está errado.
- **Falta (2026-11-29)**: nada — os 4 blocos (`Arquivo:` e todos os `import`) já foram corrigidos para os
  caminhos reais nesta revisão (`@/hooks/common/useFilters`, `@/hooks/common/usePagination`,
  `@/hooks/common/useSorting`, `@/hooks/common/useSelection`).
