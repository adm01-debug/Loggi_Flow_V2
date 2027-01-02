CREATE OR REPLACE FUNCTION public.loggi_guardar_pedido_formalizado(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ids   jsonb;
  v_dados jsonb;
  v_pedido text;
  v_quantidade numeric;
  x jsonb;
  v_motivo text;
begin
  select i.ids, i.dados into v_ids, v_dados
    from public.evento_inbox i
   where i.evento_id = p_evento_id;
  if v_dados is null then
    return false;
  end if;
  if coalesce(v_dados->>'assunto', '') not in ('', 'formalizado')
     and v_dados->>'assunto' is not null then
    return false;
  end if;

  v_pedido := nullif(btrim(coalesce(v_ids->>'champions_pedido_id', v_dados->>'pedido_id', '')), '');
  if v_pedido is null then
    return false;
  end if;
  if jsonb_typeof(v_dados->'itens') <> 'array' or jsonb_array_length(v_dados->'itens') = 0 then
    return false;
  end if;

  -- Primeiro confere TODOS os itens: um item invalido no meio nao pode deixar
  -- gravada a parte valida do total. So depois de validar tudo e que grava.
  for x in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := null;
    begin
      if nullif(btrim(coalesce(x->>'quantidade', '')), '') is not null then
        v_quantidade := (x->>'quantidade')::numeric;
      end if;
    exception when others then
      v_quantidade := null;
    end;
    if nullif(btrim(coalesce(x->>'champions_item_id', '')), '') is null then
      v_motivo := 'pedido_formalizado_item_sem_id: pedido ' || v_pedido
        || ' veio com item sem champions_item_id; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade is null or v_quantidade <= 0 then
      v_motivo := 'pedido_formalizado_quantidade_invalida: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || coalesce(x->>'quantidade', 'ausente') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade <> trunc(v_quantidade) then
      v_motivo := 'pedido_formalizado_quantidade_fracionada: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || (x->>'quantidade') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
  end loop;

  for x in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := null;
    begin
      if nullif(btrim(coalesce(x->>'quantidade', '')), '') is not null then
        v_quantidade := (x->>'quantidade')::numeric;
      end if;
    exception when others then
      v_quantidade := null;
    end;

    if nullif(btrim(coalesce(x->>'champions_item_id', '')), '') is null then
      v_motivo := 'pedido_formalizado_item_sem_id: aviso pedido.formalizado com item sem champions_item_id; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade is null or v_quantidade <= 0 then
      v_motivo := 'pedido_formalizado_quantidade_invalida: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || coalesce(x->>'quantidade', 'ausente') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade <> trunc(v_quantidade) then
      v_motivo := 'pedido_formalizado_quantidade_fracionada: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || (x->>'quantidade') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;

    insert into public.pedido_itens (pedido_id, champions_item_id, quantidade, formalizado_em)
    values (
      v_pedido,
      x->>'champions_item_id',
      v_quantidade::integer,
      coalesce(nullif(v_dados->>'formalizado_em', '')::timestamptz, now())
    )
    on conflict (pedido_id, champions_item_id) do update
      set quantidade = excluded.quantidade,
          cancelado_em = null,
          updated_at = now();
  end loop;
  return true;
end;
$function$
