CREATE OR REPLACE FUNCTION public.proximo_numero_coleta()
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT 'COL-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('public.coleta_seq')::TEXT, 4, '0');
$function$
