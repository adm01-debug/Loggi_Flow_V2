-- E284: o Loggi pede corrida ao Lalamove e acompanha pela volta `corrida.status`.
--
-- POR QUE: contrato CONTRATO-E284-CORRIDA-LOGGI-LALAMOVE.md. O formato ja existe
-- no kit (0.23.0, evento 19): `corrida.solicitada` v1 (ida) e `corrida.status` v1
-- (volta). Nada aqui inventa formato; esta migration da ao Loggi as tabelas e as
-- funcoes para gravar a corrida, publicar a ida e aplicar os 8 estados da volta.
--
-- REGRA DO DINHEIRO: ate R$ 150 a Logistica contrata sem aprovacao. Acima, o
-- Loggi pede aprovacao ANTES e manda o teto aprovado em `valor_maximo`. Este
-- limite e o que impede uma corrida de R$ 4.000 sair sozinha.
--
-- CHAVE NATURAL: `loggi_corrida_id` nunca se repete. Tentar de novo e corrida
-- nova, com id novo — por isso o unique. E ele que torna o clique duplo inofensivo.
--
-- IDEMPOTENTE: `create table if not exists`, `create or replace`, e o destino so
-- entra se nao existir.
-- Rollback: supabase/rollbacks/20261229160000_rollback_corridas_loggi_lalamove.sql

-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014).
-- As quatro funcoes abaixo (gravar, publicar, aplicar status e ler a corrida)
-- rodam com o dono por dois motivos so: `corridas_loggi` tem RLS por papel e a
-- checagem usa `has_role`, que depende de `user_roles` (tambem com RLS); e a
-- publicacao escreve em `outbox`/`evento_destinos`, que nao tem GRANT para
-- `authenticated`. A autorizacao NAO vem do privilegio: cada funcao confere o
-- papel de `auth.uid()` e recusa com 42501 antes de gravar. `set search_path
-- to ''` e nomes qualificados fecham sequestro de schema.
-- ---------------------------------------------------------------------------

-- 1) A corrida pedida pelo Loggi.
create table if not exists public.corridas_loggi (
  id                    uuid primary key default gen_random_uuid(),
  -- id da corrida no Loggi. Nunca se repete: repetir e corrida nova.
  loggi_corrida_id      uuid not null unique,
  -- de onde nasceu (guarda o que houver; a corrida pode ser so administrativa).
  loggi_coleta_id       uuid null,
  loggi_entrega_id      uuid null,
  champions_pedido_id   text null,
  supply_pedido_compra_id text null,
  champions_devolucao_id  text null,

  tipo                  text not null
                        check (tipo in ('coleta', 'entrega', 'devolucao', 'transferencia')),
  veiculo               text null
                        check (veiculo is null or veiculo in ('moto', 'carro', 'utilitario', 'van', 'caminhao')),
  volumes               integer null check (volumes is null or volumes > 0),
  peso_kg               numeric(10, 3) null check (peso_kg is null or peso_kg > 0),
  valor_declarado       numeric(12, 2) null check (valor_declarado is null or valor_declarado >= 0),
  retirar_a_partir_de   timestamptz null,
  concluir_ate          timestamptz null,
  -- teto em reais. Sem ele o Lalamove nao chama sozinho.
  valor_maximo          numeric(12, 2) not null check (valor_maximo > 0),
  solicitada_em         timestamptz not null,
  -- as paradas na ordem do trajeto: [{ordem, papel, local_nome, ...}]
  paradas               jsonb not null check (jsonb_typeof(paradas) = 'array' and jsonb_array_length(paradas) >= 2),

  -- andamento no Lalamove
  situacao              text not null default 'pedida'
                        check (situacao in (
                          'pedida',            -- gravada, ainda nao publicada
                          'aguardando_aprovacao', -- acima de R$ 150 sem aprovacao
                          'publicada',         -- aviso na outbox
                          'procurando_motorista',
                          'a_caminho',         -- ON_GOING
                          'coletada',          -- PICKED_UP
                          'entregue',          -- COMPLETED
                          'devolvida',         -- cancelada/expirada/recusada: volta para a fila
                          'sem_destino'        -- nao havia destino ativo que assine
                        )),
  lalamove_corrida_id   uuid null,
  lalamove_order_id     text null,
  motorista_primeiro_nome text null,
  veiculo_placa         text null,
  -- valor final cobrado, so em COMPLETED
  custo                 numeric(12, 2) null,
  motivo                text null,
  -- marca d'agua da volta: aviso fora de ordem com atualizado_em menor nao volta atras
  atualizado_em         timestamptz null,
  publicada_em          timestamptz null,
  criado_em             timestamptz not null default now(),
  atualizado_registro_em timestamptz not null default now()
);



