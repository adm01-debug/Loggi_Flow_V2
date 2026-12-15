CREATE OR REPLACE FUNCTION public.proximo_numero_entrega()
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT 'ENT-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('public.entrega_seq')::TEXT, 4, '0');
$function$
