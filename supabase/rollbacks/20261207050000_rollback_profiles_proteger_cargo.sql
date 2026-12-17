-- Reverte 20261207050000: devolve os privilegios amplos em profiles e as policies/funcoes anteriores.
-- Atenção: reabre a escalada por profiles.cargo.
GRANT UPDATE, INSERT, DELETE ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can manage system logs" ON public.system_integrity_logs;
CREATE POLICY "Admins can manage system logs" ON public.system_integrity_logs
  FOR ALL TO authenticated
  USING (auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor'));

CREATE POLICY "Admins can view webhook logs" ON public.webhook_events_processed
  FOR SELECT TO authenticated
  USING (auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin'));

-- SECURITY DEFINER justificado: restaura a definicao original (leitura privilegiada de user_roles/role_permissions/permissions).
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = _user_id AND p.code = _permission_code
  )
$$;

-- SECURITY DEFINER justificado: restaura a definicao original (mesma leitura privilegiada).
CREATE OR REPLACE FUNCTION public.get_user_permissions(_user_id uuid)
RETURNS TABLE(permission_code text, permission_name text, module text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT DISTINCT p.code, p.name, p.module
  FROM public.user_roles ur
  JOIN public.role_permissions rp ON rp.role = ur.role
  JOIN public.permissions p ON p.id = rp.permission_id
  WHERE ur.user_id = _user_id
  ORDER BY p.module, p.code
$$;
