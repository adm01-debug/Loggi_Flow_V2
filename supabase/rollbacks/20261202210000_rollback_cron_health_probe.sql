-- Rollback de 20261202210000_cron_health_probe.sql (ficha 07-13).
-- Tira a sonda real do cron e devolve o carimbo cego de 1 min
-- (`record_heartbeat()`), restaurando o job 55 como estava.
-- ATENÇÃO: com isto o painel volta a mostrar carimbo sempre fresco com status
-- antigo — ou seja, volta a não avisar quando banco, storage ou auth cai.
-- Nenhum dado é tocado: a edge function `health-probe` continua existindo e
-- deployada, apenas ninguém a chama sozinha.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'system-heartbeat-probe-5m') THEN
    PERFORM cron.unschedule('system-heartbeat-probe-5m');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'system-heartbeat-1m') THEN
    PERFORM cron.schedule(
      'system-heartbeat-1m',
      '* * * * *',
      $cron$ SELECT public.record_heartbeat(); $cron$
    );
  END IF;
END $$;

COMMENT ON TABLE public.system_heartbeat IS
  'Heartbeat de serviços. Atualizado por public.record_heartbeat() via pg_cron (job system-heartbeat-1m), que só renova last_check.';
