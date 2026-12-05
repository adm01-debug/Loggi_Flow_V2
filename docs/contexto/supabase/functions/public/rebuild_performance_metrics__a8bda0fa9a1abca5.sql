CREATE OR REPLACE FUNCTION public.rebuild_performance_metrics(p_referencia date DEFAULT (CURRENT_DATE - 7))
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
$function$
