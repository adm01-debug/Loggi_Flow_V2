CREATE OR REPLACE FUNCTION public.get_carrier_performance_fast()
 RETURNS SETOF internal.mv_carrier_performance
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'internal', 'public'
AS $function$ SELECT * FROM internal.mv_carrier_performance ORDER BY otif_percent DESC; $function$
