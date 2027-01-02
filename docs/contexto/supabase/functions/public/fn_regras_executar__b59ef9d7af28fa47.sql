CREATE OR REPLACE FUNCTION public.fn_regras_executar(p_entity_type text, p_entity_id uuid, p_trigger text, p_dados jsonb)
 RETURNS void
 LANGUAGE plpgsql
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
$function$
