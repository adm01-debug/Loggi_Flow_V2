# 📚 Documentação CRUD - Loggi-Flow

## 🎯 Visão Geral

Este documento descreve os componentes e hooks CRUD implementados no Loggi-Flow.

## 📦 Hooks Disponíveis

### useSavedFilters

Gerencia filtros salvos por usuário.

```tsx
const { filters, saveFilter, deleteFilter, setDefault } =
  useSavedFilters("entregas");
```

### useVersions

Versionamento de entidades.

```tsx
const { versions, createVersion, restoreVersion } = useVersions(
  "contratos",
  contractId,
);
```

### useDuplicate

Duplicação de registros.

```tsx
const { mutate: duplicate } = useDuplicate("entregas", ["entregas"]);
```

### useInfiniteScroll

Scroll infinito com IntersectionObserver.

```tsx
const { data, setLoadMoreRef, hasNextPage } = useInfiniteScroll("entregas", [
  "entregas",
]);
```

### useFulltextSearch

Busca fulltext em múltiplas colunas.

```tsx
const { data } = useFulltextSearch("clientes", searchTerm, ["nome", "email"]);
```

### useSoftDelete

Soft delete com restore.

```tsx
const { softDelete, restore, permanentDelete } = useSoftDelete("entregas", [
  "entregas",
]);
```

### useBulkActions

Ações em lote.

```tsx
const { selectedIds, toggle, bulkDelete, bulkUpdate } = useBulkActions({
  table: "entregas",
  queryKey: ["entregas"],
});
```

### useActivityLog

Log de atividades.

```tsx
const { logs, logActivity } = useActivityLog("entregas", entregaId);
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

1. `saved_filters` - Filtros salvos por usuário
2. `entity_versions` - Versionamento de entidades
3. `activity_logs` - Log de atividades

## 🚀 Uso Típico

```tsx
import { usePagination, useFilters, useSorting, useSavedFilters, useBulkActions } from '@/hooks';
// Só o que existe: SavedFiltersDropdown e TrashBin não foram implementados.
import { FilterBar, Pagination, DataExporter } from '@/components/common';

function EntregasPage() {
  const { data, refetch } = useQuery({ queryKey: ['entregas'], queryFn: fetchEntregas });
  const { filteredData, filters, setFilter } = useFilters(data, filterConfig);
  const { sortedData, toggleSort } = useSorting(filteredData);
  const { paginatedData, currentPage, goToPage } = usePagination(sortedData);
  const { filters: savedFilters, saveFilter } = useSavedFilters('entregas');
  const { selectedIds, toggle, bulkDelete } = useBulkActions({ table: 'entregas', queryKey: ['entregas'] });

  return (
    <div>
      <FilterBar ... />
      <SavedFiltersDropdown entityType="entregas" ... />
      <DataExporter data={sortedData} filename="entregas" />
      <TrashBin table="entregas" queryKey={['entregas']} displayField="numero_nf" />
      <Pagination ... />
    </div>
  );
}
```
