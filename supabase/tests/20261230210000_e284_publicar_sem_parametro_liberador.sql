-- Ensaio da conferencia da #1504 (laudo do coordenador): o furo de DINHEIRO na
-- publicacao da corrida. Roda em banco descartavel.
--
-- O laudo provou que uma conta logada comum, com a funcao de 3 parametros,
-- publicava corrida de 900 mesmo com teto 150 — bastava passar `true`.
--
-- Este ensaio prova, depois da correcao 20261230210000:
--   1. a assinatura de 3 parametros nao existe mais;
--   2. publicar(id, 900) por conta comum NAO publica: vai para aguardando_aprovacao;
--   3. a funcao privilegiada do schema private nao pode ser chamada por authenticated;
--   4. conta comum nao aprova (sem_permissao);
--   5. o gestor aprova, o teto sobe e a corrida publica — o fluxo de negocio fica.
--
-- Uso:
--   pg-descartavel subir --nome e284-1504 --horas 2 --so-url
--   psql "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/20261230210000_e284_publicar_sem_parametro_liberador.sql

\set ON_ERROR_STOP on
begin;

-- Privilegios de leitura que o Supabase ja da em producao; aqui o banco e cru.
grant usage on schema public to authenticated;
grant select on public.corridas_loggi to authenticated;
grant select on public.profiles to authenticated;
grant select on public.user_roles to authenticated;

-- Papel de ensaio: o corpo real vem das migrations; aqui basta o suficiente
-- para as funcoes da corrida rodarem.
insert into public.profiles (id, cargo) values
  ('11111111-1111-1111-1111-111111111111', 'user'),
  ('22222222-2222-2222-2222-222222222222', 'gestor')
on conflict (id) do update set cargo = excluded.cargo;

insert into public.corridas_loggi
  (loggi_corrida_id, tipo, situacao, valor_maximo, valor_declarado, solicitada_em, paradas)
values
  ('d0000000-0000-0000-0000-000000000001', 'entrega', 'pedida', 150, 900, now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb)
on conflict (loggi_corrida_id) do nothing;

-- 1) A assinatura que aceitava o "eu libero" foi embora.
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = 'corrida_loggi_publicar'
                and pg_get_function_identity_arguments(p.oid) like '%boolean%') then
    raise exception 'FALHOU: a assinatura com p_liberar_por_aprovacao ainda existe';
  end if;
  raise notice 'OK 1: assinatura de 3 parametros removida';
end $$;

-- 2) e 3) e 4) na pele de uma conta logada comum.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select set_config('request.jwt.claim.role', 'authenticated', false);

do $$
begin
  if public.corrida_loggi_publicar('d0000000-0000-0000-0000-000000000001', 900) is not null then
    raise exception 'FALHOU: conta comum publicou corrida acima do teto';
  end if;
  if (select situacao from public.corridas_loggi
       where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000001') <> 'aguardando_aprovacao' then
    raise exception 'FALHOU: corrida acima do teto nao foi para a fila de aprovacao';
  end if;
  raise notice 'OK 2: publicar acima do teto barra e a corrida vai para a fila';
end $$;

do $$
begin
  begin
    perform private.corrida_loggi_publicar_liberada('d0000000-0000-0000-0000-000000000001', 900);
    raise exception 'FALHOU: conta comum chamou a funcao privilegiada';
  exception
    when insufficient_privilege then
      raise notice 'OK 3: funcao privilegiada negada para authenticated';
  end;
end $$;

do $$
begin
  begin
    perform public.corrida_loggi_aprovar('d0000000-0000-0000-0000-000000000001', 900, 'eu mando');
    raise exception 'FALHOU: conta comum aprovou corrida';
  exception
    when insufficient_privilege then
      raise notice 'OK 4: conta comum nao aprova';
  end;
end $$;

reset role;

-- 5) O gestor aprova: teto sobe, corrida publica, fica registrado quem e por que.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);

