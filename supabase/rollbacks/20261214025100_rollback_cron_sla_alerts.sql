-- Rollback de supabase/migrations/20261214025100_cron_sla_alerts.sql
--
-- Tira o job `sla-alerts-30m` do ar. `performance-metrics-weekly` NÃO é tocado: ele é anterior
-- (produção, 2026-12-03) e continua valendo.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sla-alerts-30m') THEN
    PERFORM cron.unschedule('sla-alerts-30m');
  END IF;
END $$;