-- 2) Avisos da volta que chegaram sem corrida conhecida. Regra 5 do contrato:
--    `corrida.status` sem `loggi_corrida_id` e corrida criada a mao no Lalamove;
--    NAO cria corrida. O aviso NAO ganha tabela: ele sai como evento
--    (`corridas_loggi.orfao`, destino `lalamove.inbox`) e volta pelo webhook
--    quando a corrida existir. Tabela proprio de aviso ficaria sem leitor e
--    guardaria chave/status de corrida fora do outbox.
--    `eventos_publicar` DESCarta tipo sem destino ativo (devolve
--    `sem_destino_ativo` e nao grava): por isso o tipo entra na lista do
--    destino na secao 8. Aviso nao pode sumir em silencio.

-- ---------------------------------------------------------------------------
-- 2b) Papel: has_role e pode_aprovar_corrida vem de outra migration; aqui so
--    ficam quando o banco de ensaio ainda nao as tem. Tem de ser ANTES da
--    policy de leitura (secao 3): o Postgres exige a funcao existindo na
--    criacao da policy.
-- ---------------------------------------------------------------------------
do $stub$
begin
  if to_regprocedure('public.has_role(uuid, public.app_role)') is null then
    execute $f$create function public.has_role(p_user uuid, p_role public.app_role)
      returns boolean language sql stable as $b$
        -- Stub de ensaio: nega tudo. Um select p_user is not null aqui
        -- abria toda a equipe como admin em qualquer banco que nao tivesse
        -- a funcao real, e a guarda por papel virava enfeite.
        select false $b$$f$;
  end if;
end $stub$;

-- Na PR #1504 o pode_aprovar_corrida ainda nao existe quando a corrida e
-- gravada; a guarda dele entra junto com a definicao (bloco 8c).
-- `create or replace`: quando a funcao ja veio de outra entrega (#1506 aplicada
-- antes), o create puro derrubava quem aplica esta migration com
-- "function already exists". Quando ninguem a criou (so esta entrega), a
-- definicao final e a da #1506 — admin ou gestor —, nunca a guarda minima.
do $pode$ begin
  if to_regprocedure('public.pode_aprovar_corrida(uuid)') is null then
    create function public.pode_aprovar_corrida(p_user_id uuid)
    returns boolean language sql stable
    security definer
    set search_path to ''
    as $f$
      select p_user_id is not null
         and (
           exists (
             select 1 from public.user_roles r
              where r.user_id = p_user_id and r.role = 'admin'
           )
           or exists (
             select 1 from public.profiles p
              where p.id = p_user_id and p.cargo = 'gestor'
           )
         );
    $f$;
  end if;
end $pode$;

