CREATE OR REPLACE FUNCTION public.get_public_tracking_events(p_code text)
 RETURNS TABLE(ocorrido_em timestamp with time zone, fase text, descricao text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH entrega_alvo AS (
    SELECT e.id
    FROM public.entregas e
    WHERE (e.codigo_rastreamento = p_code OR e.nf_remessa = p_code OR e.numero_entrega = p_code)
      AND e.deleted_at IS NULL
    ORDER BY e.updated_at DESC NULLS LAST, e.created_at DESC
    LIMIT 1
  ),
  envio_vigente AS (
    -- Mesma regra da tabela: o vigente e o nao cancelado mais recente.
    SELECT env.id
    FROM public.envios_transportadora env
    JOIN entrega_alvo ea ON env.entrega_id = ea.id
    WHERE env.deleted_at IS NULL
      AND env.cancelado_em IS NULL
    ORDER BY env.created_at DESC
    LIMIT 1
  )
  SELECT ev.ocorrido_em, ev.fase, ev.descricao
  FROM public.eventos_rastreio ev
  JOIN envio_vigente v ON ev.envio_id = v.id
  ORDER BY ev.ocorrido_em ASC
  LIMIT 200;
END;
$function$
