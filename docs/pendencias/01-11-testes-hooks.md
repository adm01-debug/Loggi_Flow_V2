# 1.11 — Testes de hooks/util

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: usePagination, useFilters, useSorting, useSelection, useRealtime, useLocalStorage, Pagination, FilterBar.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO nos hooks (2026-12-02); render de Pagination/FilterBar segue sem teste
- **Evidência (2026-11-29)**: Os hooks e componentes existem: src/hooks/common/usePagination.ts, useFilters.ts, useSorting.ts, useSelection.ts, useLocalStorage.ts, src/hooks/data/useRealtime.tsx:86, src/components/common/Pagination.tsx e FilterBar.tsx. Nenhum teste de comportamento os cobre. Em src/hooks/common/ só há useBulkActions.test.ts e useServerPagination.test.ts; em src/components/common/ só BulkActions.test.tsx e ErrorBoundary.test.tsx. Esses nomes só aparecem em testes de outras coisas: src/pages/Despachos.test.tsx:45 mocka useRealtime; tests/contracts/notificacoes-realtime-agrupado.spec.ts:10-11,55 lê o código-fonte de useRealtime.tsx e só confere o texto da assinatura onUpdate; tests/contracts/notificacoes-paginacao-servidor.spec.ts:75-76,90 confere textos dentro de Notificacoes.tsx. Os documentos ainda prometem os testes: docs/ARCHITECTURE.md:88-91 (src/test/usePagination.test.ts, useFilters.test.ts, useSorting.test.ts) e CHANGELOG.md:58-59 ('Testes de componentes (Pagination, FilterBar)').
- **Falta (2026-11-29)**: Faltam testes de usePagination, useFilters, useSorting, useSelection, useLocalStorage, useRealtime, Pagination e FilterBar. Ou então corrigir docs/ARCHITECTURE.md:88-91, CHANGELOG.md:58-59, CONTRIBUTING.md:22 e docs/MELHORIAS.md:102-103 (este diz 'test/ (17 arquivos)', mas src/test/ tem 4).
- **Resolução (2026-12-02)**: os testes que faltavam foram escritos, e os documentos passaram a dizer a
  verdade sobre onde os testes moram.
  - **Novos**: `usePagination.test.ts` (7 casos, inclui lista que encolhe e a página atual sendo
    corrigida), `useFilters.test.ts` (9 casos, inclui busca sem resultado e combinação de filtros),
    `useSorting.test.ts` (8 casos, inclui nulo no fim/começo, data em texto ISO e não mutar a entrada),
    `useSelection.test.ts` (6 casos, inclui lista vazia não contar como "todos") e
    `useLocalStorage.test.ts` (6 casos, inclui JSON corrompido e `setItem` que lança). `useRealtime`
    ganhou teste na ficha `09-04`. Total em `src/hooks/common/`: **63 casos passando**.
  - `docs/ARCHITECTURE.md` não mostra mais uma pasta `test/` com os testes de hook dentro: descreve a
    infraestrutura real (`setup.ts`, `supabaseMock.ts`, `renderWithQuery.tsx`) e diz que os testes
    ficam ao lado do código, com a contagem medida (128 arquivos).
  - `docs/MELHORIAS.md` não diz mais "test/ (17 arquivos)": são 4, de infraestrutura.
- **Falta**: `Pagination` e `FilterBar` (componentes) seguem sem teste de render. Os hooks que eles
  usam estão cobertos, que é onde mora a lógica.

## Execução (2026-12-10) — Pagination e FilterBar ganharam teste de render

Confirmado que nenhum dos dois ainda tinha teste (`find src -iname "Pagination.test*" -o -iname
"FilterBar.test*"` vazio antes desta execução).

**Feito:**

- `src/components/common/Pagination.test.tsx` — 6 casos: não renderiza com lista vazia, mostra
  intervalo/página atual, desabilita primeira/anterior sem página anterior, desabilita próxima/última
  sem página seguinte, chama os 4 callbacks de navegação ao clicar, chama `onPageSizeChange` com o
  número (não a string) escolhido.
- `src/components/common/FilterBar.test.tsx` — 7 casos: propaga texto de busca, só mostra "Limpar busca"
  com texto e limpa ao clicar, só renderiza o select de status com `statusOptions`+`onStatusChange` e
  propaga a troca, renderiza um select por `extraFilter` e propaga a troca, só mostra "Resetar Filtros"
  com `hasActiveFilters` e chama `onClearFilters`, mostra a contagem igual/diferente entre filtrado e
  original, renderiza o conteúdo de `acoes`.
- `Select` do shadcn (Radix, com portal) foi mockado como `<select>` nativo nos dois testes, seguindo o
  padrão já usado em `QuotationForm.test.tsx` — testar o componente real sem precisar simular
  pointer-capture do jsdom.

**Verificado**: `npx vitest run src/components/common/Pagination.test.tsx
src/components/common/FilterBar.test.tsx` → 13/13 passando; `npx eslint` nos 2 arquivos → 0 problemas;
`npx tsc --noEmit` → 0 erros.

**Status**: RESOLVIDO (2026-12-10) — hooks e componentes de 1.11 cobertos.
