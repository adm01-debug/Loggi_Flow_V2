-- 2FA cobrado no servidor (ficha docs/pendencias/07-01, item 3).
--
-- Regra: a mesma da tela. Quem TEM fator verificado so acessa dados com sessao `aal2`;
-- quem nao tem fator continua como antes (`public.exigir_aal2()` ja libera).
--
-- Tres portas, porque nenhuma sozinha cobre tudo:
--   1. PostgREST (tabelas, views e RPCs): um porteiro unico, `db_pre_request`. Cobre tambem
--      o que for criado depois e as RPCs `SECURITY DEFINER`, que ignoram RLS.
--   2. Realtime e Storage nao passam pelo PostgREST: policy RESTRICTIVE nas tabelas da
--      publicacao `supabase_realtime` e em `storage.objects`. Tabela nova publicada no
--      realtime precisa da mesma policy.
--   3. Edge functions: `supabase/functions/_shared/auth.ts`.

CREATE OR REPLACE FUNCTION public.fn_porteiro_segundo_fator()
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  -- Roda em TODA requisicao da API. Os IFs sao separados de proposito: `anon` nao tem
  -- EXECUTE em exigir_aal2(), e o Postgres confere o privilegio ao montar a expressao.
  IF COALESCE(v_claims ->> 'role', '') <> 'authenticated' THEN
    RETURN;
  END IF;
  IF v_claims ->> 'aal' = 'aal2' THEN
    RETURN;
  END IF;
  -- Liberadas em aal1: o que o anon ja pode chamar e a propria pergunta "cumpro o 2FA?"
  -- (usada pelas edges).
  IF COALESCE(current_setting('request.path', true), '') IN (
    '/rpc/exigir_aal2',
    '/rpc/get_public_tracking',
    '/rpc/get_public_tracking_events',
    '/rpc/is_public_tracking_enabled',
    '/rpc/registrar_crash_ui'
  ) THEN
    RETURN;
  END IF;
  -- Registro de aparelho roda logo apos a senha e dispara o e-mail de "novo dispositivo":
  -- e o aviso ao dono quando quem tem a senha para na tela do codigo. Sem PATCH/DELETE.
  IF current_setting('request.path', true) = '/known_devices'
     AND current_setting('request.method', true) IN ('GET', 'HEAD', 'POST') THEN
    RETURN;
  END IF;
  IF NOT public.exigir_aal2() THEN
    RAISE SQLSTATE 'PT403' USING
      MESSAGE = 'Segundo fator obrigatorio: digite o codigo do 2FA para continuar.',
      HINT = 'mfa_required';
  END IF;
END;
$$;

-- EXECUTE para todos: se um role da API nao puder executar o porteiro, TODA requisicao dele falha.
GRANT EXECUTE ON FUNCTION public.fn_porteiro_segundo_fator() TO PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.fn_porteiro_segundo_fator() IS
  'db_pre_request do PostgREST: recusa (403) sessao aal1 de quem tem 2FA verificado. '
  'Nao dropar sem antes `ALTER ROLE authenticator RESET pgrst.db_pre_request`.';

ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.fn_porteiro_segundo_fator';

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT schemaname, tablename FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
    UNION ALL
    SELECT 'storage', 'objects'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Segundo fator obrigatorio" ON %I.%I', t.schemaname, t.tablename);
    -- `(SELECT ...)` avalia uma vez por comando, e nao por linha.
    EXECUTE format(
      'CREATE POLICY "Segundo fator obrigatorio" ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated '
      'USING ((SELECT public.exigir_aal2())) WITH CHECK ((SELECT public.exigir_aal2()))',
      t.schemaname, t.tablename
    );
  END LOOP;
END;
$$;

-- Quem usa 2FA, para a tela Seguranca.
-- SECURITY DEFINER justificado: `auth.users` e `auth.mfa_factors` nao sao legiveis por
-- `authenticated`; a funcao recusa quem nao e admin e devolve so se o fator existe, sem segredo.
CREATE OR REPLACE FUNCTION public.admin_listar_segundo_fator()
RETURNS TABLE (user_id uuid, nome text, email text, admin boolean, tem_2fa boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.admin_listar_segundo_fator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_listar_segundo_fator() TO authenticated, service_role;

NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
