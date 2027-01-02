CREATE OR REPLACE FUNCTION public.ocorrencia_abrir_tarefa(p_ocorrencia_id uuid, p_responsavel_id uuid DEFAULT NULL::uuid, p_prazo_horas integer DEFAULT 48)
 RETURNS ocorrencias
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_oc public.ocorrencias;
  v_resp uuid;
  v_linhas integer := 0;
BEGIN
  IF NOT public.pode_operar_ocorrencia(v_uid) THEN
    RAISE EXCEPTION 'sem_permissao: ocorrencia e do time de logistica' USING ERRCODE = '42501';
  END IF;

  IF p_prazo_horas IS NULL OR p_prazo_horas <= 0 OR p_prazo_horas > 720 THEN
    RAISE EXCEPTION 'prazo_invalido: informe entre 1 e 720 horas' USING ERRCODE = '22023';
  END IF;

  v_resp := COALESCE(p_responsavel_id, v_uid);

  UPDATE public.ocorrencias o
     SET responsavel_id = v_resp,
         prazo_em = now() + make_interval(hours => p_prazo_horas),
         aberta_por = COALESCE(o.aberta_por, v_uid),
         notificado_em = NULL,
         avisos = 0
   WHERE o.id = p_ocorrencia_id
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
  RETURNING * INTO v_oc;

  -- Mesma regra do encerrar: 0 linha gravada nao e sucesso.
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 OR v_oc.id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada)',
      p_ocorrencia_id USING ERRCODE = '55000';
  END IF;

  RETURN v_oc;
END;
$function$
