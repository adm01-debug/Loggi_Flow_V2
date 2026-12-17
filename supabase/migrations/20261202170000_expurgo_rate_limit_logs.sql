-- =============================================================================
-- Expurgo de public.rate_limit_logs (grupo A, achado 3)
-- =============================================================================
-- PROBLEMA MEDIDO no banco oficial (jvfhclubfpxrtrrazrgr) em 2026-12-02:
--   SELECT count(*), min(created_at),
--          count(*) FILTER (WHERE created_at < now() - interval '7 days'),
--          pg_size_pretty(pg_total_relation_size('public.rate_limit_logs'))
--     FROM public.rate_limit_logs;
--   -> 27.682 linhas, a mais antiga de 2026-09-03, 22.255 com mais de 7 dias,
--      11 MB de tabela + indices (sao 7 indices sobre ela).
--
-- A tabela e log de janela de rate limit: o limitador le no maximo os ultimos
-- `blockDurationMs` (15 min) e `windowMs` (1 min) — nada le mais que isso
-- (supabase/functions/_shared/rateLimiter.ts). O painel de seguranca
-- (src/hooks/security/useRateLimitLogs.ts) mostra o recente. Ou seja: 100% do
-- que passa de 7 dias e peso morto, e ninguem a expurga —
-- `20260901000000_cron_jobs_canonical.sql` agenda limpeza de notifications,
-- telemetry, health_snapshots e delay_predictions, e nao desta.
--
-- O QUE ENTRA: uma funcao de limpeza no mesmo molde das que ja existem
-- (`cleanup_old_telemetry_logs`), com retencao em dias por parametro, e o job de
-- pg_cron que a chama 1x/dia. Nao cria coluna, nao muda indice, nao toca o
-- caminho de escrita do limitador.
--
-- ATENCAO (decisao do dono): aplicar isto APAGA linha de log, sem volta. O que
-- some e historico de contagem de requisicao com mais de 7 dias; nao ha
-- relatorio nem metrica no repo lendo esse intervalo. O numero de dias e
-- parametro do job: para guardar mais, troque o 7 na chamada abaixo.
--
-- Horario: 03:40 UTC — fora dos minutos cheios, longe dos outros cleanups
-- (02:30, 03:00, 03:30) para nao empilhar DELETE na mesma janela.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limit_logs(
  retention_days integer DEFAULT 7
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removidas integer;
BEGIN
  IF retention_days IS NULL OR retention_days < 1 THEN
    RAISE EXCEPTION 'retention_days tem de ser >= 1 (recebido: %)', retention_days;
  END IF;

  DELETE FROM public.rate_limit_logs
   WHERE created_at < now() - (retention_days || ' days')::interval;

  GET DIAGNOSTICS removidas = ROW_COUNT;
  RETURN removidas;
END;
$$;

COMMENT ON FUNCTION public.cleanup_old_rate_limit_logs(integer) IS
  'Apaga linhas de public.rate_limit_logs mais velhas que retention_days (default 7). O limitador le no maximo os ultimos 15 min; o resto e peso morto. Chamada pelo job de pg_cron `cleanup-rate-limit-logs-daily`.';

-- Mesmo padrao de public.drop_old_partitions: so quem roda o cron executa.
REVOKE ALL ON FUNCTION public.cleanup_old_rate_limit_logs(integer) FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-rate-limit-logs-daily') THEN
    PERFORM cron.unschedule('cleanup-rate-limit-logs-daily');
  END IF;

  PERFORM cron.schedule(
    'cleanup-rate-limit-logs-daily',
    '40 3 * * *',
    $cron$ SELECT public.cleanup_old_rate_limit_logs(7); $cron$
  );
END $$;

COMMENT ON TABLE public.rate_limit_logs IS
  'Log de janela do rate limit das edge functions. Retencao de 7 dias pelo job de pg_cron `cleanup-rate-limit-logs-daily` (public.cleanup_old_rate_limit_logs). A coluna window_start guarda o instante da requisicao: e com ela que a contagem da janela compara.';
