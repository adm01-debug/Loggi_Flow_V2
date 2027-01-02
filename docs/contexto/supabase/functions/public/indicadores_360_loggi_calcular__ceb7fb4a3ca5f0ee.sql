CREATE OR REPLACE FUNCTION public.indicadores_360_loggi_calcular(desde timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  c_contrato constant text := '1';
  v_agora    timestamptz := now();
  v_gerado   text;
  v_sp       timestamp;
  v_dia      date;
  v_inicio   timestamptz;
  v_periodo  jsonb;
  v_recorte  jsonb;
  v_ref      text;
  v_itens    jsonb := '[]'::jsonb;
  v_base     text := 'https://jvfhclubfpxrtrrazrgr.supabase.co';
  v_rotinas_falhas   int := 0;
  v_rotinas_total    int := 0;
  v_erros            int := 0;
  v_nao_entregues    int := 0;
  v_idade_min        int := 0;
  v_risco            int := 0;
BEGIN
  v_gerado := to_char(v_agora AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  v_sp     := v_agora AT TIME ZONE 'America/Sao_Paulo';
  v_dia    := v_sp::date;
  v_inicio := (v_dia::timestamp) AT TIME ZONE 'America/Sao_Paulo';

  v_periodo := jsonb_build_object(
    'tipo',   'dia',
    'inicio', to_char(v_inicio AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'fim',    v_gerado
  );

  -- Nada aqui e por pessoa: as chaves sociais ficam nulas.
  v_recorte := jsonb_build_object(
    'empresa', null, 'setor', null, 'pessoa', null,
    'cliente', null, 'ramo', null, 'produto', null, 'unidade', null,
    'fornecedor', null, 'pedido', null, 'canal', null, 'tecnica', null,
    'maquina', null, 'transportadora', null, 'rota', null,
    'camera', null, 'sistema', null, 'etapa', null, 'turno', null, 'cargo', null
  );

  v_ref := v_base || '/functions/v1/health-probe?desde='
           || to_char(v_inicio AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');

  -- P13.F2.I07 - rotinas automaticas com falha hoje.
  SELECT count(*) FILTER (WHERE d.status <> 'succeeded'),
         count(*)
    INTO v_rotinas_falhas, v_rotinas_total
    FROM cron.job_run_details d
   WHERE d.start_time >= v_inicio;

  IF v_rotinas_falhas > 0 THEN
    v_itens := v_itens || jsonb_build_array(jsonb_build_object(
      'codigo',           'P13.F2.I07',
      'recorte',          v_recorte,
      'periodo',          v_periodo,
      'valor',            v_rotinas_falhas,
      'unidade',          'rotinas',
      'n_amostra',        v_rotinas_total,
      'referencia_abrir', v_ref
    ));
  END IF;

  -- P13.F1.I05 - erros vistos pelo usuario (chamadas a transportadora que falharam).
  SELECT count(*)
    INTO v_erros
    FROM public.carrier_api_calls c
   WHERE c.created_at >= v_inicio AND NOT c.ok;

  IF v_erros > 0 THEN
    v_itens := v_itens || jsonb_build_array(jsonb_build_object(
      'codigo',           'P13.F1.I05',
      'recorte',          v_recorte,
      'periodo',          v_periodo,
      'valor',            v_erros,
      'unidade',          'erros',
      'n_amostra',        (SELECT count(*) FROM public.carrier_api_calls c2 WHERE c2.created_at >= v_inicio),
      'referencia_abrir', v_ref
    ));
  END IF;

  -- P13.F2.I03 - idade do dado mais antigo que ainda nao chegou ao destino.
  -- Estrutura REAL, medida nas migrations (nao suposta):
  --   public.outbox           (evento_id, ocorrido_em, ...)   <- 20261213200000:65
  --   public.outbox_entregas  (evento_id, destino, entregue_em) <- 20261213200000:100
  -- `evento_saida_fila` NAO existe: era o erro do laudo 9059 e o meu stub escondia.
  IF to_regclass('public.outbox') IS NOT NULL
     AND to_regclass('public.outbox_entregas') IS NOT NULL THEN
    EXECUTE $q$
      SELECT count(*),
             coalesce(max(extract(epoch FROM (now() - o.ocorrido_em)) / 60), 0)::int
        FROM public.outbox o
        JOIN public.outbox_entregas oe ON oe.evento_id = o.evento_id
       WHERE oe.entregue_em IS NULL
         AND oe.status IN ('pendente', 'enviando', 'erro')
    $q$ INTO v_nao_entregues, v_idade_min;

    IF v_nao_entregues > 0 THEN
      v_itens := v_itens || jsonb_build_array(jsonb_build_object(
        'codigo',           'P13.F2.I03',
        'recorte',          v_recorte,
        'periodo',          v_periodo,
        'valor',            v_idade_min,
        'unidade',          'minutos',
        'n_amostra',        v_nao_entregues,
        'referencia_abrir', v_ref
      ));
    END IF;
  END IF;

  -- P01.F3.I04 - pedidos com entrega em risco (prazo vencido e ainda em transito).
  IF to_regclass('public.entregas') IS NOT NULL THEN
    EXECUTE $q$
      SELECT count(*) FROM public.entregas e
       WHERE e.deleted_at IS NULL
         AND e.previsao_entrega IS NOT NULL
         AND e.previsao_entrega::date < current_date
         AND e.status::text NOT IN ('entregue', 'finalizado')
    $q$ INTO v_risco;

    IF v_risco > 0 THEN
      v_itens := v_itens || jsonb_build_array(jsonb_build_object(
        'codigo',           'P01.F3.I04',
        'recorte',          v_recorte,
        'periodo',          v_periodo,
        'valor',            v_risco,
        'unidade',          'pedidos',
        'n_amostra',        (SELECT count(*) FROM public.entregas e2 WHERE e2.deleted_at IS NULL),
        'referencia_abrir', v_ref
      ));
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'contrato_versao', c_contrato,
    'fonte',           'loggi',
    'gerado_em',       v_gerado,
    'sinal_de_vida',   v_gerado,
    'itens',           v_itens,
    'dimensoes',       '[]'::jsonb
  );
END
$function$
