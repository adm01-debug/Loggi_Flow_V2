-- E699 (Loggi_Flow_V2), devolucao de 01/01 19:44, caminho (a): a ocorrencia passa a
-- saber QUEM E O VENDEDOR do pedido, e avisa esse vendedor na caixa dele no momento
-- em que a tarefa e aberta -- sem esperar o prazo estourar.
--
-- Por que a coluna e o caminho: a Loggi nao guarda o vendedor em lugar nenhum. O
-- pedido mora no Promo_Champions_V2.1, e os contratos de integracao ja o descrevem
-- como `champions_pedido_id` + `dp_colaborador_id` (o vendedor da carteira). A
-- entrega ja carrega `champions_pedido_id`; o que faltava era o vendedor chegar
-- ate a ocorrencia e o aviso existir.
--
-- O que entra:
--   1. public.ocorrencias.vendedor_id (uuid -> public.profiles). Nasce nula: o
--      webhook da transportadora nao conhece o vendedor.
--   2. public.ocorrencia_avisar_vendedor(): grava o aviso na caixa do vendedor.
--   3. public.ocorrencia_abrir_tarefa(4 argumentos): a assinatura de 3 continua e passa
--      a chamar esta. O vendedor e avisado na abertura, nao so no prazo estourado.
--   4. public.ocorrencia_vendedor_definir(): vincula, por usuario de login, o vendedor
--      do pedido a ocorrencia (e as abertas da mesma entrega).
--   5. public.ocorrencias_sem_vendedor(): quem ficou sem vendedor (o selo da tela).
--   6. public.ocorrencia_vinculo_automatico(): resolve o vendedor da entrega pelo
--      e-mail que o Champions publica (entregas.champions_vendedor_email).
--   7. public.ocorrencia_cobrar_prazo(): reavisa quem esta responsavel E o vendedor.
--
-- Sem vendedor vinculado o sistema nao fica mudo: a ocorrencia entra em
-- ocorrencias_sem_vendedor() e o resumo do cron devolve `sem_vendedor`. Nao se
-- inventa destinatario.
--
-- leitura restrita intencional: entregas.champions_vendedor_email motivo: e a chave do vinculo
--   automatico (vendedor da entrega). A coluna nasce sem grant a anon/authenticated: so a
--   funcao SECURITY DEFINER ocorrencia_vinculo_automatico e o service_role a leem.
-- SECURITY DEFINER justificado (ADR 0014): as funcoes abaixo gravam na caixa de
-- notificacoes de OUTRO usuario (o vendedor) e em colunas que a RLS de
-- `ocorrencias`/`notifications` nao deixa o chamador escrever. Todas conferem o
-- papel antes (`pode_operar_ocorrencia`) ou sao chamaveis so por service_role
-- (vinculo automatico e cron), e fixam `search_path = ''`.
--
-- Desfazer: supabase/rollbacks/20270101190000_rollback_e699_vendedor_da_ocorrencia.sql

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. O vendedor na ocorrencia
-- -----------------------------------------------------------------------------
ALTER TABLE public.ocorrencias
  ADD COLUMN IF NOT EXISTS vendedor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL;

COMMENT ON COLUMN public.ocorrencias.vendedor_id IS
  'Vendedor do pedido (perfil de login). Recebe o aviso na abertura da tarefa e no prazo estourado.';

