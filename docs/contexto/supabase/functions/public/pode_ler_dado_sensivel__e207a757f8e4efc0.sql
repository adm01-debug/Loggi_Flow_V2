CREATE OR REPLACE FUNCTION public.pode_ler_dado_sensivel(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
      from public.user_roles r
     where r.user_id = _user_id
       and r.role::text in ('admin', 'dev')
  ) or exists (
    select 1
      from public.profiles p
     where p.id = _user_id
       and lower(coalesce(p.cargo, '')) in (
         'administrador', 'comercial', 'financeiro', 'compras',
         'logistica', 'operador', 'suporte'
       )
  );
$function$
