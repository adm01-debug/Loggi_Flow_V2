-- Rollback de 20261202170000_expurgo_rate_limit_logs.sql (grupo A, achado 3).
-- Tira o job de pg_cron e a funcao de limpeza: `rate_limit_logs` volta a crescer
-- sem fim (eram 27.682 linhas / 11 MB em 2026-12-02).
-- NAO devolve linha apagada: DELETE de log nao tem volta. Se o problema for o
-- numero de dias, nao rode este rollback — reagende o job com outro parametro:
--   SELECT cron.unschedule('cleanup-rate-limit-logs-daily');
--   SELECT cron.schedule('cleanup-rate-limit-logs-daily', '40 3 * * *',
--                        $cron$ SELECT public.cleanup_old_rate_limit_logs(30); $cron$);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-rate-limit-logs-daily') THEN
    PERFORM cron.unschedule('cleanup-rate-limit-logs-daily');
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.cleanup_old_rate_limit_logs(integer);

COMMENT ON TABLE public.rate_limit_logs IS
  'Log de janela do rate limit das edge functions. Sem expurgo agendado: a tabela cresce sem limite.';
