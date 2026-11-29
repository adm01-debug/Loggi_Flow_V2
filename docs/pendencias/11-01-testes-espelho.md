# 11.1 — Testes que testam a si mesmos

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Conferido linha a linha em 2026-11-29: tests/fuzzing/edge-functions.spec.ts (30 linhas) só testa regex de UUID e JSON.parse local, sem import de código de produção. tests/contracts/nexus-contracts.spec.ts importa só 'vitest' e 'zod', valida schemas Zod definidos no próprio arquivo (não contratos reais de edge function). tests/load/backend-stress.spec.ts só mede Promise.all de setTimeout aleatório, nenhuma chamada de rede/produção. tests/unit/modules-integrity.spec.ts:4-9 faz vi.mock de useMelhorEnvio/useRodonaves e nunca referencia os mocks nas 2 asserções (:13-26), que são aritmética pura de datas e Math.round. `git log --oneline 99ca866..HEAD -- <os 4 caminhos>` retornou vazio: nenhum commit tocou esses arquivos desde a auditoria original.
- **Falta (2026-11-29)**: Fazer os 4 specs importarem e exercitarem código de produção real (edges, contratos, hooks) ou removê-los; hoje inflam a contagem de testes em vitest.config.ts (include tests/**) sem cobrir nada.
