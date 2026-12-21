-- Resgatado de volume Docker orfao (esquema 81612e7d769c); NAO e migration.
-- Itens: FUNCTION:loggi_remessa_unica
-- Bancos de origem (exemplos): d907a989bf05/postgres, 8976f8988b7e/postgres (+0)

CREATE FUNCTION public.eventos_loggi_entrega() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_itens     jsonb;
  v_motivo    text;
  v_tipo      text;
  v_dados     jsonb;
  v_chave     text;
  v_remessa   text := new.id::text;
begin
  if new.status = 'despachado' then
    v_tipo := 'pedido.despachado';
  elsif new.status = 'entregue' then
    v_tipo := 'pedido.entregue';
  else
    return new;                       -- status que nao e fato de malha
  end if;
  if new.champions_pedido_id is null then
    v_motivo := 'sem_pedido_do_champions';   -- sem o vinculo o contrato recusa
  end if;
  select jsonb_agg(jsonb_build_object(
           'champions_item_id', i.champions_item_id,
           'quantidade', i.quantidade))
    into v_itens
    from public.entrega_itens i
   where i.entrega_id = new.id;
  if v_motivo is null and v_itens is null then
    v_motivo := 'sem_itens_da_remessa';
  end if;
  v_chave := 'pedido:' || new.champions_pedido_id || ':remessa:' || v_remessa;
  -- Ja publicado? (o vinculo e os itens podem chegar depois do status: nesse
  -- caso o fato volta a ser tentado por tr_eventos_loggi_entrega_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = v_tipo and o.chave_unica = v_chave) then
    return new;
  end if;
  if v_motivo is not null then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    values (coalesce(v_tipo, 'pedido.' || new.status::text), v_chave, 'loggi_flow', v_motivo);
    return new;
  end if;
  v_dados := jsonb_build_object(
    'remessa_id', v_remessa,
    'entrega_total', public.loggi_remessa_unica(new.id, new.champions_pedido_id),
    'itens', v_itens,
    'transportadora', (select t.nome_fantasia from public.transportadoras t where t.id = new.transportadora_id)
  ) || case
      when v_tipo = 'pedido.despachado' then jsonb_build_object(
        'despachado_em', coalesce(to_jsonb(new.data_despacho), to_jsonb(now())))
      else jsonb_build_object(
        'entregue_em', coalesce(to_jsonb(new.data_entrega_efetiva), to_jsonb(now())))
    end;
  if new.codigo_rastreamento is not null then
    v_dados := v_dados || jsonb_build_object('rastreio', new.codigo_rastreamento);
  end if;
  if new.comprovante_entrega_url is not null then
    v_dados := v_dados || jsonb_build_object('comprovante_url', new.comprovante_entrega_url);
  end if;
  if new.recebedor is not null then
    v_dados := v_dados || jsonb_build_object('recebido_por', new.recebedor);
  end if;
  perform public.eventos_publicar(
    v_tipo,
    'loggi_flow',
    jsonb_strip_nulls(v_dados),
    jsonb_strip_nulls(jsonb_build_object(
      'champions_pedido_id', new.champions_pedido_id,
      'loggi_entrega_id', new.id,
      'finance_nf_id', new.nf_remessa
    )),
    v_chave,
    1
  );
  return new;
end;
$$;
CREATE FUNCTION public.loggi_remessa_unica(p_entrega_id uuid, p_pedido_id text) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select not exists (
    select 1 from public.entregas e
     where e.champions_pedido_id = p_pedido_id
       and e.id <> p_entrega_id
       and e.deleted_at is null
       and e.status not in ('ocorrencia')
  );
$$;
