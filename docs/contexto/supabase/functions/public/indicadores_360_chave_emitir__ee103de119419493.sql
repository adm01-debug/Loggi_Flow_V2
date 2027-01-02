CREATE OR REPLACE FUNCTION public.indicadores_360_chave_emitir(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_chave text;
  v_id    uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'so o administrador emite chave de indicadores'
      USING ERRCODE = '42501';
  END IF;

  IF p_nome IS NULL OR length(btrim(p_nome)) = 0 THEN
    RAISE EXCEPTION 'informe um nome para a chave' USING ERRCODE = '22023';
  END IF;

  -- 32 bytes de aleatoriedade criptografica, em hexadecimal.
  v_chave := encode(extensions.gen_random_bytes(32), 'hex');

  INSERT INTO public.indicadores_360_chaves (nome, chave_hash)
  VALUES (btrim(p_nome), encode(extensions.digest(v_chave, 'sha256'), 'hex'))
  RETURNING id INTO v_id;

  -- Unica vez que a chave em claro sai do banco.
  RETURN jsonb_build_object('id', v_id, 'nome', btrim(p_nome), 'chave', v_chave);
END
$function$
