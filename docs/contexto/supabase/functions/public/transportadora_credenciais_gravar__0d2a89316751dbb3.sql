CREATE OR REPLACE FUNCTION public.transportadora_credenciais_gravar(p_transportadora_id uuid, p_chave text, p_valor text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
