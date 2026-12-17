-- Rollback: remove o cron e os índices criados nesta migration.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'risk-zones-sync') THEN
    PERFORM cron.unschedule('risk-zones-sync');
  END IF;
END $$;

DROP INDEX IF EXISTS public.risk_zones_expira_idx;
DROP INDEX IF EXISTS public.risk_zones_coordenada_key;
