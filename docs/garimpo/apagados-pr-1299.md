# Os arquivos apagados na #1299: o que tinha substituto e o que foi devolvido

Tarefa 209 da fila do coordenador. A #1299 (`ea2906bd4`, título "apaga 20 órfãos
obsoletos de src/") apagou **22 arquivos**, não 18: o título da PR conta errado e a
tarefa herdou o número. A lista abaixo veio do ponto de volta, não do título:

```
git diff --diff-filter=D --name-only arquivo/2026-12-26/antes-da-pr-1299 \
  $(gh pr view 1299 --repo adm01-debug/Loggi_Flow_V2 --json mergeCommit --jq .mergeCommit.oid)
```

## Como ler a classificação

- **(A)** outro arquivo vivo faz **tudo** o que ele fazia, com arquivo:linha.
- **(B)** cópia idêntica de outro arquivo.
- **(C)** fazia algo que **hoje não existe** no sistema, ou é uma capacidade viva que hoje só
  existe em cópia por tela. Na dúvida, C. Os C voltaram para o caminho original,
  tirados da tag `arquivo/2026-12-26/antes-da-pr-1299`, sem mudar o conteúdo.
- O ramo do Bitrix24 citado na tarefa não está nesta lista: nenhum dos 22 arquivos é de
  Bitrix24, e não há nada de Bitrix24 apagado na #1299. O que existe hoje no repo é
  `src/lib/bitrix24.ts`, vivo e com uso — nada a devolver.

## Tabela (22 linhas)

