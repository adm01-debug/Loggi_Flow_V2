CREATE OR REPLACE FUNCTION public.indicadores_360_loggi(desde timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_cabecalhos text;
  v_chave      text;
  v_id         uuid;
BEGIN
  v_cabecalhos := current_setting('request.headers', true);

  IF v_cabecalhos IS NOT NULL AND length(btrim(v_cabecalhos)) > 0 THEN
    BEGIN
      v_chave := (v_cabecalhos::jsonb) ->> 'x-indicadores-chave';
    EXCEPTION WHEN others THEN
      v_chave := NULL;
    END;
  END IF;

  IF v_chave IS NULL OR length(btrim(v_chave)) = 0 THEN
    RAISE EXCEPTION 'chave de indicadores ausente'
      USING ERRCODE = '42501', HINT = 'Envie o cabecalho X-Indicadores-Chave.';
  END IF;

  SELECT c.id INTO v_id
    FROM public.indicadores_360_chaves c
   WHERE c.chave_hash = encode(extensions.digest(v_chave, 'sha256'), 'hex')
     AND c.ativo
   LIMIT 1;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'chave de indicadores invalida ou revogada' USING ERRCODE = '42501';
  END IF;

  UPDATE public.indicadores_360_chaves SET ultimo_acesso_em = now() WHERE id = v_id;

  RETURN public.indicadores_360_loggi_calcular(desde => desde);
END
$function$
