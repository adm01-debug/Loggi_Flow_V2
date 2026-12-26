CREATE OR REPLACE FUNCTION public.get_clientes_contagem_entregas()
 RETURNS TABLE(cliente_id uuid, total_entregas bigint, entregas_pendentes bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    e.cliente_id,
    COUNT(*) AS total_entregas,
    COUNT(*) FILTER (
      WHERE e.status IS NULL OR e.status NOT IN ('entregue', 'finalizado')
    ) AS entregas_pendentes
  FROM public.entregas e
  WHERE e.deleted_at IS NULL
    AND e.cliente_id IS NOT NULL
  GROUP BY e.cliente_id;
$function$
