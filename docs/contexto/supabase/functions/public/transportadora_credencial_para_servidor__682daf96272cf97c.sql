CREATE OR REPLACE FUNCTION public.transportadora_credencial_para_servidor(p_transportadora_id uuid, p_chave text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
