-- Ficha: cron predict-delays-every-30min responde 401 em producao (RB continuado).
--
-- Causa raiz: nenhuma migration versionada deixa o job com as duas chaves iguais.
-- `20260901000000_cron_jobs_canonical.sql` cria o job so com `apikey=anon_key` (sem
-- `Authorization`); `20260902120000_hardening_pos_auditoria.sql` recria com
-- `apikey=anon_key` e `Authorization=anon_key` (os dois iguais, mas errados: a edge
-- function exige service_role). Em algum momento a producao foi corrigida manualmente
-- (Authorization trocado para service_role_key), sem migration — o banco vivo ficou
-- diferente de qualquer migration do repositorio.
--
-- `20261206000000_cron_predict_delays_auth.sql` tentou corrigir isso com um
-- `replace()` condicionado a `_cmd NOT LIKE '%service_role_key%'`, mas esse guard e
-- um falso positivo: a producao ja tinha `service_role_key` no `Authorization`
-- (corrigido manualmente) e o guard concluia "nada a fazer" sem nunca trocar o
-- `apikey`. Confirmado em producao em 2026-12-11: a migration estava registrada como
-- aplicada e o job continuava enviando `apikey=anon_key` (12 respostas 401/7 dias).
--
-- Esta migration substitui o comando do zero (sem replace/guard fragil), com as
-- duas chaves em `service_role_key`, igual ao que foi corrigido manualmente em
-- producao em 2026-12-11. Idempotente: reagendar com o mesmo comando nao muda nada.
SELECT cron.unschedule('predict-delays-every-30min')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'predict-delays-every-30min');

SELECT cron.schedule('predict-delays-every-30min', '*/30 * * * *', $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/predict-delays-scheduled',
    headers := json_build_object(
      'Content-Type','application/json',
      'apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='service_role_key'),
      'Authorization','Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='service_role_key'),
      'x-internal-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='internal_fn_secret')
    )::jsonb,
    body := '{}'::jsonb
  );
$cron$);