| # | Arquivo apagado | Classe | O que fazia e onde está hoje isso que funciona |
|---|---|---|---|
| 1 | `src/components/common/DeleteButton.tsx` | A | Botão de exclusão com confirmação. Voltou **antes** desta sessão (`d103c61f9`, #1310), com o mesmo comportamento. |
| 2 | `src/components/common/EmptyStatePresets.tsx` | A | Atalhos de `EmptyState` por variante. Voltou **antes** desta sessão (`d103c61f9`, #1310). |
| 3 | `src/components/common/ExportButton.tsx` | C | Botão "Exportar" com os quatro formatos num menu (Excel, CSV, PDF, JSON), recebendo `data: Record<string, unknown>[]` cru. O vizinho vivo `src/components/common/DataExporter.tsx:25-70` também exporta os quatro formatos (`:43-46` CSV, `:51-55` Excel, `:59-62` JSON, `:67-70` PDF) sobre os mesmos métodos de `src/hooks/common/useExport.tsx:251-255`, **mas** só compila para `T extends Record<string, unknown>` (`DataExporter.tsx:25`) e obriga a montar `columns`. O apagado aceita lista tipada qualquer e também tem `disabled`. Devolvido com uma adaptação de import: o import aponta para `@/hooks/common/useExport.tsx` (o vivo é `.tsx`, não `.ts`). |
| 4 | `src/components/common/LoadingSpinner.tsx` | A | Três carregadores (`LoadingSpinner`, `PageLoader`, `InlineLoader`). Voltou **antes** desta sessão (`d103c61f9`, #1310), com o `PageLoader` ainda mais completo (role/aria-live). |
| 5 | `src/components/common/SearchInput.tsx` | C | Campo de busca com *debounce* e spinner, ligado só pela prop `onChange`. Hoje cada tela usa `Input` cru dentro de `FilterBar` (`src/components/common/FilterBar.tsx:78-111`), sem debounce. Devolvido. |
| 6 | `src/components/ui/pagination.tsx` | A | Componentes de paginação (shadcn). Vivo: `src/components/common/Pagination.tsx:34` (mesmo papel, com `aria-label` em `:100,110,140,150` e seletor de tamanho de página). |
| 7 | `src/components/ui/sidebar.tsx` | A | Sidebar do shadcn (contexto, colapso em `localStorage`, atalho `b`, versão mobile em `Sheet`). Vivo: `src/components/layout/AppSidebar.tsx:67-72` (recolhimento persistido em `localStorage` `sidebar-collapsed`), `MenuLateralCelular.tsx:1,22-24` (mobile em `Sheet`). |
| 8 | `src/components/ui/toast.tsx` | A | Primitivos Radix de toast. O sistema vivo notifica por `sonner` via `src/hooks/ui/use-toast.ts:2,60` (adaptador que entrega a mesma API `toast({title,description,...})`). |
| 9 | `src/components/ui/use-toast.ts` | A | Reexport de `@/hooks/ui/use-toast` (`src/components/ui/use-toast.ts:1` do apagado = `src/hooks/ui/use-toast.ts:1,52,60` vivo). Era só o caminho antigo. |
| 10 | `src/features/analytics/hooks/useAnalyticsFeature.ts` | B | Cópia funcional reduzida de `src/hooks/analytics/useAnalytics.tsx:43-95`: mesma RPC `get_monthly_analytics`, mesma soma de crescimento mês a mês, mesma query key diferente. O vivo cobre mais (usuário na chave, coletas, heatmap). |
| 11 | `src/features/analytics/index.ts` | B | Reexport de um diretório que só continha as cópias dos itens 10 e 12. |
| 12 | `src/features/analytics/types/index.ts` | B | Tipo `SummaryMetrics`/`BenchmarkPeriod`/`TrackingMetrics`. Os mesmos campos existem em `src/hooks/analytics/useAnalytics.tsx:1-38` (`MonthlyData`, `DateRange`) e nos hooks de `src/hooks/analytics/`. |
| 13 | `src/hooks/common/useBulkActions.test.ts` | C | Testes do hook do item 14 (seleção, lote, sucesso/falha, desmontagem no meio). Devolvido junto com o hook, senão o item 14 voltaria sem prova. |
| 14 | `src/hooks/common/useBulkActions.ts` | C | Seleção + mutações em lote **genéricas por tabela** (`bulkUpdate`, `bulkSoftDelete`, `bulkRestore` com `assertGravou`), para qualquer tela ligar com duas linhas. Hoje cada tela reescreve as três mutações à mão: `src/pages/Clientes.tsx:479-523` (soft delete/restore, em lote em `:516-523`), `src/pages/FretesInternos.tsx:363` (atualização de status em lote) — e não há mais a peça comum. A seleção existe (`src/hooks/common/useSelection.ts:3`). Devolvido. |
| 15 | `src/hooks/common/useImportData.ts` | A | Importação de CSV/Excel com validação Zod, erro por linha e progresso, como hook. Vivo, com mais: `src/components/common/CSVImporter.tsx:33-64,99` (CSV e Excel com `schema` Zod, `onImport`, progresso, modelo para baixar) e `src/components/common/ExcelImporter.tsx:29`. O hook não tinha nenhum consumidor. |
| 16 | `src/hooks/common/useSearch.ts` | C | Busca **por coluna, no servidor**, para qualquer tabela (`useSearch`) e busca local com *debounce* (`useLocalSearch`). Hoje só a busca global existe, e ela cobre **6 tabelas fixas** (`src/hooks/common/useGlobalSearch.tsx:52,71,90,105,120`); busca local só por `useFilters` com os campos declarados em cada config (`src/hooks/common/useFilters.ts:5-9`). Não há busca server-side genérica em nenhuma tela. Devolvido. |
| 17 | `src/hooks/ui/use-mobile.tsx` | A | Caminho antigo para o `useIsMobile` único. Vivo: `src/hooks/common/useMediaQuery.ts:40-42` (mesmo nome, mesmo retorno), usado por `ResponsiveTable.tsx:6`, `DrillDownModal.tsx:18`, `CinematicHUD.tsx:3`. |
| 18 | `src/lib/redirecionamentos.ts` | A | Mapa dos endereços descontinuados (etapa 183). A fonte única mudou para o campo `redirecionaPara` de `src/lib/routes.ts:145-162` (mesmos 17 endereços) e é montada pelo roteador em `src/lib/rotasComElemento.ts:239+`; há contrato em `tests/contracts/redirecionamentos-rotas.spec.ts` e teste em `src/components/common/RedirecionarAntigo.test.tsx`. |
| 19 | `src/lib/rodonaves/comprovantesPendentes.ts` | A | Reexport de `supabase/functions/_shared/comprovantesPendentes.ts`, que continua vivo e é usado direto por `src/components/rodonaves/RTEDeliveryReceipts.tsx`, `src/hooks/logistics/useRodonavesTracking.tsx` e `supabase/functions/rodonaves-api/index.ts`. |
| 20 | `src/lib/rodonaves/fretesAvulsos.ts` | A | Reexport de `supabase/functions/_shared/rodonaves-fretes-avulsos.ts`. Voltou **antes** desta sessão (`d103c61f9`, #1310), idêntico à tag, e tem teste próprio (`src/lib/rodonaves/fretesAvulsos.test.ts`). |
| 21 | `src/lib/schemas/common.test.ts` | C | Teste do item 22 (status válido/inválido, entrega mínima). Devolvido junto. |
| 22 | `src/lib/schemas/common.ts` | C | Schemas Zod reutilizáveis: `statusEntregaSchema` amarrado ao enum `entrega_status` (status novo no banco quebra o typecheck), `addressSchema` (CEP `00000-000`), `carrierSchema` (CNPJ com pontuação), `deliverySchema`. A travas de transição vivem em `src/lib/statusTransitions.ts:13-23`, mas **o schema de validação de status de entrega e de endereço não existe em nenhum lugar vivo** (`grep statusEntrega src/lib/validations.ts` → vazio; `src/lib/validations.ts` valida CNPJ/CEP de cada formulário, não há `statusEntregaSchema`). Devolvido. |

Resumo: **A = 14**, **B = 3**, **C = 5** casos (itens 3, 5, 13+14, 16, 21+22).

## Devolvidos (C)

Tirados com `git checkout arquivo/2026-12-26/antes-da-pr-1299 -- <caminho>`, sem editar
o conteúdo, sem mudar nada mais:

- `src/components/common/ExportButton.tsx` (o import de `useExport` aponta para `.tsx`, que é o arquivo vivo)
- `src/components/common/SearchInput.tsx`
- `src/hooks/common/useBulkActions.ts`
- `src/hooks/common/useBulkActions.test.ts`
- `src/hooks/common/useSearch.ts`
- `src/lib/schemas/common.ts`
- `src/lib/schemas/common.test.ts`

Dois ajustes, e nada mais:

- `ExportButton`: o import de `useExport` aponta para `@/hooks/common/useExport.tsx`, que é o
  arquivo vivo (o apagado importava `.ts`, que não existe).
- `SearchInput`: a prop `autoFocus` saiu. O único efeito dela era repassar `autoFocus` ao
  `<Input>`, o que o gate de lint barra (`jsx-a11y/no-autofocus`, `lintErrors: 0` em
  `.warning-budget.json`); o componente não tem consumidor, então nada perde a prop.

Nenhum deles é usado por tela hoje; o projeto compila e testa com eles presentes (prova na PR).

## C por ordem de valor para a operação, e o que falta para ligar

1. **`src/lib/schemas/common.ts` (+ teste) — validar status e endereço de entrega antes de gravar.**
   É a peça que impede dado inválido entrar em `entregas` (status fora do enum, CEP fora do
   formato) e que quebra o typecheck quando o enum do banco muda. **Falta para ligar:** usar
   `deliverySchema`/`statusEntregaSchema` no formulário de envio e no endpoint que grava entrega,
   e `carrierSchema`/`addressSchema` nos cadastros de transportadora e nos endereços de coleta.
   Arquivos: `src/lib/schemas/common.ts`, formulários em `src/pages/` e o hook de gravação de entrega.
2. **`src/hooks/common/useSearch.ts` — busca no servidor em qualquer tabela.**
   Hoje a busca de listas é local sobre o que já veio do banco; em lista longa a pessoa não
   acha o registro que não está carregado. **Falta para ligar:** trocar a busca local das telas
   de lista pelo `useSearch` (com as colunas de cada config) e já usar `ilikeOr` de
   `src/lib/filtroPostgrest.ts` para o termo não quebrar o filtro. Arquivos:
   `src/hooks/common/useSearch.ts`, `src/lib/filtroPostgrest.ts`, telas que usam `FilterBar`.
3. **`src/hooks/common/useBulkActions.ts` (+ teste) — ação em lote comum.**
   Hoje cada tela reescreve as três mutações de lote à mão (`Clientes.tsx:516-523`,
   `FretesInternos.tsx:363`); um erro em uma delas passa despercebido e a próxima tela
   repete o código. **Falta para ligar:** trocar as mutações locais de uma tela pela do hook
   (começar por Clientes, que já tem `useSelection` e `BulkActions`) e conferir que o
   `assertGravou` continua barrando gravação em zero linha. Arquivos:
   `src/hooks/common/useBulkActions.ts`, `src/pages/Clientes.tsx`.
4. **`src/components/common/ExportButton.tsx` — exportar uma lista já pronta, em um clique.**
   Serve a tela que tem os dados em memória (já tipados) e só quer o menu de formatos, sem
   o `DataExporter` obrigar a montar `columns`. **Falta para ligar:** escolher a tela com
   lista exportável que hoje não oferece "Exportar" e passar `data`/`filename`. Arquivos:
   `src/components/common/ExportButton.tsx`, a tela escolhida em `src/pages/`.
5. **`src/components/common/SearchInput.tsx` — campo de busca com *debounce*.**
   Menos requisição e menos travamento ao digitar, principalmente combinado com o item 2.
   **Falta para ligar:** usar o componente dentro de `FilterBar` no lugar do `Input` cru e
   passar `isLoading` da busca. Arquivos: `src/components/common/SearchInput.tsx`,
   `src/components/common/FilterBar.tsx`.

## Não tocar

Migrations, workflows e dependências ficaram como estavam. Nenhum arquivo das causas A/B
foi mexido e nenhum outro apagamento foi feito.
