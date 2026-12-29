-- Volta da 20261229200000 (E107) — devolve o sistema ao estado de 29/12 20h,
-- antes desta migration. Ordem importa: o enum volta primeiro (o DROP leva
-- junto user_roles.role, has_role e as RPCs), depois has_role, depois as RPCs.
BEGIN;

DROP POLICY IF EXISTS "Dev e admin leem trilha de credenciais" ON public.transportadora_credenciais_trilha;

-- So agora as funcoes novas saem: a policy acima ainda dependia delas.
DROP FUNCTION IF EXISTS public.transportadora_credencial_para_servidor(uuid, text);
DROP FUNCTION IF EXISTS public.pode_gerenciar_credenciais(uuid);

-- Enum sem DROP VALUE: o tipo vai e volta. Recusa se alguem ja tem o papel dev,
-- para nao apagar o papel de ninguem.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'dev') THEN
    RAISE EXCEPTION 'ha usuario com o papel dev: remova o papel antes de voltar a migration';
  END IF;
END;
$$;

DROP TYPE public.app_role CASCADE;
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
-- O CASCADE do DROP levou a coluna junto: ela volta apontando para o tipo novo.
ALTER TABLE public.user_roles
  ADD COLUMN role public.app_role NOT NULL DEFAULT 'user';

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;

-- A policy de leitura da trilha volta agora, depois do tipo novo: criada antes,
-- o DROP TYPE CASCADE a levaria junto.
DROP POLICY IF EXISTS "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha;
CREATE POLICY "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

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

-- ---------------------------------------------------------------------------

COMMIT;
