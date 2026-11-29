# 9.6 — Soft delete

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: src/hooks/index.ts:15,34 só re-exportam useSoftDelete/useBulkActions (confirmado lendo o arquivo); nenhum outro arquivo em src/ consome os hooks fora de seus próprios arquivos e testes (grep em src/). As 6 páginas gravam deleted_at manualmente, linhas exatas confirmadas: Clientes.tsx:336 (e também 353, um 2º update manual não citado na ficha), Coletas.tsx:126, Envios.tsx:500, Fornecedores.tsx:285 e 302, FretesInternos.tsx:258, Transportadoras.tsx:338. docs/SOFT_DELETE_POLICY.md:10-13 ainda manda usar useSoftDelete. scripts/ci/check-soft-delete.mjs existe e é chamado em package.json:19 (validate:soft-delete) e em .github/workflows/ci-nexus.yml:48 — confirmado, só reprova .delete() físico. git log 99ca866..HEAD mostra PR #430 (7c2e9c3) criando esse gate; nenhum commit trocou os updates manuais pelos hooks.
- **Falta (2026-11-29)**: Igual à ficha: escolher entre (1) trocar os 7 updates manuais pelos hooks nas 6 páginas ou (2) remover os hooks/re-export e corrigir a política. Nota: Clientes.tsx tem 2 updates manuais (336 e 353), não só 1.
