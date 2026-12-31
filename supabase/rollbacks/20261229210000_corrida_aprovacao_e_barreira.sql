-- Volta da 20261229210000 (aprovacao/recusa de corrida e barreira do status).
-- Deixa a corrida como a 20261229160000 deixou: sem aprovacao, sem recusa,
-- sem aviso guardado e com o status do Lalamove andando livremente.

begin;

-- 1) Tabela de aviso guardado. Nao existe mais: o aviso desta entrega sai como
--    evento no outbox (corridas_loggi.aguardando). O `drop` fica so para banco
--    antigo que ainda tenha a tabela -- e `to_regclass` primeiro porque, sem a
--    tabela, o `drop policy ... on` falha no preparo do plpgsql.
do $sem_aviso$
begin
  if to_regclass('public.corridas_loggi_aviso_aprovacao') is not null then
    execute $q$drop policy if exists "Gestor e admin leem aviso de corrida barrada"
      on public.corridas_loggi_aviso_aprovacao$q$;
    execute 'drop table public.corridas_loggi_aviso_aprovacao';
  end if;
end $sem_aviso$;

-- 2) Funcoes novas. `pode_aprovar_corrida` tambem nasce na #1504 (guarda
--    minima), que continua valendo quando esta entrega sai: derrubar a funcao
--    aqui quebrava a corrida em producao. Só cai se ninguém mais depender dela
--    -- e a policy de leitura da corrida (#1504) sempre depende, então na
--    prática ela fica.
drop function if exists public.corrida_loggi_recusar(uuid, text);
drop function if exists public.corrida_loggi_aprovar(uuid, numeric, text);
do $pode$
begin
  if to_regprocedure('public.pode_aprovar_corrida(uuid)') is not null
     and not exists (
       select 1 from pg_depend d
        join pg_rewrite r on r.oid = d.objid
        join pg_class c on c.oid = r.ev_class
       where d.refclassid = 'pg_proc'::regclass
         and d.refobjid = to_regprocedure('public.pode_aprovar_corrida(uuid)')
         and c.relname in ('corridas_loggi')
     )
     and not exists (
       select 1 from pg_policies
        where schemaname = 'public' and tablename = 'corridas_loggi'
          and coalesce(qual, '') like '%pode_aprovar_corrida%'
     ) then
    execute 'drop function public.pode_aprovar_corrida(uuid)';
  end if;
end $pode$;

-- 3) Colunas da decisao.
alter table public.corridas_loggi drop constraint if exists corridas_loggi_decisao_exclusiva;
alter table public.corridas_loggi
  drop column if exists aprovado_por,
  drop column if exists aprovado_em,
  drop column if exists aprovacao_motivo,
  drop column if exists recusado_por,
  drop column if exists recusado_em,
  drop column if exists recusa_motivo;

-- 4) Volta o comentario antigo e a funcao de status sem a barreira.
comment on function public.corrida_loggi_publicar is
  'E284: publica corrida.solicitada. Barra acima do teto (R$ 150 sem aprovacao) e nao republica.';

-- 5) Devolve `corrida_loggi_aplicar_status` sem a barreira da aprovacao.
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

commit;
