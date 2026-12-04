-- Rollback de 20261203170000_alerta_db_colunas_reais.sql
-- Restaura a definicao ANTERIOR das duas funcoes, byte a byte.
-- ATENCAO: a versao anterior escreve em nexus_tactical_logs (module, level), colunas
-- que nao existem; o caminho de alerta volta a quebrar. Este arquivo existe para
-- reversibilidade exata, nao porque a versao anterior funcione.

CREATE OR REPLACE FUNCTION public.check_and_alert_health_regression()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r record;
  v_msg text;
BEGIN
  SELECT * INTO r FROM public.detect_health_score_regression(10);
  IF r IS NULL OR NOT r.regression_detected THEN
    RETURN jsonb_build_object('alerted', false);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.nexus_tactical_logs
     WHERE module = 'HEALTH_SCORE'
       AND created_at > now() - interval '1 hour'
       AND message LIKE 'Regressão de saúde detectada%'
  ) THEN
    RETURN jsonb_build_object('alerted', false, 'reason', 'already_alerted_recently');
  END IF;

  v_msg := format(
    'Regressão de saúde detectada: score caiu %s pontos em ~24h (%s → %s)',
    ROUND(ABS(r.delta), 1), r.previous_score, r.current_score
  );

  INSERT INTO public.nexus_tactical_logs (module, level, message)
  VALUES ('HEALTH_SCORE', 'crit', v_msg);

  INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
  SELECT DISTINCT ur.user_id,
    'Regressão de Saúde do Banco ⚠️',
    v_msg,
    'error',
    '/admin/db-health',
    jsonb_build_object(
      'event', 'health_score_regression',
      'delta', r.delta,
      'current_score', r.current_score,
      'previous_score', r.previous_score
    )
  FROM public.user_roles ur WHERE ur.role = 'admin';

  RETURN jsonb_build_object(
    'alerted', true,
    'delta', r.delta,
    'current', r.current_score,
    'previous', r.previous_score
  );
END; $function$;

CREATE OR REPLACE FUNCTION public.check_and_alert_rollback_wal()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tx record;
  v_wal record;
  v_alertas text[] := ARRAY[]::text[];
  v_msg text;
BEGIN
  SELECT * INTO v_tx FROM public.get_transaction_health();
  SELECT * INTO v_wal FROM public.get_wal_health();

  IF v_tx.rollbacks_per_hour IS NOT NULL AND v_tx.rollbacks_per_hour > 100 THEN
    v_msg := format(
      'Rollbacks acima do limite: %s/h (limite 100/h; %s rollbacks em %s h). Severidade da RPC: %s',
      ROUND(v_tx.rollbacks_per_hour, 1), v_tx.total_rollbacks,
      ROUND(COALESCE(v_tx.hours_since_reset, 0), 1), COALESCE(v_tx.severity, 'n/d')
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE module = 'DB_ROLLBACK'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (module, level, message)
      VALUES ('DB_ROLLBACK', 'crit', v_msg);

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'Rollbacks acima do limite ⚠️',
             v_msg,
             'error',
             '/admin/db-health',
             jsonb_build_object('event', 'db_rollback_rate', 'rollbacks_per_hour', v_tx.rollbacks_per_hour, 'threshold', 100)
        FROM public.user_roles ur
       WHERE ur.role = 'admin'::app_role;

      v_alertas := array_append(v_alertas, 'rollback');
    END IF;
  END IF;

  IF COALESCE(v_wal.severity, 'ok') IN ('warning', 'critical') THEN
    v_msg := format(
      'WAL desproporcional ao banco: razao %sx (severidade %s). %s',
      ROUND(COALESCE(v_wal.wal_to_db_ratio, 0), 2),
      v_wal.severity,
      COALESCE(v_wal.recommendation, '')
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE module = 'DB_WAL'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (module, level, message)
      VALUES ('DB_WAL', CASE WHEN v_wal.severity = 'critical' THEN 'crit' ELSE 'warn' END, v_msg);

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'WAL desproporcional ao banco ⚠️',
             v_msg,
             CASE WHEN v_wal.severity = 'critical' THEN 'error' ELSE 'warning' END,
             '/admin/db-health',
             jsonb_build_object('event', 'db_wal_ratio', 'wal_to_db_ratio', v_wal.wal_to_db_ratio, 'severity', v_wal.severity)
        FROM public.user_roles ur
       WHERE ur.role = 'admin'::app_role;

      v_alertas := array_append(v_alertas, 'wal');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'alerted', array_length(v_alertas, 1) IS NOT NULL,
    'alertas', to_jsonb(v_alertas),
    'rollbacks_per_hour', v_tx.rollbacks_per_hour,
    'wal_to_db_ratio', v_wal.wal_to_db_ratio,
    'wal_severity', v_wal.severity
  );
END;
$function$;