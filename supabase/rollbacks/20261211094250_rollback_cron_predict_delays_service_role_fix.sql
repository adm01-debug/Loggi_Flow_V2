-- Reverte 20261211094250: volta o job predict-delays-every-30min ao comando anterior
-- (tal como ficou apos 20261206000000_cron_predict_delays_auth.sql), ou seja, com
-- apikey=anon_key e Authorization=service_role_key (o estado real da producao antes
-- desta correcao). Atencao: reverter reintroduz o bug de 401 (apikey errado) que esta
-- migration corrigiu.
SELECT cron.unschedule('predict-delays-every-30min')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'predict-delays-every-30min');

SELECT cron.schedule('predict-delays-every-30min', '*/30 * * * *', $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/predict-delays-scheduled',
    headers := json_build_object(
      'Content-Type','application/json',
      'apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),
      'Authorization','Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='service_role_key'),
      'x-internal-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='internal_fn_secret')
    )::jsonb,
    body := '{}'::jsonb
  );
$cron$);