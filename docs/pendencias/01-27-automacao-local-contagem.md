# 1.27 — docs/AUTOMACAO_LOCAL.md com contagem e lista de workflows desatualizadas

- **Origem**: sweep de documentação 2026-11-29 (achado novo, fora da auditoria 2026-11-20).
- **Estado real**: RESOLVIDO — a lista de "workflows anteriores preservados" está incompleta e a contagem não
  bate nem com a própria lista nem com o diretório real.
- **Status**: RESOLVIDO (reconciliação 2026-11-29) — corrigido nesta revisão.
- **Evidência (2026-11-29)**: `docs/AUTOMACAO_LOCAL.md:141` diz "Workflows anteriores preservados: 14",
  mas a lista nas linhas 143-155 tem **13** itens (contagem manual). `ls .github/workflows/*.yml` tem 18
  arquivos; excluindo `automation-local.yml` (o pipeline novo, não listado como "anterior"), restam **17**
  workflows pré-existentes. Faltam da lista do doc: `aplicar-migration.yml`, `dependency-review.yml`,
  `e2e.yml` e `sync-internal-secret.yml` (4 arquivos reais, não citados).
- **Falta (2026-11-29)**: nada — lista e contagem já corrigidas nesta revisão (17 workflows, incluindo os
  4 que faltavam).
