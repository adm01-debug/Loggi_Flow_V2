CREATE OR REPLACE FUNCTION public.eventos_loggi_coleta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_itens   jsonb;
  v_motivo  text;
  v_chave   text;
  v_dados   jsonb;
begin
  -- O fato e a coleta EFETIVADA (data_efetiva_coleta preenchida), que hoje e
  -- gravada quando a pickup passa para em_transito. Status finalizada sozinho nao
  -- basta: coleta cancelada tambem finaliza.
  if new.data_efetiva_coleta is null then
    return new;
  end if;

  v_chave := 'coleta:' || new.id::text;

  -- Ja publicado? (vinculo e itens podem chegar depois da efetivacao: o fato
  -- volta a ser tentado por tr_eventos_loggi_coleta_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = 'coleta.realizada' and o.chave_unica = v_chave) then
    return new;
  end if;

  if new.supply_pedido_compra_id is null then
    v_motivo := 'sem_pedido_de_compra_do_supply';
  end if;

  select jsonb_agg(jsonb_build_object(
           'champions_item_id', i.champions_item_id,
           'quantidade', i.quantidade,
           'peso_kg', i.peso_kg))
    into v_itens
    from public.coleta_itens i
   where i.coleta_id = new.id;

  if v_motivo is null and v_itens is null then
    v_motivo := 'sem_itens_da_coleta';
  elsif v_motivo is null and exists (select 1 from public.coleta_itens i
                                      where i.coleta_id = new.id and i.peso_kg is null) then
    v_motivo := 'item_sem_peso_real';   -- contrato coleta.realizada exige peso_kg
  end if;

  if v_motivo is not null then
    perform public.loggi_registrar_falha('coleta.realizada', v_chave, v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'coletado_em', to_jsonb(new.data_efetiva_coleta),
    'itens', v_itens
  ) || case when new.qtd_volumes is not null
            then jsonb_build_object('volumes', new.qtd_volumes) else '{}'::jsonb end;

  begin
    perform public.eventos_publicar(
      'coleta.realizada',
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_build_object(
        'loggi_coleta_id', new.id,
        'supply_pedido_compra_id', new.supply_pedido_compra_id
      ) || case when new.singu_fornecedor_id is not null
                then jsonb_build_object('singu_fornecedor_id', new.singu_fornecedor_id) else '{}'::jsonb end,
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha('coleta.realizada', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$function$
