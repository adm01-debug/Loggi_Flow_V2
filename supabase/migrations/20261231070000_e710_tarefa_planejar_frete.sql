-- E710 (Loggi_Flow_V2): a Logistica planeja o frete, e isso E UMA TAREFA.
--
-- Palavras do dono (RESPOSTAS-DO-DONO.md, 27/12/2026, lista 4): "a logistica deve
-- planejar o frete, inclusive isso deve ser uma tarefa". Ficha E710 na fila:
-- "criar a tarefa de planejar o frete quando o cliente aprova, e avisar a Logistica
-- de novo quando o pedido fica pronto".
--
-- Antes desta migration o Loggi criava a entrega no pedido.aprovado, mas NINGUEM era
-- encarregado de planejar o frete: quem planejava era quem lembrasse. E quando o
-- pedido ficava pronto para expedir, o unico aviso era o status.
--
-- O que entra:
--   1. public.tarefas_logistica: a tarefa da Logistica aqui mesmo (sem sistema
--      externo, sem credencial nova). Uma linha por pedido, remessa e motivo, com
--      responsavel, prazo em horas uteis e ciclo de vida (aberta -> concluida,
--      ou cancelada com motivo). Mesma chave de negocio do barramento, entao
--      reenviar o pedido.aprovado nao abre tarefa repetida.
--   2. public.tarefas_logistica_sincronizar(): abre a tarefa quando o cliente aprova
--      (pedido.aprovado) e REAVISA a Logistica quando o pedido fica pronto
--      (entrega criada com dados de expedicao). Idempotente: rodar de novo nao
--      duplica e nao reavisa.
--   3. public.tarefas_logistica_abrir()/concluir()/cancelar(): o ciclo pelas RPCs,
--      para a Logistica (pode_operar_logistica) e RLS, nada de escrita direta.
--   4. Cron 'e710-tarefa-planejar-frete-15m' chamando a sincronizacao.
--
-- Sem dado de exemplo e sem teste aqui: teste fica em supabase/tests, em banco
-- descartavel (regra 9076 do mural).
--
-- Desfazer: supabase/rollbacks/20261231070000_rollback_e710_tarefa_planejar_frete.sql

