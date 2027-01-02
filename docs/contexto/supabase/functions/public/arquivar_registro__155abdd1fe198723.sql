CREATE OR REPLACE FUNCTION public.arquivar_registro(p_tabela text, p_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_linhas integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Apenas administradores podem arquivar registros.'
      USING ERRCODE = '42501';
  END IF;

  IF p_motivo IS NULL OR btrim(p_motivo) = '' THEN
    RAISE EXCEPTION 'Informe o motivo do arquivamento.' USING ERRCODE = '22023';
  END IF;

  IF p_tabela NOT IN ('entregas', 'coletas', 'clientes', 'fornecedores', 'transportadoras', 'ocorrencias') THEN
    RAISE EXCEPTION 'Tabela % nao aceita arquivamento.', p_tabela USING ERRCODE = '22023';
  END IF;

  -- $1/$2 sao parametros do EXECUTE, nao do format(): a string e montada em duas partes
  -- para que o UPDATE mantenha os placeholders intactos.
  EXECUTE 'UPDATE public.' || quote_ident(p_tabela)
       || ' SET deleted_at = now(), deleted_by = auth.uid(), delete_reason = btrim($1)'
       || ' WHERE id = $2 AND deleted_at IS NULL'
    USING p_motivo, p_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'Registro % nao encontrado ou ja arquivado.', p_id USING ERRCODE = 'P0002';
  END IF;
END;
$function$
