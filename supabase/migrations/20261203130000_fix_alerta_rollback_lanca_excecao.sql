-- Ficha: docs/pendencias/10-04-alerta-rollback.md
-- Correcao do defeito encontrado no teste de fumaca da migration 20261202140000.
--
-- DEFEITO MEDIDO (producao, 2026-12-03):
--   select public.check_and_alert_rollback_wal();
--   ERROR 42501: forbidden
--   CONTEXT: PL/pgSQL function get_transaction_health() line 9 at RAISE
--
-- CAUSA: `get_transaction_health()` e `get_wal_health()` sao SECURITY DEFINER com
-- guarda `has_role(auth.uid(),'admin')`. Rodando por pg_cron (superusuario `postgres`,
-- sem JWT) `auth.uid()` e NULL, a guarda nega e a funcao de alerta estoura ANTES de
-- avaliar qualquer limite. Os dois crons horarios falhariam em silencio para sempre.
-- (Trocar de role dentro de SECURITY DEFINER tambem nao serve: o Postgres recusa
-- `SET ROLE` com 42501 `cannot set parameter "role" within security-definer function`.)
--
-- CORRECAO: a funcao de alerta mede os mesmos numeros direto das views de catalogo,
-- exatamente como as RPCs de tela fazem, e mantem a mesma regra de severidade
-- (>10x critico, >5x atencao, >100 rollbacks/h). As RPCs de tela nao mudam: a guarda
-- de admin continua la, no caminho do cliente.
--
-- SEGUNDO DEFEITO DA MESMA MIGRATION: ela grava em nexus_tactical_logs (module, level,
-- message), mas essa tabela nao tem colunas `module` nem `level` — o schema real e
-- (type, message, event_time, metadata) com type em info/warn/crit, e o "modulo" mora
-- dentro de metadata (assim ja gravam os outros produtores, ex.: SLOW_QUERY).
-- Terceiro: `notifications.type` e o enum `notification_type`, nao text — os literais
-- 'error'/'warning' precisam de cast explicito (a funcao modelo antiga ja gravava assim).
-- Quarto (herdado da get_transaction_health()): neste projeto `stats_reset` das views
-- de stat e NULL, entao `now() - stats_reset` vira NULL e `GREATEST(NULL, 0.01)` devolve
-- 0.01 h — dividir por 6 segundos inflou a taxa para 7.614.900 rollbacks/h (medido).
-- Quando nao ha stats_reset, o denominador passa a ser a idade desta sessao.
--
-- Rollback: supabase/rollbacks/20261203130000_rollback_fix_alerta_rollback_lanca_excecao.sql

CREATE OR REPLACE FUNCTION public.check_and_alert_rollback_wal()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_rollbacks bigint;
  v_hours numeric;
  v_rate numeric;
  v_tx_sev text;
  v_db bigint;
  v_wal bigint;
  v_ratio numeric;
  v_wal_sev text;
  v_alertas text[] := ARRAY[]::text[];
  v_msg text;
BEGIN
  -- 1) Rollbacks por hora (mesma conta da get_transaction_health()).
  SELECT COALESCE(sum(d.xact_rollback), 0),
         GREATEST(
           EXTRACT(EPOCH FROM (now() - COALESCE(min(d.stats_reset), pg_postmaster_start_time()))) / 3600.0,
           0.01)
    INTO v_rollbacks, v_hours
    FROM pg_stat_database d
   WHERE d.datname = current_database();

  v_rate  := ROUND(v_rollbacks::numeric / v_hours, 2);
  v_tx_sev := CASE WHEN v_rate > 100 THEN 'critical' ELSE 'ok' END;

  IF v_rate > 100 THEN
    v_msg := format(
      'Rollbacks acima do limite: %s/h (limite 100/h; %s rollbacks em %s h)',
      v_rate, v_rollbacks, ROUND(v_hours, 1)
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE metadata->>'module' = 'DB_ROLLBACK'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (type, message, event_time, metadata)
      VALUES ('crit', v_msg, now(), jsonb_build_object('module', 'DB_ROLLBACK', 'rollbacks_per_hour', v_rate));

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'Rollbacks acima do limite',
             v_msg,
             'error'::notification_type,
             '/admin/db-health',
             jsonb_build_object(
               'event', 'db_rollback_rate',
               'rollbacks_per_hour', v_rate,
               'threshold', 100
             )
        FROM public.user_roles ur
       WHERE ur.role = 'admin'::app_role;

      v_alertas := array_append(v_alertas, 'rollback');
    END IF;
  END IF;

  -- 2) WAL/DB (mesma conta e mesmos limites da get_wal_health()).
  v_db := pg_database_size(current_database());
  BEGIN
    SELECT COALESCE(sum(w.size), 0)::bigint INTO v_wal FROM pg_ls_waldir() w;
  EXCEPTION WHEN OTHERS THEN
    v_wal := NULL;
  END;

  IF v_wal IS NOT NULL AND v_db > 0 THEN
    v_ratio := round(v_wal::numeric / v_db, 2);
    v_wal_sev := CASE WHEN v_ratio > 10 THEN 'critical'
                      WHEN v_ratio > 5  THEN 'warning'
                      ELSE 'ok' END;
  ELSE
    v_wal_sev := 'unknown';
  END IF;

  IF v_wal_sev IN ('warning', 'critical') THEN
    v_msg := format(
      'WAL desproporcional ao banco: razao %sx (severidade %s). Verificar replicacao, slots inativos e wal_keep_size.',
      v_ratio, v_wal_sev
    );

    IF NOT EXISTS (
      SELECT 1 FROM public.nexus_tactical_logs
       WHERE metadata->>'module' = 'DB_WAL'
         AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.nexus_tactical_logs (type, message, event_time, metadata)
      VALUES (CASE WHEN v_wal_sev = 'critical' THEN 'crit' ELSE 'warn' END, v_msg, now(),
              jsonb_build_object('module', 'DB_WAL', 'wal_to_db_ratio', v_ratio, 'severity', v_wal_sev));

      INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
      SELECT DISTINCT ur.user_id,
             'WAL desproporcional ao banco',
             v_msg,
             (CASE WHEN v_wal_sev = 'critical' THEN 'error' ELSE 'warning' END)::notification_type,
             '/admin/db-health',
             jsonb_build_object(
               'event', 'db_wal_ratio',
               'wal_to_db_ratio', v_ratio,
               'severity', v_wal_sev
             )
        FROM public.user_roles ur
       WHERE ur.role = 'admin'::app_role;

      v_alertas := array_append(v_alertas, 'wal');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'alerted', array_length(v_alertas, 1) IS NOT NULL,
    'alertas', to_jsonb(v_alertas),
    'rollbacks_per_hour', v_rate,
    'rollback_severity', v_tx_sev,
    'wal_to_db_ratio', v_ratio,
    'wal_severity', v_wal_sev
  );
END;
$function$;

COMMENT ON FUNCTION public.check_and_alert_rollback_wal() IS
  'Alerta de rollbacks (>100/h) e de WAL/DB (>10x critico, >5x atencao) em nexus_tactical_logs + notifications para admin. Mede direto do catalogo para rodar sob pg_cron (sem JWT). Anti-spam de 1h por tipo. Ficha 10-04; molde: check_and_alert_health_regression.';

REVOKE ALL ON FUNCTION public.check_and_alert_rollback_wal() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_alert_rollback_wal() TO service_role;