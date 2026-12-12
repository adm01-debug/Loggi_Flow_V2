CREATE OR REPLACE FUNCTION public.contract_health_summary(p_dias integer DEFAULT 90)
 RETURNS TABLE(integracao text, total bigint, invalidos bigint, sonda_legado bigint, latencia_media_ms numeric, ultimo_em timestamp with time zone, ultimo_erro text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'access denied: admin role required';
  END IF;

  RETURN QUERY
  SELECT
    l.entity_name::text,
    count(*)::bigint,
    count(*) FILTER (WHERE NOT l.is_valid)::bigint,
    count(*) FILTER (
      WHERE jsonb_typeof(l.payload) = 'object' AND l.payload ? 'invalid'
    )::bigint,
    round(avg(l.latency_ms)::numeric, 1),
    max(l.created_at),
    (
      array_agg(l.errors::text ORDER BY l.created_at DESC)
      FILTER (WHERE NOT l.is_valid AND l.errors IS NOT NULL)
    )[1]::text
  FROM public.contract_test_logs l
  WHERE l.created_at >= now() - make_interval(days => greatest(p_dias, 1))
  GROUP BY l.entity_name
  ORDER BY count(*) FILTER (WHERE NOT l.is_valid) DESC, l.entity_name;
END;
$function$
