-- Ficha: docs/pendencias/09-03-performance-metrics.md
--
-- PROBLEMA MEDIDO: `public.sla_alerts` tem leitores e **nenhum produtor**. As telas
-- `useSLAMetrics.tsx:18` e `useDashboardMetrics.tsx` (bloco `slaAlertsRes`) consultam
-- `sla_alerts` filtrando `resolved_at IS NULL` e a tabela está com 0 linhas desde que foi
-- criada (migration 20260519115243). A migration `20261202150000_produtor_performance_metrics.sql`
-- alimentou `performance_metrics`, mas deixou `sla_alerts` de fora por escrito.
--
-- O QUE ENTRA: o produtor que falta, reagindo ao estado atual das entregas.
--
--   * `near_deadline`  (warning)  — entrega não concluída com `previsao_entrega` nas próximas 24h;
--   * `violated`       (critical) — entrega não concluída com `previsao_entrega` já vencida;
--   * `status_stuck`   (warning)  — entrega não concluída sem `updated_at` há 3 dias
--                                   (7 dias em `aguardando_producao`, que é etapa longa por natureza).
--
-- Idempotente e auto-resolutivo: cada rodada (a) fecha (`resolved_at = now()`) o alerta que
-- deixou de ser verdade — entrega entregue/finalizada, apagada, ou cuja condição mudou
-- (prazo próximo que virou vencido é fechado e o `violated` nasce no mesmo passo); e
-- (b) insere só quando ainda não existe alerta aberto do mesmo tipo para a mesma entrega.
-- Portanto rodar duas vezes seguidas não duplica linha e não reabre alerta fechado à mão.
--
-- Sem trigger: é varredura de estado com janela de tempo, não reação a linha.
-- `sla_alerts` não tem UNIQUE em (freight_id, alert_type) — por isso o guarda é `NOT EXISTS`,
-- e não `ON CONFLICT`.
--
-- NÃO agenda o cron aqui: o agendamento é a migration 20261214025100_cron_sla_alerts.sql.
-- Rollback: supabase/rollbacks/20261214025000_rollback_produtor_sla_alerts.sql

-- SECURITY DEFINER justificado: varre `entregas` inteira e escreve em `sla_alerts`, tabelas com
-- RLS para `authenticated`. Precisa rodar como dono (cron/`service_role`) para enxergar todas as
-- linhas, independentemente de quem chamou; `search_path` fixo e `EXECUTE` só para service_role.
CREATE OR REPLACE FUNCTION public.rebuild_sla_alerts()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_agora      timestamptz := now();
  v_resolvidos integer := 0;
  v_proximos   integer := 0;
  v_vencidos   integer := 0;
  v_parados    integer := 0;
BEGIN
  -- (a) fecha o que deixou de ser verdade
  -- O CASE responde "a condicao deste alerta ainda vale?". Se nao valer, o alerta fecha —
  -- inclusive quando o prazo proximo venceu (vira `violated` no mesmo passo) e quando a
  -- entrega voltou a se movimentar. Alerta de tipo desconhecido (criado a mao) fica fora do
  -- UPDATE: quem criou resolve.
  UPDATE public.sla_alerts a
     SET resolved_at = v_agora
   WHERE a.resolved_at IS NULL
     AND a.alert_type IN ('near_deadline', 'violated', 'status_stuck')
     AND NOT EXISTS (
       SELECT 1
         FROM public.entregas e
        WHERE e.id = a.freight_id
          AND e.deleted_at IS NULL
          AND e.status::text NOT IN ('entregue', 'finalizado')
          AND CASE a.alert_type
                WHEN 'near_deadline' THEN
                  e.previsao_entrega IS NOT NULL
                  AND e.previsao_entrega >= v_agora
                  AND e.previsao_entrega < v_agora + interval '24 hours'
                WHEN 'violated' THEN
                  e.previsao_entrega IS NOT NULL
                  AND e.previsao_entrega < v_agora
                WHEN 'status_stuck' THEN
                  e.updated_at < v_agora - CASE
                    WHEN e.status::text = 'aguardando_producao' THEN interval '7 days'
                    ELSE interval '3 days'
                  END
                ELSE false
              END
     );
  GET DIAGNOSTICS v_resolvidos = ROW_COUNT;

  -- (b) prazo próximo: entra nas próximas 24h
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'near_deadline',
         'warning',
         format('Entrega %s vence em até 24h (previsão %s)',
                e.numero_entrega,
                to_char(e.previsao_entrega, 'DD/MM HH24:MI'))
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.previsao_entrega IS NOT NULL
     AND e.previsao_entrega >= v_agora
     AND e.previsao_entrega < v_agora + interval '24 hours'
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'near_deadline'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_proximos = ROW_COUNT;

  -- (c) prazo vencido
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'violated',
         'critical',
         format('Entrega %s com previsão vencida desde %s',
                e.numero_entrega,
                to_char(e.previsao_entrega, 'DD/MM HH24:MI'))
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.previsao_entrega IS NOT NULL
     AND e.previsao_entrega < v_agora
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'violated'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_vencidos = ROW_COUNT;

  -- (d) sem movimentação
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'status_stuck',
         'warning',
         format('Entrega %s sem movimentação há %s dias (status %s)',
                e.numero_entrega,
                (extract(epoch FROM (v_agora - e.updated_at)) / 86400)::int,
                e.status::text)
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.updated_at < v_agora - CASE
           WHEN e.status::text = 'aguardando_producao' THEN interval '7 days'
           ELSE interval '3 days'
         END
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'status_stuck'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_parados = ROW_COUNT;

  RETURN jsonb_build_object(
    'resolved', v_resolvidos,
    'near_deadline', v_proximos,
    'violated', v_vencidos,
    'status_stuck', v_parados
  );
END;
$function$;

COMMENT ON FUNCTION public.rebuild_sla_alerts() IS
  'Produz e fecha sla_alerts a partir do estado de entregas (near_deadline 24h, violated, status_stuck 3d/7d). Idempotente: fecha o que virou falso e nao duplica alerta aberto do mesmo tipo (ficha 09-03).';

REVOKE ALL ON FUNCTION public.rebuild_sla_alerts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_sla_alerts() TO service_role;