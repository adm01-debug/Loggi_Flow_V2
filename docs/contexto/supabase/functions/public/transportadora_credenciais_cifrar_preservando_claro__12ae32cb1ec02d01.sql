CREATE OR REPLACE FUNCTION public.transportadora_credenciais_cifrar_preservando_claro()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
$function$
