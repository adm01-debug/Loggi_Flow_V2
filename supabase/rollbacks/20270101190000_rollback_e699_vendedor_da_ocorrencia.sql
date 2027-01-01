-- Desfazer da E699 (devolucao 01/01 19:44): a ocorrencia volta a nao saber o vendedor.
--
-- E9225: transacao unica. Quem roda: psql -v ON_ERROR_STOP=1 --single-transaction.
-- Regra do dono: nao derruba coluna com dado. Se ja existe ocorrencia com vendedor
-- vinculado, o vinculo e a prova de quem avisou quem -- recusa.
-- O aviso ja gravado na caixa (public.notifications) nao e apagado.

BEGIN;

DO $guarda$
DECLARE
  v_com_dado integer;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'ocorrencias'
                AND column_name = 'vendedor_id') THEN
    EXECUTE 'SELECT count(*) FROM public.ocorrencias WHERE vendedor_id IS NOT NULL' INTO v_com_dado;
    IF v_com_dado > 0 THEN
      RAISE EXCEPTION 'desfazer_recusado: % ocorrencia(s) com vendedor vinculado gravada', v_com_dado
        USING ERRCODE = '55000',
              HINT = 'O vinculo e a prova de quem foi avisado; limpe antes de desfazer.';
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'entregas'
                AND column_name = 'champions_vendedor_email') THEN
    EXECUTE 'SELECT count(*) FROM public.entregas WHERE champions_vendedor_email IS NOT NULL' INTO v_com_dado;
    IF v_com_dado > 0 THEN
      RAISE EXCEPTION 'desfazer_recusado: % entrega(s) com e-mail de vendedor gravado', v_com_dado
        USING ERRCODE = '55000',
              HINT = 'O e-mail gravado e dado do time; limpe antes de desfazer.';
    END IF;
  END IF;
END;
$guarda$;

DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'e699-ocorrencia-cobra-prazo') THEN
    PERFORM cron.unschedule('e699-ocorrencia-cobra-prazo');
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'E699 desfazer: cron nao encontrado: %', sqlerrm;
END;
$cron$;

-- Devolve a cobranca de prazo sem o vendedor (a versao da 20270101010000).
CREATE OR REPLACE FUNCTION public.ocorrencia_cobrar_prazo(p_limite integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_avisadas integer := 0;
  v_sem_alvo integer := 0;
  r record;
BEGIN
  FOR r IN
    SELECT o.id, o.tipo_ocorrencia, o.responsavel_id, o.entrega_id, o.coleta_id, o.prazo_em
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
      jsonb_build_object('ocorrencia_id', r.id, 'entrega_id', r.entrega_id,
                         'coleta_id', r.coleta_id, 'prazo_em', r.prazo_em, 'origem', 'e699')
    );
    UPDATE public.ocorrencias o
       SET notificado_em = now(), avisos = o.avisos + 1
     WHERE o.id = r.id;
    v_avisadas := v_avisadas + 1;
  END LOOP;
  RETURN jsonb_build_object('avisadas', v_avisadas, 'sem_responsavel', v_sem_alvo, 'quando', now());
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_cobrar_prazo(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_cobrar_prazo(integer) TO service_role;

DROP FUNCTION IF EXISTS public.ocorrencia_vinculo_automatico(integer);
DROP FUNCTION IF EXISTS public.ocorrencias_sem_vendedor();
DROP FUNCTION IF EXISTS public.ocorrencia_vendedor_definir(uuid, uuid);
DROP FUNCTION IF EXISTS public.ocorrencia_avisar_vendedor(uuid, text);
DROP FUNCTION IF EXISTS public.ocorrencia_abrir_tarefa(uuid, uuid, integer, uuid);

-- A abertura volta a ter o corpo da 20270101010000, sem aviso ao vendedor.
CREATE OR REPLACE FUNCTION public.ocorrencia_abrir_tarefa(
  p_ocorrencia_id uuid,
  p_responsavel_id uuid DEFAULT NULL,
  p_prazo_horas integer DEFAULT 48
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
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 OR v_oc.id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada)',
      p_ocorrencia_id USING ERRCODE = '55000';
  END IF;
  RETURN v_oc;
END;
$fn$;

REVOKE ALL ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) TO authenticated, service_role;

DROP INDEX IF EXISTS public.idx_ocorrencias_vendedor_id;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS vendedor_id;
ALTER TABLE public.entregas DROP COLUMN IF EXISTS champions_vendedor_email;

COMMIT;
