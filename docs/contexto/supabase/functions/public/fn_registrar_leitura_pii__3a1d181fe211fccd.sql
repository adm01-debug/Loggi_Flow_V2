CREATE OR REPLACE FUNCTION public.fn_registrar_leitura_pii(p_tabela text, p_record_id text, p_correlation_id text DEFAULT NULL::text, p_campos text[] DEFAULT NULL::text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_id uuid;
  v_email text;
  v_nome text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'requer sessão autenticada' USING ERRCODE = '42501';
  END IF;
  IF coalesce(btrim(p_tabela), '') = '' OR coalesce(btrim(p_record_id), '') = '' THEN
    RAISE EXCEPTION 'tabela e record_id são obrigatórios' USING ERRCODE = '22023';
  END IF;

  SELECT p.email, p.full_name INTO v_email, v_nome
  FROM public.profiles p WHERE p.id = auth.uid();

  INSERT INTO public.audit_logs (
    table_name, record_id, action, user_id, user_email, user_name, new_data
  ) VALUES (
    p_tabela, p_record_id, 'READ_PII', auth.uid(), v_email, v_nome,
    jsonb_strip_nulls(jsonb_build_object(
      'correlation_id', p_correlation_id,
      'campos', p_campos
    ))
  ) RETURNING id INTO v_id;

  RETURN v_id;
END $function$
