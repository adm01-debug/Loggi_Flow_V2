-- Ficha: cron predict-delays-every-30min responde 401 em producao.
--
-- Causa: o job enviava `apikey` = anon_key e `Authorization` = service_role_key.
-- O gateway de functions rejeita cabecalhos com chaves diferentes:
--   {"message":"Conflicting API keys","hint":"The `apikey` and `Authorization` headers..."}
-- Medido em 2026-12-06: 12 respostas 401 em net._http_response em 7 dias.
--
-- A edge function `predict-delays-scheduled` exige `Bearer service_role`
-- (supabase/functions/predict-delays-scheduled/index.ts:36), entao o `apikey`
-- precisa ser a mesma chave. Verificado em producao antes do fix:
--   anon + service_role -> 401   |   service_role + service_role -> 200
--
-- Reagenda o job com as duas chaves iguais. O resto do comando fica igual.

DO $$
DECLARE _cmd text;
BEGIN
  SELECT command INTO _cmd FROM cron.job WHERE jobname = 'predict-delays-every-30min';
  IF _cmd IS NULL THEN
    RAISE NOTICE 'predict-delays-every-30min nao existe; nada a fazer';
    RETURN;
  END IF;

  IF _cmd LIKE '%service_role_key%' THEN
    RAISE NOTICE 'apikey ja usa service_role_key; nada a fazer';
    RETURN;
  END IF;

  -- troca apenas a linha do apikey, preservando o resto do comando
  _cmd := replace(
    _cmd,
    '''apikey'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''anon_key'')',
    '''apikey'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''service_role_key'')'
  );

  IF _cmd NOT LIKE '%service_role_key%' THEN
    RAISE EXCEPTION 'comando do cron em formato inesperado; abortando sem alterar';
  END IF;

  PERFORM cron.unschedule('predict-delays-every-30min');
  PERFORM cron.schedule('predict-delays-every-30min', '*/30 * * * *', _cmd);
END $$;