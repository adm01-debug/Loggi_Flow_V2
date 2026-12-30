-- E284 / conferencia da #1504: fecha o furo de DINHEIRO na publicacao da corrida.
--
-- CAUSA (provada no laudo do coordenador, clone com a main): `corrida_loggi_publicar`
-- tinha `p_liberar_por_aprovacao boolean default false` e EXECUTE para `authenticated`.
-- O comentario dizia que o `true` "so vem de corrida_loggi_aprovar", mas nada impedia
-- um usuario comum de chamar direto:
--   select public.corrida_loggi_publicar('<id da corrida>', 900, true);
-- Corrida de 900 gravada pelo gestor, teto 150, e ela SAIA: a barreira do teto era
-- pulada so porque o chamador passou `true`. Publicar acima do teto e liberar dinheiro;
-- liberar dinheiro nao pode ser decisao de quem pede.
--
-- CORRECAO (a que fecha, sem tirar funcionalidade):
--   1) A funcao publica perde o parametro liberador. Assinatura nova:
--        corrida_loggi_publicar(uuid, numeric) -> uuid
--      Ela confere o teto sempre e manda acima do teto para a fila de aprovacao.
--      A assinatura antiga de 3 parametros e DROPADA e o EXECUTE some com ela.
--   2) A versao que libera vira `private.corrida_loggi_publicar_liberada(uuid, numeric)`:
--      sem EXECUTE para authenticated, anon nem PUBLIC. Quem chama e so
--      `corrida_loggi_aprovar`, que ja confere `pode_aprovar_corrida` antes.
--   3) A protecao nao depende mais do schema `private` existir nem do default de
--      privilegio: o EXECUTE e revogado de PUBLIC, anon e authenticated na cara.
--
-- A regra de negocio nao muda: corrida acima do teto espera aprovacao; corrida
-- dentro do teto publica igual a antes.

begin;

-- ---------------------------------------------------------------------------
-- 1) Funcao privilegiada, no schema private (fora da API).
-- ---------------------------------------------------------------------------
create schema if not exists private;

-- SECURITY DEFINER justificado: precisa escrever outbox e mudar situacao de corrida de outro dono; o EXECUTE e negado a authenticated, anon e PUBLIC, e so a aprovacao (que confere pode_aprovar_corrida) chega aqui.
create or replace function private.corrida_loggi_publicar_liberada(
  p_loggi_corrida_id uuid,
  p_valor_estimado numeric default null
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
$fn$;

revoke all on function private.corrida_loggi_publicar_liberada(uuid, numeric)
  from public, anon, authenticated;

comment on function private.corrida_loggi_publicar_liberada(uuid, numeric) is
  'E284: publica a corrida SEM conferir o teto. So corrida_loggi_aprovar chama, depois de pode_aprovar_corrida e de subir o teto aprovado. Fechada para authenticated, anon e PUBLIC.';

-- ---------------------------------------------------------------------------
-- 2) Aprovacao usa a versao privilegiada (antes chamava a publica com `true`).
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: precisa escrever outbox e ler corrida de outro dono; confere pode_aprovar_corrida(auth.uid()) na primeira linha, e o EXECUTE e negado a anon.
create or replace function public.corrida_loggi_aprovar(
  p_loggi_corrida_id uuid,
  p_valor_maximo numeric,
  p_motivo text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
  v_evento uuid;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin aprova corrida'
      using errcode = '42501';
  end if;

  if p_valor_maximo is null or p_valor_maximo <= 0 then
    raise exception 'valor_maximo_obrigatorio' using errcode = '22023';
  end if;

  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'motivo_obrigatorio: a aprovacao precisa de motivo'
      using errcode = '22023';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  if v_corrida.publicada_em is not null then
    select o.evento_id into v_evento from public.outbox o
     where o.tipo = 'corrida.solicitada'
       and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada';
    return v_evento;
  end if;

  if v_corrida.situacao <> 'aguardando_aprovacao' then
    raise exception 'nada_a_aprovar: corrida esta %', v_corrida.situacao
      using errcode = '22023';
  end if;

  if p_valor_maximo < v_corrida.valor_maximo then
    raise exception 'teto_abaixo_do_vigente: aprovado % < atual %',
      p_valor_maximo, v_corrida.valor_maximo using errcode = '22023';
  end if;

  update public.corridas_loggi c
     set valor_maximo = p_valor_maximo,
         aprovado_por = auth.uid(),
         aprovado_em = now(),
         aprovacao_motivo = btrim(p_motivo),
         recusado_por = null,
         recusado_em = null,
         recusa_motivo = null,
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  v_evento := private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, p_valor_maximo);

  return v_evento;
end;
$fn$;

revoke all on function public.corrida_loggi_aprovar(uuid, numeric, text) from public, anon;
grant execute on function public.corrida_loggi_aprovar(uuid, numeric, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3) A publica perde o parametro liberador. A de 3 parametros cai fora.
-- ---------------------------------------------------------------------------
drop function if exists public.corrida_loggi_publicar(uuid, numeric, boolean);

-- SECURITY DEFINER justificado: escreve outbox e muda situacao de corrida que o solicitante comum nao pode alterar direto; confere o teto antes de publicar.
create or replace function public.corrida_loggi_publicar(
  p_loggi_corrida_id uuid,
  p_valor_estimado numeric default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
  v_teto numeric;
  v_limite numeric;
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

  -- Barreira do dinheiro: o numero conferido e o gravado na corrida (teto
  -- vigente, valor declarado e o parametro, o maior). Esta funcao NAO tem como
  -- ser convencida a passar do teto: nao existe mais parametro de liberacao.
  v_limite := public.corrida_loggi_limite_frete(v_corrida.id);
  v_teto := greatest(
    coalesce(v_limite, 0),
    coalesce(v_corrida.valor_declarado, 0),
    coalesce(p_valor_estimado, 0)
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
  return private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, p_valor_estimado);
end;
$fn$;

revoke all on function public.corrida_loggi_publicar(uuid, numeric)
  from public, anon;
grant execute on function public.corrida_loggi_publicar(uuid, numeric)
  to authenticated, service_role;

comment on function public.corrida_loggi_publicar(uuid, numeric) is
  'E364/E284: publica corrida.solicitada quando o valor cabe no teto. Acima do teto a corrida vai para aguardando_aprovacao e a chamada devolve null (nao existe mais parametro que pule a barreira: conferencia da #1504). Nao republica corrida ja publicada.';

commit;