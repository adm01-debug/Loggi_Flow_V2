-- E699 (Loggi_Flow_V2): ocorrencia de transporte e TRABALHO, nao um registro parado.
--
-- Sintoma que isto resolve: o webhook da transportadora ja abria a ocorrencia
-- (supabase/functions/carrier-webhook-receiver), e a tela /ocorrencias ja mostrava a
-- lista. Mas ninguem ficava responsavel por ela: nao havia prazo, nao havia a quem
-- avisar, e fechar a ocorrencia era apagar a linha do jeito antigo. O vendedor
-- descobria o extravio pelo cliente.
--
-- O que entra (sem sistema externo, sem credencial nova):
--   1. public.ocorrencias ganha o ciclo de trabalho: prazo_em, aberta_por, encerrada_em,
--      encerrada_por e notificado_em. As colunas que a tela ja usa (responsavel_id,
--      acao_tomada, resolvida, data_resolucao) ficam como estao.
--   2. public.ocorrencia_abrir_tarefa(): quem tem pode_operar_ocorrencia (Logistica)
--      assume a ocorrencia, define o prazo em horas e fica como responsavel.
--   3. public.ocorrencia_encerrar(): fecha com SOLUCAO obrigatoria. Sem solucao nao
--      encerra -- e o que se conta ao cliente depois.
--   4. public.ocorrencias_prazo_vencido(): alimenta o selo "SAC vencido".
--   5. public.ocorrencia_cobrar_prazo(): reavisa quem esta responsavel quando o prazo
--      estoura. Cron 'e699-ocorrencia-cobra-prazo' a cada hora.
--
-- Sem DELETE: ocorrencia aberta por engano e cancelada com motivo (arquivar), como as
-- demais tabelas de negocio (E170). Sem dado de exemplo e sem teste aqui: teste fica
-- em supabase/tests, em banco descartavel (regra 9076 do mural).
--
-- Desfazer: supabase/rollbacks/20270101010000_rollback_e699_ocorrencia_vira_tarefa.sql

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. O que a producao ainda nao tem (medido na copia de 31/12 05:30)
-- -----------------------------------------------------------------------------
-- A main tem duas entregas que mexem em ocorrencias e a producao NAO recebeu:
--   20261227160200_responsavel_por_ocorrencia -> responsavel_id (10 colunas na
--      producao, contra 52 em entregas e 41 em coletas: so ocorrencias ficou para tras)
--   20261230090000_e170_arquivar_nao_apagar  -> deleted_at, deleted_by, delete_reason
-- Sem isto a E699 nao aplica ("column o.responsavel_id does not exist"). Repetir o
-- que ja existe e IF NOT EXISTS, entao onde ja foi aplicado nao muda nada.
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS delete_reason text;

CREATE INDEX IF NOT EXISTS idx_ocorrencias_responsavel_id
  ON public.ocorrencias (responsavel_id)
  WHERE responsavel_id IS NOT NULL;

DROP POLICY IF EXISTS "Responsavel no insert so por admin" ON public.ocorrencias;
CREATE POLICY "Responsavel no insert so por admin" ON public.ocorrencias
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (responsavel_id IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role));

-- -----------------------------------------------------------------------------
-- 1. O ciclo de trabalho na propria ocorrencia
-- -----------------------------------------------------------------------------
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS prazo_em timestamptz;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS aberta_por uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS encerrada_em timestamptz;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS encerrada_por uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS notificado_em timestamptz;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS avisos integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.ocorrencias.prazo_em IS
  'Prazo para resolver a ocorrencia. Nasce da RPC ocorrencia_abrir_tarefa.';
COMMENT ON COLUMN public.ocorrencias.encerrada_em IS
  'Quando a ocorrencia foi encerrada com solucao. NULL = em aberto.';
COMMENT ON COLUMN public.ocorrencias.notificado_em IS
  'Ultimo aviso ao responsavel de que o prazo estourou.';

CREATE INDEX IF NOT EXISTS idx_ocorrencias_prazo_aberto
  ON public.ocorrencias (prazo_em)
  WHERE encerrada_em IS NULL AND resolvida IS NOT TRUE;

CREATE INDEX IF NOT EXISTS idx_ocorrencias_entrega_aberta
  ON public.ocorrencias (entrega_id)
  WHERE encerrada_em IS NULL;

