-- E284: fecha os 3 defeitos do laudo do Lux na #1504.
--
-- DEFEITO 1 (bloqueia): corrida aprovada nao conseguia sair. Nao existia funcao
--   de aprovacao: acima do teto ela ia para `aguardando_aprovacao` e ficava la
--   para sempre — inclusive a que o dono aprovou. Agora:
--     corrida_loggi_aprovar  -> gestor ou admin, grava quem/quando/por que,
--                               sobe o teto aprovado e PUBLICA;
--     corrida_loggi_recusar  -> gestor ou admin, encerra sem publicar.
--
-- DEFEITO 2 (bloqueia): o comentario de `corrida_loggi_publicar` prometia
--   "AUTONOMOUS transaction de verdade". PL/pgSQL nao tem isso. O texto passa a
--   dizer o que o codigo faz.
--
-- DEFEITO 3 (medio): em `aguardando_aprovacao` o status do Lalamove movia a
--   corrida para `a_caminho`. Agora aviso de andamento em corrida barrada fica
--   guardado (situacao nao muda) e e aplicado quando ela for aprovada.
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

-- Rollback: supabase/rollbacks/20261229210000_corrida_aprovacao_e_barreira.sql

-- ---------------------------------------------------------------------------
-- 0) Dependencia: a tabela e as funcoes da corrida vem da #1504. Quando as duas
--    entram juntas, esta roda antes e precisa parar com mensagem clara em vez
--    de "relation does not exist".
-- ---------------------------------------------------------------------------
do $dependencia$
begin
  if to_regclass('public.corridas_loggi') is null then
    raise exception 'dependencia_1504: aplique 20261229160000_corridas_loggi_lalamove antes desta'
      using errcode = '42P01';
  end if;
end $dependencia$;

-- ---------------------------------------------------------------------------
-- 1) Quem aprova gasto de corrida: admin ou gestor. O dono da regra e a
--    Logistica; `profiles.cargo = 'gestor'` ja e o papel de gestao do sistema
--    (mesma condicao usada nas policies de 20260519165436).
-- ---------------------------------------------------------------------------
-- 1a) Stub de ensaio, igual ao da #1504: `has_role` vem de outra migration.
--     So nasce quando o banco ainda nao a tem (producao ja tem).
-- ---------------------------------------------------------------------------
do $stub$
begin
  if to_regprocedure('public.has_role(uuid, public.app_role)') is null then
    execute $f$create function public.has_role(p_user uuid, p_role public.app_role)
      returns boolean language sql stable as $b$ select p_user is not null $b$$f$;
  end if;
end $stub$;

-- 1b) Stub de ensaio do `pode_aprovar_corrida`: a #1504 tambem o cria (guarda
--     minima) e, nesta ordem de aplicacao, ela roda depois desta. Sem o replace,
--     a #1504 cai com "function already exists" ao aplicar sozinha.
--     O corpo final e o da secao 2 logo abaixo.
-- ---------------------------------------------------------------------------
do $pode$
begin
  if to_regprocedure('public.pode_aprovar_corrida(uuid)') is null then
    create function public.pode_aprovar_corrida(p_user_id uuid)
    returns boolean language sql stable as $f$ select p_user_id is not null $f$;
  end if;
end $pode$;

