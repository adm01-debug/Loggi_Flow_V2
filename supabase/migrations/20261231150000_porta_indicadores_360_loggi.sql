-- E324 - Porta de indicadores do Loggi Flow para o Promo 360.
--
-- O Promo 360 faz GET nesta porta e recebe os numeros do Loggi no formato de
-- docs/contratos/indicadores-360. A chave vem no cabecalho
-- X-Indicadores-Chave. Sem chave, ou com chave errada, a resposta e 42501
-- (o PostgREST devolve 401).
--
-- De onde sai cada numero (MATRIZ-FONTES do 360):
--   P13.F2.I07  rotinas automaticas com falha  -> cron.job_run_details
--   P13.F1.I05  erros vistos pelo usuario      -> carrier_api_calls
--   P13.F2.I03  idade do dado nao entregue     -> outbox de eventos
--   P01.F3.I04  pedidos com entrega em risco   -> entregas
--
-- Regras que esta migration respeita:
--   * so agregado: nunca nome, e-mail, telefone, endereco ou codigo de rastreio;
--   * item sem dado nao e enviado;
--   * a chave e guardada so como hash sha256 e nao pode ser lida de fora;
--   * ninguem alem da porta executa as funcoes de fora.

-- ---------------------------------------------------------------------------
-- 1. Chaves. So o hash: a chave em si aparece uma vez, na emissao.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.indicadores_360_chaves (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome             text        NOT NULL,
  chave_hash       text        NOT NULL,
  ativo            boolean     NOT NULL DEFAULT true,
  criado_em        timestamptz NOT NULL DEFAULT now(),
  revogado_em      timestamptz,
  ultimo_acesso_em timestamptz,
  CONSTRAINT indicadores_360_chaves_nome_nao_vazio CHECK (length(btrim(nome)) > 0),
  CONSTRAINT indicadores_360_chaves_hash_sha256    CHECK (chave_hash ~ '^[0-9a-f]{64}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS indicadores_360_chaves_hash_unico
  ON public.indicadores_360_chaves (chave_hash);
CREATE UNIQUE INDEX IF NOT EXISTS indicadores_360_chaves_nome_unico
  ON public.indicadores_360_chaves (lower(nome));

COMMENT ON TABLE public.indicadores_360_chaves IS
  'Chaves de acesso a porta indicadores-360. Guarda apenas o sha256; a chave em si so aparece na emissao.';

ALTER TABLE public.indicadores_360_chaves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS indicadores_360_chaves_leitura_admin ON public.indicadores_360_chaves;
CREATE POLICY indicadores_360_chaves_leitura_admin
  ON public.indicadores_360_chaves
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

REVOKE ALL ON TABLE public.indicadores_360_chaves FROM PUBLIC;
REVOKE ALL ON TABLE public.indicadores_360_chaves FROM anon, authenticated;
GRANT ALL    ON TABLE public.indicadores_360_chaves TO service_role;

CREATE OR REPLACE VIEW public.indicadores_360_chaves_publicas
WITH (security_invoker = false) AS
SELECT id, nome, ativo, criado_em, revogado_em, ultimo_acesso_em
  FROM public.indicadores_360_chaves
 WHERE public.has_role(auth.uid(), 'admin'::app_role);

COMMENT ON VIEW public.indicadores_360_chaves_publicas IS
  'Cadastro de chaves da porta indicadores-360 sem o hash. Visivel apenas para admin.';

REVOKE ALL ON TABLE public.indicadores_360_chaves_publicas FROM PUBLIC;
REVOKE ALL ON TABLE public.indicadores_360_chaves_publicas FROM anon, authenticated;
GRANT SELECT ON TABLE public.indicadores_360_chaves_publicas TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Emitir e revogar (admin).
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: le e grava indicadores_360_chaves, que tem RLS e nenhum
-- GRANT para authenticated; sem definer o emissor nao consegue gravar a chave.
CREATE OR REPLACE FUNCTION public.indicadores_360_chave_emitir(p_nome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

REVOKE ALL ON FUNCTION public.indicadores_360_chave_emitir(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.indicadores_360_chave_emitir(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.indicadores_360_chave_emitir(text) TO authenticated, service_role;

-- SECURITY DEFINER justificado: mesma tabela com RLS; o revogador precisa gravar onde o
-- usuario comum nao tem GRANT.
CREATE OR REPLACE FUNCTION public.indicadores_360_chave_revogar(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'so o administrador revoga chave de indicadores'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.indicadores_360_chaves
     SET ativo = false, revogado_em = now()
   WHERE id = p_id AND ativo;

  RETURN FOUND;
END
$fn$;

REVOKE ALL ON FUNCTION public.indicadores_360_chave_revogar(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.indicadores_360_chave_revogar(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.indicadores_360_chave_revogar(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. O calculo. So agregado, lido das tabelas que ja existem.
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: le cron.job_run_details e carrier_api_calls, que nao tem
-- GRANT de leitura para authenticated; a porta expoe so o agregado.
CREATE OR REPLACE FUNCTION public.indicadores_360_loggi_calcular(desde timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

COMMENT ON FUNCTION public.indicadores_360_loggi_calcular(timestamptz) IS
  'Monta o envelope indicadores-360 do Loggi. Interna: quem chama de fora e so a porta, que exige a chave.';

REVOKE ALL ON FUNCTION public.indicadores_360_loggi_calcular(timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.indicadores_360_loggi_calcular(timestamptz) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.indicadores_360_loggi_calcular(timestamptz) TO service_role;

-- ---------------------------------------------------------------------------
-- 4. A porta. Unica funcao que o Promo 360 alcanca.
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: a porta roda para anon/authenticated e precisa ler a tabela
-- de chaves (RLS) para validar o hash; expoe apenas o envelope do calculo.
CREATE OR REPLACE FUNCTION public.indicadores_360_loggi(desde timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

COMMENT ON FUNCTION public.indicadores_360_loggi(timestamptz) IS
  'Porta indicadores-360 do Loggi Flow. GET com o cabecalho X-Indicadores-Chave; sem chave devolve 42501 (401 no PostgREST).';

REVOKE ALL ON FUNCTION public.indicadores_360_loggi(timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.indicadores_360_loggi(timestamptz) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.indicadores_360_loggi(timestamptz) TO anon, authenticated, service_role;