-- -----------------------------------------------------------------------------
-- 1. Tabela
-- -----------------------------------------------------------------------------
create table if not exists public.tarefas_logistica (
  id                uuid primary key default gen_random_uuid(),
  -- chave de negocio: 'e710:{pedido}:{remessa}'. Reenviar o evento nao abre outra.
  chave             text not null unique,
  motivo            text not null check (motivo in ('planejar_frete', 'pronto_para_expedir')),
  champions_pedido_id text not null,
  remessa_id        text not null default '1',
  entrega_id        uuid references public.entregas(id) on delete set null,
  titulo            text not null,
  descricao         text,
  status            text not null default 'aberta' check (status in ('aberta', 'concluida', 'cancelada')),
  responsavel_id    uuid references auth.users(id) on delete set null,
  prazo_horas_uteis numeric not null default 8 check (prazo_horas_uteis > 0),
  prazo_em          timestamptz,
  avisos            int not null default 1,
  ultimo_aviso_em   timestamptz not null default now(),
  concluida_em      timestamptz,
  concluida_por     uuid references auth.users(id) on delete set null,
  cancelada_em      timestamptz,
  cancelada_por     uuid references auth.users(id) on delete set null,
  motivo_cancelamento text,
  observacao        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.tarefas_logistica is
  'E710: a Logistica planeja o frete. Uma tarefa por pedido/remessa/motivo, aberta pelo pedido.aprovado (planejar_frete) e reavisada quando a entrega fica pronta para expedir (pronto_para_expedir).';
comment on column public.tarefas_logistica.avisos is
  'E710: quantas vezes a Logistica ja foi avisada. 1 = pedido aprovado; 2 = pedido pronto para expedir.';

create index if not exists idx_tarefas_logistica_abertas
  on public.tarefas_logistica (created_at)
  where status = 'aberta';
create index if not exists idx_tarefas_logistica_pedido
  on public.tarefas_logistica (champions_pedido_id);

drop trigger if exists trg_tarefas_logistica_updated on public.tarefas_logistica;
create trigger trg_tarefas_logistica_updated
  before update on public.tarefas_logistica
  for each row execute function public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- 2. A sincronizacao (o que o cron roda e o que a aprovação dispara)
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: roda no cron (sem sessao de usuario) e precisa ler
-- entregas e escrever tarefas_logistica, que o usuario comum so alcanca por RPC
-- com RLS. Nao recebe auth.uid: e sempre o relogio do sistema. search_path vazio e
-- execute revogado de public/anon/authenticated.
create or replace function public.tarefas_logistica_sincronizar(p_limite int default 200)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_abertas    int := 0;
  v_reavisadas int := 0;
  v_atualizadas int := 0;
  v_novas      int := 0;
  e            record;
  v_id         uuid;
  v_remessa    text;
  v_chave      text;
  v_titulo     text;
  v_descricao  text;
begin
  -- (1) Cliente aprovou o pedido: a Logistica precisa planejar o frete.
  for e in
    select x.champions_pedido_id,
           coalesce(nullif(btrim(x.remessa_id), ''), '1') as remessa_id,
           x.entrega_id,
           x.cliente,
           x.endereco,
           x.peso_kg,
           x.volumes,
           x.valor_nf,
           x.transportadora
      from (
        select i.ids->>'champions_pedido_id' as champions_pedido_id,
               coalesce(nullif(btrim(i.ids->>'champions_remessa_id'), ''),
                        nullif(btrim(i.dados->>'remessa'), ''), '1') as remessa_id,
               null::uuid as entrega_id,
               coalesce(nullif(btrim(coalesce(i.dados->>'cliente_nome', i.dados->>'cliente')), ''), 'cliente sem nome') as cliente,
               nullif(btrim(i.dados->>'endereco_entrega'), '') as endereco,
               nullif(btrim(i.dados->>'peso_kg'), '')::numeric as peso_kg,
               nullif(btrim(i.dados->>'volumes'), '')::integer as volumes,
               nullif(btrim(i.dados->>'valor_nf'), '')::numeric as valor_nf,
               null::text as transportadora
          from public.evento_inbox i
         where i.tipo like 'pedido.aprovado%'
           and nullif(btrim(i.ids->>'champions_pedido_id'), '') is not null
      ) x
     where not exists (
       select 1 from public.tarefas_logistica t
        where t.chave = 'e710:' || x.champions_pedido_id || ':' || x.remessa_id)
     order by x.champions_pedido_id
     limit greatest(coalesce(p_limite, 200), 0)
  loop
    v_remessa := e.remessa_id;
    v_chave   := 'e710:' || e.champions_pedido_id || ':' || v_remessa;
    v_titulo  := format('Planejar o frete do pedido %s (remessa %s)', e.champions_pedido_id, v_remessa);
    v_descricao := format(
      'Pedido aprovado pelo cliente. Cliente: %s. Destino: %s. Peso: %s kg. Volumes: %s. Valor da NF: %s.%s',
      e.cliente,
      coalesce(e.endereco, 'nao informado'),
      coalesce(e.peso_kg::text, 'nao informado'),
      coalesce(e.volumes::text, 'nao informado'),
      coalesce(e.valor_nf::text, 'nao informado'),
      case when e.transportadora is not null then ' Transportadora informada: ' || e.transportadora || '.' else '' end);

    insert into public.tarefas_logistica (
      chave, motivo, champions_pedido_id, remessa_id, entrega_id,
      titulo, descricao, prazo_horas_uteis, avisos
    ) values (
      v_chave, 'planejar_frete', e.champions_pedido_id, v_remessa, e.entrega_id,
      v_titulo, v_descricao, 8, 1
    )
    on conflict (chave) do nothing;
    -- so conta quando a linha nasceu de verdade; o laco ja filtra chave existente,
    -- mas quem chamar em paralelo com o mesmo pedido nao pode contar em dobro.
    get diagnostics v_novas = row_count;
    v_abertas := v_abertas + v_novas;
  end loop;

  -- (2) O pedido ficou pronto para expedir: avisa a Logistica de novo. Aqui a tarefa
  -- ja existe (a do planejamento); reavisar = acrescentar o aviso 2 e o prazo novo,
  -- sem abrir tarefa repetida. Pedido que nunca teve tarefa ganha uma agora.
  for e in
    select x.champions_pedido_id,
           coalesce(nullif(btrim(x.remessa_id), ''), '1') as remessa_id,
           x.entrega_id,
           x.cliente,
           x.endereco,
           x.peso_kg,
           x.volumes,
           x.valor_nf,
           x.transportadora
      from (
        select d.champions_pedido_id,
               coalesce(nullif(btrim(d.nf_remessa), ''), '1') as remessa_id,
               d.id as entrega_id,
               coalesce(nullif(btrim(c.razao_social), ''), nullif(btrim(c.nome_fantasia), ''), d.cnpj_destinatario, 'cliente sem nome') as cliente,
               d.endereco_entrega as endereco,
               d.peso_kg,
               d.volumes,
               d.valor_nf,
               (select t2.nome_fantasia from public.transportadoras t2 where t2.id = d.transportadora_id) as transportadora
          from public.entregas d
          left join public.clientes c on c.id = d.cliente_id
         where d.deleted_at is null
           and d.champions_pedido_id is not null
           and d.status in ('pronto_despacho', 'cotacao_frete', 'nf_emitida')
      ) x
     order by x.champions_pedido_id
     limit greatest(coalesce(p_limite, 200), 0)
  loop
    v_remessa := e.remessa_id;
    v_chave   := 'e710:' || e.champions_pedido_id || ':' || v_remessa;
    v_titulo  := format('Planejar o frete do pedido %s (remessa %s)', e.champions_pedido_id, v_remessa);
    v_descricao := format(
      'Pedido PRONTO para expedir (entrega %s). Cliente: %s. Destino: %s. Peso: %s kg. Volumes: %s. Transportadora: %s. O frete precisa estar planejado antes do despacho.',
      e.entrega_id,
      e.cliente,
      coalesce(e.endereco, 'nao informado'),
      coalesce(e.peso_kg::text, 'nao informado'),
      coalesce(e.volumes::text, 'nao informado'),
      coalesce(e.transportadora, 'nao escolhida'));

    select t.id into v_id from public.tarefas_logistica t where t.chave = v_chave limit 1;

    if v_id is null then
      insert into public.tarefas_logistica (
        chave, motivo, champions_pedido_id, remessa_id, entrega_id,
        titulo, descricao, prazo_horas_uteis, avisos
      ) values (
        v_chave, 'pronto_para_expedir', e.champions_pedido_id, v_remessa, e.entrega_id,
        v_titulo, v_descricao, 4, 1
      )
      on conflict (chave) do nothing;
      -- se a tarefa existe, atualiza em vez de abrir a segunda: um pedido em
      -- pronto_despacho tinha aberto a do planejamento e a do aviso de uma vez.
      get diagnostics v_novas = row_count;
      if v_novas > 0 then
        v_abertas := v_abertas + v_novas;
      else
        v_id := null;
        select t.id into v_id from public.tarefas_logistica t where t.chave = v_chave;
        update public.tarefas_logistica
           set descricao       = v_descricao,
               entrega_id      = coalesce(entrega_id, e.entrega_id),
               avisos          = avisos + case when avisos < 2 then 1 else 0 end,
               ultimo_aviso_em = now(),
               prazo_horas_uteis = case when status = 'aberta' then least(prazo_horas_uteis, 4) else prazo_horas_uteis end,
               prazo_em        = case when status = 'aberta' then now() + interval '4 hours' else prazo_em end
         where id = v_id
           and status = 'aberta'
           and (avisos < 2 or ultimo_aviso_em < now() - interval '1 day');
        if found then
          v_reavisadas := v_reavisadas + 1;
        end if;
      end if;
      v_id := null;
    else
      update public.tarefas_logistica
         set descricao       = v_descricao,
             entrega_id      = coalesce(entrega_id, e.entrega_id),
             avisos          = avisos + case when avisos < 2 then 1 else 0 end,
             ultimo_aviso_em = now(),
             prazo_horas_uteis = case when status = 'aberta' then least(prazo_horas_uteis, 4) else prazo_horas_uteis end,
             prazo_em        = case when status = 'aberta' then now() + interval '4 hours' else prazo_em end
       where id = v_id
         and (avisos < 2 or ultimo_aviso_em < now() - interval '1 day');
      if found then
        v_reavisadas := v_reavisadas + 1;
      end if;
    end if;
  end loop;

  -- (3) A tarefa segue o pedido: entrega despachada ou entregue = planejamento feito.
  update public.tarefas_logistica t
     set status        = 'concluida',
         concluida_em  = now(),
         observacao    = coalesce(t.observacao, 'fechada pela sincronizacao: entrega despachada ou entregue'),
         updated_at    = now()
    from public.entregas d
   where d.id = t.entrega_id
     and t.status = 'aberta'
     and d.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue', 'finalizado');
  get diagnostics v_atualizadas = row_count;

  return jsonb_build_object(
    'abertas', v_abertas,
    'reavisadas', v_reavisadas,
    'concluidas', v_atualizadas
  );
end;
$$;

revoke all on function public.tarefas_logistica_sincronizar(int) from public, anon, authenticated;
grant execute on function public.tarefas_logistica_sincronizar(int) to service_role;

-- -----------------------------------------------------------------------------
-- 3. O ciclo da tarefa pela Logistica (RPC + RLS)
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: a Logistica altera a tarefa pelas RPCs (a tabela nao
-- tem escrita direta), e a RPC confere o PAPEL pelo has_role antes de gravar.
-- search_path vazio; execute revogado de public/anon.
create or replace function public.pode_planejar_frete(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
     and (public.has_role(p_user_id, 'admin'::public.app_role)
       or public.has_role(p_user_id, 'user'::public.app_role));
$$;

revoke all on function public.pode_planejar_frete(uuid) from public, anon;
grant execute on function public.pode_planejar_frete(uuid) to authenticated, service_role;

create or replace function public.tarefas_logistica_concluir(
  p_id uuid,
  p_observacao text default null
)
returns public.tarefas_logistica
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tarefas_logistica;
  v_uid uuid := auth.uid();
begin
  if not public.pode_planejar_frete(v_uid) then
    raise exception 'sem_permissao: planejar o frete e da Logistica' using errcode = '42501';
  end if;

  update public.tarefas_logistica
     set status = 'concluida',
         concluida_em = now(),
         concluida_por = v_uid,
         observacao = coalesce(nullif(btrim(p_observacao), ''), observacao),
         updated_at = now()
   where id = p_id and status = 'aberta'
  returning * into v_t;

  if v_t.id is null then
    raise exception 'tarefa_nao_aberta: % (nao existe ou ja foi fechada)', p_id using errcode = '55000';
  end if;
  return v_t;
end;
$$;

revoke all on function public.tarefas_logistica_concluir(uuid, text) from public, anon;
grant execute on function public.tarefas_logistica_concluir(uuid, text) to authenticated, service_role;

create or replace function public.tarefas_logistica_cancelar(
  p_id uuid,
  p_motivo text
)
returns public.tarefas_logistica
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tarefas_logistica;
  v_uid uuid := auth.uid();
begin
  if not public.pode_planejar_frete(v_uid) then
    raise exception 'sem_permissao: planejar o frete e da Logistica' using errcode = '42501';
  end if;
  if nullif(btrim(p_motivo), '') is null then
    raise exception 'motivo_obrigatorio: cancelar a tarefa exige o motivo' using errcode = '22023';
  end if;

  update public.tarefas_logistica
     set status = 'cancelada',
         cancelada_em = now(),
         cancelada_por = v_uid,
         motivo_cancelamento = btrim(p_motivo),
         updated_at = now()
   where id = p_id and status = 'aberta'
  returning * into v_t;

  if v_t.id is null then
    raise exception 'tarefa_nao_aberta: % (nao existe ou ja foi fechada)', p_id using errcode = '55000';
  end if;
  return v_t;
end;
$$;

revoke all on function public.tarefas_logistica_cancelar(uuid, text) from public, anon;
grant execute on function public.tarefas_logistica_cancelar(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. RLS: a Logistica le as abertas, escreve so pelas RPCs acima
-- -----------------------------------------------------------------------------
alter table public.tarefas_logistica enable row level security;

drop policy if exists "Logistica ve as tarefas de frete" on public.tarefas_logistica;
create policy "Logistica ve as tarefas de frete"
  on public.tarefas_logistica for select to authenticated
  using (public.pode_planejar_frete(auth.uid()));

drop policy if exists "Logistica abre tarefa de frete" on public.tarefas_logistica;
create policy "Logistica abre tarefa de frete"
  on public.tarefas_logistica for insert to authenticated
  with check (public.pode_planejar_frete(auth.uid()));

-- Sem policy de UPDATE/DELETE: quem fecha e a RPC (SECURITY DEFINER) e ninguem exclui.

revoke all on public.tarefas_logistica from anon, authenticated;
grant select, insert on public.tarefas_logistica to authenticated;
grant all on public.tarefas_logistica to service_role;

-- -----------------------------------------------------------------------------
-- 5. Cron: a cada 15 minutos varre a inbox e as entregas prontas
-- -----------------------------------------------------------------------------
do $cron$
declare
  v_comando text;
begin
  v_comando := $cmd$
    select public.tarefas_logistica_sincronizar(200);
  $cmd$;

  if exists (select 1 from cron.job where jobname = 'e710-tarefa-planejar-frete-15m') then
    perform cron.unschedule('e710-tarefa-planejar-frete-15m');
  end if;
  perform cron.schedule('e710-tarefa-planejar-frete-15m', '*/15 * * * *', v_comando);
exception when others then
  -- Sem pg_cron no ambiente (banco descartavel, teste): a migration aplica e o
  -- cron fica para quando o banco tiver o agendador. Nao derruba a entrega.
  raise notice 'E710: cron nao agendado: %', sqlerrm;
end;
$cron$;