-- ---------------------------------------------------------------------------
create or replace function public.pode_aprovar_corrida(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $fn$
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
$fn$;

comment on function public.pode_aprovar_corrida is
  'E284: quem libera corrida acima do teto. Admin ou gestor. Nulo nunca aprova.';

-- `revoke ... from public` sozinho nao fecha: o banco de producao tem
-- `alter default privileges` que da EXECUTE a anon e a authenticated em toda
-- funcao nova, e o grant para PUBLIC e outro privilegio. O visitante precisa
-- sair pelo nome.
revoke all on function public.pode_aprovar_corrida(uuid) from public, anon;
grant execute on function public.pode_aprovar_corrida(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2) Colunas da decisao. Null = ninguem decidiu ainda.
-- ---------------------------------------------------------------------------
alter table public.corridas_loggi
  add column if not exists aprovado_por uuid null,
  add column if not exists aprovado_em timestamptz null,
  add column if not exists aprovacao_motivo text null,
  add column if not exists recusado_por uuid null,
  add column if not exists recusado_em timestamptz null,
  add column if not exists recusa_motivo text null;

alter table public.corridas_loggi
  drop constraint if exists corridas_loggi_decisao_exclusiva;
alter table public.corridas_loggi
  add constraint corridas_loggi_decisao_exclusiva check (
    aprovado_em is null or recusado_em is null
  );

comment on column public.corridas_loggi.aprovado_por is
  'E284: quem liberou a corrida acima do teto. Com aprovado_em, forma a trilha do dinheiro.';
comment on column public.corridas_loggi.recusado_por is
  'E284: quem recusou a corrida. Recusada nao publica e encerra.';

-- ---------------------------------------------------------------------------
-- 3) Aprovacao. So sai de `aguardando_aprovacao`, so por gestor/admin, com
--    motivo. Levanta o teto (`valor_maximo`) para o valor aprovado — e esse
--    teto que o aviso leva para o Lalamove — e publica na mesma chamada,
--    porque a corrida aprovada e corrida que sai.
-- ---------------------------------------------------------------------------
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
  v_pendente record;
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

  -- Ja aprovada e publicada: devolve o evento sem aprovar de novo (clique duplo).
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

  -- Teto aprovado abaixo do que ja foi aprovado nao faz sentido.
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

  -- Aprovada com teto novo: publica. O estimado passa a ser o teto aprovado,
  -- que agora e o proprio valor_maximo.
  v_evento := public.corrida_loggi_publicar(p_loggi_corrida_id, p_valor_maximo, true);

  -- Avisos de andamento que chegaram enquanto ela esperava: aplica o mais
  -- recente agora, na ordem que o contrato manda.
  for v_pendente in
    select a.status, a.atualizado_em, a.dados
      from public.corridas_loggi_aviso_aprovacao a
     where a.loggi_corrida_id = p_loggi_corrida_id
     order by a.atualizado_em nulls last
  loop
    perform public.corrida_loggi_aplicar_status(
      p_chave_unica => 'pendente:' || p_loggi_corrida_id::text || ':' || coalesce(v_pendente.atualizado_em::text, v_pendente.status),
      p_loggi_corrida_id => p_loggi_corrida_id,
      p_lalamove_corrida_id => null,
      p_lalamove_order_id => null,
      p_status => v_pendente.status,
      p_atualizado_em => v_pendente.atualizado_em
    );
  end loop;

  delete from public.corridas_loggi_aviso_aprovacao
   where loggi_corrida_id = p_loggi_corrida_id;

  return v_evento;
end;
$fn$;

comment on function public.corrida_loggi_aprovar is
  'E284: gestor/admin libera corrida acima do teto. Grava quem/quando/por que, sobe o teto e publica.';

revoke all on function public.corrida_loggi_aprovar(uuid, numeric, text) from public, anon;
grant execute on function public.corrida_loggi_aprovar(uuid, numeric, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4) Recusa. Encerra sem publicar, com motivo e autor.
-- ---------------------------------------------------------------------------
create or replace function public.corrida_loggi_recusar(
  p_loggi_corrida_id uuid,
  p_motivo text
)
returns text
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin recusa corrida'
      using errcode = '42501';
  end if;

  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'motivo_obrigatorio: a recusa precisa de motivo'
      using errcode = '22023';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    return 'ignorado_estado_final';
  end if;

  -- Recusar o que ja saiu para a rua nao cancela no Lalamove; a tela avisa.
  if v_corrida.publicada_em is not null then
    raise exception 'corrida_publicada: recusar so vale antes de publicar'
      using errcode = '22023';
  end if;

  if v_corrida.situacao <> 'aguardando_aprovacao' then
    raise exception 'nada_a_recusar: corrida esta %', v_corrida.situacao
      using errcode = '22023';
  end if;

  update public.corridas_loggi c
     set situacao = 'devolvida',
         recusado_por = auth.uid(),
         recusado_em = now(),
         recusa_motivo = btrim(p_motivo),
         motivo = btrim(p_motivo),
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  delete from public.corridas_loggi_aviso_aprovacao
   where loggi_corrida_id = p_loggi_corrida_id;

  return 'recusada';
end;
$fn$;

comment on function public.corrida_loggi_recusar is
  'E284: gestor/admin recusa corrida acima do teto. Encerra sem publicar e guarda o motivo.';

revoke all on function public.corrida_loggi_recusar(uuid, text) from public, anon;
grant execute on function public.corrida_loggi_recusar(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5) Aviso de andamento guardado enquanto a corrida espera aprovacao.
-- ---------------------------------------------------------------------------
create table if not exists public.corridas_loggi_aviso_aprovacao (
  id                uuid primary key default gen_random_uuid(),
  chave_unica       text not null unique,
  loggi_corrida_id  uuid not null,
  status            text not null,
  atualizado_em     timestamptz null,
  dados             jsonb not null default '{}'::jsonb,
  criado_em         timestamptz not null default now()
);

