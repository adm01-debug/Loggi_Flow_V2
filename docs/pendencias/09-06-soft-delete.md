# 9.6 — Soft delete

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: src/hooks/index.ts:15,34 só re-exportam useSoftDelete/useBulkActions (confirmado lendo o arquivo); nenhum outro arquivo em src/ consome os hooks fora de seus próprios arquivos e testes (grep em src/). As 6 páginas gravam deleted_at manualmente, linhas exatas confirmadas: Clientes.tsx:336 (e também 353, um 2º update manual não citado na ficha), Coletas.tsx:126, Envios.tsx:500, Fornecedores.tsx:285 e 302, FretesInternos.tsx:258, Transportadoras.tsx:338. docs/SOFT_DELETE_POLICY.md:10-13 ainda manda usar useSoftDelete. scripts/ci/check-soft-delete.mjs existe e é chamado em package.json:19 (validate:soft-delete) e em .github/workflows/ci-nexus.yml:48 — confirmado, só reprova .delete() físico. git log 99ca866..HEAD mostra PR #430 (7c2e9c3) criando esse gate; nenhum commit trocou os updates manuais pelos hooks.
- **Falta (2026-11-29)**: Igual à ficha: escolher entre (1) trocar os 7 updates manuais pelos hooks nas 6 páginas ou (2) remover os hooks/re-export e corrigir a política. Nota: Clientes.tsx tem 2 updates manuais (336 e 353), não só 1.
- **Decisão e resolução (2026-12-02)**: caminho (2) da ficha, com um achado novo que mudou a prioridade.
  1. **Achado novo (risco de perda de dado)**: `src/hooks/common/useBulkActions.ts` tinha `bulkDelete`
     fazendo `supabase.from(table).delete().in('id', ids)` com a tabela **em variável**. O gate
     `scripts/ci/check-soft-delete.mjs` só reconhecia `.from("literal")` — ele mesmo documentava esse
     limite — então o método passava batido e apagaria fisicamente linha de `clientes`, `coletas`,
     `entregas`, `fornecedores`, `fretes_internos` ou `transportadoras`. Não tinha nenhum consumidor.
     **Removido** (o hook já tinha `bulkSoftDelete`/`bulkRestore`), com teste que prova a ausência
     (`useBulkActions.test.ts`: `'bulkDelete' in result.current === false` e `delete()` nunca chamado).
  2. **Gate fechado para a classe toda**: `check-soft-delete.mjs` passou a reprovar
     `.from(<variável>).delete()` e `.from(obj.prop).delete()`, e ganhou `maskComments` para que exemplo
     citado em JSDoc não dê falso positivo. `supabase.storage.from(bucket)` segue fora (storage usa
     `.remove()`). 5 casos novos em `check-soft-delete.unit.mjs` → 14/14 passando.
  3. **Os 7 updates manuais ficam como estão**, de propósito: trocá-los por `useSoftDelete` tiraria o
     diálogo de confirmação, a limpeza de seleção, a mensagem própria de cada tela e o lote (`.in()`,
     que o hook não faz) — seria regressão de UX, não melhoria.
  4. **Auditoria**: as 6 tabelas têm `public.audit_log_trigger` (AFTER INSERT/UPDATE/DELETE, por linha —
     verificado no snapshot do banco ao vivo, `origin/contexto:docs/contexto/supabase/tables/public/`),
     então toda exclusão lógica já é auditada **independente do caminho**. Por isso o insert manual em
     `audit_logs` saiu do `useSoftDelete`: gravava uma segunda linha, mais pobre, para a mesma exclusão.
  5. `docs/SOFT_DELETE_POLICY.md` reescrito com a regra real (os dois caminhos válidos, auditoria por
     trigger, lote por `bulkSoftDelete`, e o que o gate passou a pegar).
