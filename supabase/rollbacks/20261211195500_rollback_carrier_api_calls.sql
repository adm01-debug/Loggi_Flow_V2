-- Rollback de 20261211195500_carrier_api_calls.sql (etapa 032).
-- Desfaz na ordem inversa: cron, funcao, tabela (indices e policy caem junto).

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-carrier-api-calls-daily') THEN
    PERFORM cron.unschedule('cleanup-carrier-api-calls-daily');
  END IF;
END
$do$;

DROP FUNCTION IF EXISTS public.cleanup_carrier_api_calls(integer);
DROP TABLE IF EXISTS public.carrier_api_calls;
