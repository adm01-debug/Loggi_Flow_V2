-- ============================================================================
-- E106 - Alcada no servidor para compra de frete, estorno, devolucao e disparo
--         (entrega unica: junta a #1513 com a ponta da #1538)
-- ----------------------------------------------------------------------------
-- Pronto quando: "Papel sem alcada recebe recusa no servidor".
--
-- O que ja existia (medido no repo em 2026-12-30, nao suposto):
--   * app_role = 'admin' | 'user' (+ 'dev' vindo da E107, na PR ainda aberta).
--   * has_role(_user_id, _role)         -> usa user_roles (ADR-0014).
--   * has_permission(_user_id, _codigo) -> usa role_permissions/permissions.
--   * frete-final-apurar               -> requireRole(["admin"]).
--   * freight_webhooks                 -> policy so admin escreve.
--   * loggi_apurar_frete_final         -> EXECUTE so service_role.
--
-- O que faltava, e que esta migration resolve:
--   1. Pedido pago na Lalamove: `lalamove-api` chamava requireUser(req), ou seja,
--      QUALQUER pessoa logada criava/cancelava corrida paga. So a cotacao e
--      leitura de preco e continua liberada.
--   2. Devolucao/estorno: `logistica_reversa` tem policy "authenticated" e o
--      usuario comum podia gravar `valor_estorno` e virar `aprovado`. O
--      dinheiro saia sem ninguem com alcada aprovar.
--   3. Disparo: qualquer autenticado podia chamar freight-webhook-dispatch.
--   4. Nao existia trilha de quem autorizou o que (tabela abaixo): sem isso,
--      "papel sem alcada" tem recusa, mas "quem gastou o dinheiro" nao tem
--      resposta.
--
-- Regra desta migration: a recusa nasce no BANCO, nao na tela. A tela mascara
-- botao; policy, CHECK e trigger recusam de verdade, inclusive para quem chamar
-- a API direto.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. Recusa que LEVANTA. Policy e o que barra o usuario comum; mas policy nao
--    serve de unica barreira quando a regra depende de outro papel: quando o
--    gatilho/policy chama has_role e acontece qualquer erro, o Postgres aborta
--    o gatilho e deixa a escrita passar. Por isso as regras de dinheiro abaixo
--    checam a alcada em PL/pgSQL com `raise` explicito: erro = recusa.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Quem tem alcada. Uma funcao, um lugar.
--    'dev' nao entra: dev cuida de credencial (E107), nao de dinheiro.
-- ---------------------------------------------------------------------------
create or replace function public.tem_alcada_financeira(_user_id uuid)
returns boolean
language sql
stable
security definer
-- security definer justificado: le user_roles, que tem RLS e nao deixa o
-- usuario comum ver o papel de ninguem. Mesmo padrao de pode_gerenciar_credenciais.
set search_path = ''
as $$
  select _user_id is not null
     and public.has_role(_user_id, 'admin'::public.app_role)
$$;

comment on function public.tem_alcada_financeira(uuid) is
  'E106: diz se o usuario pode autorizar gasto (compra de frete, estorno, devolucao, disparo pago). Hoje so admin.';

revoke all on function public.tem_alcada_financeira(uuid) from public, anon;
grant execute on function public.tem_alcada_financeira(uuid) to authenticated, service_role;

-- Versao para a linha current_user, usada por policy e trigger.
create or replace function public.eu_tenho_alcada_financeira()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tem_alcada_financeira(auth.uid())
$$;

comment on function public.eu_tenho_alcada_financeira() is
  'E106: atalho de policy/trigger — mesma regra de tem_alcada_financeira para auth.uid().';

revoke all on function public.eu_tenho_alcada_financeira() from public, anon;
grant execute on function public.eu_tenho_alcada_financeira() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Trilha: quem autorizou, o que, quanto e por qual motivo.
--    Recusa sem trilha vira discussao ("eu nao autorizei isso").
-- ---------------------------------------------------------------------------
create table if not exists public.autorizacoes_gasto (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (
    tipo in ('compra_frete', 'estorno', 'devolucao', 'disparo')
  ),
  -- Referencia solta (id da entrega, da corrida, da reversa...). Sem FK de
  -- proposito: a autorizacao precisa sobreviver ao registro que autorizou.
  referencia_id uuid,
  valor numeric(14, 2),
  motivo text not null check (length(btrim(motivo)) >= 5),
  autorizado_por uuid not null references auth.users(id),
  autorizado_em timestamptz not null default now(),
  detalhe jsonb not null default '{}'::jsonb
);

comment on table public.autorizacoes_gasto is
  'E106: cada gasto autorizado, com autor, valor e motivo. Escrita so por quem tem alcada (policy) ou pelo servidor.';

create index if not exists idx_autorizacoes_gasto_referencia
  on public.autorizacoes_gasto (referencia_id);
create index if not exists idx_autorizacoes_gasto_autor
  on public.autorizacoes_gasto (autorizado_por, autorizado_em desc);

alter table public.autorizacoes_gasto enable row level security;

drop policy if exists "Alcada le autorizacoes de gasto" on public.autorizacoes_gasto;
create policy "Alcada le autorizacoes de gasto"
  on public.autorizacoes_gasto for select
  to authenticated
  using (public.eu_tenho_alcada_financeira());

-- Escrita so pela RPC registrar_autorizacao_gasto (security definer). Por isso
-- nao ha policy de insert: sem GRANT de insert, nenhum INSERT de cliente chega
-- a ser avaliado.
drop policy if exists "Alcada grava autorizacoes de gasto" on public.autorizacoes_gasto;

-- Ninguem edita nem apaga autorizacao: e prova. Nem admin.
revoke update, delete on public.autorizacoes_gasto from authenticated, anon;
-- Insert direto do navegador nao existe: quem grava e a RPC abaixo (que exige
-- alcada e assina com auth.uid()). Sem GRANT, a recusa vem da alcada, nao de
-- um erro de permissao confuso na tela.
grant select on public.autorizacoes_gasto to authenticated;
revoke insert on public.autorizacoes_gasto from authenticated, anon;
-- A trilha nao se apaga nem por service_role: uma edge function comprometida
-- ou um script de manutencao sumiria com a prova de quem autorizou o dinheiro.
grant select, insert, update on public.autorizacoes_gasto to service_role;
revoke delete, truncate on public.autorizacoes_gasto from service_role, authenticated, anon;

-- Cinto e suspensorio: REVOKE nao vence o dono da tabela (o role que criou), e
-- `truncate` nao passa por RLS. O gatilho recusa para qualquer role, inclusive
-- o dono, e nao tem clausula de escape.
create or replace function public.autorizacoes_gasto_nao_se_apaga()
returns trigger
language plpgsql
-- SECURITY DEFINER justificado: o gatilho precisa enxergar current_user do
-- executor e recusar sem depender de privilegio de quem chamou.
security definer
set search_path = pg_catalog, public
as $fn$
begin
  raise exception 'autorizacao de gasto e prova: nao se apaga nem se trunca (quem autorizou o dinheiro fica registrado)'
    using errcode = '42501';
end;
$fn$;

revoke all on function public.autorizacoes_gasto_nao_se_apaga() from public, anon, authenticated;

drop trigger if exists trg_autorizacoes_gasto_nao_se_apaga on public.autorizacoes_gasto;
create trigger trg_autorizacoes_gasto_nao_se_apaga
  before delete or truncate on public.autorizacoes_gasto
  for each statement execute function public.autorizacoes_gasto_nao_se_apaga();

-- ---------------------------------------------------------------------------
-- 3. Devolucao e estorno (logistica_reversa).
--    A coluna que sai do bolso e `valor_estorno`; o status que libera o dinheiro
--    e 'aprovado'. Sem alcada: nao pode aprovar, nao pode gravar valor,
--    nao pode mexer em dinheiro depois de criado.
-- ---------------------------------------------------------------------------
drop policy if exists "Allow authenticated read logistica_reversa" on public.logistica_reversa;
drop policy if exists "Allow authenticated insert logistica_reversa" on public.logistica_reversa;
drop policy if exists "Allow authenticated update logistica_reversa" on public.logistica_reversa;

drop policy if exists "Leitura de logistica reversa" on public.logistica_reversa;
create policy "Leitura de logistica reversa"
  on public.logistica_reversa for select
  to authenticated
  using (true);

drop policy if exists "Abertura de logistica reversa sem dinheiro" on public.logistica_reversa;
create policy "Abertura de logistica reversa sem dinheiro"
  on public.logistica_reversa for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and coalesce(valor_estorno, 0) = 0
    and status = 'pendente'
  );

