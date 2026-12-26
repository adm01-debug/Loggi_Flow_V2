CREATE OR REPLACE FUNCTION public.loggi_planejar_coleta_autorizada(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo        text;
  v_oc          text;
  v_autorizada  timestamptz;
  v_disponivel  date;
  v_tipo_coleta text;
  v_volumes     integer;
  v_peso        numeric;
  v_singu       text;
  v_existente   uuid;
begin
  select i.tipo,
         nullif(btrim(i.ids->>'supply_pedido_compra_id'), ''),
         nullif(btrim(i.ids->>'singu_fornecedor_id'), ''),
         nullif(btrim(i.dados->>'autorizada_em'), '')::timestamptz,
         nullif(btrim(i.dados->>'disponivel_a_partir_de'), '')::date,
         nullif(btrim(i.dados->>'tipo_coleta'), ''),
         nullif(btrim(i.dados->>'volumes'), '')::integer,
         nullif(btrim(i.dados->>'peso_kg'), '')::numeric
    into v_tipo, v_oc, v_singu, v_autorizada, v_disponivel, v_tipo_coleta, v_volumes, v_peso
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_tipo is null or v_tipo not like 'compra.coleta_autorizada%' then
    return false;
  end if;

  -- O contrato exige a OC e o momento da autorizacao; sem a OC nao ha como
  -- reencontrar a coleta depois (o id do Supply e a chave).
  if v_oc is null or v_autorizada is null then
    perform public.loggi_registrar_falha(
      'compra.coleta_autorizada',
      p_evento_id::text,
      'evento_incompleto: falta supply_pedido_compra_id/autorizada_em');
    return false;
  end if;

  select c.id into v_existente
    from public.coletas c
   where (c.supply_pedido_compra_id = v_oc or c.payload->>'supply_pedido_compra_id' = v_oc)
     and c.deleted_at is null
   order by c.created_at desc
   limit 1;

  if v_existente is not null then
    -- Ja existe coleta para esta OC: atualiza enquanto ela nao terminou; coleta
    -- concluida ou cancelada nao e reaberta por reenvio.
    update public.coletas c
       set status               = case when c.status = 'aguardando_liberacao'
                                       then 'solicitada'::public.coleta_status else c.status end,
           supply_pedido_compra_id = coalesce(c.supply_pedido_compra_id, v_oc),
           data_prevista_coleta = coalesce(v_disponivel, c.data_prevista_coleta),
           tipo_coleta          = case when v_tipo_coleta is not null
                                       then (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo
                                       else c.tipo_coleta end,
           peso_estimado_kg     = coalesce(v_peso, c.peso_estimado_kg),
           qtd_volumes          = coalesce(v_volumes, c.qtd_volumes),
           singu_fornecedor_id  = coalesce(c.singu_fornecedor_id, v_singu),
           updated_at           = now()
     where c.id = v_existente
       and c.status in ('aguardando_liberacao', 'solicitada', 'em_transito');
    return true;
  end if;

  insert into public.coletas (
    numero_coleta, status, tipo_coleta, supply_pedido_compra_id, singu_fornecedor_id, endereco_coleta,
    data_prevista_coleta, peso_estimado_kg, qtd_volumes, observacoes, payload
  ) values (
    'AUTO-' || substr(replace(v_oc, '-', ''), 1, 12),
    'solicitada',
    (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo,
    v_oc,
    v_singu,
    -- O endereco e do cadastro do Singu, nao do evento: o operador completa no
    -- painel quando o fornecedor ainda nao tem endereco de coleta cadastrado.
    'A confirmar - fornecedor do Singu',
    v_disponivel,
    v_peso,
    v_volumes,
    'Coleta liberada pelo Compras (OC ' || v_oc || ') em ' || to_char(v_autorizada, 'DD/MM/YYYY') || '.',
    jsonb_build_object('supply_pedido_compra_id', v_oc, 'autorizada_em', v_autorizada)
  );

  return true;
end;
$function$
