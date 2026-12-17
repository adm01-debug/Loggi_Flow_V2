-- Regra do dono (14 e 15/12/2026): nenhuma informacao e apagada do sistema.
--
-- Saem da agenda:
--   cleanup-notifications-weekly  0 4 * * 0  SELECT public.cleanup_old_notifications(90);
--     apaga notifications; alcanca as primeiras linhas em 20/12/2026 04:00 UTC.
--   nexus_partition_retention     0 3 1 * *
--     SELECT public.drop_old_partitions('audit_logs','audit_logs_',18);
--     SELECT public.drop_old_partitions('rastreamento_historico','rastreamento_historico_',12);
--     derruba o mes inteiro de auditoria e de historico de rastreio.
--
-- Fica na agenda, sem o trecho de security_events:
--   cleanup-security-logs-daily   40 3 * * *
--     trecho retirado: DELETE FROM public.security_events WHERE created_at < now() - interval '90 days';
--     rate_limit_logs, login_attempts e geo_blocked_attempts seguem iguais.
--
-- Nenhuma funcao e removida e nenhuma linha e tocada.
-- ensure-future-partitions-monthly (cria as particoes futuras) continua agendada.
--
-- Rollback: supabase/rollbacks/20261215210000_rollback_auditoria_guardada_para_sempre.sql

DO $agenda$
DECLARE
  _nome text;
  _horario text;
  _comando text;
  _novo text;
BEGIN
  -- Replay em banco sem pg_cron: nao ha agenda para limpar.
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'pg_cron ausente, nada a desagendar';
    RETURN;
  END IF;

  FOREACH _nome IN ARRAY ARRAY[
    'cleanup-notifications-weekly',
    'nexus_partition_retention'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = _nome) THEN
      PERFORM cron.unschedule(_nome);
      RAISE NOTICE 'cron: desagendado %', _nome;
    ELSE
      RAISE NOTICE 'cron: % ja ausente', _nome;
    END IF;
  END LOOP;

  SELECT schedule, command INTO _horario, _comando
    FROM cron.job WHERE jobname = 'cleanup-security-logs-daily';
  IF _comando IS NULL THEN
    RAISE NOTICE 'cron: cleanup-security-logs-daily ausente, nada a regravar';
  ELSIF _comando !~ 'security_events' THEN
    RAISE NOTICE 'cron: cleanup-security-logs-daily ja sem security_events';
  ELSE
    _novo := regexp_replace(_comando, '\s*DELETE FROM public\.security_events\s[^;]*;', '', 'g');
    IF _novo ~ 'security_events' THEN
      RAISE EXCEPTION 'cleanup-security-logs-daily mudou de formato; security_events nao foi retirado';
    END IF;
    -- Mesmo nome: o pg_cron atualiza a rotina existente, sem criar outra.
    PERFORM cron.schedule('cleanup-security-logs-daily', _horario, _novo);
    RAISE NOTICE 'cron: cleanup-security-logs-daily regravado sem security_events';
  END IF;
END
$agenda$;
