-- Ficha: docs/pendencias/10-04-alerta-rollback.md (achado durante a aplicacao)
--
-- PROBLEMA MEDIDO: as duas funcoes de alerta de banco escrevem em
-- `public.nexus_tactical_logs (module, level, message)`. Essa tabela NAO tem as
-- colunas `module` nem `level` — o schema real e
-- `(id, vehicle_id, event_time, message, type, metadata, created_at,
--   target_vehicle, protocol_executed, alert_metadata)`, e `type` e NOT NULL.
-- Conferido em producao em 2026-12-03 por information_schema.columns.
--
--   1. `check_and_alert_health_regression()` (cron 57, horario): o INSERT quebra
--      com `column "module" does not exist`. Hoje o defeito esta LATENTE porque
--      `detect_health_score_regression(10)` devolve regression_detected = false
--      (score 100/100 estavel), mas no primeiro dia em que houver queda o alerta
--      nao sai — o cron falha em vez de avisar.
--   2. `check_and_alert_rollback_wal()` (cron 108, de hora em hora): mesma
--      coluna. Hoje nunca alertou porque rollback (30,8/h) e WAL (1,15x) estao
--      dentro do limite; no primeiro alerta real, quebra.
--
-- CONSEQUENCIA PRATICA: o canal de aviso de banco (rollback, WAL, regressao de
-- saude) estava inteiro inoperante. As funcoes devolvem 'alerted: false' porque
-- a condicao nao ocorreu, nao porque o caminho de escrita funciona.
--
-- SOLUCAO: usar as colunas reais. `type` carrega o papel que `level` teria
-- ('crit' / 'warn') e o modulo vai em `metadata->>'module'`, que e jsonb livre.
-- O anti-spam passa a filtrar por `metadata->>'module'`.
--
-- Rollback: supabase/rollbacks/20261203170000_rollback_alerta_db_colunas_reais.sql
-- (restaura a definicao anterior das duas funcoes, quebrada — o rollback existe
--  para voltar ao byte exato, nao porque a versao anterior funcione).

-- SECURITY DEFINER justificado: roda por cron (pg_cron, papel postgres) e agrega
-- health_scores de todos os usuarios; nao pode depender de RLS do chamador.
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

  -- Evita duplicar alerta na mesma hora (modulo identificado em metadata).
  IF EXISTS (
    SELECT 1 FROM public.nexus_tactical_logs
     WHERE metadata->>'module' = 'HEALTH_SCORE'
       AND created_at > now() - interval '1 hour'
       AND message LIKE 'Regressao de saude detectada%'
  ) THEN
    RETURN jsonb_build_object('alerted', false, 'reason', 'already_alerted_recently');
  END IF;

  v_msg := format(
    'Regressao de saude detectada: score caiu %s pontos em ~24h (%s -> %s)',
    ROUND(ABS(r.delta), 1), r.previous_score, r.current_score
  );

  -- `type` e a coluna de severidade real da tabela ('crit'); `module` vai em metadata.
  INSERT INTO public.nexus_tactical_logs (type, message, metadata)
  VALUES (
    'crit',
    v_msg,
    jsonb_build_object(
      'module', 'HEALTH_SCORE',
      'delta', r.delta,
      'current_score', r.current_score,
      'previous_score', r.previous_score
    )
  );

  -- Notifica admins in-app
  INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
  SELECT DISTINCT ur.user_id,
    'Regressao de Saude do Banco',
    v_msg,
    'error',
    '/admin/db-health',
    jsonb_build_object(
      'event', 'health_score_regression',
      'delta', r.delta,
      'current_score', r.current_score,
      'previous_score', r.previous_score
    )
  FROM public.user_roles ur WHERE ur.role = 'admin'::app_role;

  RETURN jsonb_build_object(
    'alerted', true,
    'delta', r.delta,
    'current', r.current_score,
    'previous', r.previous_score
  );
END;
$function$;

-- SECURITY DEFINER justificado: roda por cron e le pg_stat_database / funcoes
-- de observabilidade; sem privilegio de leitura ampla nao enxerga o cluster.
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

  -- 1) Rollbacks por hora acima de 100 (item 5 do Sprint B da auditoria).
  IF v_tx.rollbacks_per_hour IS NOT NULL AND v_tx.rollbacks_per_hour > 100 THEN
    v_msg := format(
      'Rollbacks acima do limite: %s/h (limite 100/h; %s rollbacks em %s h). Severidade da RPC: %s',
      ROUND(v_tx.rollbacks_per_hour, 1), v_tx.total_rollbacks,
      ROUND(COALESCE(v_tx.hours_since_reset, 0), 1), COALESCE(v_tx.severity, 'n/d')
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE metadata->>'module' = 'DB_ROLLBACK'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (type, message, metadata)
      VALUES ('crit', v_msg, jsonb_build_object('module', 'DB_ROLLBACK'));

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'Rollbacks acima do limite',
             v_msg,
             'error',
             '/admin/db-health',
             jsonb_build_object(
               'event', 'db_rollback_rate',
               'rollbacks_per_hour', v_tx.rollbacks_per_hour,
               'threshold', 100
             )
        FROM public.user_roles ur
       WHERE ur.role = 'admin'::app_role;

      v_alertas := array_append(v_alertas, 'rollback');
    END IF;
  END IF;

  -- 2) WAL/DB: reaproveita o `severity` que a propria get_wal_health() calcula.
  IF COALESCE(v_wal.severity, 'ok') IN ('warning', 'critical') THEN
    v_msg := format(
      'WAL desproporcional ao banco: razao %sx (severidade %s). %s',
      ROUND(COALESCE(v_wal.wal_to_db_ratio, 0), 2),
      v_wal.severity,
      COALESCE(v_wal.recommendation, '')
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE metadata->>'module' = 'DB_WAL'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (type, message, metadata)
      VALUES (
        CASE WHEN v_wal.severity = 'critical' THEN 'crit' ELSE 'warn' END,
        v_msg,
        jsonb_build_object('module', 'DB_WAL', 'severity', v_wal.severity)
      );

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'WAL desproporcional ao banco',
             v_msg,
             CASE WHEN v_wal.severity = 'critical' THEN 'error' ELSE 'warning' END,
             '/admin/db-health',
             jsonb_build_object(
               'event', 'db_wal_ratio',
               'wal_to_db_ratio', v_wal.wal_to_db_ratio,
               'severity', v_wal.severity
             )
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

COMMENT ON FUNCTION public.check_and_alert_health_regression() IS
  'Alerta de regressao do health score em nexus_tactical_logs (type=crit, metadata.module=HEALTH_SCORE) + notifications para admin. Anti-spam de 1h. Corrigido em 2026-12-03: usava as colunas inexistentes module/level.';

COMMENT ON FUNCTION public.check_and_alert_rollback_wal() IS
  'Alerta de rollbacks (>100/h) e de WAL/DB (severity da get_wal_health) em nexus_tactical_logs + notifications para admin. Anti-spam de 1h por modulo (metadata.module). Ficha 10-04; corrigido em 2026-12-03: usava as colunas inexistentes module/level.';

REVOKE ALL ON FUNCTION public.check_and_alert_health_regression() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_alert_health_regression() TO service_role;
REVOKE ALL ON FUNCTION public.check_and_alert_rollback_wal() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_alert_rollback_wal() TO service_role;