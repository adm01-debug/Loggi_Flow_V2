-- =============================================================================
-- Barreira de MFA no servidor: helper `exigir_aal2()` (ficha docs/pendencias/07-01)
-- =============================================================================
-- Situacao medida em 2026-12-05:
--   * o portao de MFA existe no CLIENTE (src/lib/gateMfa.ts + useMfaGate): pede o
--     codigo TOTP e segura a sessao em aal1 ate a verificacao;
--   * o SERVIDOR nao exige nada. `grep -rc aal supabase/migrations/` = 0, e
--     `auth.md` do snapshot nao cita assurance level. Quem tem a senha e nao passa
--     pelo app (curl + anon key + login) le tudo que a policy deixa `authenticated`
--     ler, sem segundo fator. O portao do cliente e experiencia, nao barreira.
--
-- Esta migration NAO reescreve as 306 policies existentes. Ela entrega o
-- mecanismo e deixa a adocao explicita, tabela por tabela, porque:
--   * reescrever policy em producao sem revisao caso a caso pode derrubar fluxo
--     legitimo (integracao por service_role nao e afetada; usuario sem fator
--     cadastrado passaria a ser barrado se a policy exigir aal2 sem verificar se
--     ele tem fator);
--   * o dono precisa decidir QUAIS tabelas exigem 2FA. A funcao abaixo permite
--     adotar sem tocar em policy: basta incluir `public.exigir_aal2()` nas novas
--     policies, ou trocar o `USING` de uma policy especifica.
--
-- Como usar numa policy:
--     USING (auth.uid() IS NOT NULL AND public.exigir_aal2())
--
-- Regra da funcao (fecha a saida silenciosa):
--   * usuario SEM fator verificado  -> libera (nao tem o que exigir; exigir
--     travaria todo mundo que nao usa 2FA hoje);
--   * usuario COM fator verificado e sessao em aal1 -> BLOQUEIA;
--   * usuario COM fator verificado e sessao em aal2 -> libera.
-- O aal da sessao atual vem de `auth.jwt() -> 'aal'`, preenchido pelo GoTrue.
-- =============================================================================

-- SECURITY DEFINER justificado: as policies rodam como o role `authenticated`, que nao tem
-- SELECT em `auth.mfa_factors` (schema de autenticacao). A funcao so responde "esta pessoa tem
-- fator verificado?" para o proprio `auth.uid()`; nao recebe parametro de usuario, entao nao
-- serve de oraculo para terceiros. search_path fixo evita sequestro de objetos.
CREATE OR REPLACE FUNCTION public.exigir_aal2()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_aal text := COALESCE(auth.jwt() ->> 'aal', 'aal1');
  v_tem_fator boolean;
BEGIN
  -- Sem sessao nao ha o que avaliar: quem chama decide pelo `auth.uid() IS NOT NULL`.
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors f
    WHERE f.user_id = v_uid
      AND f.status = 'verified'
  ) INTO v_tem_fator;

  -- Sem fator cadastrado, exigir aal2 seria travar o usuario fora do proprio sistema.
  -- A seguranca aqui vem de o usuario ter o privilegio de cadastrar o fator (item 1 do
  -- portao do cliente); quando ele cadastra, esta funcao passa a cobrar.
  IF NOT v_tem_fator THEN
    RETURN true;
  END IF;

  RETURN v_aal = 'aal2';
END;
$$;

REVOKE ALL ON FUNCTION public.exigir_aal2() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exigir_aal2() TO authenticated, service_role;

COMMENT ON FUNCTION public.exigir_aal2() IS
  'Ficha 07-01: barreira de MFA no servidor. Use em policies como '
  'USING (auth.uid() IS NOT NULL AND public.exigir_aal2()). Libera quem nao tem fator '
  'verificado, bloqueia aal1 de quem tem, libera aal2.';
