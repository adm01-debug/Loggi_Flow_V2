# 1.3 — Componentes documentados e inexistentes

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: SavedFiltersDropdown, DataImporter, VersionHistory, TrashBin, AdvancedFilter, DuplicateDialog, InfiniteList.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Código: grep -rlw de SavedFiltersDropdown, DataImporter, VersionHistory, TrashBin, AdvancedFilter, DuplicateDialog e InfiniteList em src/ e supabase/functions/ dá 0 arquivos. docs/README-CRUD.md:57-86 ('Componentes Disponíveis') ainda descreve os 7, e a linha 99 importa SavedFiltersDropdown e TrashBin de '@/components/common'. O arquivo não tem banner e não teve commit depois de 99ca866. docs/MELHORIAS.md:12 ainda diz 'Components CRUD 18+ 100%', e o banner :55-62 não cita nenhum desses componentes. Nenhum PR posterior mexeu nesse lado.
- **Falta (2026-11-29)**: Corrigir docs/README-CRUD.md:57-86,99 e docs/MELHORIAS.md:12 para dizer que os 7 componentes não existem, ou implementá-los (decisão de produto sobre filtros salvos, histórico de versões, lixeira etc.).
- **Resolução (2026-12-02)**: `docs/README-CRUD.md` listava 11 componentes como "disponíveis" e **7 não
  existem** (conferido um a um com `find src -name "<Nome>.tsx"`): `SavedFiltersDropdown`,
  `DataImporter`, `VersionHistory`, `TrashBin`, `AdvancedFilter`, `DuplicateDialog` e `InfiniteList`.
  A seção passou a listar só os 5 que existem (CSVImporter, ExcelImporter, DataExporter,
  ActivityTimeline, FilterBar/Pagination) e ganhou uma tabela **"❌ Não existem"** com o que cada um
  faria — implementá-los é decisão de produto. O exemplo de `import` na linha 99, que importava
  `SavedFiltersDropdown` e `TrashBin`, foi corrigido para não quebrar quem copiar.
  `docs/MELHORIAS.md` não diz mais "Components CRUD 18+ / 100%".
