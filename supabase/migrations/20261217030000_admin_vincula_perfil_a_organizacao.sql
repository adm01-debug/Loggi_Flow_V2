-- Administrador passa a poder vincular um perfil a uma organizacao.
--
-- Medido em 2026-12-17 (docs/contexto/supabase/policies.md:226-228): `profiles`
-- tem SELECT para admin ("Admins can view all profiles") e UPDATE **so** para o
-- dono da linha ("Users can update their own profile", auth.uid() = id). Nao ha
-- nenhuma policy de UPDATE para administrador.
--
-- Consequencia na operacao: a policy de INSERT de `fretes_internos` exige
-- `organization_id = get_current_organization_id()`
-- (docs/contexto/supabase/policies.md:167). O usuario cujo
-- `profiles.organization_id` esta vazio recebe erro de permissao ao lancar
-- frete interno, e nem ele nem o administrador conseguem corrigir pela
-- aplicacao: o proprio usuario pode gravar o campo, mas nao sabe qual e o id, e
-- o administrador sabe mas nao pode gravar. So sobrava SQL manual.
--
-- O que esta policy faz: permite ao papel `admin` atualizar qualquer perfil.
-- Segue o padrao `has_role(auth.uid(), 'admin'::app_role)` usado em
-- `organizations` ("Admins manage organizations") e em
-- `business_rules_config`. Toda escrita em `profiles` ja passa pelo
-- `audit_log_trigger`, entao a alteracao fica registrada com o ator.
--
-- Nao altera nenhuma linha, nao cria coluna, nao mexe em `fretes_internos`.
--
-- Tela que consome: /admin/organizacoes (src/pages/admin/Organizacoes.tsx), que
-- hoje mostra a lista de perfis sem organizacao e explica que o vinculo depende
-- desta policy.
--
-- Rollback: supabase/rollbacks/20261217030000_rollback_admin_vincula_perfil_a_organizacao.sql

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;

CREATE POLICY "Admins can update any profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

COMMENT ON POLICY "Admins can update any profile" ON public.profiles IS
  'Administrador vincula perfil a organizacao (sem isso, usuario sem organization_id nao lanca frete interno). Migration 20261217030000.';
