-- Rollback de 20261215080000_db_regression_flag_notifications.sql
DROP INDEX IF EXISTS public.idx_notifications_db_regression_recente;
DELETE FROM public.feature_flags WHERE key = 'db_regression_alerts_enabled';
