-- Rollback: 20261215210000_auditoria_guardada_para_sempre
-- Devolve as tres rotinas como estavam em producao em 15/12/2026.
-- ATENCAO: com elas de volta, notificacoes, auditoria, rastreio e security_events
-- voltam a ser apagados por idade. O que for apagado nao retorna.
-- cron.schedule com o mesmo nome atualiza a rotina existente (idempotente).

DO $agenda$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'pg_cron ausente, nada a reagendar';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'cleanup-notifications-weekly',
    '0 4 * * 0',
    $$ SELECT public.cleanup_old_notifications(90); $$
  );

  PERFORM cron.schedule(
    'nexus_partition_retention',
    '0 3 1 * *',
    $$ SELECT public.drop_old_partitions('audit_logs','audit_logs_',18); SELECT public.drop_old_partitions('rastreamento_historico','rastreamento_historico_',12); $$
  );

  PERFORM cron.schedule(
    'cleanup-security-logs-daily',
    '40 3 * * *',
    $$DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '90 days'; DELETE FROM public.security_events WHERE created_at < now() - interval '90 days'; DELETE FROM public.login_attempts WHERE created_at < now() - interval '90 days'; DELETE FROM public.geo_blocked_attempts WHERE created_at < now() - interval '90 days';$$
  );
END
$agenda$;
