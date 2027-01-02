CREATE OR REPLACE FUNCTION public.loggi_processar_inbox(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo    text;
  v_ok      boolean := false;
begin
  select i.tipo into v_tipo from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_tipo is null then
    return false;
  end if;

  begin
    if v_tipo like 'nf.autorizada%' then
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    elsif v_tipo like 'romaneio.pronto%' then
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    elsif v_tipo like 'pedido.prazo_iniciado%' then
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
    elsif v_tipo like 'pedido.aprovado%' then
      v_ok := public.loggi_criar_entrega_do_pedido(p_evento_id);
    elsif v_tipo like 'pedido.formalizado%' then
      v_ok := public.loggi_guardar_pedido_formalizado(p_evento_id);
    elsif v_tipo like 'pedido.decisao_tomada%' then
      v_ok := public.loggi_guardar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.cancelado%' then
      v_ok := public.loggi_cancelar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.alterado%' then
      -- A funcao que aplica pedido.alterado ainda nao existe (o teste cria um
      -- stub). Sem a guarda, o plpgsql quebraria a chamada no primeiro aviso.
      if to_regprocedure('public.loggi_aplicar_pedido_alterado(uuid)') is null then
        perform public.loggi_registrar_falha(v_tipo, p_evento_id::text,
          'sem_tratador: loggi_aplicar_pedido_alterado(uuid) nao existe');
        return false;
      end if;
      execute 'select public.loggi_aplicar_pedido_alterado($1)' into v_ok using p_evento_id;
    elsif v_tipo like 'compra.emitida%' then
      v_ok := public.loggi_criar_coleta_da_compra(p_evento_id);
    elsif v_tipo like 'compra.coleta_autorizada%' then
      v_ok := public.loggi_planejar_coleta_autorizada(p_evento_id);
    else
      return false;
    end if;
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, p_evento_id::text, 'vinculo_falhou: ' || sqlerrm);
    return false;
  end;

  if v_ok is null then
    v_ok := false;
  end if;

  if v_ok then
    update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
    update public.evento_inbox_erros set resolvido_em = now()
     where evento_id = p_evento_id and resolvido_em is null;
  end if;
  return v_ok;
end;
$function$
