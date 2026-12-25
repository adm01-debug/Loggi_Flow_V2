-- Pausa as rotinas de expurgo: a regra é guardar tudo, sempre auditável.
-- Nada é apagado, agendamento nenhum é removido e nenhuma tabela muda. Pode rodar mais de uma vez.
--
-- Para religar (só com ordem do dono):
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job
--    WHERE jobname IN ('cleanup-carrier-api-calls-daily', 'cleanup-contract-test-logs-daily', 'cleanup-health-snapshots-daily', 'cleanup-old-delay-predictions', 'cleanup-telemetry-daily', 'purge-webhook-inbound-failures-daily', 'rte-gateway-health-purge', 'cleanup-security-logs-daily');
--
-- Rotinas que continuam rodando e só deixam de apagar. Para religar, recriar a função
-- com o trecho retirado abaixo:
--   snapshot_query_baseline: DELETE FROM internal.query_baseline WHERE captured_at < now() - INTERVAL '90 days';

DO $pausa$
DECLARE
  r record;
BEGIN
  -- Sem pg_cron (ensaio do zero no CI, banco local) não há o que pausar.
  IF to_regclass('cron.job') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'cron' AND p.proname = 'alter_job')
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('cron.job') AND attname = 'active') THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE active AND jobname IN (
       'cleanup-carrier-api-calls-daily',
       'cleanup-contract-test-logs-daily',
       'cleanup-health-snapshots-daily',
       'cleanup-old-delay-predictions',
       'cleanup-telemetry-daily',
       'purge-webhook-inbound-failures-daily',
       'rte-gateway-health-purge',
       'cleanup-security-logs-daily'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;

-- SECURITY DEFINER justificado: a rotina agendada lê as estatísticas do banco e grava a amostra em schema interno (mesmo corpo de antes, sem o apagamento).
CREATE OR REPLACE FUNCTION internal.snapshot_query_baseline()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'internal', 'public', 'extensions', 'pg_catalog'
AS $function$
DECLARE inserted int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_stat_statements') THEN
    RETURN jsonb_build_object('status','skipped','reason','pg_stat_statements not installed');
  END IF;

  EXECUTE $f$
    INSERT INTO internal.query_baseline(queryid, query_text, calls, total_exec_time, mean_exec_time, rows_processed)
    SELECT queryid, left(query,500), calls, total_exec_time, mean_exec_time, rows
    FROM extensions.pg_stat_statements
    WHERE query NOT LIKE '%pg_stat_statements%'
      AND query NOT LIKE '%internal.query_baseline%'
    ORDER BY total_exec_time DESC
    LIMIT 50
  $f$;
  GET DIAGNOSTICS inserted = ROW_COUNT;

  -- keep last 90 days
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.

  RETURN jsonb_build_object('status','ok','inserted', inserted, 'ran_at', now());
END; $function$;
