# 9.8 — Crons duplicados

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: nexus_* etc.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — contagem corrigida (2026-12-02); unschedule é DDL do dono
- **Evidência (2026-11-29)**: origin/contexto:docs/contexto/supabase/cron.md tem exatamente 29 jobs (contado por grep de linhas de tabela); confirmei ausência de nexus_heartbeat/nexus_notifications_ttl/nexus_telemetry_cleanup e presença só de nexus_partition_retention (id 51) e nexus_slow_queries (id 52), além de system-heartbeat-1m (id 55), cleanup-notifications-weekly (id 48) e cleanup-telemetry-daily (id 49) — sem duplicata em produção. No repo, supabase/migrations/20260711153319_785edc4c-...sql:42-43 agenda nexus_heartbeat e 20260711152903_d80535e0-...sql:88-98 agenda nexus_telemetry_cleanup e nexus_notifications_ttl (grep confirmou as linhas exatas, nomes de arquivo com hash diferem do citado na ficha mas o conteúdo bate). O array de unschedule de supabase/migrations/20260901000000_cron_jobs_canonical.sql:10-23 (lido integralmente) não contém esses 3 nomes. docs/qa/01-INVENTARIO.md:324-328 (lido) ainda lista nexus_heartbeat, nexus_notifications_ttl e nexus_telemetry_cleanup como jobs ativos.
- **Falta (2026-11-29)**: Igual à ficha: nada em produção; no repo, (a) acrescentar os 3 nomes ao unschedule da canônica (migration idempotente) ou documentar o risco em docs/agentes/banco.md, (b) corrigir docs/qa/01-INVENTARIO.md:324-328 para os 29 jobs reais.
- **Resolução parcial (2026-12-02)** — item (b) da ficha: `docs/qa/01-INVENTARIO.md` dizia **28** cron
  jobs em dois lugares (linha 266 e o título da seção 8.3); o snapshot do banco oficial
  (`origin/contexto:docs/contexto/supabase/cron.md`) tem **29**. Corrigido nos dois, com a data e a
  fonte da medição.
- **Falta (do dono)**: item (a) — acrescentar os 3 nomes ao `unschedule` da migration canônica. É DDL em
  produção, e o risco que ela cobre (job duplicado voltar) não está acontecendo hoje: o snapshot não
  mostra duplicata.
