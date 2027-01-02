CREATE OR REPLACE FUNCTION public.loggi_vincular_romaneio(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_nf_id    text;
  v_pedido   text;
  v_entrega  uuid;
  v_atual    text;
  v_dados    jsonb;
  v_itens    jsonb;
begin
  select nullif(btrim(i.ids->>'finance_nf_id'), ''),
         nullif(btrim(i.ids->>'champions_pedido_id'), ''),
         i.dados
    into v_nf_id, v_pedido, v_dados
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  v_itens := coalesce(v_dados->'itens', '[]'::jsonb);

  if v_pedido is null then
    perform public.loggi_registrar_falha('romaneio.pronto', p_evento_id::text, 'sem_pedido_do_champions');
    return false;
  end if;

  if v_nf_id is not null then
    select e.id into v_entrega
      from public.entregas e
     where e.finance_nf_id = v_nf_id
       and e.deleted_at is null
     order by e.created_at
     limit 1;

    if v_entrega is null and v_nf_id ~ '^[0-9]+$' then
      select e.id into v_entrega
        from public.entregas e
       where e.nf_remessa = v_nf_id
         and e.deleted_at is null
       order by e.created_at
       limit 1;
    end if;
  end if;

  if v_entrega is null then
    perform public.loggi_registrar_falha('romaneio.pronto', coalesce(v_nf_id, p_evento_id::text),
                                         'sem_entrega_para_a_nf');
    return false;
  end if;

  select e.champions_pedido_id into v_atual
    from public.entregas e where e.id = v_entrega;

  if v_atual is not null and v_atual <> v_pedido then
    perform public.loggi_registrar_falha('romaneio.pronto', coalesce(v_nf_id, p_evento_id::text),
                                         'pedido_divergente_do_vinculo');
    return false;
  end if;

  update public.entregas
     set champions_pedido_id = coalesce(champions_pedido_id, v_pedido),
         finance_nf_id       = coalesce(finance_nf_id, v_nf_id),
         volumes             = coalesce(volumes, nullif(v_dados->>'volumes', '')::integer),
         peso_kg             = coalesce(peso_kg, nullif(v_dados->>'peso_total_kg', '')::numeric)
   where id = v_entrega;

  insert into public.entrega_itens (entrega_id, champions_item_id, quantidade, peso_kg)
  select v_entrega,
         i->>'champions_item_id',
         (i->>'quantidade')::numeric,
         nullif(i->>'peso_kg', '')::numeric
    from jsonb_array_elements(v_itens) i
   where nullif(i->>'champions_item_id', '') is not null
     and nullif(i->>'quantidade', '') is not null
  on conflict (entrega_id, champions_item_id)
  do update set quantidade = excluded.quantidade,
                peso_kg    = coalesce(excluded.peso_kg, public.entrega_itens.peso_kg);

  return true;
end;
$function$
