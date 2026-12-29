CREATE OR REPLACE FUNCTION public.loggi_aplicar_prazo_iniciado(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo      text;
  v_pedido    text;
  v_inicio    timestamptz;
  v_prometida date;
  v_sugerido  date;
  v_prior     text;
  v_dias      integer;
  v_alvo      uuid[];
begin
  select i.tipo,
         nullif(btrim(i.ids->>'champions_pedido_id'), ''),
         nullif(btrim(i.dados->>'contagem_iniciada_em'), '')::timestamptz,
         nullif(btrim(i.dados->>'entrega_prometida_ate'), '')::date,
         nullif(btrim(i.dados->>'despacho_limite_sugerido'), '')::date,
         nullif(btrim(i.dados->>'prioridade'), ''),
         nullif(btrim(i.dados->>'dias_uteis_prometidos'), '')::integer
    into v_tipo, v_pedido, v_inicio, v_prometida, v_sugerido, v_prior, v_dias
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_tipo is null or v_tipo not like 'pedido.prazo_iniciado%' then
    return false;
  end if;

  -- O contrato exige os quatro campos; sem eles nao ha prazo para gravar. O
  -- motivo fica registrado uma vez por evento, e o reprocessador tenta de novo.
  if v_pedido is null or v_prometida is null or v_sugerido is null or v_prior is null then
    perform public.loggi_registrar_falha(
      'pedido.prazo_iniciado',
      p_evento_id::text,
      'evento_incompleto: falta champions_pedido_id/entrega_prometida_ate/despacho_limite_sugerido/prioridade');
    return false;
  end if;

  -- Um pedido pode ter mais de uma remessa: o prazo vale para todas as que ainda
  -- nao foram entregues. Entrega ja entregue nao ganha prazo retroativo.
  select array_agg(e.id)
    into v_alvo
    from public.entregas e
   where e.champions_pedido_id = v_pedido
     and e.deleted_at is null
     and e.status <> 'entregue';

  if v_alvo is null then
    -- Romaneio/NF ainda nao vinculou a entrega: fica sem processado_em e o
    -- reprocessador aplica quando o vinculo chegar.
    perform public.loggi_registrar_falha(
      'pedido.prazo_iniciado',
      'pedido:' || v_pedido,
      'sem_entrega_vinculada');
    return false;
  end if;

  update public.entregas
     set prazo_iniciado_em        = coalesce(v_inicio, now()),
         entrega_prometida_ate    = v_prometida,
         despacho_limite_sugerido = v_sugerido,
         prioridade_prazo         = v_prior,
         dias_uteis_prometidos    = v_dias,
         -- O sugerido vira o confirmado enquanto a logistica nao se manifesta:
         -- assim a fila tem sempre uma data-limite acionavel.
         despacho_limite          = coalesce(despacho_limite, v_sugerido),
         updated_at               = now()
   where id = any (v_alvo);

  return true;
end;
$function$
