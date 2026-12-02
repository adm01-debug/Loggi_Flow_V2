-- Ficha: docs/pendencias/09-03-performance-metrics.md
--
-- PROBLEMA MEDIDO: `public.performance_metrics` e `public.sla_alerts` têm **0 linhas**
-- (`origin/contexto:docs/contexto/supabase/stats.md:147,149`). A função que alimentava a
-- primeira (`update_performance_metrics`) foi removida na PR #529 justamente por não ter
-- chamador. Resultado: três telas leem as tabelas e mostram vazio —
-- `useSLAMetrics.tsx`, `useDashboardMetrics.tsx` e `Relatorios.tsx`.
--
-- O QUE ENTRA: o produtor que falta, por semana e por transportadora, calculado de
-- `entregas` (dado que existe). Sem trigger: é agregação de período, não reação a linha.
--
--   * janela: semana ISO fechada (segunda a domingo) que contém `p_referencia`;
--   * universo: entregas com `data_entrega_efetiva` na janela, `transportadora_id`
--     preenchido e `deleted_at IS NULL`;
--   * `on_time_deliveries`: `data_entrega_efetiva <= previsao_entrega`. Entrega **sem**
--     `previsao_entrega` não conta como no prazo nem como atrasada — não há contra o quê
--     comparar, e chamá-la de pontual inflaria o OTIF;
--   * `average_lead_time_hours`: horas entre `data_despacho` e `data_entrega_efetiva`,
--     só onde as duas existem;
--   * `efficiency_score`: o próprio `sla_compliance_rate` (não invento segunda fórmula
--     para a mesma coisa).
--
-- Idempotente: apaga as linhas daquela janela antes de inserir, então rodar duas vezes
-- para a mesma semana não duplica. `performance_metrics` não tem UNIQUE que permita
-- ON CONFLICT (só a PK de `id`), por isso o DELETE + INSERT.
--
-- NÃO agenda o cron: o `cron.schedule` fica comentado no fim, para o dono rodar.
-- Rollback: supabase/rollbacks/20261202150000_rollback_produtor_performance_metrics.sql

CREATE OR REPLACE FUNCTION public.rebuild_performance_metrics(p_referencia date DEFAULT (current_date - 7))
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inicio date := date_trunc('week', p_referencia)::date;
  v_fim    date := (date_trunc('week', p_referencia) + interval '6 days')::date;
  v_linhas integer;
BEGIN
  DELETE FROM public.performance_metrics
   WHERE entity_type = 'carrier'
     AND period_start = v_inicio
     AND period_end = v_fim;

  INSERT INTO public.performance_metrics (
    entity_id, entity_type, period_start, period_end,
    total_freights, on_time_deliveries, late_deliveries,
    sla_compliance_rate, average_lead_time_hours, efficiency_score
  )
  SELECT
    e.transportadora_id,
    'carrier',
    v_inicio,
    v_fim,
    COUNT(*)::int,
    COUNT(*) FILTER (
      WHERE e.previsao_entrega IS NOT NULL AND e.data_entrega_efetiva <= e.previsao_entrega
    )::int,
    COUNT(*) FILTER (
      WHERE e.previsao_entrega IS NOT NULL AND e.data_entrega_efetiva > e.previsao_entrega
    )::int,
    -- Taxa sobre as entregas COM previsão: é o universo em que "no prazo" existe.
    CASE
      WHEN COUNT(*) FILTER (WHERE e.previsao_entrega IS NOT NULL) > 0
      THEN ROUND(
        COUNT(*) FILTER (
          WHERE e.previsao_entrega IS NOT NULL AND e.data_entrega_efetiva <= e.previsao_entrega
        )::numeric
        / COUNT(*) FILTER (WHERE e.previsao_entrega IS NOT NULL)::numeric * 100, 2)
      ELSE NULL
    END,
    ROUND(
      AVG(
        EXTRACT(EPOCH FROM (e.data_entrega_efetiva - e.data_despacho)) / 3600.0
      ) FILTER (WHERE e.data_despacho IS NOT NULL)::numeric, 2),
    CASE
      WHEN COUNT(*) FILTER (WHERE e.previsao_entrega IS NOT NULL) > 0
      THEN ROUND(
        COUNT(*) FILTER (
          WHERE e.previsao_entrega IS NOT NULL AND e.data_entrega_efetiva <= e.previsao_entrega
        )::numeric
        / COUNT(*) FILTER (WHERE e.previsao_entrega IS NOT NULL)::numeric * 100, 2)
      ELSE NULL
    END
  FROM public.entregas e
  WHERE e.transportadora_id IS NOT NULL
    AND e.deleted_at IS NULL
    AND e.data_entrega_efetiva IS NOT NULL
    AND e.data_entrega_efetiva::date BETWEEN v_inicio AND v_fim
  GROUP BY e.transportadora_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;

  RETURN jsonb_build_object(
    'period_start', v_inicio,
    'period_end', v_fim,
    'carriers', v_linhas
  );
END;
$function$;

COMMENT ON FUNCTION public.rebuild_performance_metrics(date) IS
  'Recalcula performance_metrics (entity_type=carrier) para a semana ISO que contem p_referencia, a partir de entregas. Idempotente (DELETE + INSERT da janela). performance_metrics estava com 0 linhas desde a remocao de update_performance_metrics na PR #529 (ficha 09-03).';

REVOKE ALL ON FUNCTION public.rebuild_performance_metrics(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_performance_metrics(date) TO service_role;

-- AGENDAMENTO (escrita em produção à parte, para o dono rodar quando aprovar):
--
--   SELECT cron.schedule(
--     'performance-metrics-weekly',
--     '41 5 * * 1',                      -- segunda, 05:41: janela fechada do domingo anterior
--     $$SELECT public.rebuild_performance_metrics();$$
--   );
--
-- Carga inicial das últimas 8 semanas (rodar uma vez, à mão):
--   SELECT public.rebuild_performance_metrics((current_date - (7 * g))::date)
--     FROM generate_series(1, 8) AS g;
--
-- Para desfazer: SELECT cron.unschedule('performance-metrics-weekly');