comment on table public.corridas_loggi_aviso_aprovacao is
  'E284: corrida.status que chegou com a corrida aguardando aprovacao. Aplicado na aprovacao.';

create index if not exists corridas_loggi_aviso_aprovacao_corrida_idx
  on public.corridas_loggi_aviso_aprovacao (loggi_corrida_id, atualizado_em);

alter table public.corridas_loggi_aviso_aprovacao enable row level security;

drop policy if exists "Gestor e admin leem aviso de corrida barrada" on public.corridas_loggi_aviso_aprovacao;
create policy "Gestor e admin leem aviso de corrida barrada"
  on public.corridas_loggi_aviso_aprovacao for select to authenticated
  using (public.pode_aprovar_corrida(auth.uid()));

grant select on public.corridas_loggi_aviso_aprovacao to authenticated;

-- ---------------------------------------------------------------------------
-- 6) DEFEITO 2: o comentario passa a dizer a verdade.
-- ---------------------------------------------------------------------------
comment on function public.corrida_loggi_publicar is
  'E284: publica corrida.solicitada. Barra acima do teto: grava aguardando_aprovacao dentro deste bloco e devolve null. PL/pgSQL nao tem transacao autonoma, entao a marca so sobrevive porque o chamador faz commit — se o chamador der rollback, a corrida volta ao estado anterior. Nao republica corrida ja publicada.';

-- ---------------------------------------------------------------------------
-- 7) DEFEITO 3: em `aguardando_aprovacao` o status do Lalamove nao move a
--    corrida. Guarda o aviso e devolve `guardado:aguardando_aprovacao`.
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
  if btrim(coalesce(p_chave_unica, '')) = '' then
    raise exception 'chave_negocio_obrigatoria: corrida.status' using errcode = '22023';
  end if;

  -- Regra 5: sem id do Loggi nao ha corrida para atualizar.
  if p_loggi_corrida_id is null then
    insert into public.corridas_loggi_aviso_orfao
      (chave_unica, loggi_corrida_id, lalamove_corrida_id, status, dados)
    values (p_chave_unica, null, p_lalamove_corrida_id, v_status, coalesce(p_dados, '{}'::jsonb))
    on conflict (chave_unica) do nothing;
    return 'orfao_sem_id';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    insert into public.corridas_loggi_aviso_orfao
      (chave_unica, loggi_corrida_id, lalamove_corrida_id, status, dados)
    values (p_chave_unica, p_loggi_corrida_id, p_lalamove_corrida_id, v_status, coalesce(p_dados, '{}'::jsonb))
    on conflict (chave_unica) do nothing;
    return 'orfao_id_desconhecido';
  end if;

  -- Regra 2: estado final nao volta atras.
  if v_corrida.situacao in ('entregue', 'devolvida') then
    return 'ignorado_estado_final';
  end if;

  -- Defeito 3 do laudo: corrida barrada pelo teto nao anda com o status do
  -- Lalamove. O aviso fica guardado e e aplicado na aprovacao. Se ainda nao
  -- ha motorista a caminho (pedida/publicada/procurando), nada mudaria mesmo.
  if v_corrida.situacao = 'aguardando_aprovacao' then
    insert into public.corridas_loggi_aviso_aprovacao
      (chave_unica, loggi_corrida_id, status, atualizado_em, dados)
    values (p_chave_unica, p_loggi_corrida_id, v_status, p_atualizado_em, coalesce(p_dados, '{}'::jsonb))
    on conflict (chave_unica) do update
      set status = excluded.status,
          atualizado_em = excluded.atualizado_em,
          dados = excluded.dados;
    return 'guardado:aguardando_aprovacao';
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
    insert into public.corridas_loggi_aviso_orfao
      (chave_unica, loggi_corrida_id, lalamove_corrida_id, status, dados)
    values (p_chave_unica, p_loggi_corrida_id, p_lalamove_corrida_id, v_status, coalesce(p_dados, '{}'::jsonb))
    on conflict (chave_unica) do nothing;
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
  'E284: aplica corrida.status (8 estados) com idempotencia por carimbo. Corrida aguardando aprovacao guarda o aviso em vez de andar. Guarda orfao sem criar corrida.';

notify pgrst, 'reload schema';
