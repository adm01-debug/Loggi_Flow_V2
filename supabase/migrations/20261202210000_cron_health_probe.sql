-- =============================================================================
-- Sonda real de saúde: o cron passa a medir em vez de só carimbar a hora
-- (ficha docs/pendencias/07-13, item 1)
-- =============================================================================
-- Causa: o job 55 (`system-heartbeat-1m`, `* * * * *`) chamava
-- `public.record_heartbeat()`, cujo corpo inteiro é
--   UPDATE public.system_heartbeat SET last_check = now()
--    WHERE service_name IN ('database','edge_functions','storage','auth');
-- Ou seja: renovava o carimbo de hora dos 4 serviços a cada minuto sem tocar em
-- nenhum deles. Resultado — a linha ficava eternamente fresca com o `status`
-- antigo ('operational'), então o painel não tinha como saber que ninguém media
-- nada. Pior: com o carimbo sempre novo, a detecção de "sem medição" que já
-- existe no front (src/lib/systemHealth.ts) nunca dispararia. O carimbo mentia.
--
-- O que esta migration faz (só agendamento — nenhuma tabela, coluna ou dado é
-- tocado):
--   1. tira do ar o job 55, o carimbo cego;
--   2. agenda `system-heartbeat-probe-5m`, que chama a edge function
--      `health-probe`. Ela mede banco (SELECT real), storage (listBuckets) e
--      auth (/auth/v1/health) com teto de 5 s por checagem, e grava
--      status + latência por serviço em `public.system_heartbeat`. Serviço que
--      não deu para medir **não** ganha linha: o carimbo envelhece e a tela diz
--      "Sem medição", que é a verdade.
--
-- `public.record_heartbeat()` continua existindo (EXECUTE só para postgres e
-- service_role), apenas ninguém a chama mais. Apagá-la é decisão do dono.
--
-- Cadência: a cada 5 minutos, no minuto 2 da janela (`2-57/5`). Por quê:
--   - cada rodada faz 3 chamadas reais (banco, storage, auth) + 1 escrita; a
--     cada minuto seriam 1.440 execuções/dia de edge function para um painel
--     que já se atualiza sozinho a cada 30 s — custo sem ganho;
--   - 5 min dá tolerância de 15 min para o front marcar "sem medição"
--     (STALE_AFTER_MS = 3x a cadência, em src/lib/systemHealth.ts), tempo curto
--     o bastante para avisar e longo o bastante para não acusar falso por uma
--     execução perdida;
--   - minuto 2 em vez de 0: no minuto 0 a fila do pg_cron acumula (os jobs
--     89-94 e 99 já saem do minuto 0 pelo mesmo motivo).
--
-- Pré-requisitos (os mesmos dos jobs 89/90/91, já em produção):
--   - secrets no Vault: `project_url`, `anon_key`, `internal_fn_secret`;
--   - secret `INTERNAL_FN_SECRET` na edge function, igual ao do Vault;
--   - a function `health-probe` precisa estar **deployada** antes de aplicar
--     isto (sai no merge para a `main` pelo deploy-functions.yml). Se não
--     estiver, o job só erra em cron.job_run_details e o painel segue dizendo
--     "sem medição" — nada é corrompido.
-- =============================================================================

DO $$
BEGIN
  -- 1. O carimbo cego sai do ar.
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'system-heartbeat-1m') THEN
    PERFORM cron.unschedule('system-heartbeat-1m');
  END IF;

  -- 2. A sonda real entra.
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'system-heartbeat-probe-5m') THEN
    PERFORM cron.unschedule('system-heartbeat-probe-5m');
  END IF;

  PERFORM cron.schedule(
    'system-heartbeat-probe-5m',
    '2-57/5 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/health-probe',
        headers := json_build_object(
          'Content-Type', 'application/json',
          'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
        )::jsonb,
        body := '{}'::jsonb
      );
    $cron$
  );
END $$;

COMMENT ON TABLE public.system_heartbeat IS
  'Saúde por serviço, medida pela edge function health-probe (job de pg_cron `system-heartbeat-probe-5m`, a cada 5 min): status + latency_ms de chamada real a banco, storage e auth. Linha com last_check velho = sonda parada, não serviço de pé — é assim que src/lib/systemHealth.ts marca "sem medição". Ficha docs/pendencias/07-13.';