CREATE INDEX IF NOT EXISTS idx_ocorrencias_vendedor_id
  ON public.ocorrencias (vendedor_id)
  WHERE vendedor_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. Gravar o aviso na caixa do vendedor (uma vez por ocorrencia e motivo)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_avisar_vendedor(
  p_ocorrencia_id uuid,
  p_motivo text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_oc public.ocorrencias;
  v_ja integer;
  v_entrega text;
BEGIN
  SELECT * INTO v_oc FROM public.ocorrencias WHERE id = p_ocorrencia_id;
  IF v_oc.id IS NULL OR v_oc.vendedor_id IS NULL OR v_oc.deleted_at IS NOT NULL THEN
    RETURN false;
  END IF;

  -- Abrir duas vezes a mesma tarefa nao enche a caixa do vendedor de repeticao.
  SELECT count(*) INTO v_ja
    FROM public.notifications n
   WHERE n.user_id = v_oc.vendedor_id
     AND n.metadata->>'ocorrencia_id' = v_oc.id::text
     AND n.metadata->>'motivo' = p_motivo;
  IF v_ja > 0 THEN
    RETURN false;
  END IF;

  SELECT e.numero_entrega INTO v_entrega FROM public.entregas e WHERE e.id = v_oc.entrega_id;

  INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
  VALUES (
    v_oc.vendedor_id,
    CASE p_motivo
      WHEN 'tarefa_aberta' THEN 'Ocorrencia aberta no seu pedido'
      ELSE 'Ocorrencia com prazo estourado'
    END,
    format('Entrega %s: %s. %s',
           coalesce(v_entrega, left(coalesce(v_oc.entrega_id::text, v_oc.coleta_id::text, 'sem vinculo'), 8)),
           coalesce(v_oc.tipo_ocorrencia, 'ocorrencia'),
           CASE p_motivo
             WHEN 'tarefa_aberta' THEN 'A Logistica assumiu e vai tratar.'
             ELSE 'O prazo passou; a Logistica esta tratando.'
           END),
    'warning'::public.notification_type,
    '/ocorrencias/' || v_oc.id::text,
    jsonb_build_object('ocorrencia_id', v_oc.id,
                       'entrega_id', v_oc.entrega_id,
                       'coleta_id', v_oc.coleta_id,
                       'motivo', p_motivo,
                       'origem', 'e699')
  );
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_avisar_vendedor(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_avisar_vendedor(uuid, text) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Abrir a tarefa, agora avisando o vendedor
-- -----------------------------------------------------------------------------
-- Sem DEFAULT no 4o argumento de proposito: com o padrao, chamar com 3 argumentos
-- casaria nas duas versoes e o Postgres recusaria ("not unique"). Os padroes ficam
-- na versao de 3, que delega para esta. O DROP e idempotente (na banco limpo,
-- "IF EXISTS"); o DROP da versao de 3 logo abaixo e que depende de a versao de 4
-- existir antes.
DROP FUNCTION IF EXISTS public.ocorrencia_abrir_tarefa(uuid, uuid, integer, uuid);
CREATE OR REPLACE FUNCTION public.ocorrencia_abrir_tarefa(
  p_ocorrencia_id uuid,
  p_responsavel_id uuid,
  p_prazo_horas integer,
  p_vendedor_id uuid
)
RETURNS public.ocorrencias
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_oc public.ocorrencias;
  v_resp uuid;
  v_vendedor uuid;
  v_linhas integer := 0;
BEGIN
  IF NOT public.pode_operar_ocorrencia(v_uid) THEN
    RAISE EXCEPTION 'sem_permissao: ocorrencia e do time de logistica' USING ERRCODE = '42501';
  END IF;

  IF p_prazo_horas IS NULL OR p_prazo_horas <= 0 OR p_prazo_horas > 720 THEN
    RAISE EXCEPTION 'prazo_invalido: informe entre 1 e 720 horas' USING ERRCODE = '22023';
  END IF;

  v_resp := COALESCE(p_responsavel_id, v_uid);
  v_vendedor := p_vendedor_id;

  UPDATE public.ocorrencias o
     SET responsavel_id = v_resp,
         vendedor_id = COALESCE(v_vendedor, o.vendedor_id),
         prazo_em = now() + make_interval(hours => p_prazo_horas),
         aberta_por = COALESCE(o.aberta_por, v_uid),
         notificado_em = NULL,
         avisos = 0
   WHERE o.id = p_ocorrencia_id
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
  RETURNING * INTO v_oc;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 OR v_oc.id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada)',
      p_ocorrencia_id USING ERRCODE = '55000';
  END IF;

  -- O vendedor sabe no mesmo instante em que a Logistica assume, nao so quando o
  -- prazo estoura. Sem vendedor vinculado, nada e gravado aqui.
  PERFORM public.ocorrencia_avisar_vendedor(v_oc.id, 'tarefa_aberta');

  RETURN v_oc;
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer, uuid) TO authenticated, service_role;