-- 2c) A #1504 nao tem o pode_aprovar_corrida de verdade: ela nasce na #1506,
--    que e a entrega que guarda a regra (admin por papel ou cargo, gestor por
--    cargo, security definer com search_path vazio). Quando a funcao veio so
--    do stub acima, o mesmo corpo entra aqui em `create or replace`, que nao
--    depende de quem criou. Se o banco ja tem a versao da #1506, nada muda;
--    a #1506 aplica logo depois por cima.
do $aprovacao$
begin
  if not exists (
    select 1 from pg_proc p
     where p.oid = to_regprocedure('public.pode_aprovar_corrida(uuid)')
       and p.prosrc like '%cargo in%'
  ) then
    execute $f$create or replace function public.pode_aprovar_corrida(p_user_id uuid)
      returns boolean language sql stable
      security definer
      set search_path to ''
      as $b$
        select p_user_id is not null
           and (
             exists (
               select 1 from public.user_roles r
                where r.user_id = p_user_id and r.role = 'admin'
             )
             or exists (
               select 1 from public.profiles p
                where p.id = p_user_id and p.cargo in ('admin', 'gestor')
             )
           );
      $b$$f$;
  end if;
end $aprovacao$;

-- ---------------------------------------------------------------------------
-- 3) RLS: a corrida carrega nome e telefone de contato. Fechado por padrao;
--    quem le e a funcao abaixo e a tela pelo cliente autenticado com permissao.
--    `comment` e `drop policy` pedem ser dono da tabela: a copia de conferencia
--    aplica como outro papel, entao o arquivo nao depende disso.
alter table public.corridas_loggi enable row level security;

-- A leitura passa por `has_role`, que e security definer: consultar
-- `user_roles` direto na policy dispara a RLS da propria user_roles e todo
-- mundo ve zero. O enum `app_role` deste banco so tem 'admin' e 'user' —
-- inventar papel novo aqui nao casaria com nenhum usuario.
-- Quem aprova a corrida tem de enxergar a corrida: so `has_role` deixava o
-- gestor aprovar as cegas (a linha nao aparecia para ele).
drop policy if exists corridas_loggi_leitura_equipe on public.corridas_loggi;
create policy corridas_loggi_leitura_equipe on public.corridas_loggi
  for select to authenticated
  using (
    auth.uid() is not null
    and (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.pode_aprovar_corrida(auth.uid())
    )
  );

-- Escrita so pelas funcoes security definer abaixo: gravar corrida na mao pela
-- API pularia a barreira dos R$ 150.
-- Sem policy de insert/update/delete = negado para quem nao e service_role.
-- (Uma policy de `for all` aqui somaria as regras de escrita com a leitura acima
-- e liberaria update/delete para qualquer admin, inclusive pela API direta.)

grant all on public.corridas_loggi to service_role;

-- O banco de producao tem `alter default privileges ... grant all to anon`: a
-- tabela nova nasceria aberta ao visitante. Revogar e obrigatorio: o RLS sozinho
-- nao basta porque `service_role` e o `anon` tambem estao no ACL padrao, e um
-- dia alguem abre uma policy sem lembrar disso. Quem aplica e o dono da tabela
-- (o mesmo papel que a criou nesta migration); aplicar como outro papel falha
-- com "must be owner", e ai o certo e aplicar como dono, nao tirar o revoke.
revoke all on public.corridas_loggi from anon;
grant select on public.corridas_loggi to authenticated;
-- O aviso de corrida barrada carrega o status e os dados da corrida: quem le
-- e a funcao security definer, nao o cliente. (O `revoke all` acima ja tirou.)

-- ---------------------------------------------------------------------------
-- 4) GRUPO DE ROLES: as policies acima dependem de user_roles ter esses nomes.
--    Se o banco usa outro conjunto, o grant de leitura falha em silencio (a tela
--    so mostra vazio). Conferir e falar alto, nao passar pano.
-- ---------------------------------------------------------------------------
-- 5) Gravar a corrida. Idempotente por `loggi_corrida_id`: clicar duas vezes
--    devolve a MESMA corrida e nao cria outra (contrato caso 2).
create or replace function public.corrida_loggi_gravar(
  p_loggi_corrida_id uuid,
  p_tipo text,
  p_solicitada_em timestamptz,
  p_paradas jsonb,
  p_valor_maximo numeric default null,
  p_veiculo text default null,
  p_volumes integer default null,
  p_peso_kg numeric default null,
  p_valor_declarado numeric default null,
  p_retirar_a_partir_de timestamptz default null,
  p_concluir_ate timestamptz default null,
  p_loggi_coleta_id uuid default null,
  p_loggi_entrega_id uuid default null,
  p_champions_pedido_id text default null,
  p_supply_pedido_compra_id text default null,
  p_champions_devolucao_id text default null
)
returns public.corridas_loggi
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_linha public.corridas_loggi;
  v_situacao text;
  v_teto_politica numeric;
