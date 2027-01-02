CREATE OR REPLACE FUNCTION private.corrida_loggi_publicar_liberada(p_loggi_corrida_id uuid, p_valor_estimado numeric DEFAULT NULL::numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_corrida public.corridas_loggi;
  v_evento uuid;
  v_ids jsonb;
  v_dados jsonb;
begin
  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.publicada_em is not null then
    select o.evento_id into v_evento from public.outbox o
     where o.tipo = 'corrida.solicitada'
       and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada';
    return v_evento;
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'loggi_corrida_id', v_corrida.loggi_corrida_id,
    'loggi_coleta_id', v_corrida.loggi_coleta_id,
    'loggi_entrega_id', v_corrida.loggi_entrega_id,
    'champions_pedido_id', v_corrida.champions_pedido_id,
    'supply_pedido_compra_id', v_corrida.supply_pedido_compra_id,
    'champions_devolucao_id', v_corrida.champions_devolucao_id
  ));

  v_dados := jsonb_strip_nulls(jsonb_build_object(
    'tipo', v_corrida.tipo,
    'solicitada_em', v_corrida.solicitada_em,
    'paradas', v_corrida.paradas,
    'veiculo', v_corrida.veiculo,
    'volumes', v_corrida.volumes,
    'peso_kg', v_corrida.peso_kg,
    'valor_declarado', v_corrida.valor_declarado,
    'retirar_a_partir_de', v_corrida.retirar_a_partir_de,
    'concluir_ate', v_corrida.concluir_ate,
    'valor_maximo', greatest(coalesce(v_corrida.valor_maximo, 0), coalesce(p_valor_estimado, 0))
  ));

  v_evento := public.eventos_publicar(
    p_tipo       => 'corrida.solicitada',
    p_origem     => 'loggi',
    p_dados      => v_dados,
    p_ids        => v_ids,
    p_chave_unica => 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada',
    p_versao     => 1
  );

  update public.corridas_loggi
     set situacao = case when v_evento is null then 'sem_destino' else 'publicada' end,
         publicada_em = case when v_evento is null then null else now() end,
         atualizado_registro_em = now()
   where id = v_corrida.id;

  return v_evento;
end;
$function$
