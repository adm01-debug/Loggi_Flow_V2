-- Ensaio da tarefa #234, para rodar em banco descartavel (regra §7: nada de
-- `service_role` contra producao). Prova tres coisas:
--   1. o destino do Estoki escolhe `pedido.despachado` e `pedido.entregue` depois
--      da migration — e nao escolhia antes;
--   2. soma os tipos ao destino existente sem criar um segundo destino;
--   3. reaplicar e voltar deixa o mesmo estado (idempotencia).
--
-- Uso:
--   pg-descartavel subir --nome estoki234 --horas 2 --so-url
--   psql "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/20261229120000_destino_estoki_pedido_despachado.sql
--
-- As tabelas minimas abaixo imitam so o que a migration e o despachante leem;
-- o esquema completo vem das migrations, nao daqui.

\set ON_ERROR_STOP on
begin;

create schema if not exists public;
create table if not exists public.evento_destinos (
  nome text primary key,
  url text not null,
  tipos text[] not null,
  segredo_env text,
  nome_chave text,
  ativo boolean not null default true,
  max_tentativas int not null default 5
);
truncate public.evento_destinos;

-- Estado em que a 20261223180000 ja aplicou: so `coleta.realizada`.
insert into public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas)
values ('estoki.inbox', 'https://estoki/functions/v1/eventos-inbox',
        array['coleta.realizada'], 'PROMO_EVENTOS_ESTOKI', 'ativa', true, 8);

-- ANTES: a consulta que `eventos_publicar` faz nao acha destino para os avisos
-- de pedido. Sem isso, o aviso nunca chega ao Estoki.
do $$
begin
  if exists (select 1 from public.evento_destinos d
              where d.ativo and ('pedido.despachado' = any (d.tipos))) then
    raise exception 'ANTES da migration ja havia destino para pedido.despachado';
  end if;
  if exists (select 1 from public.evento_destinos d
              where d.ativo and ('pedido.entregue' = any (d.tipos))) then
    raise exception 'ANTES da migration ja havia destino para pedido.entregue';
  end if;
end $$;

\ir ../migrations/20261229120000_destino_estoki_pedido_despachado.sql

-- DEPOIS: os dois tipos, no MESMO destino, e `coleta.realizada` preservado.
do $$
declare v_tipos text[];
begin
  select d.tipos into v_tipos from public.evento_destinos d where d.nome = 'estoki.inbox';
  if v_tipos is null then
    raise exception 'o destino estoki.inbox desapareceu';
  end if;
  if not (v_tipos @> array['coleta.realizada', 'pedido.despachado', 'pedido.entregue']) then
    raise exception 'faltou tipo no destino: %', v_tipos;
  end if;
  if (select count(*) from public.evento_destinos where nome = 'estoki.inbox') <> 1 then
    raise exception 'surgiu mais de um destino estoki.inbox';
  end if;
  if (select count(*) from public.evento_destinos where ativo
        and 'pedido.despachado' = any (tipos)) <> 1 then
    raise exception 'pedido.despachado nao escolhe exatamente um destino ativo';
  end if;
end $$;

-- Reaplicar nao muda nada.
\ir ../migrations/20261229120000_destino_estoki_pedido_despachado.sql
do $$
declare v_tipos text[];
begin
  select d.tipos into v_tipos from public.evento_destinos d where d.nome = 'estoki.inbox';
  if array_length(v_tipos, 1) <> 3 then
    raise exception 'reaplicar duplicou tipo: %', v_tipos;
  end if;
end $$;

-- Voltar devolve o estado anterior, exatamente.
\ir ../rollbacks/20261229120000_rollback_destino_estoki_pedido_despachado.sql
do $$
declare v_tipos text[];
begin
  select d.tipos into v_tipos from public.evento_destinos d where d.nome = 'estoki.inbox';
  if v_tipos is distinct from array['coleta.realizada'] then
    raise exception 'rollback nao voltou ao estado anterior: %', v_tipos;
  end if;
end $$;

-- Voltar de novo tambem nao muda nada.
\ir ../rollbacks/20261229120000_rollback_destino_estoki_pedido_despachado.sql
do $$
declare v_tipos text[];
begin
  select d.tipos into v_tipos from public.evento_destinos d where d.nome = 'estoki.inbox';
  if v_tipos is distinct from array['coleta.realizada'] then
    raise exception 'rollback reaplicado mexeu no destino: %', v_tipos;
  end if;
end $$;

rollback;
\echo 'OK: 20261229120000 — destino do Estoki recebe os avisos de pedido e o rollback volta ao estado anterior'

-- Caminho de banco sem a 20261223180000: o destino nasce completo.
begin;
truncate public.evento_destinos;
\ir ../migrations/20261229120000_destino_estoki_pedido_despachado.sql
do $$
declare v_tipos text[];
begin
  select d.tipos into v_tipos from public.evento_destinos d where d.nome = 'estoki.inbox';
  if not (v_tipos @> array['coleta.realizada', 'pedido.despachado', 'pedido.entregue']) then
    raise exception 'destino ausente nao nasceu completo: %', v_tipos;
  end if;
end $$;
rollback;
\echo 'OK: 20261229120000 — banco sem o destino original nasce com os tres tipos'
