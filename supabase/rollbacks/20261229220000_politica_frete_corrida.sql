-- Volta da 20261229220000 (politica de frete de corrida).
-- Deixa a barreira comparando com `valor_maximo` da corrida, como na
-- 20261229160000 (com a barreira que le o valor gravado), e remove a politica
-- e as RPCs da tela. Mantem a assinatura da publicacao, que a #1504 declara.

begin;

-- 1) Corpo antigo da publicacao (comparava com valor_maximo cru).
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
  v_ids jsonb;
  v_dados jsonb;
  v_teto numeric;
begin
  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  -- Ja publicada: devolve o evento e nao republica (idempotencia do contrato).
  if v_corrida.publicada_em is not null then
    select o.evento_id into v_evento from public.outbox o
     where o.tipo = 'corrida.solicitada'
       and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada';
    return v_evento;
  end if;

  -- Estado final nao volta atras e nao se republica.
  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  -- Barreira do dinheiro (corpo da 20261229160000: teto = valor_maximo).
  v_teto := greatest(
    coalesce(v_corrida.valor_maximo, 0),
    coalesce(v_corrida.valor_declarado, 0),
    coalesce(p_valor_estimado, 0)
  );
  if v_teto <= 0 then
    raise exception 'valor_obrigatorio: corrida sem valor para conferir o teto'
      using errcode = '22023';
  end if;
  if v_teto > v_corrida.valor_maximo and not p_liberar_por_aprovacao then
    update public.corridas_loggi c
       set situacao = 'aguardando_aprovacao',
           atualizado_registro_em = now()
     where c.id = v_corrida.id
       and c.situacao not in ('entregue', 'devolvida');
    return null;   -- o chamador ve null: a corrida entrou na fila de aprovacao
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
    'valor_maximo', v_corrida.valor_maximo
  ));

  v_evento := public.eventos_publicar(
    p_tipo       => 'corrida.solicitada',
    p_origem     => 'loggi',
    p_dados      => v_dados,
    p_ids        => v_ids,
    p_chave_unica => 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada',
    p_versao     => 1
  );

  -- eventos_publicar devolve null quando nao ha destino ativo que assine o
  -- tipo. Antes o evento sumia em silencio; aqui a corrida fica visivel na
  -- tela como `sem_destino` em vez de parecer publicada.
  update public.corridas_loggi
     set situacao = case when v_evento is null then 'sem_destino' else 'publicada' end,
         publicada_em = case when v_evento is null then null else now() end,
         atualizado_registro_em = now()
   where id = v_corrida.id;

  return v_evento;
end;
$fn$;

comment on function public.corrida_loggi_publicar(uuid, numeric, boolean) is
  'E284: publica corrida.solicitada. Acima do teto vai para aguardando_aprovacao e devolve null. Nao republica.';

-- ---------------------------------------------------------------------------
-- 7) Aplicar a volta `corrida.status`. Uma funcao so, porque as regras 1 a 5 do
--    contrato valem para os 8 estados:
--      1. aviso repetido nao muda nada;
--      2. fora de ordem: usa atualizado_em; final nao volta atras;

comment on function public.corrida_loggi_publicar(uuid, numeric, boolean) is
  'E284: publica corrida.solicitada. Barra acima do teto: grava aguardando_aprovacao dentro deste bloco e devolve null. PL/pgSQL nao tem transacao autonoma, entao a marca so sobrevive porque o chamador faz commit — se o chamador der rollback, a corrida volta ao estado anterior. Nao republica corrida ja publicada.';

-- 2) Funcoes da politica.
drop function if exists public.corrida_loggi_limite_frete(uuid);
drop function if exists public.corrida_politica_frete_definir(numeric, boolean, boolean);
drop function if exists public.corrida_politica_frete();
drop function if exists public.corrida_teto_automatico();

-- 3) A politica em si.
delete from public.app_config where chave = 'corrida.politica_frete';

commit;
