-- E107 — credenciais de transportadora para dev e admin, e o rastreio passa a
-- usar o que foi salvo na tela.
--
-- ANTES: a tela de Configuracoes de Frete gravava a credencial cifrada em
-- `transportadoras.credentials_cifradas` (20261215190000), mas nenhuma edge
-- lia de la: `rodonaves-api`, `lalamove-tracking` e `melhor-envio-api` buscam so
-- `Deno.env`. Salvar a credencial na tela nao mudava nada no rastreio — a ficha
-- E107 pede exatamente "rastreio usando o que foi salvo".
--
-- DEPOIS: as edges chamam `transportadora_credencial_para_servidor`, que devolve
-- o valor em claro SOMENTE para service_role e SOMENTE se a transportadora
-- tiver a credencial gravada. A edge usa o que veio do banco e, quando nao ha
-- nada gravado, cai no `Deno.env` de antes — nada que hoje funciona quebra.
--
-- Papel "dev": a ficha pede dev e admin. O banco so tinha admin|user. Entra
-- 'dev' no enum, e o `has_role` continua igual (compara `role = _role`).

-- ---------------------------------------------------------------------------
-- 1. Papel dev. ADD VALUE nao roda dentro de transacao em versoes antigas, e
--    por isso vem antes de qualquer uso abaixo.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'app_role' AND e.enumlabel = 'dev'
  ) THEN
    ALTER TYPE public.app_role ADD VALUE 'dev';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Quem mexe em credencial: dev ou admin.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pode_gerenciar_credenciais(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
-- SECURITY DEFINER justificado: le user_roles, que tem RLS e nao deixa o
-- usuario comum ver o papel de ninguem.
SET search_path = ''
AS $$
  SELECT _user_id IS NOT NULL
     AND (
       public.has_role(_user_id, 'admin'::public.app_role)
       OR public.has_role(_user_id, 'dev'::public.app_role)
     )
$$;

REVOKE ALL ON FUNCTION public.pode_gerenciar_credenciais(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_gerenciar_credenciais(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Leitura do valor em claro, so para o servidor (service_role).
--    Devolve NULL quando nao ha credencial gravada — a edge cai no Deno.env.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transportadora_credencial_para_servidor(
  p_transportadora_id uuid,
  p_chave text
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
-- SECURITY DEFINER justificado: decifra credentials_cifradas, coluna que a api
-- nao le, com a chave que so existe em app_config (sem GRANT para a api).
SET search_path = ''
AS $$
DECLARE
  v_chave TEXT;
  v_cifrado BYTEA;
  v_valor TEXT;
BEGIN
  IF p_chave IS NULL OR btrim(p_chave) = '' THEN
    RAISE EXCEPTION 'chave da credencial e obrigatoria' USING ERRCODE = '22023';
  END IF;

  -- Cinto e suspensorio: o GRANT abaixo ja deixa so o service_role chamar, mas
  -- se alguem conceder a authenticated por engano, o valor continua protegido.
  IF NOT (
    pg_has_role(current_user, 'service_role', 'member')
    OR pg_has_role(session_user, 'service_role', 'member')
    OR public.pode_gerenciar_credenciais(auth.uid())
  ) THEN
    RAISE EXCEPTION 'somente o servidor le credencial de transportadora' USING ERRCODE = '42501';
  END IF;

  SELECT valor INTO v_chave FROM public.app_config WHERE chave = 'credenciais_transportadora_chave';
  SELECT credentials_cifradas INTO v_cifrado FROM public.transportadoras WHERE id = p_transportadora_id;
  IF v_cifrado IS NULL OR v_chave IS NULL THEN
    RETURN NULL;
  END IF;

  v_valor := extensions.pgp_sym_decrypt(v_cifrado, v_chave)::jsonb ->> p_chave;
  IF v_valor IS NULL OR btrim(v_valor) = '' THEN
    RETURN NULL;
  END IF;
  RETURN v_valor;
END;
$$;

REVOKE ALL ON FUNCTION public.transportadora_credencial_para_servidor(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transportadora_credencial_para_servidor(uuid, text) TO service_role;

-- ---------------------------------------------------------------------------
-- 4. As RPCs da tela passam a aceitar dev alem de admin.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transportadora_credenciais_chaves(p_transportadora_id uuid)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chave TEXT;
  v_cifrado BYTEA;
  v_texto TEXT;
BEGIN
  IF NOT public.pode_gerenciar_credenciais(auth.uid()) THEN
    RAISE EXCEPTION 'somente dev ou admin le credenciais de transportadora' USING ERRCODE = '42501';
  END IF;

  SELECT valor INTO v_chave FROM public.app_config WHERE chave = 'credenciais_transportadora_chave';
  SELECT credentials_cifradas INTO v_cifrado FROM public.transportadoras WHERE id = p_transportadora_id;
  IF v_cifrado IS NULL OR v_chave IS NULL THEN
    RETURN ARRAY[]::text[];
  END IF;

  v_texto := extensions.pgp_sym_decrypt(v_cifrado, v_chave);
  RETURN COALESCE(ARRAY(SELECT jsonb_object_keys(v_texto::jsonb) ORDER BY 1), ARRAY[]::text[]);
END;
$$;

CREATE OR REPLACE FUNCTION public.transportadora_credenciais_gravar(
  p_transportadora_id uuid,
  p_chave text,
  p_valor text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chave TEXT;
  v_cifrado BYTEA;
  v_json JSONB := '{}'::jsonb;
  v_quem UUID := auth.uid();
  v_email TEXT;
BEGIN
  IF NOT public.pode_gerenciar_credenciais(v_quem) THEN
    RAISE EXCEPTION 'somente dev ou admin altera credenciais de transportadora' USING ERRCODE = '42501';
  END IF;
  IF p_chave IS NULL OR btrim(p_chave) = '' THEN
    RAISE EXCEPTION 'chave da credencial e obrigatoria' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.transportadoras WHERE id = p_transportadora_id AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'transportadora inexistente' USING ERRCODE = 'P0002';
  END IF;

  SELECT valor INTO v_chave FROM public.app_config WHERE chave = 'credenciais_transportadora_chave';
  IF v_chave IS NULL THEN
    RAISE EXCEPTION 'chave de cifra ausente em app_config';
  END IF;

  SELECT credentials_cifradas INTO v_cifrado FROM public.transportadoras WHERE id = p_transportadora_id;
  IF v_cifrado IS NOT NULL THEN
    v_json := extensions.pgp_sym_decrypt(v_cifrado, v_chave)::jsonb;
  END IF;

  IF p_valor IS NULL OR p_valor = '' THEN
    v_json := v_json - p_chave;
  ELSE
    v_json := jsonb_set(v_json, ARRAY[p_chave], to_jsonb(p_valor), true);
  END IF;

  UPDATE public.transportadoras
     SET credentials_cifradas = extensions.pgp_sym_encrypt(v_json::text, v_chave),
         credentials = NULL,
         updated_at = now()
   WHERE id = p_transportadora_id;

  SELECT email INTO v_email FROM auth.users WHERE id = v_quem;

  INSERT INTO public.transportadora_credenciais_trilha
    (transportadora_id, chave_alterada, ator_id, ator_email, acao)
  VALUES
    (p_transportadora_id, p_chave, v_quem, v_email,
     CASE WHEN p_valor IS NULL OR p_valor = '' THEN 'remover' ELSE 'definir' END);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.transportadora_credenciais_gravar(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.transportadora_credenciais_chaves(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transportadora_credenciais_gravar(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transportadora_credenciais_chaves(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. A trilha tambem abre para dev (hoje so admin le).
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha;
DROP POLICY IF EXISTS "Dev e admin leem trilha de credenciais" ON public.transportadora_credenciais_trilha;
CREATE POLICY "Dev e admin leem trilha de credenciais"
  ON public.transportadora_credenciais_trilha
  FOR SELECT TO authenticated
  USING (public.pode_gerenciar_credenciais(auth.uid()));

-- ---------------------------------------------------------------------------
-- 6. A credencial nunca volta pela API.
--    MEDIDO no Postgres 17 (o do projeto): `REVOKE SELECT (coluna)` NAO vence
--    um GRANT de tabela inteira -- quem tem SELECT na tabela continua lendo
--    qualquer coluna, inclusive com `select *`. A versao anterior deste arquivo
--    dizia que vencia; era falso, e um usuario comum lia `credentials` e
--    `credentials_cifradas` (o Sentinela mediu). O unico caminho que o servidor
--    honra e tirar o GRANT da tabela e publicar uma view sem as colunas de
--    credencial, com `security_invoker = false` (com `true` ela herdaria a
--    falta de GRANT e nao devolveria nada) e `security_barrier`.
--    Leitura: a lista de chaves vem da RPC transportadora_credenciais_chaves
--    (security definer), que nunca devolve valor; o valor so sai para as edges,
--    com service_role.
-- ---------------------------------------------------------------------------
REVOKE SELECT ON public.transportadoras FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transportadoras TO service_role;

DROP VIEW IF EXISTS public.transportadoras_publicas;
CREATE VIEW public.transportadoras_publicas
WITH (security_invoker = false, security_barrier = true)
AS
SELECT
  id, razao_social, cnpj, nome_fantasia, contato_comercial, email_comercial,
  whatsapp_operacional, regioes_atendidas, prazo_medio_dias, api_disponivel,
  url_rastreamento, homologada, data_homologacao, score_performance,
  observacoes, created_at, updated_at, deleted_at, version,
  coverage_details, non_api_config, codigo_integracao, filial, rank,
  homologacao_origem, homologacao_singu_id, homologacao_validade,
  modal_padrao, tipo_frete_padrao, fator_cubagem, limite_peso_modal
FROM public.transportadoras;

REVOKE ALL ON public.transportadoras_publicas FROM anon;
GRANT SELECT ON public.transportadoras_publicas TO authenticated;

-- A tela e o resto do app leem a view; so as edges (service_role) leem a
-- tabela. O que e escrita continua pela tabela, com o GRANT de coluna que a
-- regra de admin ja exigia (nao ha coluna de credencial em insert/update do
-- app -- quem escreve credencial e a RPC).
GRANT INSERT, UPDATE ON public.transportadoras TO authenticated;
