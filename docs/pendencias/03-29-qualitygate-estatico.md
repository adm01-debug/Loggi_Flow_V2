# 3.29 — QualityGate lê JSON estático

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: src/pages/admin/QualityGate.tsx lê public/quality-gate-report.json estático.
- **Estado real**: NÃO VERIFICADO ainda (na Fase 1, conferir no código antes de executar).
- **Camadas**: a definir na verificação.
- **Aceite**: a definir na verificação.
- **Status**: PARCIAL (revisão de regressão 2026-11-29)
- **Correção (revisão de regressão 2026-11-29)**: `public/quality-gate-report.json` não é mais regenerado
  automaticamente desde o PR #249 — ficou parado em `generatedAt: 2026-11-21T15:44:53Z`, budget 105/103
  avisos, desatualizado depois do ratchet de 2026-11-25 (`.warning-budget.json` hoje é 80/0 de margem).
  Nenhum workflow em `.github/workflows/` chama `scripts/generate-quality-report.mjs`
  (`npm run quality:report`); a página `/admin/quality-gate` podia mostrar números e status de orçamento
  que não refletem mais o repositório, sem indicação de que o snapshot está velho.
  **Regenerado nesta revisão** (`npm run quality:report`): agora `generatedAt` atual, 59 arquivos, 78
  avisos, 0 erros (dentro do teto de 80).
- **Falta (revisão de regressão 2026-11-29)**: decisão do dono: automatizar a regeneração (CI em merge na
  `main`, ou um cron) para a página nunca mais ficar com snapshot velho sem aviso; até lá, regenerar
  manualmente depois de qualquer PR que mude o lint. `AGENTS.md:33` também precisa ser atualizado de 105
  para 80 (o número já está desatualizado em relação a `.warning-budget.json`).
