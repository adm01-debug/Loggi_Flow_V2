BEGIN;

-- Ficha 09-08 item (a): tres jobs de 2026-07-11 (nexus_heartbeat, nexus_notifications_ttl,
-- nexus_telemetry_cleanup) nunca foram desagendados pela canonica 20260901000000. Em producao eles
-- NAO existem (conferido em cron.job), mas um rebuild a partir das migrations os recriaria -- e as
-- funcoes que eles chamam nao existem mais, entao cada execucao viraria erro de job.
DO $$
DECLARE _j text;
BEGIN
  FOR _j IN SELECT unnest(ARRAY[
    'nexus_heartbeat','nexus_notifications_ttl','nexus_telemetry_cleanup'
  ]) LOOP
    PERFORM cron.unschedule(_j) WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname=_j);
  END LOOP;
END $$;

COMMIT;