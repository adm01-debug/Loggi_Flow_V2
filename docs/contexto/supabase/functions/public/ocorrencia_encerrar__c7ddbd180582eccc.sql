CREATE OR REPLACE FUNCTION public.ocorrencia_encerrar(p_ocorrencia_id uuid, p_solucao text)
 RETURNS ocorrencias
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_oc public.ocorrencias;
  v_linhas integer := 0;
BEGIN
  IF NOT public.pode_operar_ocorrencia(v_uid) THEN
    RAISE EXCEPTION 'sem_permissao: ocorrencia e do time de logistica' USING ERRCODE = '42501';
  END IF;

  IF p_solucao IS NULL OR btrim(p_solucao) = '' THEN
    RAISE EXCEPTION 'solucao_obrigatoria: descreva o que foi feito antes de encerrar'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.ocorrencias o
     SET resolvida = true,
         acao_tomada = btrim(p_solucao),
         data_resolucao = COALESCE(o.data_resolucao, now()),
         encerrada_em = now(),
         encerrada_por = v_uid
   WHERE o.id = p_ocorrencia_id
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
  RETURNING * INTO v_oc;

  -- ROW_COUNT explicito: quem perde a permissao no meio da request passa pelo
  -- pode_operar_ocorrencia e o UPDATE nao pega linha nenhuma. Sem esta checagem
  -- a resposta seria "encerrada" sem nada gravado.
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 OR v_oc.id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada)',
      p_ocorrencia_id USING ERRCODE = '55000';
  END IF;

  RETURN v_oc;
END;
$function$
