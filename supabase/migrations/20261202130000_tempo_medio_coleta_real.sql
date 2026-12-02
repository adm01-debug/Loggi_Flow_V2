-- Ficha: docs/pendencias/09-09-carrier-performance.md
--
-- PROBLEMA MEDIDO: `public.get_carrier_performance_stats()` declara a coluna
-- `tempo_medio_coleta_horas numeric` na assinatura e o corpo devolve
-- `NULL::numeric` fixo — nenhum cálculo. Os dois consumidores
-- (`src/pages/Transportadoras.tsx` e `supabase/functions/ai-logistics-assistant`)
-- recebem a coluna sempre vazia.
--
-- DECISÃO: calcular de verdade, em vez de remover a coluna. O dado existe:
-- `coletas.data_prevista_coleta` e `coletas.data_efetiva_coleta` (ambos
-- timestamptz, nullable) com `coletas.transportadora_id`. A métrica é o atraso
-- médio da coleta, em horas: quanto tempo depois do previsto a coleta aconteceu,
-- por transportadora. Valor negativo = coletou antes do previsto.
--
-- Só entram coletas com as duas datas preenchidas; transportadora sem nenhuma
-- coleta medível continua com NULL (e não 0, que mentiria "pontual").
--
-- O resto da função não muda: mesma assinatura, mesmas 5 colunas anteriores.
-- Rollback: supabase/rollbacks/20261202130000_rollback_tempo_medio_coleta_real.sql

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
$function$;

COMMENT ON FUNCTION public.get_carrier_performance_stats() IS
  'OTIF por transportadora (entregas) + atraso medio de coleta em horas (coletas: data_efetiva_coleta - data_prevista_coleta). tempo_medio_coleta_horas era NULL fixo ate 2026-12-02 (ficha 09-09); NULL agora significa "sem coleta medivel", nao zero.';
