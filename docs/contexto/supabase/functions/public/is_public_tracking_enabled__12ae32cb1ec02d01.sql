CREATE OR REPLACE FUNCTION public.is_public_tracking_enabled()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT f.is_enabled FROM public.feature_flags f WHERE f.key = 'public_tracking_enabled' LIMIT 1),
    false
  );
$function$
