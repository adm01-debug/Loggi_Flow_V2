# 10.4 — Alertas de rollback / razão WAL

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: AUDITORIA_BACKEND sprint B.
- **Estado real**: verificar na execução.
- **Status**: PRONTO PARA APLICAR (2026-12-02) — função de alerta escrita; aplicar e agendar é decisão do dono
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
