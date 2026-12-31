-- Rollback de 20261229160000_corridas_loggi_lalamove (E284).
-- Apaga as funcoes, as tabelas e o destino. Corrida ja publicada continua na
-- outbox; o que se perde e o acompanhamento.
-- A guarda vem ANTES dos drops: o `raise` dentro do `do` nao desfaz o que ja
-- rodou antes dele, e o destino (delete) nao volta junto. Ordem errada fazia a
-- volta recusar DEPOIS de apagar o destino, e o reenvio ficava sem a fila.
-- A volta nao apaga dado: tabela com linha, ou corrida publicada, faz a
-- transacao inteira voltar atras (o `raise` derruba os `drop` abaixo).
-- O plano do plpgsql e montado inteiro antes de rodar: `not exists (select 1
-- from tabela_que_nao_existe)` falha no preparo, antes de avaliar a primeira
-- condicao. Por isso a tabela ausente e testada antes, numa linha so.
-- GUARDA: este arquivo abre transacao propria. O `raise` de recusa so desfaz
-- tudo se houver transacao -- sem ela o psql segue e executa os `drop`
-- abaixo da recusa. Rode com: psql -v ON_ERROR_STOP=1 --single-transaction


BEGIN;
do $guarda$
declare
  v_corrida bigint;
begin
  if to_regclass('public.corridas_loggi') is not null then
    select count(*) into v_corrida from public.corridas_loggi;
  end if;
  if coalesce(v_corrida, 0) > 0 then
    raise exception 'corridas_loggi_com_dados: % linhas; a volta nao apaga corrida em uso',
      v_corrida using errcode = '55000';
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
-- O destino so sai se nao houver tentativa de entrega apontando para ele: as
-- chaves do outbox (corrida:<chave>:orfao, :aguardando) tem uma linha em
-- outbox_entregas por destino, e a FK impede o delete. Apagar entrega e apagar
-- dado; a volta desativa o destino e o registro das tentativas continua.
update public.evento_destinos set ativo = false where nome = 'lalamove.inbox';
delete from public.evento_destinos d
 where d.nome = 'lalamove.inbox'
   and not exists (select 1 from public.outbox_entregas e where e.destino = 'lalamove.inbox');

-- O `pode_aprovar_corrida` de ensaio so sai se o corpo for o de ensaio: a
-- #1506 cria a de verdade e derrubar aquela quebraria a aprovacao que ficou de
-- pe. `has_role` nao entra: ele nasce com a entrega de papeis, a #1504 so
-- aproveita a que existe (ou cria um stub que nunca e dela), e e a policy de
-- leitura que depende dele, caindo junto com a tabela.
do $stub$
begin
  if to_regprocedure('public.pode_aprovar_corrida(uuid)') is not null
     and not exists (
       select 1 from pg_proc p
        where p.oid = to_regprocedure('public.pode_aprovar_corrida(uuid)')
          and p.prosrc like '%cargo in%'
     ) then
    execute 'drop function public.pode_aprovar_corrida(uuid)';
  end if;
end $stub$;

-- As tabelas caem depois das funcoes que as citam. A policy de leitura cita
-- `has_role`, que NAO e derrubado aqui (a #1504 nunca e dona dessa funcao).
drop table if exists public.corridas_loggi;

COMMIT;
