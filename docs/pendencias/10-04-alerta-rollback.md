# 10.4 — Alertas de rollback / razão WAL

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: AUDITORIA_BACKEND sprint B.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Snapshot origin/contexto confirma: get_transaction_health (xact_rollback/rollbacks_per_hour) e get_wal_health (wal_to_db_ratio) são SECURITY DEFINER só-leitura, chamadas sob demanda (exigem has_role admin), não há INSERT em notifications dentro delas. cron.md lista só 7 crons de health (53,57,61,64,90,91,94); o único de alerta é 57 check-health-score-regression-hourly -> check_and_alert_health_regression, cujo corpo (lido integralmente) não cita rollback nem wal. supabase/functions/db-health-snapshot/index.ts não tem lógica de alerta (grep por insert/notifications/alert/rollback/wal = 0). Recomendação ainda pendente em docs/AUDITORIA_BACKEND_SENIOR_2026.md:140 e :200-201 (Sprint B, itens 5-6, não executada).
- **Falta (2026-11-29)**: Cron/função nova que compare delta de xact_rollback/h (>100/h) e WAL/DB ratio e grave em notifications + Sentry — migration em produção, decisão do dono.
