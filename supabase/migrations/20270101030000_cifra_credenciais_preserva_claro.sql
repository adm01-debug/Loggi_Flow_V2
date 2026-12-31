-- E107, etapa final: passar as credenciais que ainda estão em claro para a coluna
-- cifrada SEM apagar a antiga.
--
-- A função transportadora_credenciais_migrar_claro() (20261215190000) faz o UPDATE
-- e em seguida grava NULL em credentials. Isso apaga o valor de origem no mesmo
-- passo: se a cifra sair errada, não sobra de onde recuperar. Esta versão mantém
-- credentials intacta, para que a conferência seja feita antes de qualquer limpeza.

-- SECURITY DEFINER justificado: chamada só pelo servidor (revogada de PUBLIC, anon e
-- authenticated). Precisa ler app_config e extensions.pgp_sym_encrypt, que usuário
-- logado não acessa.
CREATE OR REPLACE FUNCTION public.transportadora_credenciais_cifrar_preservando_claro()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_chave TEXT;
  v_qtd INTEGER;
BEGIN
  SELECT valor INTO v_chave FROM public.app_config WHERE chave = 'credenciais_transportadora_chave';

  -- Sem chave não há cifra: recusa em vez de gravar lixo.
  IF v_chave IS NULL OR btrim(v_chave) = '' THEN
    RAISE EXCEPTION 'chave de cifra ausente em app_config; nada foi alterado'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.transportadoras
     SET credentials_cifradas = extensions.pgp_sym_encrypt(credentials::text, v_chave)
   WHERE credentials IS NOT NULL
     AND credentials_cifradas IS NULL;

  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  RETURN v_qtd;
END;
$$;

COMMENT ON FUNCTION public.transportadora_credenciais_cifrar_preservando_claro() IS
  'Copia credentials (em claro) para credentials_cifradas. Não apaga a coluna em claro: a limpeza é passo separado, depois da conferência.';

REVOKE ALL ON FUNCTION public.transportadora_credenciais_cifrar_preservando_claro() FROM PUBLIC, anon, authenticated;