do $$
begin
  perform public.corrida_loggi_aprovar('d0000000-0000-0000-0000-000000000001', 900, 'frete emergencial aprovado');
end $$;

reset role;

do $$
declare v public.corridas_loggi;
begin
  select * into v from public.corridas_loggi
   where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000001';
  if v.valor_maximo <> 900 then
    raise exception 'FALHOU: teto nao subiu para o valor aprovado (ficou %)', v.valor_maximo;
  end if;
  if v.aprovado_por is null or v.aprovacao_motivo is null then
    raise exception 'FALHOU: aprovacao sem autor ou sem motivo';
  end if;
  if v.situacao not in ('publicada', 'sem_destino') then
    raise exception 'FALHOU: corrida aprovada nao publicou (situacao %)', v.situacao;
  end if;
  raise notice 'OK 5: gestor aprova, teto sobe e a corrida publica';
end $$;

-- ---------------------------------------------------------------------------
-- 6) O furo do barateamento (conferencia de 311230, laudo do coordenador):
--    o operador publica com R$ 1.000 (vai para a fila), e depois publica a
--    MESMA corrida dizendo R$ 1. Antes, como R$ 1 cabe no teto, ela SAIA.
-- ---------------------------------------------------------------------------
insert into public.corridas_loggi
  (loggi_corrida_id, tipo, situacao, valor_maximo, valor_declarado, solicitada_em, paradas)
values
  ('d0000000-0000-0000-0000-000000000002', 'entrega', 'pedida', 150, null, now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb)
on conflict (loggi_corrida_id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select set_config('request.jwt.claim.role', 'authenticated', false);

do $$
begin
  -- passo 1: publica dizendo R$ 1.000 -> vai para a fila de aprovacao
  if public.corrida_loggi_publicar('d0000000-0000-0000-0000-000000000002', 1000) is not null then
    raise exception 'FALHOU: corrida de R$ 1.000 publicou sem aprovacao';
  end if;
  if (select situacao from public.corridas_loggi
       where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000002') <> 'aguardando_aprovacao' then
    raise exception 'FALHOU: corrida de R$ 1.000 nao entrou na fila de aprovacao';
  end if;
  raise notice 'OK 6a: R$ 1.000 vai para a fila de aprovacao';
end $$;

do $$
begin
  -- passo 2: publica a MESMA corrida dizendo R$ 1 -> antes ela SAIA
  begin
    perform public.corrida_loggi_publicar('d0000000-0000-0000-0000-000000000002', 1);
    raise exception 'FALHOU: o barateamento publicou a corrida';
  exception
    when insufficient_privilege then
      raise notice 'OK 6b: baratear para R$ 1 nao publica (so a aprovacao libera)';
  end;
  if (select situacao from public.corridas_loggi
       where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000002') <> 'aguardando_aprovacao' then
    raise exception 'FALHOU: a corrida saiu da fila de aprovacao pelo barateamento';
  end if;
  if (select publicada_em from public.corridas_loggi
       where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000002') is not null then
    raise exception 'FALHOU: a corrida barateada ficou publicada';
  end if;
end $$;

reset role;

-- 7) O gestor aprova em R$ 1.000: a conta usa o MAIOR valor ja informado.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);

do $$
begin
  perform public.corrida_loggi_aprovar('d0000000-0000-0000-0000-000000000002', 1000, 'frete emergencial aprovado');
end $$;

reset role;

do $$
declare v public.corridas_loggi;
begin
  select * into v from public.corridas_loggi
   where loggi_corrida_id = 'd0000000-0000-0000-0000-000000000002';
  if v.valor_maximo <> 1000 then
    raise exception 'FALHOU: o valor aprovado ficou % em vez de 1000', v.valor_maximo;
  end if;
  if v.situacao not in ('publicada', 'sem_destino') then
    raise exception 'FALHOU: corrida aprovada em R$ 1.000 nao publicou (situacao %)', v.situacao;
  end if;
  raise notice 'OK 7: aprovada em R$ 1.000, a corrida publica pelo maior valor';
end $$;

rollback;