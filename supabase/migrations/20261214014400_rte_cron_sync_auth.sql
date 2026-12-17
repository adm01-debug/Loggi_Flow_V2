-- Migration: 20261214014400_rte_cron_sync_auth
-- Ficha: os tres crons `rte-sync-tracking-*` respondem 401 em toda rodada.
--
-- Causa: `20261212220000_rte_cron_sync_ocorrencia.sql` monta os headers com
-- apenas `apikey` = anon_key. A `rodonaves-api` tem `verify_jwt` ligado e auth
-- in-code (`supabase/functions/rodonaves-api/index.ts:2969-2977`, que chama
-- `requireUser` e exige `Authorization: Bearer <jwt>`). Sem esse header o
-- gateway responde `UNAUTHORIZED_NO_AUTH_HEADER` antes da funcao rodar, entao o
-- rastreio RTE nunca se atualizou sozinho (jobs 116-118, medido ao vivo).
--
-- Correcao: reagenda os tres jobs com tres headers que ja existem no Vault e
-- ja sao usados por outros crons do projeto (`anon_key`, `internal_fn_secret`):
--   - `Authorization: Bearer <anon_key>` satisfaz o `verify_jwt` do gateway
--     (sem ele o gateway devolve UNAUTHORIZED_NO_AUTH_HEADER);
--   - `apikey` com a mesma chave evita o "Conflicting API keys" do gateway;
--   - `x-internal-secret` faz `requireInternalSecret(req)` passar, entao a
--     funcao trata a chamada como interna e nao exige sessao de usuario.
--
-- Reversao: `supabase/rollbacks/20261214014400_rollback_rte_cron_sync_auth.sql`

DO $$
DECLARE
  _cmd text;
  _novo text;
  _jobs text[][] := ARRAY[
    ['rte-sync-tracking-comercial', '*/30 11-21 * * 1-5'],
    ['rte-sync-tracking-fora-comercial', '0 0-10,22-23 * * 1-5'],
    ['rte-sync-tracking-fim-de-semana', '0 * * * 0,6']
  ];
  _i int;
BEGIN
  FOR _i IN 1..array_length(_jobs, 1) LOOP
    SELECT command INTO _cmd FROM cron.job WHERE jobname = _jobs[_i][1];

    IF _cmd IS NOT NULL AND _cmd LIKE '%x-internal-secret%' THEN
      RAISE NOTICE 'job % ja manda x-internal-secret; mantido', _jobs[_i][1];
      CONTINUE;
    END IF;

    _novo := $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/rodonaves-api',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'Authorization','Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'x-internal-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='internal_fn_secret'))::jsonb,
    body := '{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}'::jsonb
  );
$cron$;

    IF _cmd IS NOT NULL THEN
      PERFORM cron.unschedule(_jobs[_i][1]);
    END IF;
    PERFORM cron.schedule(_jobs[_i][1], _jobs[_i][2], _novo);
  END LOOP;
END $$;
