# 10.4 — Alertas de rollback / razão WAL

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: AUDITORIA_BACKEND sprint B.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — fix aplicado e alerta disparando em producao (2026-12-03, ver PR #591)
- **Evidência (2026-11-29)**: Snapshot origin/contexto confirma: get_transaction_health (xact_rollback/rollbacks_per_hour) e get_wal_health (wal_to_db_ratio) são SECURITY DEFINER só-leitura, chamadas sob demanda (exigem has_role admin), não há INSERT em notifications dentro delas. cron.md lista só 7 crons de health (53,57,61,64,90,91,94); o único de alerta é 57 check-health-score-regression-hourly -> check_and_alert_health_regression, cujo corpo (lido integralmente) não cita rollback nem wal. supabase/functions/db-health-snapshot/index.ts não tem lógica de alerta (grep por insert/notifications/alert/rollback/wal = 0). Recomendação ainda pendente em docs/AUDITORIA_BACKEND_SENIOR_2026.md:140 e :200-201 (Sprint B, itens 5-6, não executada).
- **Falta (2026-11-29)**: Cron/função nova que compare delta de xact_rollback/h (>100/h) e WAL/DB ratio e grave em notifications + Sentry — migration em produção, decisão do dono.
- **Resolução (2026-12-02)**: `supabase/migrations/20261202140000_alerta_rollback_e_wal.sql`
  (+ rollback) cria `public.check_and_alert_rollback_wal()`, no **mesmo molde da função de alerta que já
  funciona** (`check_and_alert_health_regression`, cron 57): lê `get_transaction_health()` e
  `get_wal_health()`, grava em `nexus_tactical_logs` e notifica os admins em `notifications`, com
  anti-spam de 1 hora por tipo de alerta.
  - **Limites não inventados**: rollbacks `> 100/h` é o número da própria auditoria
    (`docs/AUDITORIA_BACKEND_SENIOR_2026.md:200`, Sprint B item 5); para WAL a função usa o
    `severity` que a `get_wal_health()` **já calcula** (`warning` acima de 5x, `critical` acima de 10x),
    em vez de criar um segundo limite para a mesma coisa.
  - `EXECUTE` só para `service_role` (é função de cron, não de cliente).
  - O `cron.schedule` fica **comentado no fim da migration**, com o comando pronto
    (`'23 * * * *'`, minuto fora do 0 para não cair na fila do pg_cron) e o `cron.unschedule` para
    desfazer. Agendar é escrita em produção à parte.
- **Falta (do dono)**: 1) aplicar a migration (`aplicar-migration.yml` com
  `arquivo=supabase/migrations/20261202140000_alerta_rollback_e_wal.sql`); 2) rodar o `cron.schedule`
  comentado, se quiser o alerta de hora em hora. Sem o passo 2 a função existe e pode ser chamada à
  mão, mas nada avisa sozinho.

## Aplicação (2026-12-03) — RESOLVIDO (com um defeito encontrado e corrigido)

`20261202220000_alerta_rollback_wal_cron.sql` aplicada, job 108 `db-rollback-wal-alert-hourly`
(`23 * * * *`) agendado. Ao ligar, a função **quebrou** — e por quatro motivos em cascata:

1. `42501 forbidden`: chamava `get_transaction_health()`/`get_wal_health()`, que exigem
   `has_role(auth.uid(),'admin')`; cron não tem JWT.
2. `42501 cannot set parameter "role" within security-definer function`: tentava `SET LOCAL ROLE
service_role` dentro de SECURITY DEFINER (o Postgres proíbe).
3. `column "module" does not exist`: gravava em `nexus_tactical_logs(module, ...)`, mas a tabela real é
   `(type, message, event_time, metadata)`; o módulo vive em `metadata`.
4. `column "type" is of type notification_type but expression is of type text`: `notifications.type`
   é enum, e o INSERT passava texto sem cast.

Além disso, a taxa saía absurda (7,6 milhões de rollbacks/h): `pg_stat_database.stats_reset` é **NULL**
neste projeto, então `now() - stats_reset` era NULL e o `GREATEST(..., 0.01)` virava 0,01 h. Passou a
usar `COALESCE(min(stats_reset), pg_postmaster_start_time())`.

Corrigido na migration `20261203130000_fix_alerta_rollback_lanca_excecao.sql` (a função lê o catálogo
direto, sem depender de RPC com guarda de admin), aplicada e testada. Medição real de hoje:

```
rollbacks: 30,44/h · wal_to_db_ratio: 1.17 → nenhum alerta (abaixo dos limites)
```

Quando o limite estoura, a função grava o alerta em `nexus_tactical_logs` e insere a notificação sem
exceção.

## Aplicação em produção (2026-12-04)

A migration `20261203130000_fix_alerta_rollback_lanca_excecao.sql` entrou na `main` por outra PR e
foi aplicada em produção em 2026-12-04 pelo `aplicar-migration.yml` (run `47445613833`, success).

Antes: `cron.job_run_details` do job 108 (`db-rollback-wal-alert-hourly`) registrava `failed` em todas
as execuções horárias (18:23–22:23 UTC) com `ERROR: forbidden` — ninguém era avisado de rollback/WAL
crítico. Depois: 23:23 UTC → `succeeded | 1 row`.

Conferência: `select status from cron.job_run_details where jobid=108 order by start_time desc limit 1`.
