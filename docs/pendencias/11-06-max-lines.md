# 11.6 — max-lines 400 / complexidade 15 rígidos

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Detalhe**: ADR 0006.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmei cada número citado. eslint.config.js:66-67: `"sonarjs/cognitive-complexity": ["warn", 15]` e `"max-lines": ["warn", 400]` — ambas warn, não error. docs/adr/0006-governance-limits.md:10-11 ainda diz "Implementar limites rígidos... Máximo de 400 linhas por arquivo"; docs/ONBOARDING.md:12 diz "Máximo 400 linhas por arquivo (ESLint enforced)". Contei eu mesmo, arquivo por arquivo (excluindo src/components/ui/ e types.ts): 66 arquivos .ts/.tsx acima de 400 linhas na main atual, maiores ConfiguracoesFrete.tsx 1375, Envios.tsx 1257, Transportadoras.tsx 1244 — bate exatamente com os números do outro agente. Dos 67 arquivos com `/* eslint-disable ... max-lines */` no repo, 2 são de src/ui/ (fora da contagem) e os 65 restantes coincidem exatamente com 65 dos 66 arquivos acima de 400 linhas; só WhatIfPanel.tsx (493 linhas) está acima do limite sem o disable. src/pages/Envios.tsx:1 tem literalmente `/* eslint-disable max-lines */`. 13 arquivos têm disable de cognitive-complexity. Confirmei a origem do disable: commit a49bf31 (#147, "docs: fecha prod-readiness com inventario e evidencia", 2026-11-13). `git log --oneline 99ca866..HEAD` nesses arquivos/configs não mostra PR que tenha revertido isso.
- **Falta (2026-11-29)**: Decisão: a) decompor os 66 arquivos, remover os 65 eslint-disable max-lines + 13 de cognitive-complexity e subir as regras a error; ou b) corrigir ADR 0006:10-11 e ONBOARDING.md:12 para dizer que o limite é aviso suprimido em arquivos legados, não regra rígida.
- **Decisão (2026-12-02)**: caminho (b) da ficha. Decompor 66 arquivos legados é reescrita de massa sem
  pedido do dono e com risco de regressão; o que estava errado era o **documento prometer regra rígida**
  onde o lint tem aviso dentro de orçamento. Medido e corrigido:
  - `eslint.config.js:66-67`: `max-lines` e `sonarjs/cognitive-complexity` são `warn`, não `error`.
  - Supressões reais hoje: **67** `eslint-disable` de `max-lines` e **13** de `cognitive-complexity`
    (a ficha dizia 65 e 13).
  - `docs/adr/0006-governance-limits.md` reescrito na seção Decisão com o que é cobrado de verdade,
    incluindo que `madge` ainda não roda na CI.
  - `docs/ONBOARDING.md` não diz mais "ESLint enforced" como se reprovasse o merge.
  - Regra que fica para o futuro: **arquivo novo nasce abaixo de 400 linhas**.
