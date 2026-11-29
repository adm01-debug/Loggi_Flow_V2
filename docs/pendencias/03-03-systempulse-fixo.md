# 3.3 — SystemPulse com status/latência fixos

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: `src/components/layout/SystemPulse.tsx:8-11,53` exibe 'Motor de IA online 42ms' etc. — status/latência fixos.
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
- **Correção (revisão de regressão 2026-11-29)**: PARCIAL, não CONCLUÍDO — sobrou um resíduo que a correção
  do PR #229 não cobriu. `src/components/layout/SystemPulse.tsx:58` ainda tem `status: "online"` fixo no
  card "Motor de IA" (hoje a única fonte real é `NexusHealthChecks`, `src/hooks/system/useNexusHealth.ts:5-9`,
  que não cobre IA). Os outros itens do widget usam estado honesto; este não.
- **Falta (revisão de regressão 2026-11-29)**: adicionar um check de "IA" em `NexusHealthChecks` e na edge
  `health-check`, estender `checkStatus`/`ComponentKey` em `SystemPulse.tsx:17-25` para essa chave nova, e
  trocar o `status: "online"` fixo da linha 58 pelo valor real — ou, sem fonte real, usar "indeterminado"
  como os demais 3 itens do card.
- **Status**: RESOLVIDO (fix 2026-11-29) — tomado o caminho honesto: `SystemPulse.tsx:58` passou de
  `status: "online"` fixo para `status: "indeterminado"` (não há fonte real de saúde do "Motor de IA"
  hoje); o indicador visual (`:79-84`) agora trata `"indeterminado"` como ponto cinza neutro
  (`bg-muted-foreground/40`), em vez de aparecer verde como os demais itens saudáveis. `npx tsc --noEmit`
  e `npx eslint` limpos, `npm run lint:budget` 78/80 (sem aviso novo).
