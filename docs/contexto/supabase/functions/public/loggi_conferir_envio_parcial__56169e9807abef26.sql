CREATE OR REPLACE FUNCTION public.loggi_conferir_envio_parcial(_entrega_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pedido text;
  v_item record;
  v_total numeric;
  v_ja_saiu numeric;
  v_autorizado numeric;
  v_falta jsonb := '[]'::jsonb;
  v_sem_total jsonb := '[]'::jsonb;
  v_tem_item boolean := false;
  v_parcial boolean := false;
  v_fecha boolean;
  v_remessa_toda jsonb := '[]'::jsonb;
  v_negado jsonb := '[]'::jsonb;
  v_igual_total jsonb := '[]'::jsonb;
  v_pend record;
begin
  -- Base sem as pecas do despacho (pedido_itens e autorizacoes): nao ha
  -- total nem autorizacao a conferir; a remessa nao e recusada por aqui.
  if to_regclass('public.pedido_itens') is null
     or to_regclass('public.envio_parcial_autorizacoes') is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

  if v_pedido is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  -- Pedido sem total formalizado: o sistema ainda nao sabe o que fecha.
  if not exists (select 1 from public.pedido_itens t where t.pedido_id = v_pedido and t.cancelado_em is null) then
    return jsonb_build_object('completo', false, 'motivo', 'total do pedido nao recebido (pedido.formalizado)', 'itens', '[]'::jsonb);
  end if;

  for v_item in
    select i.champions_item_id, sum(i.quantidade) as quantidade
      from public.entrega_itens i
     where i.entrega_id = _entrega_id
     group by i.champions_item_id
  loop
    v_tem_item := true;

    -- Quantidade e inteira (contrato): fracao na remessa e recusada com
    -- motivo proprio, em vez de arredondar a conta.
    if v_item.quantidade <> trunc(v_item.quantidade) then
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'fracionado', to_char(v_item.quantidade, 'FM999999999999999990.99'));
      v_parcial := true;
      continue;
    end if;

    select coalesce(sum(t.quantidade), 0) into v_total
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.champions_item_id = v_item.champions_item_id
       and t.cancelado_em is null;
    v_total := coalesce(v_total, 0);

    if v_total = 0 then
      v_sem_total := v_sem_total || to_jsonb(v_item.champions_item_id);
      continue;
    end if;

    -- ja saiu = soma de TODAS as remessas ja despachadas do pedido menos esta
    -- (inclusive a que levou o total do item): o que ja saiu nao sai de novo.
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');
    v_ja_saiu := coalesce(v_ja_saiu, 0);

    select coalesce(sum(a.quantidade), 0) into v_autorizado
      from public.envio_parcial_autorizacoes a
     where a.champions_pedido_id = v_pedido
       and a.champions_item_id = v_item.champions_item_id
       and a.cancelada_em is null;
    v_autorizado := coalesce(v_autorizado, 0);

    -- O autorizado vale o menor entre o autorizado e o total atual
    -- (pedido.alterado reduz o total: o que passou do total nao vale).
    v_autorizado := least(v_autorizado, v_total);

    if v_ja_saiu + v_item.quantidade > v_total then
      -- Passou do total: e sempre parcial (o total do pedido nao permite).
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_total)::text);
    elsif v_ja_saiu + v_item.quantidade < v_total then
      -- Remessa nao leva o total do item: so passa se o que ja saiu mais
      -- esta remessa couber no autorizado. O pedido pode sair em partes.
      v_parcial := true;
      if v_ja_saiu + v_item.quantidade > v_autorizado then
        v_falta := v_falta || jsonb_build_object(
          'champions_item_id', v_item.champions_item_id,
          'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_autorizado)::text);
        v_negado := v_negado || to_jsonb(v_item.champions_item_id);
      else
        v_remessa_toda := v_remessa_toda || to_jsonb(v_item.champions_item_id);
      end if;
    else
      v_igual_total := v_igual_total || to_jsonb(v_item.champions_item_id);
    end if;
  end loop;

  if not v_tem_item then
    return jsonb_build_object(
      'completo', false,
      'motivo', 'remessa sem itens',
      'sem_total', '[]'::jsonb,
      'itens', '[]'::jsonb);
  end if;

  -- Item da remessa que chega exatamente ao total do proprio item: so sai
  -- sem autorizacao quando TODOS os itens do pedido fecham com esta remessa
  -- (remessa que fecha o pedido). Se o pedido nao fecha, vale a regra do
  -- parcial: o que ja saiu mais esta remessa tem de caber no autorizado.
  v_fecha := true;
  for v_pend in
    select t.champions_item_id,
           t.quantidade::numeric as total,
           coalesce((select sum(x.quantidade)
                       from public.entrega_itens x
                       join public.entregas e on e.id = x.entrega_id
                      where e.champions_pedido_id = v_pedido
                        and x.champions_item_id = t.champions_item_id
                        and e.deleted_at is null
                        and (e.id = _entrega_id
                             or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.cancelado_em is null
  loop
    if v_pend.ja_todos < v_pend.total then
      v_fecha := false;
    end if;
  end loop;
  for v_pend in
    select (j.value #>> '{}') as item
      from jsonb_array_elements(v_igual_total) j
  loop
    select coalesce(sum(t.quantidade), 0) into v_total
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.champions_item_id = v_pend.item
       and t.cancelado_em is null;
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_pend.item
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');
    select coalesce(sum(a.quantidade), 0) into v_autorizado
      from public.envio_parcial_autorizacoes a
     where a.champions_pedido_id = v_pedido
       and a.champions_item_id = v_pend.item
       and a.cancelada_em is null;
    v_autorizado := least(coalesce(v_autorizado, 0), v_total);
    if not v_fecha and coalesce(v_ja_saiu, 0) + coalesce((select sum(i.quantidade)
                                            from public.entrega_itens i
                                           where i.entrega_id = _entrega_id
                                             and i.champions_item_id = v_pend.item), 0)
         > v_autorizado then
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_pend.item,
        'falta_autorizar', (coalesce(v_ja_saiu, 0)
                            + coalesce((select sum(i.quantidade)
                                          from public.entrega_itens i
                                         where i.entrega_id = _entrega_id
                                           and i.champions_item_id = v_pend.item), 0)
                            - v_autorizado)::text);
    end if;
  end loop;

  -- 'fecha' = todos os itens do pedido atingem o total com esta remessa.
  -- So entao o resto pode sair sem autorizacao (contrato E382, secao 4).
  v_fecha := true;
  for v_item in
    select t.champions_item_id,
           t.quantidade::numeric as total,
           coalesce((select sum(x.quantidade)
                       from public.entrega_itens x
                       join public.entregas e on e.id = x.entrega_id
                      where e.champions_pedido_id = v_pedido
                        and x.champions_item_id = t.champions_item_id
                        and e.deleted_at is null
                        and (e.id = _entrega_id
                             or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.cancelado_em is null
  loop
    if v_item.ja_todos < v_item.total then
      v_fecha := false;
    end if;
  end loop;

  -- Itens que chegaram exatamente ao total e nao foram para a falta
  -- contam como cobertos (o autorizado cobriu): o pedido fecha e eles nao
  -- pedem o resto do pedido.
  if not v_fecha then
    for v_pend in
      select (j.value #>> '{}') as item
        from jsonb_array_elements(v_igual_total) j
    loop
        if not exists (select 1 from jsonb_array_elements(v_falta) y
                      where y->>'champions_item_id' = v_pend.item)
         and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r
                          where r = to_jsonb(v_pend.item))
      then
        v_remessa_toda := v_remessa_toda || to_jsonb(v_pend.item);
      end if;
    end loop;
  end if;

  -- Pedido que nao fecha e item da remessa que nao cabe no autorizado
  -- (nenhum item da remessa ficou coberto): aponta o que falta do pedido,
  -- sem repetir o item ja apontado nem o item que a remessa levou ao total.
  -- Assim a recusa diz qual item falta e quanto falta autorizar.
  if not v_fecha
     and exists (select 1 from jsonb_array_elements(v_negado) r)
     and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r) then
    for v_item in
      select t.champions_item_id,
             t.quantidade::numeric as total,
             coalesce((select sum(x.quantidade)
                         from public.entrega_itens x
                         join public.entregas e on e.id = x.entrega_id
                        where e.champions_pedido_id = v_pedido
                          and x.champions_item_id = t.champions_item_id
                          and e.deleted_at is null
                          and (e.id = _entrega_id
                               or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
        from public.pedido_itens t
       where t.pedido_id = v_pedido
         and t.cancelado_em is null
    loop
      if v_item.ja_todos < v_item.total
         and not exists (select 1 from jsonb_array_elements(v_falta) y
                          where y->>'champions_item_id' = v_item.champions_item_id)
         and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r
                          where r = to_jsonb(v_item.champions_item_id))
      then
        v_falta := v_falta || jsonb_build_object(
          'champions_item_id', v_item.champions_item_id,
          'falta_autorizar', (v_item.total - v_item.ja_todos)::text);
      end if;
    end loop;
  end if;

  -- 'fecha' = todos os itens do pedido com o que ja saiu mais esta remessa
  -- no total. Se ha item da remessa igual ao total e o pedido nao fecha,
  -- ele so passa se couber no autorizado (ja contabilizado acima).
  return jsonb_build_object(
    'completo', v_fecha and jsonb_array_length(v_falta) = 0 and jsonb_array_length(v_sem_total) = 0,
    'fecha', v_fecha,
    'parcial', v_parcial,
    'sem_total', v_sem_total,
    'itens', v_falta);
end;
$function$