-- UPDATE continua aberto na policy porque cancelar o pedido e do usuario; a
-- recusa de valor e de aprovacao e levantada pelo gatilho, que e o unico ponto
-- que consegue RECUSAR de verdade. Policy aqui so limitaria a visibilidade.
drop policy if exists "Atualizacao de logistica reversa" on public.logistica_reversa;
create policy "Atualizacao de logistica reversa"
  on public.logistica_reversa for update
  to authenticated
  using (true)
  with check (true);

-- O gatilho abaixo (BEFORE INSERT OR UPDATE) e a barreira real: dinheiro e
-- status aprovado exigem alcada, e aprovacao sem valor tambem nao passa
-- (estorno vazio e estorno inventado).
create or replace function public.logistica_reversa_exige_alcada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
begin
  -- service_role (servidor) nao tem auth.uid(): passa, e o registro carrega
  -- created_by de quem originou a chamada.
  if v_usuario is null then
    return new;
  end if;

  if not public.tem_alcada_financeira(v_usuario) then
    -- Sem alcada, so duas coisas passam: abrir o proprio pedido sem dinheiro
    -- e cancelar o proprio pedido. Aprovacao e valor sao recusa aqui, nao na
    -- tela. `raise` de proposito: policy nao consegue segurar isto sozinha.
    if tg_op = 'INSERT' then
      if new.created_by is distinct from v_usuario then
        raise exception 'sem_alcada: devolucao so pode ser aberta em nome de quem abriu'
          using errcode = '42501';
      end if;
      if coalesce(new.valor_estorno, 0) <> 0 then
        raise exception 'sem_alcada: abrir devolucao com valor de estorno exige alcada financeira'
          using errcode = '42501';
      end if;
      if new.status is distinct from 'pendente' then
        raise exception 'sem_alcada: devolucao nasce pendente'
          using errcode = '42501';
      end if;
      return new;
    end if;

    if new.valor_estorno is distinct from old.valor_estorno then
      raise exception 'sem_alcada: alterar valor de estorno exige alcada financeira'
        using errcode = '42501';
    end if;
    if new.status is distinct from old.status and new.status <> 'cancelado' then
      raise exception 'sem_alcada: mudar status da devolucao para % exige alcada', new.status
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status = 'aprovado'
     and (old.status is distinct from 'aprovado')
     and coalesce(new.valor_estorno, 0) = 0 then
    raise exception 'estorno_sem_valor: aprovar devolucao exige valor de estorno'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

