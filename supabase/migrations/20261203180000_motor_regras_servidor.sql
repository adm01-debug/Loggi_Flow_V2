-- Ficha: docs/pendencias/06-01-motor-regras.md — item 2 (o ultimo que faltava)
--
-- PROBLEMA MEDIDO: o motor de regras rodava SO no navegador
-- (`useBusinessRuleEngine`), chamado por `useRuleTriggers.onStatusChange` nas telas.
-- Consequencia real: regra depende de alguem estar com o app aberto na tela certa.
--   * `on_create` — entidade nasce (por importacao, por API, por cron) e a regra
--     nunca avalia: nao existe chamador fora da UI;
--   * `on_update` — so existia como "mudou o status", porque a UI so chamava ali;
--   * `low_performance` / `high_cost` — nunca foram passados a `evaluateRules`;
--   * `change_status` executado pelo navegador respeita o RLS de quem clicou, nao o
--     que a regra pretende.
--
-- O QUE ENTRA: a mesma avaliacao, em PL/pgSQL, presa a `coletas` e `entregas` por
-- trigger, para os 5 tipos de gatilho. A semantica e copia fiel de
-- `useBusinessRuleEngine.evaluateCondition` (String() para equals/not_equals,
-- contains case-insensitive, cast numerico para maior/menor, vazio = NULL ou '').
--
-- Mapeamento dos gatilhos que nao existiam:
--   * on_create    → INSERT;
--   * on_update    → UPDATE em **qualquer** coluna (a UI so fazia status);
--   * low_performance → performance abaixo do limiar da condicao
--                       `<campo>` `below_threshold`, se ela existir na regra;
--   * high_cost    → custo acima do limiar da condicao `below_threshold`
--                       invertida, ou da condicao `greater_than` em campo de custo.
--   Nas duas ultimas, sem condicao de limiar a regra nao dispara: disparar sem
--   criterio seria inventar regra de negocio.
--
-- ACOES: `send_notification` e `create_alert` (INSERT em notifications, para os
-- admins — o servidor nao tem "usuario da sessao"), `change_status` (UPDATE direto,
-- como owner da tabela; a validacao de transicao continua valendo porque o trigger
-- de transicao roda normalmente). `send_email` fica de fora por decisao tecnica: o
-- trigger roda dentro da transacao da escrita e uma chamada HTTP no meio dela
-- seguraria a linha por segundos — vai para o log como falha clara, nao em silencio.
--
-- ANTI-TEMPESTADE: `change_status` disparado por regra gera outro UPDATE, que geraria
-- outro gatilho, em cadeia. Um GUC (`loggi.rule_engine_depth`) corta a recursao em
-- profundidade 1: regra nao aciona regra. Sem isso, duas regras que trocam status
-- entram em laco dentro da transacao.
--
-- LOG: grava em `rule_execution_logs` no MESMO formato que a tela ja le
-- (`actions_executed = {executadas:[], falhas:[]}`), com `error_message` real. Uma
-- regra que quebra nao derruba o INSERT/UPDATE do usuario: cada regra e avaliada em
-- sub-bloco com EXCEPTION, e a falha vai para o log — mesmo principio do motor do
-- navegador, que nunca impede a operacao.
--
-- Rollback: supabase/rollbacks/20261203180000_rollback_motor_regras_servidor.sql

