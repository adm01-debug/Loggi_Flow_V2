CREATE OR REPLACE FUNCTION public.refresh_dashboard_views()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'internal', 'public'
AS $function$
DECLARE
  v_start timestamptz := clock_timestamp();
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY internal.mv_dashboard_metrics;
  REFRESH MATERIALIZED VIEW CONCURRENTLY internal.mv_carrier_performance;
  RETURN jsonb_build_object(
    'status','ok',
    'refreshed_at', now(),
    'duration_ms', EXTRACT(MILLISECOND FROM (clock_timestamp() - v_start))
  );
END;
$function$
