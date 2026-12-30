-- E364: politica de frete de corrida configuravel.
--
-- DEFEITO: o teto de R$ 150 era numero solto dentro de
--   `corrida_loggi_publicar` (`p_valor_estimado > v_corrida.valor_maximo`), sem
--   lugar nenhum para a Logistica ajustar. O Coordenador de Logistica nao
--   conseguia mudar o limite sem migration.
--
-- Agora existe uma politica unica, em `app_config` (mesma tabela da chave de
-- cifra: sem GRANT para authenticated, lida dentro de SECURITY DEFINER):
--   chave `corrida.politica_frete`, valor JSON
--   { "teto_automatico": 150, "permite_rateio_por_valor": false,
--     "rateio_por_valor_apenas_percentual": true, "atualizado_por": ..., "atualizado_em": ... }
--
-- Regras do dono (DD-13, DD-66, DD-112): ate R$ 150 a Logistica contrata sem
-- aprovacao; acima disso vai para a fila de aprovacao (gestor/admin) da
-- 20261229210000. Rateio de frete se divide por PESO; por VALOR so quando for
-- cobrado como percentual — por isso o `permite_rateio_por_valor` existe e
-- nasce desligado.
--
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014).
-- As funcoes abaixo precisam rodar com o dono, e nao com quem chama, por dois
-- motivos so:
--   1) a politica e o teto moram em public.app_config, tabela sem GRANT para
--      `authenticated` — e assim que a politica nao pode ser lida nem trocada
--      por fora das funcoes;
--   2) quem decide e quem le os campos de decisao e `user_roles`/`profiles`,
--      que tem RLS por papel.
-- A autorizacao NAO vem do privilegio: cada funcao confere `auth.uid()`
-- primeiro (`pode_aprovar_corrida` ou papel admin/gestor) e recusa com 42501
-- antes de tocar em qualquer linha. `set search_path to ''` fecha a porta de
-- sequestro de schema, e tudo e chamado com nome qualificado.
-- ---------------------------------------------------------------------------

-- Rollback: supabase/rollbacks/20261229220000_politica_frete_corrida.sql

begin;

-- ---------------------------------------------------------------------------
-- 1) Politica: registro unico, nasce com o valor que ja estava no codigo (sem
--    mudanca de comportamento no deploy).
-- ---------------------------------------------------------------------------
insert into public.app_config (chave, valor)
values (
  'corrida.politica_frete',
  jsonb_build_object(
    'teto_automatico', 150,
    'permite_rateio_por_valor', false,
    'rateio_por_valor_apenas_percentual', true,
    'atualizado_por', null,
    'atualizado_em', now()
  )::text
)
on conflict (chave) do nothing;

-- ---------------------------------------------------------------------------
-- 2) Leitura para o servidor: o teto efetivo. Se a politica sumir ou estiver
--    corrompida, cai no padrao do dono (R$ 150), nunca em "sem teto".
-- ---------------------------------------------------------------------------
create or replace function public.corrida_teto_automatico()
returns numeric
language plpgsql
stable
security definer
set search_path to ''
as $fn$
declare
  v_teto numeric;
begin
  select nullif(btrim(c.valor), '')::jsonb ->> 'teto_automatico'
    into v_teto
    from public.app_config c
   where c.chave = 'corrida.politica_frete';

  if v_teto is null or v_teto <= 0 then
    return 150;
  end if;
  return v_teto;
exception
  when others then
    return 150;
end;
$fn$;

revoke all on function public.corrida_teto_automatico() from public, anon;
grant execute on function public.corrida_teto_automatico() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3) Leitura para a tela: politica + quem pode mudar.
-- ---------------------------------------------------------------------------
create or replace function public.corrida_politica_frete()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $fn$
declare
  v_json jsonb;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: politica de frete e da gestao de Logistica'
      using errcode = '42501';
  end if;

  select c.valor::jsonb into v_json
    from public.app_config c
   where c.chave = 'corrida.politica_frete';

  if v_json is null then
    v_json := jsonb_build_object(
      'teto_automatico', 150,
      'permite_rateio_por_valor', false,
      'rateio_por_valor_apenas_percentual', true
    );
  end if;

  return v_json || jsonb_build_object('pode_alterar', true);
exception
  when invalid_text_representation then
    return jsonb_build_object('teto_automatico', 150, 'pode_alterar', true);
end;
$fn$;

