# 3.23 — useLogisticsIntelligence otif simulado

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/hooks/logistics/useLogisticsIntelligence.tsx:18,31` otif=92 // Simulated, highVolumeSP=true; botão "Iniciar Processamento" sem onClick.
- **Correção (PR #243)**: `healthScore` passou a usar `metrics.otifRate` real (RPC `get_dashboard_metrics`); otimização dinâmica agora depende de `alertasCriticos + coletasAtrasadas >= 3` reais, descrevendo esses números em vez do gargalo SP fabricado (4 veículos/2h11).
- **Verificação**: `tsc --noEmit` 0 erros, `eslint` 0 erros, `lint:budget` 103/105. CI 100% verde, merge em `main` (13c9e3f5), deploy de produção completado.
- **Status**: RESOLVIDO (2026-12-05) — otif/volume reais (PR #243) e o botão "Iniciar Processamento" tem handler; ver "Verificação 2026-12-05"
- **Correção (revisão de regressão 2026-11-29)**: a ficha descreve dois problemas ("O que era falso") —
  otif/highVolumeSP simulados E botão sem onClick — mas a correção do PR #243 só cobriu o primeiro. O
  botão "Iniciar Processamento" em `src/components/dashboard/IntelligentLogisticsWidget.tsx:190-196`
  continua sem handler, decorativo; isso nunca foi corrigido nem documentado como pendência separada.
- **Falta (revisão de regressão 2026-11-29)**: dar um `onClick` real ao botão "Iniciar Processamento"
  (`IntelligentLogisticsWidget.tsx:190-196`) ou removê-lo se não houver ação a disparar.
- **Status**: RESOLVIDO (fix 2026-11-29) — o botão agora navega para a tela real onde o operador age na
  recomendação, por tipo (`rotaPorTipo`, novo mapa de módulo): `resource` → `/despachos`, `process` →
  `/ocorrencias`, `cost` → `/cotacao-multicanal`. Não há endpoint de "processamento automático" no
  backend, então a ação honesta é levar ao fluxo humano correspondente, não fabricar um processamento.
  `npx tsc --noEmit` e `npx eslint` limpos, `npm run lint:budget` 78/80 (sem aviso novo).

## Verificação (2026-12-05) — o botão deixou de ser decorativo

A revisão de 2026-11-29 apontou que `src/components/dashboard/IntelligentLogisticsWidget.tsx:190-196`
tinha "Iniciar Processamento" sem `onClick`. Medido agora em `:236-245`: o botão tem
`onClick={() => navigate(rotaPorTipo[opt.type] ?? "/despachos")}`, e `rotaPorTipo` (`:39-43`) mapeia cada
tipo de recomendação para a tela onde o operador age de fato — `resource` → `/despachos`,
`process` → `/ocorrencias`, `cost` → `/cotacao-multicanal`. O clique leva o operador ao lugar certo; não é
mais decoração. Status corrigido para RESOLVIDO.
