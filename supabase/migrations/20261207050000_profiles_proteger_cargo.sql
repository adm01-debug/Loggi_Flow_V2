-- Auditoria de RLS (2026-12-07, banco vivo): qualquer usuario logado podia editar o
-- proprio profiles.cargo e profiles.organization_id (policy "Users can update their own
-- profile" sem WITH CHECK e sem restricao de coluna). Tres policies de public usam
-- profiles.cargo = 'admin' como criterio de acesso, entao a escalada era trivial.
-- O front so grava full_name e avatar_url (src/pages/Profile.tsx:78 e :128); a
-- autorizacao real e user_roles + has_role (ADR 0014).

-- 1) Colunas editaveis pelo proprio usuario: so nome e avatar.
--    Escritas de servico (service_role, funcoes SECURITY DEFINER) nao sao afetadas.
REVOKE UPDATE, INSERT, DELETE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2) Policies ancoradas em cargo passam a usar has_role (padrao do projeto).
DROP POLICY IF EXISTS "Admins can manage system logs" ON public.system_integrity_logs;
CREATE POLICY "Admins can manage system logs" ON public.system_integrity_logs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Redundante: "Admins read webhook processing" (has_role) ja cobre o SELECT.
DROP POLICY IF EXISTS "Admins can view webhook logs" ON public.webhook_events_processed;

-- 3) has_permission e get_user_permissions aceitavam qualquer _user_id: um usuario
--    logado enumerava as permissoes dos outros. Agora so o proprio ou admin.
-- SECURITY DEFINER justificado: precisa ler user_roles/role_permissions/permissions, que o chamador comum nao le; a checagem auth.uid()/admin abaixo impede enumerar terceiros.
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_code text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT (_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role))
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.role_permissions rp ON rp.role = ur.role
      JOIN public.permissions p ON p.id = rp.permission_id
      WHERE ur.user_id = _user_id
        AND p.code = _permission_code
    )
$$;

-- SECURITY DEFINER justificado: mesma leitura privilegiada de has_permission, com a mesma checagem de proprio-usuario-ou-admin.
CREATE OR REPLACE FUNCTION public.get_user_permissions(_user_id uuid)
RETURNS TABLE(permission_code text, permission_name text, module text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT p.code, p.name, p.module
  FROM public.user_roles ur
  JOIN public.role_permissions rp ON rp.role = ur.role
  JOIN public.permissions p ON p.id = rp.permission_id
  WHERE ur.user_id = _user_id
    AND (_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role))
  ORDER BY p.module, p.code
$$;
