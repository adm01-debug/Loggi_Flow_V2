CREATE OR REPLACE FUNCTION public.admin_listar_segundo_fator()
 RETURNS TABLE(user_id uuid, nome text, email text, admin boolean, tem_2fa boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Apenas administradores' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT u.id,
         p.full_name::text,
         u.email::text,
         public.has_role(u.id, 'admin'::public.app_role),
         EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = u.id AND f.status = 'verified')
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
   WHERE u.deleted_at IS NULL
   ORDER BY 4 DESC, 2 NULLS LAST, 3;
END;
$function$
