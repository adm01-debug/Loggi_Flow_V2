CREATE OR REPLACE FUNCTION public.rebuild_sla_alerts()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_agora      timestamptz := now();
  v_resolvidos integer := 0;
  v_proximos   integer := 0;
  v_vencidos   integer := 0;
  v_parados    integer := 0;
BEGIN
  -- (a) fecha o que deixou de ser verdade
  -- O CASE responde "a condicao deste alerta ainda vale?". Se nao valer, o alerta fecha —
  -- inclusive quando o prazo proximo venceu (vira `violated` no mesmo passo) e quando a
  -- entrega voltou a se movimentar. Alerta de tipo desconhecido (criado a mao) fica fora do
  -- UPDATE: quem criou resolve.
  UPDATE public.sla_alerts a
     SET resolved_at = v_agora
   WHERE a.resolved_at IS NULL
     AND a.alert_type IN ('near_deadline', 'violated', 'status_stuck')
     AND NOT EXISTS (
       SELECT 1
         FROM public.entregas e
        WHERE e.id = a.freight_id
          AND e.deleted_at IS NULL
          AND e.status::text NOT IN ('entregue', 'finalizado')
          AND CASE a.alert_type
                WHEN 'near_deadline' THEN
                  e.previsao_entrega IS NOT NULL
                  AND e.previsao_entrega >= v_agora
                  AND e.previsao_entrega < v_agora + interval '24 hours'
                WHEN 'violated' THEN
                  e.previsao_entrega IS NOT NULL
                  AND e.previsao_entrega < v_agora
                WHEN 'status_stuck' THEN
                  e.updated_at < v_agora - CASE
                    WHEN e.status::text = 'aguardando_producao' THEN interval '7 days'
                    ELSE interval '3 days'
                  END
                ELSE false
              END
     );
  GET DIAGNOSTICS v_resolvidos = ROW_COUNT;

  -- (b) prazo próximo: entra nas próximas 24h
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'near_deadline',
         'warning',
         format('Entrega %s vence em até 24h (previsão %s)',
                e.numero_entrega,
                to_char(e.previsao_entrega, 'DD/MM HH24:MI'))
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.previsao_entrega IS NOT NULL
     AND e.previsao_entrega >= v_agora
     AND e.previsao_entrega < v_agora + interval '24 hours'
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'near_deadline'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_proximos = ROW_COUNT;

  -- (c) prazo vencido
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'violated',
         'critical',
         format('Entrega %s com previsão vencida desde %s',
                e.numero_entrega,
                to_char(e.previsao_entrega, 'DD/MM HH24:MI'))
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.previsao_entrega IS NOT NULL
     AND e.previsao_entrega < v_agora
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'violated'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_vencidos = ROW_COUNT;

  -- (d) sem movimentação
  INSERT INTO public.sla_alerts (freight_id, alert_type, severity, message)
  SELECT e.id,
         'status_stuck',
         'warning',
         format('Entrega %s sem movimentação há %s dias (status %s)',
                e.numero_entrega,
                (extract(epoch FROM (v_agora - e.updated_at)) / 86400)::int,
                e.status::text)
    FROM public.entregas e
   WHERE e.deleted_at IS NULL
     AND e.status::text NOT IN ('entregue', 'finalizado')
     AND e.updated_at < v_agora - CASE
           WHEN e.status::text = 'aguardando_producao' THEN interval '7 days'
           ELSE interval '3 days'
         END
     AND NOT EXISTS (
       SELECT 1 FROM public.sla_alerts a
        WHERE a.freight_id = e.id
          AND a.alert_type = 'status_stuck'
          AND a.resolved_at IS NULL
     );
  GET DIAGNOSTICS v_parados = ROW_COUNT;

  RETURN jsonb_build_object(
    'resolved', v_resolvidos,
    'near_deadline', v_proximos,
    'violated', v_vencidos,
    'status_stuck', v_parados
  );
END;
$function$