-- -----------------------------------------------------------------------------
-- 2. Quem opera ocorrencia
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: a RPC grava na ocorrencia e confere o PAPEL antes.
-- search_path vazio; execute revogado de public/anon.
CREATE OR REPLACE FUNCTION public.pode_operar_ocorrencia(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_user_id IS NOT NULL
     AND (public.has_role(p_user_id, 'admin'::public.app_role)
       OR public.has_role(p_user_id, 'user'::public.app_role));
$$;

REVOKE ALL ON FUNCTION public.pode_operar_ocorrencia(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pode_operar_ocorrencia(uuid) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Abrir a tarefa: alguem responde por ela e tem prazo
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_abrir_tarefa(
  p_ocorrencia_id uuid,
  p_responsavel_id uuid DEFAULT NULL,
  p_prazo_horas integer DEFAULT 48
)
RETURNS public.ocorrencias
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_abrir_tarefa(uuid, uuid, integer) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. Encerrar COM solucao
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_encerrar(
  p_ocorrencia_id uuid,
  p_solucao text
)
RETURNS public.ocorrencias
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.ocorrencia_encerrar(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_encerrar(uuid, text) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Quem esta com prazo estourado
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencias_prazo_vencido()
RETURNS TABLE (
  id uuid,
  entrega_id uuid,
  tipo_ocorrencia text,
  responsavel_id uuid,
  prazo_em timestamptz,
  horas_atraso numeric,
  avisos integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.id, o.entrega_id, o.tipo_ocorrencia, o.responsavel_id, o.prazo_em,
         round(extract(epoch FROM (now() - o.prazo_em)) / 3600.0, 1),
         o.avisos
    FROM public.ocorrencias o
   WHERE o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
     AND o.resolvida IS NOT TRUE
     AND o.prazo_em IS NOT NULL
     AND o.prazo_em < now()
     AND (public.pode_operar_ocorrencia(auth.uid())
          OR public.has_role(auth.uid(), 'admin'::public.app_role))
   ORDER BY o.prazo_em;
$$;

REVOKE ALL ON FUNCTION public.ocorrencias_prazo_vencido() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencias_prazo_vencido() TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Cobrar o prazo (cron)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ocorrencia_cobrar_prazo(p_limite integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_avisadas integer := 0;
  v_sem_alvo integer := 0;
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
    -- O aviso tem de SAIR. Se nao ha a quem avisar, nao se grava 'avisado':
    -- antes esta funcao so marcava notificado_em e o sistema dizia que avisou
    -- sem ter avisado ninguem.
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
  END LOOP;

  RETURN jsonb_build_object('avisadas', v_avisadas,
                            'sem_responsavel', v_sem_alvo,
                            'quando', now());
END;
$$;
-- Cobranca e do cron, nao do app: nem logado executa. No Supabase o PUBLIC
-- concede execute por padrao, entao revogar so de anon nao basta.
REVOKE ALL ON FUNCTION public.ocorrencia_cobrar_prazo(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencia_cobrar_prazo(integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 7. RLS: a Logistica le e escreve o ciclo so pelas RPCs
-- -----------------------------------------------------------------------------
-- A ocorrencia continua sendo criada pelo webhook (service_role) e pelos
-- autenticados como hoje. O que muda e o CICLO: quem trabalha a ocorrencia ve as
-- dela; a escrita do ciclo passa pelas RPCs (SECURITY DEFINER com checagem).
DROP POLICY IF EXISTS "Logistica ve as ocorrencias" ON public.ocorrencias;
CREATE POLICY "Logistica ve as ocorrencias"
  ON public.ocorrencias FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL
    AND (public.pode_operar_ocorrencia(auth.uid())
         OR responsavel_id = auth.uid())
  );

-- Cron: a cada hora cobra o prazo estourado. Sem pg_cron no ambiente (banco
-- descartavel, teste) a migration aplica e o cron fica para quando houver agendador.
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'e699-ocorrencia-cobra-prazo') THEN
    PERFORM cron.unschedule('e699-ocorrencia-cobra-prazo');
  END IF;
  PERFORM cron.schedule('e699-ocorrencia-cobra-prazo', '5 * * * *',
    $cmd$SELECT public.ocorrencia_cobrar_prazo(200);$cmd$);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'E699: cron nao agendado: %', sqlerrm;
END;
$cron$;

NOTIFY pgrst, 'reload schema';

COMMIT;
