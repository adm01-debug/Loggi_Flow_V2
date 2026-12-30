-- Rollback de 20261229160000_corridas_loggi_lalamove (E284).
-- Apaga as funcoes, as tabelas e o destino. Corrida ja publicada continua na
-- outbox; o que se perde e o acompanhamento.
-- A guarda vem ANTES dos drops: o `raise` dentro do `do` nao desfaz o que ja
-- rodou antes dele, e o destino (delete) nao volta junto. Ordem errada fazia a
-- volta recusar DEPOIS de apagar o destino, e o reenvio ficava sem a fila.
-- A volta nao apaga dado: tabela com linha, ou corrida publicada, faz a
-- transacao inteira voltar atras (o `raise` derruba os `drop` abaixo).
do $guarda$
begin
  if to_regclass('public.corridas_loggi_aviso_orfao') is not null
     and exists (select 1 from public.corridas_loggi_aviso_orfao) then
    raise exception 'corridas_loggi_aviso_orfao_com_dados: % linhas; guarde antes de desfazer',
      (select count(*) from public.corridas_loggi_aviso_orfao)
      using errcode = '55000';
  end if;
  if to_regclass('public.corridas_loggi') is not null
     and exists (select 1 from public.corridas_loggi) then
    raise exception 'corridas_loggi_com_dados: % linhas; a volta nao apaga corrida em uso',
      (select count(*) from public.corridas_loggi)
      using errcode = '55000';
  end if;
end $guarda$;

-- As funcoes voltam primeiro: a tabela nao cai com dependente em cima (o
-- create da #1506 cita public.corridas_loggi e e anterior na ordem).
drop function if exists public.corrida_loggi_aplicar_status(text, uuid, uuid, text, text, timestamptz, text, text, numeric, text, jsonb);
drop function if exists public.corrida_loggi_publicar(uuid, numeric, boolean);
drop function if exists public.corrida_loggi_publicar(uuid, numeric);
drop function if exists public.corrida_loggi_publicar(uuid);
drop function if exists public.corrida_loggi_marcar_aguardando(uuid);
drop function if exists public.corrida_loggi_gravar(uuid, text, timestamptz, jsonb, numeric, text, integer, numeric, numeric, timestamptz, timestamptz, uuid, uuid, text, text, text);
delete from public.evento_destinos where nome = 'lalamove.inbox';

-- As funcoes de ensaio (stub) so saem se foram criadas aqui: a #1506 tambem
-- cria `pode_aprovar_corrida` e a volta desta entrega nao pode derrubar a
-- que ficou valendo por ela.
-- `has_role` e a base de tudo (gravar, publicar, aplicar status): quem nao e
-- desta entrega, ela derruba a escrita da corrida que a #1506 mantem de pe.
do $stub$
begin
  if to_regprocedure('public.pode_aprovar_corrida(uuid)') is not null
     and not exists (
       select 1 from pg_proc p
        where p.oid = to_regprocedure('public.pode_aprovar_corrida(uuid)')
          and p.prosrc like '%cargo in%'
     )
     and not exists (
       select 1 from pg_policies
        where schemaname = 'public' and tablename = 'corridas_loggi'
          and coalesce(qual, '') like '%pode_aprovar_corrida%'
     ) then
    execute 'drop function public.pode_aprovar_corrida(uuid)';
  end if;
  if to_regprocedure('public.has_role(uuid, public.app_role)') is not null
     and exists (
       select 1 from pg_proc p
        where p.oid = to_regprocedure('public.has_role(uuid, public.app_role)')
          and p.prosrc like '%p_user is not null%'
     )
     and not exists (
       select 1 from pg_policies
        where schemaname = 'public'
          and coalesce(qual, '') like '%has_role%'
     ) then
    execute 'drop function public.has_role(uuid, public.app_role)';
  end if;
end $stub$;

drop table if exists public.corridas_loggi_aviso_orfao;
drop table if exists public.corridas_loggi;
