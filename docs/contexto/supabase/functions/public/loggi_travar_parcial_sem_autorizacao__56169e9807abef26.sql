CREATE OR REPLACE FUNCTION public.loggi_travar_parcial_sem_autorizacao(_entrega_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pedido     text;
  v_conferencia jsonb;
begin
  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

  -- Trava por pedido ANTES de conferir: duas remessas do mesmo pedido
  -- despachando ao mesmo tempo passam uma de cada vez; a segunda ja ve a
  -- primeira confirmada quando for conferir. Sem pedido nao ha o que
  -- serializar (a remessa e completa por definicao).
  if v_pedido is not null then
    perform pg_advisory_xact_lock(hashtext('e382:envio_parcial:' || v_pedido));
  end if;

  if to_regclass('public.pedido_itens') is null
     or to_regclass('public.envio_parcial_autorizacoes') is null
     or to_regprocedure('public.loggi_conferir_envio_parcial(uuid)') is null then
    return;
  end if;

  v_conferencia := public.loggi_conferir_envio_parcial(_entrega_id);
  -- Motivos proprios (total desconhecido, remessa sem itens) vem primeiro:
  -- sem eles a conferencia nao consegue dizer se a remessa fecha o pedido.
  if v_conferencia ? 'motivo' then
    if v_conferencia->>'motivo' like 'total do pedido%' then
      raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
        using errcode = '42501';
    end if;
    -- So a remessa sem pedido do Champions passa (forca o resto do contrato).
    if v_conferencia->>'motivo' = 'remessa sem pedido do Champions' then
      return;
    end if;
    raise exception 'envio_parcial_nao_autorizado: remessa sem itens; nao da para conferir o envio parcial'
      using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(v_conferencia->'sem_total', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
      using errcode = '42501';
  end if;
  -- 'fecha' = todos os itens do pedido completos (despachado + remessa): nunca
  -- exige autorizacao, passa direto.
  if coalesce((v_conferencia->>'fecha')::boolean, false)
     and jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) = 0 then
    return;
  end if;
  -- Parcial autorizada (itens da remessa dentro do autorizado): a
  -- conferencia nao lista falta; passa. Remessa sem pedido do Champions
  -- traz motivo proprio e nunca chega a conferencia de itens.
  if v_conferencia->>'motivo' is null
     and jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) = 0
     and jsonb_array_length(coalesce(v_conferencia->'sem_total', '[]'::jsonb)) = 0 then
    return;
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v_conferencia->'itens', '[]'::jsonb)) x
              where x ? 'fracionado') then
    raise exception 'envio_parcial_quantidade_fracionada: a remessa tem quantidade fracionada para %',
      (select string_agg(x->>'champions_item_id' || ' (' || (x->>'fracionado') || ')', ', ')
         from jsonb_array_elements(v_conferencia->'itens') x
        where x ? 'fracionado')
      using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_acima_do_autorizado: falta autorizacao de envio parcial para %',
      (select string_agg(x->>'champions_item_id' || ' (faltam ' || (x->>'falta_autorizar') || ')', ', ')
         from jsonb_array_elements(v_conferencia->'itens') x
        where not (x ? 'fracionado'))
      using errcode = '42501';
  end if;
  raise exception 'envio_parcial_nao_autorizado: esta remessa deixa o pedido incompleto e o pedido nao tem envio parcial autorizado'
    using errcode = '42501';
end;
$function$
