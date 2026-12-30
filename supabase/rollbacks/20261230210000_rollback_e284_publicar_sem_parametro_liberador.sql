-- Rollback 20261230210000_e284_publicar_sem_parametro_liberador.sql
--
-- Devolve a funcao de 3 parametros como era antes da correcao e remove a versao
-- privilegiada do schema private.
--
-- AVISO: isto REABRE a brecha da conferencia da #1504. Com o parametro de volta,
-- qualquer conta logada chama
--   select public.corrida_loggi_publicar('<id>', 900, true);
-- e a corrida sai acima do teto. Use so se a correcao derrubar operacao de verdade,
-- e saiba que a barreira do dinheiro volta a ser opcional para quem chama.

begin;

delete from public.outbox where false;  -- no-op: deixa claro que nao ha dado a migrar

drop function if exists public.corrida_loggi_publicar(uuid, numeric);

-- SECURITY DEFINER justificado: devolve a versao historica, que escreve outbox e muda situacao de corrida de outro dono.
create or replace function public.corrida_loggi_publicar(
  p_loggi_corrida_id uuid,
  p_valor_estimado numeric default null,
  p_liberar_por_aprovacao boolean default false
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
  v_evento uuid;
  v_teto numeric;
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

  v_teto := greatest(
    coalesce(public.corrida_loggi_limite_frete(v_corrida.id), 0),
    coalesce(v_corrida.valor_declarado, 0),
    coalesce(p_valor_estimado, 0)
  );
  if v_teto <= 0 then
    raise exception 'valor_obrigatorio: corrida sem valor para conferir o teto'
      using errcode = '22023';
  end if;
  if v_teto > public.corrida_loggi_limite_frete(v_corrida.id) and not p_liberar_por_aprovacao then
    update public.corridas_loggi c
       set situacao = 'aguardando_aprovacao',
           atualizado_registro_em = now()
     where c.id = v_corrida.id
       and c.situacao not in ('entregue', 'devolvida');
    return null;
  end if;

  v_evento := public.eventos_publicar(
    p_tipo       => 'corrida.solicitada',
    p_origem     => 'loggi',
    p_dados      => jsonb_strip_nulls(jsonb_build_object(
      'tipo', v_corrida.tipo, 'solicitada_em', v_corrida.solicitada_em,
      'paradas', v_corrida.paradas, 'veiculo', v_corrida.veiculo,
      'volumes', v_corrida.volumes, 'peso_kg', v_corrida.peso_kg,
      'valor_declarado', v_corrida.valor_declarado,
      'retirar_a_partir_de', v_corrida.retirar_a_partir_de,
      'concluir_ate', v_corrida.concluir_ate,
      'valor_maximo', v_corrida.valor_maximo)),
    p_ids        => jsonb_strip_nulls(jsonb_build_object(
      'loggi_corrida_id', v_corrida.loggi_corrida_id,
      'loggi_coleta_id', v_corrida.loggi_coleta_id,
      'loggi_entrega_id', v_corrida.loggi_entrega_id,
      'champions_pedido_id', v_corrida.champions_pedido_id,
      'supply_pedido_compra_id', v_corrida.supply_pedido_compra_id,
      'champions_devolucao_id', v_corrida.champions_devolucao_id)),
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
$fn$;

revoke all on function public.corrida_loggi_publicar(uuid, numeric, boolean) from public, anon;
grant execute on function public.corrida_loggi_publicar(uuid, numeric, boolean) to authenticated, service_role;

drop function if exists private.corrida_loggi_publicar_liberada(uuid, numeric);

commit;