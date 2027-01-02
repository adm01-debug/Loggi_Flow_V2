CREATE OR REPLACE FUNCTION public.loggi_fator_cubagem_rodoviario()
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT 300::numeric;
$function$
