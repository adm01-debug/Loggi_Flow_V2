CREATE OR REPLACE FUNCTION public.eventos_tratador_do_sistema(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo       text;
  v_processado timestamptz;
begin
  select i.tipo, i.processado_em into v_tipo, v_processado
    from public.evento_inbox i where i.evento_id = p_evento_id;
  if not found then
    raise exception 'evento % nao esta na caixa de entrada', p_evento_id using errcode = '22023';
  end if;
  if v_tipo = 'kit.rota.teste' then
    return jsonb_build_object('tratador', 'loggi', 'tipo', v_tipo, 'resultado', 'teste_de_rota');
  end if;
  if v_tipo not like 'nf.autorizada%' and v_tipo not like 'romaneio.pronto%'
     and v_tipo not like 'pedido.prazo_iniciado%' and v_tipo not like 'pedido.aprovado%'
     and v_tipo not like 'compra.emitida%' and v_tipo not like 'compra.coleta_autorizada%' then
    return jsonb_build_object('tratador', 'loggi', 'tipo', v_tipo, 'sem_tratador', true);
  end if;
  -- O gatilho proprio do Loggi roda antes, no mesmo insert: o que ele concluiu ja vem carimbado.
  if v_processado is null and not public.loggi_processar_inbox(p_evento_id) then
    raise exception 'loggi_nao_concluiu: %', v_tipo;
  end if;
  return jsonb_build_object('tratador', 'loggi', 'tipo', v_tipo);
end;
$function$
