# 📚 Documentação CRUD - Loggi-Flow

## 🎯 Visão Geral

Este documento descreve os componentes e hooks CRUD implementados no Loggi-Flow.

## 📦 Hooks Disponíveis

> Conferido hook a hook em 2026-12-02 (`find src -name "<Nome>.ts*"`), ficha
> `docs/pendencias/01-02-hooks-crud-ausentes.md`. **6 dos 8 que esta seção listava não existem.**
> Implementá-los é decisão de produto (filtros salvos, histórico de versões, duplicação, scroll
> infinito, busca fulltext, log de atividade), não dívida escondida — nenhuma tela depende deles hoje.

| Hook                | Existe?       | Onde                                                                     |
| ------------------- | ------------- | ------------------------------------------------------------------------ |
| `useSoftDelete`     | ✅            | `src/hooks/data/useSoftDelete.ts`                                        |
| `useBulkActions`    | ✅            | `src/hooks/common/useBulkActions.ts`                                     |
| `useSavedFilters`   | ❌ não existe | —                                                                        |
| `useVersions`       | ❌ não existe | — (a concorrência real é coluna `version` + `src/lib/conflitoVersao.ts`) |
| `useDuplicate`      | ❌ não existe | —                                                                        |
| `useInfiniteScroll` | ❌ não existe | — (as listas usam `usePagination`)                                       |
| `useFulltextSearch` | ❌ não existe | — (as telas filtram com `useFilters` no cliente)                         |
| `useActivityLog`    | ❌ não existe | — (o histórico vem de `audit_logs`, por `AuditTrailViewer`)              |

### useSoftDelete

Exclusão lógica (`deleted_at`) e restauração. **Não há exclusão física**: `permanentDelete` nunca existiu
no hook — ver `docs/SOFT_DELETE_POLICY.md`.

```tsx
const { softDelete, restore, isDeleting, isRestoring } = useSoftDelete(
  "entregas",
  ["entregas"],
);
```

### useBulkActions

Ações em lote sobre a seleção da tabela. Desde 2026-12-02 **não existe `bulkDelete` físico**, só
`bulkSoftDelete` (a exclusão física furava a política de soft delete e o `audit_log_trigger`).

```tsx
const {
  selectedIds,
  toggle,
  selectAll,
  clearSelection,
  bulkSoftDelete,
  bulkUpdate,
} = useBulkActions({ table: "entregas", queryKey: ["entregas"] });
```

## 🧩 Componentes Disponíveis

> Conferido componente a componente em 2026-12-02 (`find src -name "<Nome>.tsx"`), ficha
> `docs/pendencias/01-03-componentes-ausentes.md`. 7 dos 11 que esta seção listava **não existem** e
> estão marcados abaixo — implementá-los é decisão de produto (filtros salvos, histórico de versões,
> lixeira, etc.), não dívida técnica escondida.

### CSVImporter / ExcelImporter

Import de dados CSV/Excel com validação Zod. Desde 2026-12-02 a **assinatura do arquivo** é conferida
antes do parse (`src/lib/fileSignature.ts`): PDF ou CSV renomeado para `.xlsx` é recusado.

### DataExporter

Export para CSV, Excel e JSON. (`src/components/common/DataExporter.tsx`)

### ActivityTimeline

Timeline de atividades. (`src/components/common/ActivityTimeline.tsx`)

### FilterBar / Pagination

Barra de filtros e paginação, com os hooks `useFilters` e `usePagination`
(`src/hooks/common/`, cobertos por teste desde 2026-12-02).

### ❌ Não existem (nunca foram implementados)

| Componente             | Para que serviria                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `SavedFiltersDropdown` | Filtros salvos por usuário                                                             |
| `DataImporter`         | Importador universal CSV + Excel num componente                                        |
| `VersionHistory`       | Timeline de versões de um registro                                                     |
| `TrashBin`             | Lixeira com restauração (o soft delete grava `deleted_at`, mas não há tela de lixeira) |
| `AdvancedFilter`       | Filtros com múltiplas condições encadeadas                                             |
| `DuplicateDialog`      | Duplicar registro com opções                                                           |
| `InfiniteList`         | Lista com scroll infinito                                                              |

## 📊 Migrations SQL

> **Nenhuma das três tabelas abaixo existe no banco oficial** (conferido em
> `origin/contexto:docs/contexto/supabase/tables/public/` em 2026-12-02; ficha
> `docs/pendencias/01-04-tabelas-ausentes.md`). Criá-las é DDL em produção, ou seja, decisão do dono — e
> só faz sentido se o produto quiser filtros salvos, versionamento ou log de atividade.

| Tabela citada     | Existe? | O que faz o papel hoje                                                    |
| ----------------- | ------- | ------------------------------------------------------------------------- |
| `saved_filters`   | ❌      | nada; o filtro vive no estado da tela (`useFilters`)                      |
| `entity_versions` | ❌      | coluna `version` + trigger `increment_version_column()` na própria tabela |
| `activity_logs`   | ❌      | `audit_logs`, preenchida por `audit_log_trigger`                          |

## 🚀 Uso Típico

Só com o que existe de fato (`useSavedFilters`, `SavedFiltersDropdown` e `TrashBin` não foram
implementados; `bulkDelete` físico foi removido em 2026-12-02):

```tsx
import { usePagination, useFilters, useSorting, useBulkActions } from '@/hooks';
import { FilterBar, Pagination, DataExporter } from '@/components/common';

function EntregasPage() {
  const { data } = useQuery({ queryKey: ['entregas'], queryFn: fetchEntregas });
  const { filteredData, filters, setFilter } = useFilters(data, filterConfig);
  const { sortedData, toggleSort } = useSorting(filteredData);
  const { paginatedData, currentPage, goToPage } = usePagination(sortedData);
  const { selectedIds, toggle, bulkSoftDelete } = useBulkActions({
    table: 'entregas',
    queryKey: ['entregas'],
  });

  return (
    <div>
      <FilterBar ... />
      <DataExporter data={sortedData} filename="entregas" />
      <Pagination ... />
    </div>
  );
}
```