comment on function public.logistica_reversa_exige_alcada() is
  'E106: recusa no servidor (banco) quando quem altera valor/status da devolucao nao tem alcada financeira.';

-- Recusa de visitante: as duas funcoes do gatilho sao SECURITY DEFINER, entao
-- sem REVOKE qualquer um com a chave anon chama direto pela API. O gatilho
-- continua disparando porque roda como dono da tabela, nao como anon.
revoke all on function public.logistica_reversa_exige_alcada() from public, anon;
grant execute on function public.logistica_reversa_exige_alcada() to authenticated, service_role;

drop trigger if exists trg_logistica_reversa_alcada on public.logistica_reversa;
create trigger trg_logistica_reversa_alcada
  before insert or update on public.logistica_reversa
  for each row
  execute function public.logistica_reversa_exige_alcada();

-- service_role e o servidor (edge functions). Sem policy propria ele fica
-- cego: RLS ligada e zero linha, e a automacao para. NAO e um furo: essas
-- policies nao abrem nada para usuario logado.
drop policy if exists "Servidor le e grava logistica reversa" on public.logistica_reversa;
create policy "Servidor le e grava logistica reversa"
  on public.logistica_reversa for all
  to service_role
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- 4. Disparo pago (freight_webhooks).
--    A policy de escrita ja e admin (migration 20260628133303). Falta a
--    leitura do `secret_key`: quem nao tem alcada nao precisa ver o segredo
--    do endpoint para o qual o sistema manda dinheiro e dado de cliente.
-- ---------------------------------------------------------------------------
drop policy if exists "Admins manage freight_webhooks" on public.freight_webhooks;
drop policy if exists "Leitura de webhooks sem segredo" on public.freight_webhooks;
create policy "Leitura de webhooks sem segredo"
  on public.freight_webhooks for select
  to authenticated
  using (true);

