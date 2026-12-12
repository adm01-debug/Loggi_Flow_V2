-- Rollback: 20261212220000_rte_cron_sync_ocorrencia
DO $$
DECLARE _j text;
BEGIN
  FOR _j IN SELECT unnest(ARRAY[
    'rte-sync-tracking-comercial',
    'rte-sync-tracking-fora-comercial',
    'rte-sync-tracking-fim-de-semana'
  ]) LOOP
    PERFORM cron.unschedule(_j) WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname=_j);
  END LOOP;
END $$;
