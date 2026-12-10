# 3.1 — DORAMetrics com métricas literais

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: `src/components/admin/DORAMetrics.tsx:89-111` exibe todas as métricas DORA como literais (4.2/dia etc.) em `/admin/telemetria`, sem consulta a dados reais.
- **Estado real**: NÃO VERIFICADO ainda (na Fase 1, conferir no código antes de executar).
- **Camadas**: a definir na verificação.
- **Aceite**: a definir na verificação.
- **Status**: CONCLUÍDO em 2026-11-20 via PR #229 (commit `b6710412`).
- **Resolução**: substituídos os valores literais/locais por fontes reais das RPCs de
  observabilidade existentes (health/mttr/suggestions/remediation_actions e edge
  `health-check`); quando não há dado, o widget mostra estado honesto (—/empty-state)
  em vez de número fabricado. Nenhuma migration necessária; contratos dos hooks de
  `db-observability` inalterados.
- **Evidência**: `npx tsc --noEmit` limpo; eslint dos 6 arquivos tocados com 0 erros e 0
  warnings novos (o único restante em `LogisticsMapWidget.tsx:175` é pré-existente em
  main e já conta no baseline); `npm run lint:budget` OK (104/105 warnings); CI completa
  verde (Lint, Type Check, Warning Budget Gate, Unit & Integration Tests, Security Scan,
  Dependency Review, quality-gate, Devin Review); deploy de produção confirmado em
  `d952137` ("Deployment has completed").

## Execução (2026-12-10) — achado da auditoria 2026-12-05: card com nome errado

A resolução de 2026-11-20 trocou os números literais por dados reais, mas deixou um
card com o nome errado: `DORAMetrics.tsx:192` chamava de **"Frequência de Deploy"** um
valor que é `resolution_rate_pct` — taxa de resolução de entregas, não cadência de
deploy de código. Confirmado que não existe nenhuma fonte real de deploy frequency no
app (`grep -rln "deploy_frequency\|deployFrequency" src/ supabase/` = só o próprio
arquivo, na variável antiga): o app é logística, não CI/CD, e esse card nunca mediu o
que o nome dizia.

**Feito:**

- `DORAMetrics.tsx` — rótulo do indicador: `"Frequência de Deploy"` → `"Resolução de
Entregas"`; ícone: `Rocket` (sugere deploy) → `PackageCheck`; mensagem de estado vazio:
  `"— sem fonte de deploys"` → `"— sem fonte de resolução de entregas"`. O título geral
  do card ("DORA Metrics (DevOps Excellence)") e os outros 3 indicadores (SLO, Anomalias,
  MTTR) não foram tocados — fora do escopo desta ficha.

**Verificado**: `npx tsc --noEmit` limpo; `grep -rln "Frequência de Deploy\|sem fonte de
deploys" src/ tests/` vazio (nenhum teste prendia o texto antigo).
