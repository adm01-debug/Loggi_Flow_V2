CREATE OR REPLACE FUNCTION public.tem_alcada_financeira(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select _user_id is not null
     and public.has_role(_user_id, 'admin'::public.app_role)
$function$
