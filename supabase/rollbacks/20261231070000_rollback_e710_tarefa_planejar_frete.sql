-- Desfazer de 20261231070000_e710_tarefa_planejar_frete.sql
--
-- Recusa se a Logistica ja usou a tarefa (alguma linha saiu de 'aberta'): apagar a
-- tarefa que alguem concluiu ou cancelou apaga a prova de quem planejou o frete.
-- E9225: e uma transacao so, com BEGIN/COMMIT. Sem ela um RAISE a meio caminho
-- derrubava apenas o bloco e os DROP abaixo seguiam.
BEGIN;

do $guarda$
begin
  if to_regclass('public.tarefas_logistica') is not null
     and exists (select 1 from public.tarefas_logistica
                  where status <> 'aberta' or concluida_em is not null
                     or cancelada_em is not null or avisos > 1) then
    raise exception 'desfazer_recusado: a tarefa de planejar o frete ja foi usada (concluida, cancelada ou reavisada)'
      using errcode = '55000',
            hint = 'Cancele o cron e mantenha a tabela; apagar aqui apaga a prova de quem planejou.';
  end if;
end;
$guarda$;

do $cron$
begin
  begin
    perform cron.unschedule('e710-tarefa-planejar-frete-15m');
  exception when others then
    raise notice 'E710: cron ja nao existia: %', sqlerrm;
  end;
end;
$cron$;

drop policy if exists "Logistica ve as tarefas de frete" on public.tarefas_logistica;
drop policy if exists "Logistica abre tarefa de frete" on public.tarefas_logistica;

drop function if exists public.tarefas_logistica_cancelar(uuid, text);
drop function if exists public.tarefas_logistica_concluir(uuid, text);
drop function if exists public.tarefas_logistica_sincronizar(int);
drop function if exists public.pode_planejar_frete(uuid);

drop table if exists public.tarefas_logistica;

COMMIT;