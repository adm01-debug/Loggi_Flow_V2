CREATE OR REPLACE FUNCTION public.pode_operar_ocorrencia(p_user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_user_id IS NOT NULL
     AND (public.has_role(p_user_id, 'admin'::public.app_role)
       OR public.has_role(p_user_id, 'user'::public.app_role));
$function$
