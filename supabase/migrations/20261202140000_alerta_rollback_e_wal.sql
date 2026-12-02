-- Ficha: docs/pendencias/10-04-alerta-rollback.md
-- Origem da recomendação: docs/AUDITORIA_BACKEND_SENIOR_2026.md:140 e :200-201 (Sprint B, itens 5-6).
--
-- PROBLEMA MEDIDO: `get_transaction_health()` e `get_wal_health()` existem, são
-- só-leitura e **só rodam quando um admin abre a tela** `/admin/db-health`.
-- Nenhum cron olha rollback nem WAL: o único alerta de banco é o cron 57
-- (`check_and_alert_health_regression`), cujo corpo não cita rollback nem wal.
-- Resultado: 1.556 rollbacks desde o boot passaram sem ninguém ser avisado.
--
-- O QUE ENTRA: uma função de alerta no mesmo molde da que já funciona
-- (`check_and_alert_health_regression`): lê as duas RPCs, compara com limite,
-- grava em `nexus_tactical_logs` e notifica os admins em `notifications`.
-- Limites, iguais aos já usados no sistema:
--   * rollbacks: > 100/h (número da própria auditoria, item 5 do Sprint B);
--   * WAL/DB: usa o `severity` que a `get_wal_health()` já calcula
--     ('critical' acima de 10x, 'warning' acima de 5x) — não invento outro número.
-- Anti-spam: não repete alerta do mesmo tipo dentro de 1 hora, como a função modelo.
--
-- NÃO agenda o cron: criar job de pg_cron é escrita em produção à parte e fica
-- explícita abaixo, comentada, para o dono rodar quando aprovar o alerta.
--
-- Rollback: supabase/rollbacks/20261202140000_rollback_alerta_rollback_e_wal.sql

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

COMMENT ON FUNCTION public.check_and_alert_rollback_wal() IS
  'Alerta de rollbacks (>100/h) e de WAL/DB (severity da get_wal_health) em nexus_tactical_logs + notifications para admin. Anti-spam de 1h por tipo. Ficha 10-04; molde: check_and_alert_health_regression.';

-- Só o cron (postgres/service_role) chama. Nunca o cliente.
REVOKE ALL ON FUNCTION public.check_and_alert_rollback_wal() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_alert_rollback_wal() TO service_role;

-- AGENDAMENTO (escrita em produção à parte, para o dono rodar quando aprovar):
--
--   SELECT cron.schedule(
--     'db-rollback-wal-alert-hourly',
--     '23 * * * *',                       -- minuto 23: fora do minuto 0, onde a fila do pg_cron se acumula
--     $$SELECT public.check_and_alert_rollback_wal();$$
--   );
--
-- Para desfazer: SELECT cron.unschedule('db-rollback-wal-alert-hourly');
