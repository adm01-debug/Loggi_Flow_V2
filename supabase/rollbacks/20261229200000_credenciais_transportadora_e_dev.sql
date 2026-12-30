-- Volta da 20261229200000 (E107) — devolve o sistema ao estado de 29/12 20h,
-- antes desta migration. Desfaz o que ESTA migration criou: a policy nova, as
-- duas funcoes novas e o corpo antigo de chaves/gravar. O tipo app_role e
-- has_role nao sao tocados (ver o comentario abaixo do DROP FUNCTION).
BEGIN;

-- Devolve o acesso de antes por coluna (a 20261215190000 fecha so `credentials`;
-- a #1505 fechou `credentials_cifradas` tambem, porque a tela usava select *).
GRANT SELECT (credentials_cifradas) ON public.transportadoras TO anon, authenticated;
GRANT SELECT (credentials) ON public.transportadoras TO anon, authenticated;
REVOKE SELECT (credentials) ON public.transportadoras FROM anon, authenticated;

DROP POLICY IF EXISTS "Dev e admin leem trilha de credenciais" ON public.transportadora_credenciais_trilha;

-- So agora as funcoes novas saem: a policy acima ainda dependia delas.
DROP FUNCTION IF EXISTS public.transportadora_credencial_para_servidor(uuid, text);
DROP FUNCTION IF EXISTS public.pode_gerenciar_credenciais(uuid);

-- O tipo public.app_role NAO e desfeito aqui. `DROP TYPE ... CASCADE` leva junto
-- a coluna user_roles.role, has_role, as RPCs e as regras que dependem dela: o
-- conferente contou 176 regras derrubadas e, na volta, has_role renascia aberta
-- ao visitante. Em Postgres nao existe remover valor de enum, e deixar 'dev' no
-- tipo nao da acesso a ninguem: quem da e o papel gravado em user_roles e a
-- funcao que o consulta. Para tirar o papel de alguem:
--   delete from public.user_roles where role = 'dev';
-- ---------------------------------------------------------------------------
-- As funcoes da credencial voltam identicas as da 20261215190000.
-- ---------------------------------------------------------------------------
-- Migra o que já existe em texto puro para a coluna cifrada e apaga o claro.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transportadora_credenciais_migrar_claro()
RETURNS integer
LANGUAGE plpgsql
-- SECURITY DEFINER justificado: precisa ler a chave de app_config (sem GRANT para a api) e escrever credentials_cifradas, que a api não escreve diretamente.
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chave TEXT;
  v_qtd INTEGER := 0;
BEGIN
  SELECT valor INTO v_chave FROM public.app_config WHERE chave = 'credenciais_transportadora_chave';
  IF v_chave IS NULL THEN
    RAISE EXCEPTION 'chave de cifra ausente em app_config';
  END IF;

  UPDATE public.transportadoras
     SET credentials_cifradas = extensions.pgp_sym_encrypt(credentials::text, v_chave),
         credentials = NULL
   WHERE credentials IS NOT NULL
     AND credentials_cifradas IS NULL;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  RETURN v_qtd;
END;
$$;

REVOKE ALL ON FUNCTION public.transportadora_credenciais_migrar_claro() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Leitura: só admin, e só a lista de chaves (nunca o valor).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transportadora_credenciais_chaves(p_transportadora_id uuid)
RETURNS text[]
LANGUAGE plpgsql
-- SECURITY DEFINER justificado: decifra credentials_cifradas com a chave de app_config; authenticated não tem GRANT na chave nem na coluna cifrada.
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chave TEXT;
  v_cifrado BYTEA;
  v_texto TEXT;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'somente admin le credenciais de transportadora' USING ERRCODE = '42501';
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

-- ---------------------------------------------------------------------------
-- Gravação: só admin; grava o valor cifrado e a trilha sem o valor.
-- p_valor NULL remove a chave.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transportadora_credenciais_gravar(
  p_transportadora_id uuid,
  p_chave text,
  p_valor text
)
RETURNS boolean
LANGUAGE plpgsql
-- SECURITY DEFINER justificado: cifra com a chave de app_config e escreve credentials_cifradas/trilha, que a api não acessa diretamente.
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
  IF NOT public.has_role(v_quem, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'somente admin altera credenciais de transportadora' USING ERRCODE = '42501';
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

-- A policy de leitura da trilha volta a ser a que a 20261215190000 deixou (so
-- admin). A "Dev e admin leem" ja caiu no topo deste arquivo; aqui nasce a de
-- antes, com `has_role` de admin — nao com pode_gerenciar_credenciais, que e
-- justamente a funcao que esta volta apaga.
DROP POLICY IF EXISTS "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha;
CREATE POLICY "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------

COMMIT;
