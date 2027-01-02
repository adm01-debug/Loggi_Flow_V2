CREATE OR REPLACE FUNCTION public.eu_tenho_alcada_financeira()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.tem_alcada_financeira(auth.uid())
$function$
