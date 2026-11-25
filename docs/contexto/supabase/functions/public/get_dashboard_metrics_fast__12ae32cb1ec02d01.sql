CREATE OR REPLACE FUNCTION public.get_dashboard_metrics_fast()
 RETURNS internal.mv_dashboard_metrics
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'internal', 'public'
AS $function$ SELECT * FROM internal.mv_dashboard_metrics LIMIT 1; $function$
