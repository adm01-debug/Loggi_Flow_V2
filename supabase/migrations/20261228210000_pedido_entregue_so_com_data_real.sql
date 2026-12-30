-- pedido.entregue deixa de sair com a hora de agora quando a transportadora
-- confirmou a entrega sem dizer quando. O Financeiro conta o vencimento a partir
-- de `entregue_em` (RN-10), entao uma data inventada muda a cobranca do cliente.
-- Sem a data, a falha `entregue_sem_data_real` fica em evento_publicacao_falha; quando
-- data_entrega_efetiva for preenchida, o mesmo gatilho publica.
-- Corpo igual ao de producao, com duas mudancas: o motivo novo e o fim do coalesce.
-- SECURITY DEFINER justificado: o gatilho grava em outbox e em evento_publicacao_falha,
-- tabelas em que o operador nao escreve; e o mesmo atributo que ja estava em producao.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/.

CREATE OR REPLACE FUNCTION public.eventos_loggi_entrega()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- O vencimento do cliente conta desta data (RN-10): sem a data real o fato
  -- espera, com o motivo a vista, e sai quando a data for preenchida.
  if v_motivo is null and v_tipo = 'pedido.entregue' and new.data_entrega_efetiva is null then
    v_motivo := 'entregue_sem_data_real';
  end if;

  v_chave := 'pedido:' || coalesce(new.champions_pedido_id, 'sem_pedido') || ':remessa:' || v_remessa;

  -- Ja publicado? (o vinculo e os itens podem chegar depois do status: nesse
  -- caso o fato volta a ser tentado por tr_eventos_loggi_entrega_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = v_tipo and o.chave_unica = v_chave) then
    return new;
  end if;

  if v_motivo is not null then
    perform public.loggi_registrar_falha(coalesce(v_tipo, 'pedido.' || new.status::text), v_chave, v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'remessa_id', v_remessa,
    'entrega_total', public.loggi_entrega_total(new.id, new.champions_pedido_id),
    'itens', v_itens,
    'transportadora', (select t.nome_fantasia from public.transportadoras t where t.id = new.transportadora_id)
  ) || case
      when v_tipo = 'pedido.despachado' then jsonb_build_object(
        'despachado_em', coalesce(to_jsonb(new.data_despacho), to_jsonb(now())))
      else jsonb_build_object(
        'entregue_em', new.data_entrega_efetiva)
    end;

  if new.nf_remessa is not null then
    v_dados := v_dados || jsonb_build_object('nf_remessa', new.nf_remessa);
  end if;
  if new.codigo_rastreamento is not null then
    v_dados := v_dados || jsonb_build_object('rastreio', new.codigo_rastreamento);
  end if;
  if new.comprovante_entrega_url is not null then
    v_dados := v_dados || jsonb_build_object('comprovante_url', new.comprovante_entrega_url);
  end if;
  if new.recebedor is not null then
    v_dados := v_dados || jsonb_build_object('recebido_por', new.recebedor);
  end if;

  -- A publicacao nao pode derrubar o fato: se ela falhar (outbox, destino,
  -- constraint), a mudanca de status da entrega continua valendo e a falha fica
  -- registrada. Sem o bloco de excecao o erro subia e abortava o UPDATE do
  -- operador/sync - e o "nao derruba a atualizacao" do comentario era falso.
  begin
    perform public.eventos_publicar(
      v_tipo,
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_strip_nulls(jsonb_build_object(
        'champions_pedido_id', new.champions_pedido_id,
        'loggi_entrega_id', new.id,
        'finance_nf_id', new.finance_nf_id
      )),
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$function$;

drop trigger if exists tr_eventos_loggi_entrega on public.entregas;
create trigger tr_eventos_loggi_entrega
  after insert or update of status, champions_pedido_id, data_entrega_efetiva on public.entregas
  for each row execute function public.eventos_loggi_entrega();
