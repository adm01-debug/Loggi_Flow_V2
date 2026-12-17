CREATE OR REPLACE FUNCTION public.eventos_loggi_frete_final()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_chave text;
  v_dados jsonb;
begin
  if new.valor_frete is null then
    return new;
  end if;
  if new.valor_frete is not distinct from old.valor_frete then
    return new;
  end if;

  if new.champions_pedido_id is null then
    perform public.loggi_registrar_falha(
      'frete_final.apurado',
      'entrega:' || new.id::text,
      'sem_pedido_do_champions');
    return new;
  end if;

  -- Sem o estimado do orcamento nao existe diferenca a informar: o Champions
  -- receberia "real x nada". Registra e espera a cotacao selecionada gravar.
  if new.frete_estimado is null then
    perform public.loggi_registrar_falha(
      'frete_final.apurado',
      'entrega:' || new.id::text,
      'sem_frete_estimado');
    return new;
  end if;

  v_chave := 'entrega:' || new.id::text || ':frete:' || new.valor_frete::text;

  v_dados := jsonb_build_object(
    'frete_estimado', new.frete_estimado,
    'frete_real', new.valor_frete,
    'diferenca', round(new.valor_frete - new.frete_estimado, 2),
    'apurado_em', coalesce(new.frete_final_apurado_em, now())
  ) || case when new.peso_kg is not null
            then jsonb_build_object('peso_real_kg', new.peso_kg) else '{}'::jsonb end
    || case when new.peso_cubado_kg is not null
            then jsonb_build_object('peso_cubado_kg', new.peso_cubado_kg) else '{}'::jsonb end;

  begin
    perform public.eventos_publicar(
      'frete_final.apurado',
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
    perform public.loggi_registrar_falha(
      'frete_final.apurado', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$function$