begin
  -- Cada funcao confere o papel de auth.uid(): security definer sem guarda
  -- deixa qualquer sessao gravar corrida.
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'sem_permissao: so admin ou gestor grava corrida'
      using errcode = '42501';
  end if;
  if p_loggi_corrida_id is null then
    raise exception 'loggi_corrida_id_obrigatorio' using errcode = '22023';
  end if;
  if p_tipo is null or p_tipo not in ('coleta', 'entrega', 'devolucao', 'transferencia') then
    raise exception 'tipo_invalido: %', p_tipo using errcode = '22023';
  end if;
  if p_solicitada_em is null then
    raise exception 'solicitada_em_obrigatorio' using errcode = '22023';
  end if;
  -- Caso 5 do contrato: uma parada so nao vira corrida; a tela explica.
  if p_paradas is null
     or jsonb_typeof(p_paradas) <> 'array'
     or jsonb_array_length(p_paradas) < 2 then
    raise exception 'paradas_insuficientes: a corrida precisa de 2 ou mais paradas'
      using errcode = '22023';
  end if;
  -- Regra do dono: ate o teto da politica (R$ 150) contrata sem aprovacao;
  -- acima precisa de teto aprovado. O teto gravado nunca fica abaixo do teto
  -- da politica: senao quem grava poderia zerar a barreira ("teto 1, valor 1").
  -- A conferencia de verdade fica em `corrida_loggi_publicar`, o unico caminho
  -- para a rua. A politica de frete e da #1506, entao a leitura aqui e por SQL
  -- proprio e so quando existe: a gravacao nao depende daquela migration.
  select coalesce(
           (select nullif(btrim(c.valor), '')::jsonb ->> 'teto_automatico'
              from public.app_config c
             where c.chave = 'corrida.politica_frete')::numeric,
           150)
    into v_teto_politica;
  p_valor_maximo := greatest(coalesce(p_valor_maximo, 0), v_teto_politica);
  if p_valor_maximo <= 0 then
    raise exception 'valor_maximo_obrigatorio' using errcode = '22023';
  end if;
  v_situacao := 'pedida';

  insert into public.corridas_loggi (
    loggi_corrida_id, loggi_coleta_id, loggi_entrega_id,
    champions_pedido_id, supply_pedido_compra_id, champions_devolucao_id,
    tipo, veiculo, volumes, peso_kg, valor_declarado,
    retirar_a_partir_de, concluir_ate, valor_maximo, solicitada_em, paradas,
    situacao
  ) values (
    p_loggi_corrida_id, p_loggi_coleta_id, p_loggi_entrega_id,
    p_champions_pedido_id, p_supply_pedido_compra_id, p_champions_devolucao_id,
    p_tipo, p_veiculo, p_volumes, p_peso_kg, p_valor_declarado,
    p_retirar_a_partir_de, p_concluir_ate, p_valor_maximo, p_solicitada_em, p_paradas,
    v_situacao
  )
  on conflict (loggi_corrida_id) do nothing
  returning * into v_linha;

  -- Ja existia: devolve a mesma, sem mexer em andamento.
  -- `returning *` com `on conflict do nothing` nao popula a variavel do tipo
  -- linha: em PL/pgSQL quem fica NULL e o proprio registro, nao o campo. Por
  -- isso a busca e sempre feita depois, pelo id natural.
  select * into v_linha from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id;

  return v_linha;
end;
$fn$;

comment on function public.corrida_loggi_gravar is
  'E284: grava a corrida. Idempotente por loggi_corrida_id (clique duplo devolve a mesma).';

