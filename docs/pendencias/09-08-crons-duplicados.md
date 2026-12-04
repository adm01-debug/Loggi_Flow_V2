# 9.8 — Crons duplicados

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: nexus_* etc.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-03) — item (b) **RESOLVIDO** (2026-12-02): a tabela do inventário foi reconciliada com
  o banco ao vivo. Item (a) resolvido em 2026-12-03 — ver "Item (a) RESOLVIDO" abaixo.
- **Evidência (2026-11-29)**: origin/contexto:docs/contexto/supabase/cron.md tem exatamente 29 jobs (contado por grep de linhas de tabela); confirmei ausência de nexus_heartbeat/nexus_notifications_ttl/nexus_telemetry_cleanup e presença só de nexus_partition_retention (id 51) e nexus_slow_queries (id 52), além de system-heartbeat-1m (id 55), cleanup-notifications-weekly (id 48) e cleanup-telemetry-daily (id 49) — sem duplicata em produção. No repo, supabase/migrations/20260711153319_785edc4c-...sql:42-43 agenda nexus_heartbeat e 20260711152903_d80535e0-...sql:88-98 agenda nexus_telemetry_cleanup e nexus_notifications_ttl (grep confirmou as linhas exatas, nomes de arquivo com hash diferem do citado na ficha mas o conteúdo bate). O array de unschedule de supabase/migrations/20260901000000_cron_jobs_canonical.sql:10-23 (lido integralmente) não contém esses 3 nomes. docs/qa/01-INVENTARIO.md:324-328 (lido) ainda lista nexus_heartbeat, nexus_notifications_ttl e nexus_telemetry_cleanup como jobs ativos.
- **Falta (2026-11-29)**: Igual à ficha: nada em produção; no repo, (a) acrescentar os 3 nomes ao unschedule da canônica (migration idempotente) ou documentar o risco em docs/agentes/banco.md, (b) corrigir docs/qa/01-INVENTARIO.md:324-328 para os 29 jobs reais.
- **Resolução parcial (2026-12-02, primeira passada)** — item (b), só metade: `docs/qa/01-INVENTARIO.md`
  dizia **28** cron jobs em dois lugares (linha 266 e o título da seção 8.3) e foi corrigido para **29**,
  mas **a tabela da própria seção 8.3 não foi tocada** — continuou listando os jobs errados. Em ficha, isso
  não era "item (b) resolvido".
- **Item (b) RESOLVIDO (2026-12-02, segunda passada)** — a tabela da seção 8.3 de
  `docs/qa/01-INVENTARIO.md` agora é a lista do banco, não a reconstrução das migrations.
  - **Comando** (MCP `SUPABASE - LOGGI FLOW V2 - MCP`, banco oficial `jvfhclubfpxrtrrazrgr`, só leitura):
    `SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;`
  - **Saída**: 29 linhas, **todas com `active = true`**.
  - **A tabela errava 9 jobs, não 3.** Fantasmas removidos: `nexus_heartbeat`,
    `nexus_notifications_ttl`, `nexus_telemetry_cleanup` e — este a ficha não tinha visto —
    `refresh-dashboard-views-5m` (job 54, removido de propósito; ver `docs/qa/05-PROGRESSO.md:5359-5407`).
    Jobs reais que faltavam: `cleanup-contract-test-logs-daily` (`45 3 * * *`),
    `cleanup-security-logs-daily` (`40 3 * * *`), `migration-delta-load` (`5 */6 * * *`),
    `migration-delta-pull` (`0 */6 * * *`), `purge-webhook-inbound-failures-daily` (`35 3 * * *`) — todos
    chamada de função SQL, nenhum chama edge function (conferido na coluna `command` do mesmo `cron.job`).
  - **Terceiro lugar com o número, que a primeira passada não achou**: a tabela de cobertura do inventário
    (linha "Banco — cron") dizia **28 jobs** e "execução real não verificada (sem banco)". Corrigida para
    29 e para a fonte certa.
  - **Correção de texto na própria ficha**: a "Evidência (2026-11-29)" mandava corrigir
    `01-INVENTARIO.md:324-328`, como se fossem 3 linhas erradas num bloco de 5. Eram 4 linhas erradas e 5
    ausentes, espalhadas pela tabela; as linhas citadas não valem mais depois da reconciliação.
- **Falta (do dono)**: item (a) — acrescentar os 3 nomes ao `unschedule` da migration canônica. É DDL em
  produção, e o risco que ela cobre (job duplicado voltar) não está acontecendo hoje: o `SELECT` em
  `cron.job` de 2026-12-02 devolveu 29 nomes distintos, nenhum repetido e nenhum dos 3 `nexus_*` antigos.
- **Item (a) RESOLVIDO (2026-12-03)** — migration 20261203150000_unschedule_crons_nexus_orfaos.sql
  (rollback em supabase/rollbacks/20261203150000_rollback_unschedule_crons_nexus_orfaos.sql), aplicada
  em produção e registrada em supabase_migrations.schema_migrations (**286** versões).
  - **Antes**: select jobid, jobname from cron.job where jobname ilike '%nexus%' or …'%heartbeat%' →
    só
    exus_partition_retention (51),
    exus_slow_queries (52), system-heartbeat-probe-5m (107) e
    cleanup-telemetry-daily (49). Os 3 órfãos **não existiam** — o risco era só de rebuild a partir das
    migrations de 2026-07-11, que os recriariam chamando funções já removidas.
  - **Depois**: insert into schema_migrations … → HTTP 201; total **286**; cron.job continua **33**
    jobs; query dos 3 nomes → presentes = 0; nenhum job referencia função inexistente.
  - **Verificação cruzada**: os 33 jobs foram comparados um a um com pg_proc (schema public,
    internal, udit_tmp) — todos os que chamam função SQL apontam para funções existentes.
  - db-rollback-wal-alert-hourly, performance-metrics-weekly e cleanup-rate-limit-logs-daily estão
    fora da canônica mas **estão versionados** em 20261202140000, 20261202150000 e 20261202170000.
- **Status final: RESOLVIDO (2026-12-03).** Não há mais item pendente do dono.