revoke all on function public.corrida_politica_frete() from public, anon;
grant execute on function public.corrida_politica_frete() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4) Escrita: so gestor/admin, com trilha de quem mudou e quando.
-- ---------------------------------------------------------------------------
create or replace function public.corrida_politica_frete_definir(
  p_teto_automatico numeric,
  p_permite_rateio_por_valor boolean default false,
  p_rateio_por_valor_apenas_percentual boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_novo jsonb;
  v_email text;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin altera a politica de frete'
      using errcode = '42501';
  end if;

  if p_teto_automatico is null or p_teto_automatico <= 0 then
    raise exception 'teto_invalido: o teto automatico precisa ser maior que zero'
      using errcode = '22023';
  end if;
  if p_teto_automatico > 100000 then
    raise exception 'teto_invalido: % parece engano (maximo R$ 100.000)', p_teto_automatico
      using errcode = '22023';
  end if;

  select p.email into v_email from public.profiles p where p.id = auth.uid();

  v_novo := jsonb_build_object(
    'teto_automatico', p_teto_automatico,
    'permite_rateio_por_valor', coalesce(p_permite_rateio_por_valor, false),
    'rateio_por_valor_apenas_percentual', coalesce(p_rateio_por_valor_apenas_percentual, true),
    'atualizado_por', auth.uid(),
    'atualizado_por_email', v_email,
    'atualizado_em', now()
  );

  insert into public.app_config (chave, valor)
  values ('corrida.politica_frete', v_novo::text)
  on conflict (chave) do update set valor = excluded.valor;

  return v_novo;
end;
$fn$;

revoke all on function public.corrida_politica_frete_definir(numeric, boolean, boolean) from public, anon;
grant execute on function public.corrida_politica_frete_definir(numeric, boolean, boolean) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5) A barreira passa a ler a politica. `valor_maximo` da corrida continua
--    valendo como teto APROVADO (pode ser menor ou maior que o automatico):
--    o efetivo e o maior entre a politica e o que o pedido autorizou.
-- ---------------------------------------------------------------------------
create or replace function public.corrida_loggi_limite_frete(p_corrida_id uuid)
returns numeric
language sql
stable
security definer
set search_path to ''
as $fn$
  select greatest(
           coalesce(public.corrida_teto_automatico(), 150),
           coalesce(c.valor_maximo, 0)
         )
    from public.corridas_loggi c
   where c.id = p_corrida_id;
$fn$;

revoke all on function public.corrida_loggi_limite_frete(uuid) from public, anon;
grant execute on function public.corrida_loggi_limite_frete(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6) Corpo novo da publicacao: usa o limite efetivo da politica.
-- ---------------------------------------------------------------------------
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

  -- Barreira do dinheiro. O numero comparado e o valor gravado da CORRIDA:
  --     1) teto da corrida (ja aprovado, e o que a fila libera);
  --     2) valor declarado (a mercadoria: corrida de 500 nao sai com teto 100);
  --     3) parametro, so para AUMENTAR — nunca para diminuir o que esta gravado.
  -- Antes o teto so era conferido quando quem chamava passava o valor (default
  -- NULL): publicar(id) sem valor publicava corrida de 500 acima do teto.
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
    -- A marca e o retorno no MESMO bloco, sem excecao: `return` nao desfaz
    -- nada, `raise` desfaria o update acima. Quem chama por dentro de outra
    -- funcao recebe o null e nao pode seguir achando que publicou.
    update public.corridas_loggi c
       set situacao = 'aguardando_aprovacao',
           atualizado_registro_em = now()
     where c.id = v_corrida.id
       and c.situacao not in ('entregue', 'devolvida');
    return null;   -- o chamador ve null: a corrida entrou na fila de aprovacao
  end if;
  -- p_liberar_por_aprovacao = true so vem de corrida_loggi_aprovar, que antes
  -- confere pode_aprovar_corrida e sobe valor_maximo para o valor aprovado.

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
  'E364/E284: publica corrida.solicitada. O teto e conferido com o valor GRAVADO na corrida (maior entre teto vigente, valor declarado e o parametro): acima dele a corrida vai para aguardando_aprovacao e a chamada levanta 22023, nao null — porque em chamada interna o null sumia e a corrida ficava na fila como se tivesse saido. p_liberar_por_aprovacao=true so vem de corrida_loggi_aprovar. Nao republica corrida ja publicada.';

commit;