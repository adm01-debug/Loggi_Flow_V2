# 6.4 — Feature flags / kill-switch

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: ADR 0005/0012.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado lendo o código: src/hooks/security/useFeatureFlags.tsx define useFeatureFlag/useFeatureFlags (linhas 4 e 23); grep em src/pages e src/components não acha nenhum consumidor, só o reexport em src/hooks/index.ts:55. supabase/functions/db-regression-monitor/index.ts:31 tem literalmente `const threshold = 100; // %` (linha confirmada). docs/adr/0005-observability-resilience.md:16 ainda diz 'controle remoto de funcionalidades sem necessidade de novo deploy'; docs/adr/0012-in-app-db-observability.md:19 ainda cita `db_regression_threshold_pct` como se fosse configurável. supabase/migrations/20260513140444_...sql:35-37 semeia as 3 flags (ai-assistant-v2, carrier-negotiation-ai, realtime-tracking-lalamove) sem nenhum leitor em código. `git log --oneline 99ca866..HEAD` para esses 4 arquivos não retornou nenhum commit.
- **Falta (2026-11-29)**: Igual à ficha do outro agente: ler db_regression_threshold_pct (numérico) em vez do 100 fixo, ou dar uma UI/leitor real às flags, ou reescrever os ADRs para não prometer isso.
