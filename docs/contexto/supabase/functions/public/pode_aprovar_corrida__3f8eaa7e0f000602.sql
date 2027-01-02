CREATE OR REPLACE FUNCTION public.pode_aprovar_corrida(p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p_user_id is not null
     and (
       exists (
         select 1 from public.user_roles r
          where r.user_id = p_user_id and r.role = 'admin'
       )
       or exists (
         select 1 from public.profiles p
          where p.id = p_user_id and p.cargo in ('admin', 'gestor')
       )
     );
$function$