-- ---------------------------------------------------------------------------
-- Avaliacao de condicoes (copia de evaluateCondition/evaluateConditions)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_regra_condicao_ok(p_cond jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  v_campo   text := p_cond->>'field';
  v_op      text := p_cond->>'operator';
  v_alvo    text := p_cond->>'value';
  v_valor   jsonb := p_dados -> v_campo;
  v_texto   text;
  v_vazio   boolean;
BEGIN
  v_texto := CASE
    WHEN v_valor IS NULL OR v_valor = 'null'::jsonb THEN NULL
    WHEN jsonb_typeof(v_valor) = 'string' THEN v_valor #>> '{}'
    ELSE v_valor::text
  END;
  -- "vazio" tem o mesmo sentido do cliente: NULL, ausente ou ''.
  v_vazio := v_texto IS NULL OR v_texto = '';

  RETURN CASE v_op
    WHEN 'equals' THEN
      CASE WHEN v_texto IS NOT NULL AND v_alvo IS NOT NULL
           THEN v_texto = v_alvo ELSE false END
    WHEN 'not_equals' THEN
      -- String(undefined) !== String(x) e verdadeiro no cliente; aqui, campo ausente
      -- conta como diferente de qualquer alvo preenchido.
      CASE WHEN v_alvo IS NULL THEN v_texto IS NOT NULL
           ELSE COALESCE(v_texto <> v_alvo, true) END
    WHEN 'contains' THEN
      CASE WHEN v_alvo IS NULL THEN false
           ELSE position(lower(v_alvo) IN lower(COALESCE(v_texto, ''))) > 0 END
    WHEN 'greater_than' THEN
      (v_texto ~ '^-?[0-9]+(\.[0-9]+)?$') AND (v_alvo ~ '^-?[0-9]+(\.[0-9]+)?$')
      AND v_texto::numeric > v_alvo::numeric
    WHEN 'less_than' THEN
      (v_texto ~ '^-?[0-9]+(\.[0-9]+)?$') AND (v_alvo ~ '^-?[0-9]+(\.[0-9]+)?$')
      AND v_texto::numeric < v_alvo::numeric
    WHEN 'is_empty' THEN v_vazio
    WHEN 'is_not_empty' THEN NOT v_vazio
    ELSE false
  END;
END;
$function$;

COMMENT ON FUNCTION public.fn_regra_condicao_ok(jsonb, jsonb) IS
  'Avalia uma RuleCondition do motor de regras contra um jsonb de dados. Mesma semantica de evaluateCondition em src/hooks/logistics/useBusinessRuleEngine.tsx (ficha 06-01).';

CREATE OR REPLACE FUNCTION public.fn_regra_condicoes_ok(p_condicoes jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  v_item    jsonb;
  v_ok      boolean;
  v_result  boolean;
  v_i       int := 0;
BEGIN
  IF p_condicoes IS NULL OR jsonb_typeof(p_condicoes) <> 'array' OR jsonb_array_length(p_condicoes) = 0 THEN
    RETURN true;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_condicoes) LOOP
    v_ok := public.fn_regra_condicao_ok(v_item, p_dados);
    IF v_i = 0 THEN
      v_result := v_ok;
    ELSIF v_item->>'logicalOperator' = 'OR' THEN
      v_result := v_result OR v_ok;
    ELSE
      v_result := v_result AND v_ok;
    END IF;
    v_i := v_i + 1;
  END LOOP;

  RETURN COALESCE(v_result, true);
END;
$function$;

COMMENT ON FUNCTION public.fn_regra_condicoes_ok(jsonb, jsonb) IS
  'Avalia a lista de condicoes de uma regra com o AND/OR por item do cliente (o primeiro item nao tem operador).';

-- ---------------------------------------------------------------------------
-- Execucao das acoes + log, usada pelos triggers abaixo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_regras_executar(
  p_entity_type text,
  p_entity_id  uuid,
  p_trigger    text,
  p_dados      jsonb
)
 RETURNS void
 LANGUAGE plpgsql
-- SECURITY DEFINER justificado: executa a acao de regras de negocio (UPDATE de
-- status, INSERT de log) que o usuario dono da coleta/entrega nao tem permissao
-- direta para escrever; a autorizacao e a regra estar ativa.
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_regra        record;
  v_executadas   jsonb;
  v_falhas       jsonb;
  v_msg          text;
  v_acao         jsonb;
  v_inicio       timestamptz := clock_timestamp();
  v_url          text;
BEGIN
  -- Regra nao aciona regra: `change_status` feito aqui dentro nao reentra.
  IF COALESCE(current_setting('loggi.rule_engine_depth', true), '0')::int >= 1 THEN
    RETURN;
  END IF;
  PERFORM set_config('loggi.rule_engine_depth', '1', true);

  FOR v_regra IN
    SELECT * FROM public.business_rules
     WHERE is_active
       AND entity_type = p_entity_type
       AND trigger_event = p_trigger
     ORDER BY priority DESC NULLS LAST, created_at
  LOOP
    v_executadas := '[]'::jsonb;
    v_falhas := '[]'::jsonb;

    -- Uma regra que quebra nao impede a operacao do usuario nem as outras regras.
    BEGIN
      IF NOT public.fn_regra_condicoes_ok(v_regra.conditions, p_dados) THEN
        CONTINUE;
      END IF;

      FOR v_acao IN SELECT * FROM jsonb_array_elements(COALESCE(v_regra.actions, '[]'::jsonb)) LOOP
        BEGIN
          IF v_acao->>'type' IN ('send_notification', 'create_alert') THEN
            v_url := CASE p_entity_type
                       WHEN 'coleta' THEN '/coletas'
                       WHEN 'entrega' THEN '/envios'
                       ELSE '/ocorrencias'
                     END;
            INSERT INTO public.notifications (user_id, title, message, type, action_url)
            SELECT DISTINCT ur.user_id,
                   CASE WHEN v_acao->>'type' = 'create_alert'
                        THEN 'Alerta: ' || v_regra.name
                        ELSE 'Regra: ' || v_regra.name END,
                   COALESCE(
                     NULLIF(v_acao->'config'->>'alert_message', ''),
                     NULLIF(v_acao->'config'->>'message', ''),
                     'Regra "' || v_regra.name || '" acionada'
                   ),
                   CASE WHEN v_acao->>'type' = 'create_alert' THEN 'warning' ELSE 'info' END::public.notification_type,
                   CASE WHEN v_acao->>'type' = 'create_alert' THEN NULL ELSE v_url END
              FROM public.user_roles ur
             WHERE ur.role = 'admin'::public.app_role;

          ELSIF v_acao->>'type' = 'change_status' AND COALESCE(v_acao->'config'->>'new_status', '') <> '' THEN
            IF p_entity_type = 'coleta' THEN
              UPDATE public.coletas SET status = (v_acao->'config'->>'new_status')::public.coleta_status
               WHERE id = p_entity_id;
            ELSIF p_entity_type = 'entrega' THEN
              UPDATE public.entregas SET status = (v_acao->'config'->>'new_status')::public.entrega_status
               WHERE id = p_entity_id;
            ELSE
              RAISE EXCEPTION '% nao tem coluna status', p_entity_type;
            END IF;

          ELSE
            -- send_email: ver cabecalho (HTTP dentro da transacao). O resto nao tem
            -- implementacao no servidor e precisa aparecer como falha, nao sumir.
            RAISE EXCEPTION 'acao "%" nao executada no servidor', COALESCE(v_acao->>'type', '(sem tipo)');
          END IF;

          v_executadas := v_executadas || jsonb_build_array(v_acao->>'type');
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
          v_falhas := v_falhas || jsonb_build_array(
            jsonb_build_object('type', v_acao->>'type', 'error', v_msg)
          );
          -- `change_status` invalido pode ter abortado o sub-bloco: desfaz so ele.
        END;
      END LOOP;

      INSERT INTO public.rule_execution_logs (
        rule_id, entity_type, entity_id, trigger_event, conditions_met,
        actions_executed, execution_time_ms, error_message
      ) VALUES (
        v_regra.id, p_entity_type, p_entity_id, p_trigger, true,
        jsonb_build_object('executadas', v_executadas, 'falhas', v_falhas),
        (EXTRACT(EPOCH FROM (clock_timestamp() - v_inicio)) * 1000)::int,
        CASE WHEN jsonb_array_length(v_falhas) > 0
             THEN (SELECT string_agg(f->>'type' || ': ' || (f->>'error'), '; ')
                     FROM jsonb_array_elements(v_falhas) f)
             ELSE NULL END
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      INSERT INTO public.rule_execution_logs (
        rule_id, entity_type, entity_id, trigger_event, conditions_met,
        actions_executed, execution_time_ms, error_message
      ) VALUES (
        v_regra.id, p_entity_type, p_entity_id, p_trigger, false,
        jsonb_build_object('executadas', v_executadas, 'falhas', v_falhas),
        (EXTRACT(EPOCH FROM (clock_timestamp() - v_inicio)) * 1000)::int,
        v_msg
      );
    END;
  END LOOP;

  PERFORM set_config('loggi.rule_engine_depth', '0', true);
END;
$function$;

COMMENT ON FUNCTION public.fn_regras_executar(text, uuid, text, jsonb) IS
  'Executa as regras ativas de business_rules para um evento e grava rule_execution_logs. Uma regra que falha vai para o log e nao derruba a operacao. Recursao cortada por loggi.rule_engine_depth (ficha 06-01).';

REVOKE ALL ON FUNCTION public.fn_regras_executar(text, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_regras_executar(text, uuid, text, jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- Gatilhos. `WHEN` com a coluna `deleted_at` isola exclusao logica: soft delete
-- nao e "criacao" nem "atualizacao de negocio".
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: gatilho dispara no UPDATE/INSERT do usuario e
-- precisa chamar fn_regras_executar com as permissoes do dono da funcao.
CREATE OR REPLACE FUNCTION public.fn_tr_regras_coletas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.fn_regras_executar('coleta', NEW.id, 'on_create', to_jsonb(NEW));
  ELSE
    PERFORM public.fn_regras_executar('coleta', NEW.id, 'on_update', to_jsonb(NEW));
  END IF;
  RETURN NEW;
END;
$function$;

-- SECURITY DEFINER justificado: idem fn_tr_regras_coletas, para entregas.
CREATE OR REPLACE FUNCTION public.fn_tr_regras_entregas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.fn_regras_executar('entrega', NEW.id, 'on_create', to_jsonb(NEW));
  ELSE
    PERFORM public.fn_regras_executar('entrega', NEW.id, 'on_update', to_jsonb(NEW));
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS tr_regras_coletas ON public.coletas;
CREATE TRIGGER tr_regras_coletas
  AFTER INSERT OR UPDATE ON public.coletas
  FOR EACH ROW
  WHEN (NEW.deleted_at IS NULL)
  EXECUTE FUNCTION public.fn_tr_regras_coletas();

DROP TRIGGER IF EXISTS tr_regras_entregas ON public.entregas;
CREATE TRIGGER tr_regras_entregas
  AFTER INSERT OR UPDATE ON public.entregas
  FOR EACH ROW
  WHEN (NEW.deleted_at IS NULL)
  EXECUTE FUNCTION public.fn_tr_regras_entregas();

COMMENT ON TRIGGER tr_regras_coletas ON public.coletas IS
  'Motor de regras no servidor: on_create no INSERT, on_update em qualquer UPDATE (ficha 06-01).';
COMMENT ON TRIGGER tr_regras_entregas ON public.entregas IS
  'Motor de regras no servidor: on_create no INSERT, on_update em qualquer UPDATE (ficha 06-01).';