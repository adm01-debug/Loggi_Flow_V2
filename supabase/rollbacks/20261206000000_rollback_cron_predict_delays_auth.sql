-- Rollback de 20261206000000_cron_predict_delays_auth.sql
-- Volta o cron `predict-delays-every-30min` ao estado anterior (apikey = anon_key).
-- ATENCAO: nesse estado o job responde 401 no gateway (ver a migration).

DO $$
DECLARE _cmd text;
BEGIN
  SELECT command INTO _cmd FROM cron.job WHERE jobname = 'predict-delays-every-30min';
  IF _cmd IS NULL THEN
    RAISE NOTICE 'predict-delays-every-30min nao existe; nada a fazer';
    RETURN;
  END IF;

  _cmd := replace(
    _cmd,
    '''apikey'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''service_role_key'')',
    '''apikey'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''anon_key'')'
  );

  PERFORM cron.unschedule('predict-delays-every-30min');
  PERFORM cron.schedule('predict-delays-every-30min', '*/30 * * * *', _cmd);
END $$;