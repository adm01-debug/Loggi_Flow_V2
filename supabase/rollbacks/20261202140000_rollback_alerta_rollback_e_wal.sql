-- Rollback de supabase/migrations/20261202140000_alerta_rollback_e_wal.sql
--
-- Remove a função de alerta. Se o cron tiver sido agendado, desagende ANTES,
-- senão o job passa a falhar de hora em hora:
--
--   SELECT cron.unschedule('db-rollback-wal-alert-hourly');
--
-- Nada de dado é apagado: as linhas já gravadas em nexus_tactical_logs e
-- notifications continuam onde estão.

DROP FUNCTION IF EXISTS public.check_and_alert_rollback_wal();
