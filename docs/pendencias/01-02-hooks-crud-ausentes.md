# 1.2 — Hooks CRUD documentados e inexistentes

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: useSavedFilters, useVersions, useDuplicate, useInfiniteScroll, useFulltextSearch, useActivityLog.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — README-CRUD lista só o que existe
- **Evidência (2026-11-29)**: Código: grep -rlw de useSavedFilters, useVersions, useDuplicate, useInfiniteScroll, useFulltextSearch e useActivityLog em src/ e supabase/functions/ dá 0 arquivos. O banner de docs/MELHORIAS.md:55-62 (PR #330) diz que os 6 não existem. docs/README-CRUD.md não tem banner (grep ATEN/⚠ vazio). Ele diz na linha 5 'componentes e hooks CRUD implementados', traz exemplos de uso dos 6 entre as linhas 9-54 e importa useSavedFilters de '@/hooks' na linha 98. Nenhum commit tocou nele depois de 99ca866 (git log vazio para o arquivo). docs/MELHORIAS.md:10 ainda diz 'Hooks CRUD 20+ 100%', e o mesmo vale para :166 ('[x] Hooks CRUD funcionais') e para a árvore em :71-80.
- **Falta (2026-11-29)**: Reescrever docs/README-CRUD.md para listar só o que existe (src/hooks/common/useBulkActions.ts, src/hooks/data/useSoftDelete.ts) e marcar os 6 como não implementados, ou implementá-los (decisão de produto). Corrigir docs/MELHORIAS.md:10 e :166.

## Execução (2026-12-02) — RESOLVIDO

`docs/README-CRUD.md`: a seção "Hooks Disponíveis" documentava 8 hooks com exemplo de uso; **6 não
existem**. Agora há uma tabela de existência (conferida com `find src -name "<Nome>.ts*"`) e exemplo só
para `useSoftDelete` e `useBulkActions` — com duas correções de contrato:
`permanentDelete` nunca existiu em `useSoftDelete`, e `bulkDelete` físico foi removido de
`useBulkActions` em 2026-12-02 (furava a política de soft delete e o `audit_log_trigger`).

A seção "Uso Típico", que importava `useSavedFilters`, `SavedFiltersDropdown` e `TrashBin`, foi
reescrita com o que existe. `docs/MELHORIAS.md` idem.

Implementar os 6 segue sendo decisão de produto do dono — nenhuma tela depende deles hoje.
