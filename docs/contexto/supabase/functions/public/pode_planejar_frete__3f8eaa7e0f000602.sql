CREATE OR REPLACE FUNCTION public.pode_planejar_frete(p_user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p_user_id is not null
     and (public.has_role(p_user_id, 'admin'::public.app_role)
       or public.has_role(p_user_id, 'user'::public.app_role));
$function$
