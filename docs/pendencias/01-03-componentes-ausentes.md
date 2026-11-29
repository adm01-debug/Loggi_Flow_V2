# 1.3 — Componentes documentados e inexistentes

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: SavedFiltersDropdown, DataImporter, VersionHistory, TrashBin, AdvancedFilter, DuplicateDialog, InfiniteList.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Código: grep -rlw de SavedFiltersDropdown, DataImporter, VersionHistory, TrashBin, AdvancedFilter, DuplicateDialog e InfiniteList em src/ e supabase/functions/ dá 0 arquivos. docs/README-CRUD.md:57-86 ('Componentes Disponíveis') ainda descreve os 7, e a linha 99 importa SavedFiltersDropdown e TrashBin de '@/components/common'. O arquivo não tem banner e não teve commit depois de 99ca866. docs/MELHORIAS.md:12 ainda diz 'Components CRUD 18+ 100%', e o banner :55-62 não cita nenhum desses componentes. Nenhum PR posterior mexeu nesse lado.
- **Falta (2026-11-29)**: Corrigir docs/README-CRUD.md:57-86,99 e docs/MELHORIAS.md:12 para dizer que os 7 componentes não existem, ou implementá-los (decisão de produto sobre filtros salvos, histórico de versões, lixeira etc.).
