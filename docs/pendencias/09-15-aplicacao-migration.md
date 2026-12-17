# 9.15 — Aplicação de migration

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado: .github/workflows/aplicar-migration.yml existe (workflow_dispatch, inputs arquivo+confirmacao=APLICAR, roda em transação ON_ERROR_STOP=1). docs/agentes/banco.md:12 hoje descreve exatamente esse fluxo ('chame o dono para disparar aplicar-migration.yml'). git log 99ca866..HEAD -- docs/agentes/banco.md mostra o commit 3729591 (PR #431, 'plano B quando a fonte do banco nao existir'), que é a correção citada. docs/qa/03-ACHADOS.md:4044 e :4256 registram 4 despachos success do workflow e a frase "'não existe workflow de apply' de DDL. Existe". Item original (seção 9 da auditoria, linha 264) dizia doc desatualizado — hoje está atualizado e o workflow é usado de fato.
