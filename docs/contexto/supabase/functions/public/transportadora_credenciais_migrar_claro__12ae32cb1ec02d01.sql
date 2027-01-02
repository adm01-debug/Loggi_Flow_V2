CREATE OR REPLACE FUNCTION public.transportadora_credenciais_migrar_claro()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