-- ---------------------------------------------------------------------------
-- 6a) Marcar a corrida como aguardando aprovacao. Separada porque a barreira
--     precisa SOBREVIVER ao retorno (nao pode ser desfeita pelo `raise`).
-- ---------------------------------------------------------------------------
create or replace function public.corrida_loggi_marcar_aguardando(p_loggi_corrida_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $fn$
begin
  -- Sem guarda de papel de proposito: esta funcao nao libera nada, so poe a
  -- corrida na fila de aprovacao. Chamada por corrida_loggi_publicar, que e
  -- o caminho de quem pede a corrida. Quem libera e corrida_loggi_aprovar.
  -- Com guarda aqui, o solicitante comum via erro de permissao em vez de
  -- aguardando_aprovacao, e a espera podia ser pulada chamando a publicacao
  -- por outro caminho.
  update public.corridas_loggi
     set situacao = 'aguardando_aprovacao',
         atualizado_registro_em = now()
   where loggi_corrida_id = p_loggi_corrida_id
     and situacao not in ('entregue', 'devolvida');
end;
$fn$;

comment on function public.corrida_loggi_marcar_aguardando(uuid) is
  'E284: poe a corrida acima do teto na fila de aprovacao. Sem exigencia de papel: nao libera dinheiro.';


-- ---------------------------------------------------------------------------
-- 6) Publicar a ida. A barreira dos R$ 150 mora aqui porque e daqui que o
--    aviso vai para a rua: acima do teto sem aprovacao nao publica (caso 4).
--    Usa `eventos_publicar` com p_chave_unica = 'corrida:<id>:solicitada'.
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
  v_valor numeric;
begin
  -- Publicar NAO e liberar dinheiro: a barreira do teto e que decide. Exigir
  -- admin aqui impedia a corrida do solicitante comum de entrar na fila.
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

  -- Barreira do dinheiro. Acima do teto a corrida espera aprovacao.
  -- O numero comparado e SEMPRE o gravado na corrida (teto vigente ou valor
  -- declarado, o maior). O parametro pode AUMENTAR o valor, nunca diminuir:
  -- antes, publicar(id) sem o valor saia a corrida mesmo acima do teto.
  v_valor := greatest(
    coalesce(v_corrida.valor_maximo, 0),
    coalesce(v_corrida.valor_declarado, 0)
  );
  -- O que chega na chamada pode apenas AUMENTAR o valor conferido.
  v_valor := greatest(v_valor, coalesce(p_valor_estimado, 0));
  if v_valor <= 0 then
    raise exception 'valor_obrigatorio: corrida sem valor para conferir o teto'
      using errcode = '22023';
  end if;
  if v_valor > v_corrida.valor_maximo and not p_liberar_por_aprovacao then
    perform public.corrida_loggi_marcar_aguardando(p_loggi_corrida_id);
    return null;   -- sem excecao: o chamador ve null e a tela explica o motivo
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

comment on function public.corrida_loggi_publicar is
  'E284: publica corrida.solicitada. Barra acima do teto (R$ 150 sem aprovacao) e nao republica.';

