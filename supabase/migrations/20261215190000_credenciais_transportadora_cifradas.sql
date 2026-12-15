-- Credenciais das transportadoras passam a ser segredo de servidor.
--
-- ANTES: `transportadoras.credentials` (jsonb com usuario/senha/token/api_secret/
-- client_secret em texto puro — conferido no banco ao vivo em 15/12) estava sob a
-- policy "Authenticated users can view transportadoras" (USING true) e o front lia
-- com `select("*")` (src/pages/ConfiguracoesFrete.tsx:211-215). Qualquer conta
-- logada — inclusive um `user` recém-cadastrado — lia as 5 credenciais.
--
-- DEPOIS (decisão 13 do dono, 15/12): a coluna vira `credentials_cifradas`
-- (bytea por pgp_sym_encrypt com a chave em `app_config`, tabela sem GRANT para
-- authenticated), a coluna antiga é esvaziada; a única forma de ler/escrever é a
-- RPC `transportadora_credenciais_*`, que exige admin e grava a trilha.
-- O front recebe apenas a LISTA DE CHAVES (nunca o valor).

-- ---------------------------------------------------------------------------
-- Chave de cifra: guardada fora do alcance de authenticated/anon.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
-- Nenhuma policy: só service_role e SECURITY DEFINER (dono da tabela) leem.
REVOKE ALL ON public.app_config FROM PUBLIC, anon, authenticated;

INSERT INTO public.app_config (chave, valor)
VALUES ('credenciais_transportadora_chave', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (chave) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Coluna cifrada + trilha
-- ---------------------------------------------------------------------------
ALTER TABLE public.transportadoras
  ADD COLUMN IF NOT EXISTS credentials_cifradas BYTEA;

CREATE TABLE IF NOT EXISTS public.transportadora_credenciais_trilha (
  id BIGSERIAL PRIMARY KEY,
  transportadora_id UUID NOT NULL,
  chave_alterada TEXT NOT NULL,
  ator_id UUID,
  ator_email TEXT,
  acao TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transportadora_credenciais_trilha ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transportadora_credenciais_trilha FROM PUBLIC, anon;
GRANT SELECT ON public.transportadora_credenciais_trilha TO authenticated;

DROP POLICY IF EXISTS "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha;
CREATE POLICY "Admin le trilha de credenciais" ON public.transportadora_credenciais_trilha
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Ninguém insere pela API: a trilha só nasce dentro da RPC (definer).
DROP POLICY IF EXISTS "Ninguem insere trilha pela api" ON public.transportadora_credenciais_trilha;

CREATE INDEX IF NOT EXISTS idx_cred_trilha_transportadora
  ON public.transportadora_credenciais_trilha (transportadora_id, criado_em DESC);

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
-- Fecha a leitura do claro: UPDATE da linha também deixa de trazer credentials.
-- ---------------------------------------------------------------------------
REVOKE SELECT (credentials) ON public.transportadoras FROM anon, authenticated;

-- A policy de UPDATE exige justificativa só para admin (já era), mas o
-- credentials claro não pode mais ser escrito pela api: quem escreve é a RPC.