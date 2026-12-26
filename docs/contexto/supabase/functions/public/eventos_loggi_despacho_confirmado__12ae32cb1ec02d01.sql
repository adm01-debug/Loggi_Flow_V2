CREATE OR REPLACE FUNCTION public.eventos_loggi_despacho_confirmado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ajustada boolean;
  v_chave    text;
  v_dados    jsonb;
begin
  -- So o fato: existe data-limite real e a logistica confirmou. O consumo de
  -- pedido.prazo_iniciado copia o sugerido para a fila com confirmado_em nulo, e
  -- isso NAO e um confirmo - publicar ali diria ao Champions que a logistica ja
  -- respondeu quando ninguem olhou a fila.
  if new.despacho_limite is null or new.despacho_limite_confirmado_em is null then
    return new;
  end if;
  -- Regravar a mesma data e o mesmo confirmo (o botao salvar duas vezes) nao e
  -- fato novo; a primeira confirmacao do sugerido publica mesmo sem mudar a data.
  if new.despacho_limite is not distinct from old.despacho_limite
     and new.despacho_limite_confirmado_em is not distinct from old.despacho_limite_confirmado_em then
    return new;
  end if;

  v_ajustada := new.despacho_limite_sugerido is not null
            and new.despacho_limite <> new.despacho_limite_sugerido;

  if new.champions_pedido_id is null then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada',
      'entrega:' || new.id::text,
      'sem_pedido_do_champions');
    return new;
  end if;

  -- Contrato: motivo_codigo e esperado quando ajustada=true. Sem o codigo o
  -- evento nao sai - publicar sem motivo esconde do Champions a razao do ajuste.
  if v_ajustada and nullif(btrim(coalesce(new.despacho_limite_motivo, '')), '') is null then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada',
      'entrega:' || new.id::text || ':ajuste_sem_motivo',
      'ajuste_sem_motivo_codigo');
    return new;
  end if;

  -- Sem chave de negocio por contrato, mas o outbox exige uma: a data confirmada
  -- e a identidade do fato (mesma data duas vezes = mesmo confirmo; data nova =
  -- novo ajuste). Evita o laco de reenvio quando a tela regrava o mesmo dia.
  v_chave := 'entrega:' || new.id::text || ':despacho:' || new.despacho_limite::text;

  v_dados := jsonb_build_object(
    'despacho_limite', new.despacho_limite::text,
    'ajustada', v_ajustada,
    'confirmado_em', coalesce(new.despacho_limite_confirmado_em, now())
  ) || case when v_ajustada
            then jsonb_build_object('motivo_codigo', btrim(new.despacho_limite_motivo))
            else '{}'::jsonb end
    || case when new.entrega_prometida_ate is not null
            then jsonb_build_object('entrega_prometida_ate', new.entrega_prometida_ate::text)
            else '{}'::jsonb end;

  begin
    perform public.eventos_publicar(
      'despacho.data_confirmada',
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_strip_nulls(jsonb_build_object(
        'champions_pedido_id', new.champions_pedido_id,
        'loggi_entrega_id', new.id
      )),
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$function$
