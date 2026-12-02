# 10.8 — 9 functions de observabilidade por pg_cron

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: integracoes.md:69.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — doc corrigido (2026-12-02); criar cron segue com o dono
- **Evidência (2026-11-29)**: Confirmado: docs/agentes/integracoes.md:69 ainda lista as 9 functions (db-health-snapshot, db-health-weekly-report, db-regression-monitor, nexus-auto-healing, execute-protocol, ingest-biosync, webhook-status, health, health-check) com a nota '— (chamadas por pg_cron; ver docs/agentes/banco.md)'. O snapshot ao vivo origin/contexto:docs/contexto/supabase/cron.md (35 linhas) só tem jobs chamando 3 delas: id 89 db-regression-monitor-15m, id 90 db-health-snapshot-hourly, id 91 db-health-weekly-report; `grep -niE 'nexus-auto-healing|execute-protocol|ingest-biosync|webhook-status|/health|health-check' cron.md` não achou nenhuma linha para as outras 6. O último commit que tocou integracoes.md (1549d6f, #537, 2026-11-26) só editou a linha do Bitrix24, confirmado via `git show 1549d6f -- docs/agentes/integracoes.md` (diff não toca a linha 69). `git log 99ca866..HEAD -- docs/agentes/integracoes.md` não mostra nenhuma correção posterior dessa linha.
- **Falta (2026-11-29)**: (a) Corrigir docs/agentes/integracoes.md:69 para dizer que só 3 das 9 functions rodam por pg_cron (jobs 89/90/91) e que as outras 6 (nexus-auto-healing, execute-protocol, ingest-biosync, webhook-status, health, health-check) são chamadas sob demanda/manualmente. Isso o agente pode corrigir sozinho. (b) Criar jobs pg_cron de fato para as que deveriam ser agendadas é DDL em produção — exige migration e decisão do dono.
- **Resolução parcial (2026-12-02)** — item (a) feito: `docs/agentes/integracoes.md` não diz mais que
  as 9 functions de observabilidade são "chamadas por pg_cron". Passou a listar as **3** que têm cron
  (jobs 89/90/91: `db-regression-monitor`, `db-health-snapshot`, `db-health-weekly-report`, medido em
  `origin/contexto:docs/contexto/supabase/cron.md`) e, separadamente, as 6 que são chamadas sob demanda,
  com o arquivo que dispara cada uma (`RealtimeStatus.tsx`, `LogisticsMapWidget.tsx`,
  `useClientWebhooks.tsx`). Também registra que as 3 de cron exigem `INTERNAL_FN_SECRET`.
- **Falta (continua do dono)**: item (b) — criar jobs de pg_cron para as que deveriam ser agendadas é
  DDL em produção.