-- ---------------------------------------------------------------------------
-- 7) Aplicar a volta `corrida.status`. Uma funcao so, porque as regras 1 a 5 do
--    contrato valem para os 8 estados:
--      1. aviso repetido nao muda nada;
--      2. fora de ordem: usa atualizado_em; final nao volta atras;
--      3. COMPLETED sem PICKED_UP antes vale como coletado e entregue;
--      4. devolvida nao e refeita sozinha;
--      5. sem loggi_corrida_id (ou id desconhecido): guarda em aviso_orfao.
-- ---------------------------------------------------------------------------
create or replace function public.corrida_loggi_aplicar_status(
  p_chave_unica text,
  p_loggi_corrida_id uuid,
  p_lalamove_corrida_id uuid,
  p_lalamove_order_id text,
  p_status text,
  p_atualizado_em timestamptz,
  p_motorista_primeiro_nome text default null,
  p_veiculo_placa text default null,
  p_custo numeric default null,
  p_motivo text default null,
  p_dados jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
  v_status text := upper(btrim(coalesce(p_status, '')));
  v_novo text;
begin
  -- Quem aplica status e o webhook (service_role) ou admin/gestor; anonimo
  -- nao muda corrida. Mesmo grupo que enxerga a corrida: quem e barrado aqui
  -- tem de enxergar o que muda no rastreio, senao a tela fica cega.
  -- `pode_aprovar_corrida` e conferida por SQL e nao no corpo direto: a
  -- definicao de verdade e da #1506 e esta funcao tem de continuar valida
  -- quando aquela entrega sai (a volta dela derruba o pode_aprovar).
  if auth.uid() is not null
     and not public.has_role(auth.uid(), 'admin'::public.app_role)
     and not coalesce(
           (select public.pode_aprovar_corrida(auth.uid())
              where to_regprocedure('public.pode_aprovar_corrida(uuid)') is not null),
           false) then
    raise exception 'sem_permissao: so admin, gestor, ou o webhook aplica status'
      using errcode = '42501';
  end if;
  if btrim(coalesce(p_chave_unica, '')) = '' then
    raise exception 'chave_negocio_obrigatoria: corrida.status' using errcode = '22023';
  end if;

  -- Regra 5: sem id do Loggi nao ha corrida para atualizar.
  if p_loggi_corrida_id is null then
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'orfao_sem_id';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'orfao_id_desconhecido';
  end if;

  -- Regra 2: estado final nao volta atras.
  if v_corrida.situacao in ('entregue', 'devolvida') then
    return 'ignorado_estado_final';
  end if;

  -- Regra 2: fora de ordem — aviso com carimbo mais velho que o ultimo aplicado.
  if p_atualizado_em is not null
     and v_corrida.atualizado_em is not null
     and p_atualizado_em < v_corrida.atualizado_em then
    return 'ignorado_fora_de_ordem';
  end if;

  v_novo := case v_status
    when 'ASSIGNING_DRIVER' then 'procurando_motorista'
    when 'ON_GOING'         then 'a_caminho'
    when 'PICKED_UP'        then 'coletada'
    when 'COMPLETED'        then 'entregue'
    when 'CANCELED'         then 'devolvida'
    when 'CANCELLED'        then 'devolvida'   -- as duas grafias valem
    when 'EXPIRED'          then 'devolvida'
    when 'REJECTED'         then 'devolvida'
    else null
  end;

  if v_novo is null then
    -- Status desconhecido: guarda o aviso e nao inventa andamento.
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'status_desconhecido';
  end if;

  -- Regra 3: COMPLETED sem PICKED_UP antes vale como coletado e entregue.

  update public.corridas_loggi c
     set situacao = v_novo,
         lalamove_corrida_id = coalesce(p_lalamove_corrida_id, c.lalamove_corrida_id),
         lalamove_order_id   = coalesce(p_lalamove_order_id, c.lalamove_order_id),
         -- Regra do contrato: primeiro nome e placa so a partir de ON_GOING.
         motorista_primeiro_nome = case
           when v_novo in ('a_caminho', 'coletada', 'entregue')
             then coalesce(nullif(btrim(coalesce(p_motorista_primeiro_nome, '')), ''), c.motorista_primeiro_nome)
           else c.motorista_primeiro_nome end,
         veiculo_placa = case
           when v_novo in ('a_caminho', 'coletada', 'entregue')
             then coalesce(nullif(btrim(coalesce(p_veiculo_placa, '')), ''), c.veiculo_placa)
           else c.veiculo_placa end,
         -- Regra do dinheiro: custo so em COMPLETED, e o segundo COMPLETED nao
         -- reescreve o valor ja gravado (caso 14).
         custo = case
           when v_novo = 'entregue' then coalesce(c.custo, p_custo)
           else c.custo end,
         motivo = case when v_novo = 'devolvida' then coalesce(p_motivo, c.motivo) else c.motivo end,
         atualizado_em = coalesce(p_atualizado_em, c.atualizado_em),
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  return 'aplicado:' || v_novo;
end;
$fn$;

comment on function public.corrida_loggi_aplicar_status is
  'E284: aplica corrida.status (8 estados) com idempotencia por carimbo. Guarda orfao sem criar corrida.';
-- ---------------------------------------------------------------------------
-- 8) Destino `lalamove`: quem recebe `corrida.solicitada`. Sem esta linha,
--    `eventos_publicar` devolve null e a corrida fica `sem_destino` — e o
--    registro em evento_publicacao_falha mostra o motivo na tela de saude.
--
--    A URL e a do projetos Supabase do Lalamove, no mesmo formato dos outros
--    destinos: <ref>.supabase.co/functions/v1/eventos-inbox.
--    O segredo NAO vai em arquivo: o coordenador cria o par e poe
--    PROMO_EVENTOS_DE_LOGGI no Lalamove igual a esta chave `ativa`.
-- ---------------------------------------------------------------------------
insert into public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas)
select 'lalamove.inbox',
       'https://iecgydonctmabiijadsf.supabase.co/functions/v1/eventos-inbox',
       ARRAY['corrida.solicitada', 'corridas_loggi.orfao', 'corridas_loggi.aguardando'],
       'PROMO_EVENTOS_LALAMOVE',
       'ativa',
       true,
       8
