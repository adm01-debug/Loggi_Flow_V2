CREATE OR REPLACE FUNCTION public.get_carrier_performance_stats()
 RETURNS TABLE(transportadora_id uuid, nome_fantasia text, total_entregas bigint, entregas_no_prazo bigint, otif_percent numeric, tempo_medio_coleta_horas numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH stats AS (
    SELECT
      e.transportadora_id,
      t.nome_fantasia,
      COUNT(e.id) AS total,
      COUNT(e.id) FILTER (WHERE e.data_entrega_efetiva <= e.previsao_entrega) AS no_prazo
    FROM entregas e
    JOIN transportadoras t ON e.transportadora_id = t.id
    WHERE e.status = 'entregue'
    GROUP BY e.transportadora_id, t.nome_fantasia
  ),
  coleta_stats AS (
    -- Atraso médio da coleta em horas, por transportadora. Só coleta com as duas
    -- datas; `deleted_at IS NULL` porque a exclusão aqui é lógica.
    SELECT
      c.transportadora_id,
      ROUND(
        AVG(EXTRACT(EPOCH FROM (c.data_efetiva_coleta - c.data_prevista_coleta)) / 3600.0)::numeric,
        2
      ) AS tempo_medio_horas
    FROM coletas c
    WHERE c.transportadora_id IS NOT NULL
      AND c.data_efetiva_coleta IS NOT NULL
      AND c.data_prevista_coleta IS NOT NULL
      AND c.deleted_at IS NULL
    GROUP BY c.transportadora_id
  )
  SELECT
    s.transportadora_id,
    s.nome_fantasia,
    s.total,
    s.no_prazo,
    CASE WHEN s.total > 0 THEN (s.no_prazo::numeric / s.total::numeric * 100) ELSE 0 END,
    -- NULL quando a transportadora não tem nenhuma coleta medível: 0 diria
    -- "coletou exatamente na hora", que é afirmação diferente de "não sei".
    cs.tempo_medio_horas
  FROM stats s
  LEFT JOIN coleta_stats cs ON cs.transportadora_id = s.transportadora_id;
END;
$function$
