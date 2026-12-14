-- Rollback: 20261214014400_rte_cron_sync_auth
-- Volta os tres jobs de rastreio RTE ao comando original (apikey = anon_key,
-- sem Authorization), como definido em 20261212220000_rte_cron_sync_ocorrencia.
-- Atencao: nesse estado os jobs voltam a responder 401 e o rastreio para de
-- atualizar sozinho.

DO $$
DECLARE
  _jobs text[][] := ARRAY[
    ['rte-sync-tracking-comercial', '*/30 11-21 * * 1-5'],
    ['rte-sync-tracking-fora-comercial', '0 0-10,22-23 * * 1-5'],
    ['rte-sync-tracking-fim-de-semana', '0 * * * 0,6']
  ];
  _i int;
  _cmd text;
BEGIN
  FOR _i IN 1..array_length(_jobs, 1) LOOP
    _cmd := $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/rodonaves-api',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'))::jsonb,
    body := '{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}'::jsonb
  );
$cron$;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = _jobs[_i][1]) THEN
      PERFORM cron.unschedule(_jobs[_i][1]);
    END IF;
    PERFORM cron.schedule(_jobs[_i][1], _jobs[_i][2], _cmd);
  END LOOP;
END $$;