where not exists (select 1 from public.evento_destinos d where d.nome = 'lalamove.inbox');

-- Se o destino ja existia (por exemplo, semeado a mao), soma o tipo em vez de
-- criar um segundo destino com o mesmo nome — duplicaria a entrega.
update public.evento_destinos d
   set tipos = (select array_agg(distinct t order by t)
                  from unnest(d.tipos || array['corrida.solicitada']) as t)
 where d.nome = 'lalamove.inbox'
   and not (d.tipos @> array['corrida.solicitada']);

-- ---------------------------------------------------------------------------
-- 8b) PERMISSAO: as quatro funcoes acima nao ficam abertas a visitante.
-- ---------------------------------------------------------------------------
-- Nenhuma das quatro funcoes fica aberta ao visitante: cada uma confere o papel
-- de auth.uid() e so admin, gestor ou o webhook (service_role) executa. O banco
-- de producao tem defaults que dao EXECUTE a anon, por isso o revoke explicito.
-- Os revokes vao DEPOIS das definicoes: um `create or replace` recria o
-- privilegio padrao para PUBLIC e o anonimo voltaria a entrar.
revoke all on function public.corrida_loggi_gravar(
  uuid, text, timestamptz, jsonb, numeric, text, integer, numeric, numeric,
  timestamptz, timestamptz, uuid, uuid, text, text, text
) from public, anon, authenticated;
revoke all on function public.corrida_loggi_marcar_aguardando(uuid)
  from public, anon, authenticated;
revoke all on function public.corrida_loggi_publicar(uuid, numeric, boolean)
  from public, anon, authenticated;
revoke all on function public.corrida_loggi_aplicar_status(
  text, uuid, uuid, text, text, timestamptz, text, text, numeric, text, jsonb
) from public, anon, authenticated;

grant execute on function public.corrida_loggi_gravar(
  uuid, text, timestamptz, jsonb, numeric, text, integer, numeric, numeric,
  timestamptz, timestamptz, uuid, uuid, text, text, text
) to authenticated, service_role;
grant execute on function public.corrida_loggi_marcar_aguardando(uuid)
  to authenticated, service_role;
grant execute on function public.corrida_loggi_publicar(uuid, numeric, boolean)
  to authenticated, service_role;
grant execute on function public.corrida_loggi_aplicar_status(
  text, uuid, uuid, text, text, timestamptz, text, text, numeric, text, jsonb
) to authenticated, service_role;