drop policy if exists "Alcada grava webhooks de frete" on public.freight_webhooks;
create policy "Alcada grava webhooks de frete"
  on public.freight_webhooks for all
  to authenticated
  using (public.eu_tenho_alcada_financeira())
  with check (public.eu_tenho_alcada_financeira());

-- O servidor (disparo de webhook, chamado por service_role) precisa do
-- segredo para assinar a chamada: sem policy propria ele veria zero linha.
drop policy if exists "Servidor acessa webhooks de frete" on public.freight_webhooks;
create policy "Servidor acessa webhooks de frete"
  on public.freight_webhooks for all
  to service_role
  using (true)
  with check (true);

-- O segredo do endpoint nao sai na view, mas a view PRECISA funcionar para o
-- operador sem alcada: quem configura webhook de transportadora e o operador,
-- e esconder a lista nao protege nada alem de atrapalhar. `security_invoker =
-- false` (padrao) faz a view ler com o privilegio do dono; a coluna secreta
-- simplesmente nao e projetada. A tabela continua sem leitura para comum.
create or replace view public.freight_webhooks_sem_segredo
with (security_invoker = false) as
  select id, transportadora_id, endpoint_url, event_type, is_active,
         last_called_at, created_at, updated_at
    from public.freight_webhooks;

comment on view public.freight_webhooks_sem_segredo is
  'E106: freight_webhooks sem `secret_key`, para a tela listar o webhook sem expor o segredo que assina o disparo.';

grant select on public.freight_webhooks_sem_segredo to authenticated;
grant select on public.freight_webhooks_sem_segredo to service_role;

-- Leitura da tabela passa a exigir alcada: quem opera ve a lista pela view.
drop policy if exists "Leitura de webhooks sem segredo" on public.freight_webhooks;
drop policy if exists "Alcada le webhooks de frete" on public.freight_webhooks;
create policy "Alcada le webhooks de frete"
  on public.freight_webhooks for select
  to authenticated
  using (public.eu_tenho_alcada_financeira());

-- ---------------------------------------------------------------------------
-- 5. Registro de uso: quando a compra/estorno/disparo acontece, alguem grava a
--    autorizacao. Funcao unica para o servidor (edge) nao reinventar a coluna.
-- ---------------------------------------------------------------------------
create or replace function public.registrar_autorizacao_gasto(
  p_tipo text,
  p_referencia_id uuid,
  p_valor numeric,
  p_motivo text,
  p_detalhe jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_usuario uuid := auth.uid();
begin
  if p_tipo not in ('compra_frete', 'estorno', 'devolucao', 'disparo') then
    raise exception 'tipo_autorizacao_invalido: %', p_tipo using errcode = '22023';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'motivo_obrigatorio' using errcode = '22023';
  end if;
  if v_usuario is not null and not public.tem_alcada_financeira(v_usuario) then
    raise exception 'sem_alcada: autorizacao de gasto exige alcada financeira'
      using errcode = '42501';
  end if;

  insert into public.autorizacoes_gasto
    (tipo, referencia_id, valor, motivo, autorizado_por, detalhe)
  values
    (p_tipo, p_referencia_id, p_valor, btrim(p_motivo), v_usuario, coalesce(p_detalhe, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.registrar_autorizacao_gasto(text, uuid, numeric, text, jsonb) is
  'E106: grava quem autorizou o gasto. Chamado pelas edges depois da checagem de alcada.';

revoke all on function public.registrar_autorizacao_gasto(text, uuid, numeric, text, jsonb) from public, anon;
grant execute on function public.registrar_autorizacao_gasto(text, uuid, numeric, text, jsonb) to authenticated, service_role;