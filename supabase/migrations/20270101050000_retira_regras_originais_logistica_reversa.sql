-- Retira as tres regras originais de logistica_reversa.
--
-- Por que DEPOIS da 20261231010000: a alcada cria quatro regras restritivas
-- para esta tabela. Regras permissivas de RLS se somam (OR), entao as tres de
-- 20260512191343 ("usando auth.uid() IS NOT NULL") continuariam valendo e
-- anulariam a restricao de abertura em nome proprio.
--
-- Por que a recusa: se as quatro novas nao existirem, retirar as originais
-- deixaria a tabela sem NENHUMA regra de leitura/escrita — trancada para todo
-- mundo, inclusive para o operador que hoje abre e cancela o proprio pedido.
-- Nesse caso a migracao para inteira, sem deixar nada pela metade.
begin;

do $guarda$
declare
  faltando text[] := array[]::text[];
  esperada text;
begin
  if to_regclass('public.logistica_reversa') is null then
    raise exception 'retirada_recusada: a tabela logistica_reversa nao existe'
      using errcode = '42P01';
  end if;

  foreach esperada in array array[
    'Leitura de logistica reversa',
    'Abertura de logistica reversa sem dinheiro',
    'Atualizacao de logistica reversa',
    'Servidor le e grava logistica reversa'
  ] loop
    if not exists (
      select 1 from pg_policies
       where schemaname = 'public'
         and tablename = 'logistica_reversa'
         and policyname = esperada
    ) then
      faltando := faltando || esperada;
    end if;
  end loop;

  if array_length(faltando, 1) > 0 then
    raise exception 'retirada_recusada: a alcada 20261231010000 nao esta aplicada (faltam: %); retirar as originais agora trancaria a tabela para todos', array_to_string(faltando, ', ')
      using errcode = '55000';
  end if;
end
$guarda$;

drop policy if exists "Logística Reversa visível para todos os usuários autenticados"
  on public.logistica_reversa;
drop policy if exists "Usuários podem inserir solicitações de logística reversa"
  on public.logistica_reversa;
drop policy if exists "Apenas admins podem atualizar solicitações"
  on public.logistica_reversa;

commit;