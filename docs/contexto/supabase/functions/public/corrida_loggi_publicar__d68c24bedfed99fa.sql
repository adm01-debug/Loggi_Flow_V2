CREATE OR REPLACE FUNCTION public.corrida_loggi_publicar(p_loggi_corrida_id uuid, p_valor_estimado numeric DEFAULT NULL::numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_corrida public.corridas_loggi;
  v_teto numeric;
  v_limite numeric;
  v_informado numeric;
begin
  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.publicada_em is not null then
    return (select o.evento_id from public.outbox o
             where o.tipo = 'corrida.solicitada'
               and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada');
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  -- Ja esta na fila de aprovacao: publicar de novo NAO pode servir de saida.
  -- Quem libera e corrida_loggi_aprovar, que confere pode_aprovar_corrida.
  if v_corrida.situacao = 'aguardando_aprovacao' then
    raise exception 'aguardando_aprovacao: a corrida % espera a aprovacao e nao publica por chamada direta',
      p_loggi_corrida_id using errcode = '42501';
  end if;

  -- O valor so sobe: guarda o maior ja informado para a corrida. O limite e
  -- lido ANTES desta gravacao: `corrida_loggi_limite_frete` usa
  -- greatest(teto, valor_maximo), entao gravar primeiro subiria o proprio teto
  -- e a barreira passaria a valer contra o valor do atacante.
  v_informado := greatest(coalesce(v_corrida.valor_maximo, 0), coalesce(p_valor_estimado, 0));
  v_limite := public.corrida_loggi_limite_frete(v_corrida.id);

  if coalesce(p_valor_estimado, 0) > coalesce(v_corrida.valor_maximo, 0) then
    update public.corridas_loggi c
       set valor_maximo = v_informado,
           atualizado_registro_em = now()
     where c.id = v_corrida.id;
  end if;

  -- Barreira do dinheiro: o numero conferido e o maior ja informado (teto
  -- vigente, valor declarado e o parametro), nunca o ultimo digitado.
  v_teto := greatest(
    coalesce(v_limite, 0),
    coalesce(v_corrida.valor_declarado, 0),
    v_informado
  );

  if v_teto <= 0 then
    raise exception 'valor_obrigatorio: corrida sem valor para conferir o teto'
      using errcode = '22023';
  end if;

  if v_teto > v_limite then
    update public.corridas_loggi c
       set situacao = 'aguardando_aprovacao',
           atualizado_registro_em = now()
     where c.id = v_corrida.id
       and c.situacao not in ('entregue', 'devolvida');
    return null;
  end if;

  -- Dentro do teto: publica. Quem libera o dinheiro nao esta aqui.
  return private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, v_informado);
end;
$function$