-- A assinatura que o app e o teste oficial ja usam: nada muda para quem chama.
-- Sai antes de entrar para nao haver duas candidatas durante o CREATE (as duas
-- ficariam com a mesma identidade de 3 argumentos).
DROP FUNCTION IF EXISTS public.ocorrencia_abrir_tarefa(uuid, uuid, integer);
CREATE OR REPLACE FUNCTION public.ocorrencia_abrir_tarefa(
  p_ocorrencia_id uuid,
  p_responsavel_id uuid DEFAULT NULL,
  p_prazo_horas integer DEFAULT 48
)
RETURNS public.ocorrencias
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.ocorrencia_abrir_tarefa($1, $2, $3, NULL::uuid);
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. Vincular o vendedor a ocorrencia (e as abertas da mesma entrega)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_vendedor_definir(
  p_ocorrencia_id uuid,
  p_vendedor_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_oc public.ocorrencias;
  v_entrega uuid;
  v_gravadas integer := 0;
BEGIN
  IF NOT public.pode_operar_ocorrencia(v_uid) THEN
    RAISE EXCEPTION 'sem_permissao: ocorrencia e do time de logistica' USING ERRCODE = '42501';
  END IF;

  IF p_vendedor_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_vendedor_id) THEN
    RAISE EXCEPTION 'vendedor_invalido: % nao e usuario da Loggi', p_vendedor_id
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_oc FROM public.ocorrencias WHERE id = p_ocorrencia_id;
  IF v_oc.id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_nao_encontrada: %', p_ocorrencia_id USING ERRCODE = '55000';
  END IF;

  v_entrega := v_oc.entrega_id;

  UPDATE public.ocorrencias o
     SET vendedor_id = p_vendedor_id
   WHERE (o.id = p_ocorrencia_id
          OR (v_entrega IS NOT NULL AND o.entrega_id = v_entrega))
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL;
  GET DIAGNOSTICS v_gravadas = ROW_COUNT;

  FOR v_oc IN
    SELECT o.* FROM public.ocorrencias o
     WHERE (o.id = p_ocorrencia_id
            OR (v_entrega IS NOT NULL AND o.entrega_id = v_entrega))
       AND o.deleted_at IS NULL
       AND o.encerrada_em IS NULL
       AND o.responsavel_id IS NOT NULL
  LOOP
    PERFORM public.ocorrencia_avisar_vendedor(v_oc.id, 'tarefa_aberta');
  END LOOP;

  RETURN v_gravadas;
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_vendedor_definir(uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_vendedor_definir(uuid, uuid) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Quem nao tem vendedor: o selo da tela e o resumo do cron
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencias_sem_vendedor()
RETURNS TABLE (
  id uuid,
  entrega_id uuid,
  tipo_ocorrencia text,
  champions_pedido_id text,
  aberta_em timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT o.id, o.entrega_id, o.tipo_ocorrencia, e.champions_pedido_id::text, o.created_at
    FROM public.ocorrencias o
    LEFT JOIN public.entregas e ON e.id = o.entrega_id
   WHERE o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
     AND o.vendedor_id IS NULL
     AND public.pode_operar_ocorrencia(auth.uid());
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencias_sem_vendedor() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencias_sem_vendedor() TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Vinculo automatico pelo e-mail que o Champions publica
-- -----------------------------------------------------------------------------
-- O pedido e do Champions; o vendedor chega aqui como `champions_vendedor_email`
-- (ids do Champions + e-mail do vendedor da carteira). O e-mail casa com
-- public.profiles.email -> o vendedor_id da ocorrencia. Quem nao tem perfil na
-- Loggi nao e vinculado: continua no selo `ocorrencias_sem_vendedor`.
ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS champions_vendedor_email text;

COMMENT ON COLUMN public.entregas.champions_vendedor_email IS
  'E-mail do vendedor do pedido, publicado pelo Promo_Champions_V2.1. Resolve ocorrencias.vendedor_id.';

CREATE OR REPLACE FUNCTION public.ocorrencia_vinculo_automatico(p_limite integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_vinculadas integer := 0;
  v_linhas integer := 0;
  v_vendedor uuid;
  v_sem_perfil integer := 0;
  r record;
BEGIN
  UPDATE public.ocorrencias o
     SET vendedor_id = (
           SELECT p.id
             FROM public.entregas e
             JOIN public.profiles p ON lower(btrim(p.email)) = lower(btrim(e.champions_vendedor_email))
            WHERE e.id = o.entrega_id
            LIMIT 1)
   WHERE o.vendedor_id IS NULL
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
     AND EXISTS (
           SELECT 1
             FROM public.entregas e
             JOIN public.profiles p ON lower(btrim(p.email)) = lower(btrim(e.champions_vendedor_email))
            WHERE e.id = o.entrega_id);
  GET DIAGNOSTICS v_vinculadas = ROW_COUNT;

  IF v_vinculadas > 0 THEN
    PERFORM public.ocorrencia_avisar_vendedor(o2.id, 'tarefa_aberta')
      FROM (SELECT DISTINCT o2.id
              FROM public.ocorrencias o2
             WHERE o2.vendedor_id IS NOT NULL
               AND o2.responsavel_id IS NOT NULL
               AND o2.deleted_at IS NULL
               AND o2.encerrada_em IS NULL
               AND o2.created_at <= now()
               AND o2.vendedor_id IN (
                     SELECT p.id FROM public.profiles p, public.entregas e
                      WHERE lower(btrim(p.email)) = lower(btrim(e.champions_vendedor_email)))) x
      CROSS JOIN LATERAL (SELECT x.id) o2;

  END IF;

  -- Quem o Champions mandou com e-mail e nao tem perfil na Loggi: fica no selo.
  SELECT count(*) INTO v_sem_perfil
    FROM public.ocorrencias o
    JOIN public.entregas e ON e.id = o.entrega_id
   WHERE o.vendedor_id IS NULL
     AND o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
     AND e.champions_vendedor_email IS NOT NULL
     AND btrim(e.champions_vendedor_email) <> ''
     AND NOT EXISTS (SELECT 1 FROM public.profiles p
                      WHERE lower(btrim(p.email)) = lower(btrim(e.champions_vendedor_email)));

  RETURN jsonb_build_object('vinculadas', v_vinculadas,
                            'sem_perfil', v_sem_perfil,
                            'quando', now());
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_vinculo_automatico(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_vinculo_automatico(integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 7. Cobrar o prazo: o vendedor tambem fica sabendo
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_cobrar_prazo(p_limite integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_avisadas integer := 0;
  v_sem_alvo integer := 0;
  v_vendedores integer := 0;
  r record;
BEGIN
  FOR r IN
    SELECT o.id,
           o.tipo_ocorrencia,
           o.responsavel_id,
           o.entrega_id,
           o.coleta_id,
           o.prazo_em
      FROM public.ocorrencias o
     WHERE o.deleted_at IS NULL
       AND o.encerrada_em IS NULL
       AND o.resolvida IS NOT TRUE
       AND o.prazo_em IS NOT NULL
       AND o.prazo_em < now()
       AND (o.notificado_em IS NULL OR o.notificado_em < now() - interval '6 hours')
     ORDER BY o.prazo_em
     LIMIT GREATEST(COALESCE(p_limite, 200), 0)
  LOOP
    -- O aviso tem de SAIR. Se nao ha a quem avisar, nao se grava 'avisado'.
    IF r.responsavel_id IS NULL THEN
      v_sem_alvo := v_sem_alvo + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
    VALUES (
      r.responsavel_id,
      'Ocorrencia com prazo estourado',
      format('A ocorrencia %s (%s) passou do prazo em %s. Abra e encerre com a solucao.',
             left(r.id::text, 8),
             coalesce(r.tipo_ocorrencia, 'sem tipo'),
             to_char(now() - r.prazo_em, 'DD "d" HH24 "h"')),
      'warning'::public.notification_type,
      '/ocorrencias/' || r.id::text,
      jsonb_build_object('ocorrencia_id', r.id,
                         'entrega_id', r.entrega_id,
                         'coleta_id', r.coleta_id,
                         'prazo_em', r.prazo_em,
                         'origem', 'e699')
    );

    -- So agora, com o aviso entregue na caixa da pessoa, marca que avisou.
    UPDATE public.ocorrencias o
       SET notificado_em = now(),
           avisos = o.avisos + 1
     WHERE o.id = r.id;
    v_avisadas := v_avisadas + 1;

    IF public.ocorrencia_avisar_vendedor(r.id, 'prazo_estourado') THEN
      v_vendedores := v_vendedores + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('avisadas', v_avisadas,
                            'sem_responsavel', v_sem_alvo,
                            'vendedores', v_vendedores,
                            'sem_vendedor', (SELECT count(*) FROM public.ocorrencias o WHERE o.deleted_at IS NULL AND o.encerrada_em IS NULL AND o.vendedor_id IS NULL),
                            'quando', now());
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_cobrar_prazo(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_cobrar_prazo(integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Cron: alem de cobrar o prazo, fecha o vinculo do vendedor sozinho
-- -----------------------------------------------------------------------------
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'e699-ocorrencia-cobra-prazo') THEN
    PERFORM cron.unschedule('e699-ocorrencia-cobra-prazo');
  END IF;
  PERFORM cron.schedule('e699-ocorrencia-cobra-prazo', '5 * * * *',
    $cmd$SELECT public.ocorrencia_vinculo_automatico(200); SELECT public.ocorrencia_cobrar_prazo(200);$cmd$);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'E699: cron nao agendado: %', sqlerrm;
END;
$cron$;

NOTIFY pgrst, 'reload schema';

COMMIT;