CREATE OR REPLACE FUNCTION public.transportadora_credenciais_chaves(p_transportadora_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
