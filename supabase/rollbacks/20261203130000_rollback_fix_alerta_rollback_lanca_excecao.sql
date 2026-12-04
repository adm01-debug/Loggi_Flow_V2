-- Rollback de supabase/migrations/20261203130000_fix_alerta_rollback_lanca_excecao.sql
--
-- Recoloca o corpo original da migration 20261202140000 (que falha sob pg_cron
-- com 42501 forbidden). Se o cron estiver agendado, desagende ANTES, senao o job
-- passa a falhar de hora em hora:
--
--   SELECT cron.unschedule('db-rollback-wal-alert-hourly');
--
-- Nada de dado e apagado: as linhas ja gravadas em nexus_tactical_logs e
-- notifications continuam onde estao.

DROP FUNCTION IF EXISTS public.check_and_alert_rollback_wal();