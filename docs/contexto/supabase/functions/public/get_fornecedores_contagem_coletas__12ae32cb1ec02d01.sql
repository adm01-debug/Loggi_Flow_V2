CREATE OR REPLACE FUNCTION public.get_fornecedores_contagem_coletas()
 RETURNS TABLE(fornecedor_id uuid, total_coletas bigint, coletas_pendentes bigint, ultima_coleta timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    c.fornecedor_id,
    COUNT(*) AS total_coletas,
    COUNT(*) FILTER (
      WHERE c.status::text IN ('aguardando_liberacao', 'solicitada', 'em_transito')
    ) AS coletas_pendentes,
    MAX(c.created_at) AS ultima_coleta
  FROM public.coletas c
  WHERE c.deleted_at IS NULL
    AND c.fornecedor_id IS NOT NULL
  GROUP BY c.fornecedor_id;
$function$
