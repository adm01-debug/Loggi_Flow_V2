-- Desfazer de 20270101050000_retira_regras_originais_logistica_reversa.sql.
--
-- Recria as tres regras de 20260512191343 exatamente como eram. A guarda e a
-- simetrica da ida: se as quatro regras da alcada sumiram, voltar as antigas
-- reabriria a tabela para qualquer logado — que e justamente o que a alcada
-- fechou.
begin;

do $guarda$
declare
  faltando text[] := array[]::text[];
  esperada text;
begin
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
    raise exception 'desfazer_recusado: a alcada nao esta na tabela (faltam: %); devolver as originais abriria logistica_reversa a qualquer logado', array_to_string(faltando, ', ')
      using errcode = '55000';
  end if;
end
$guarda$;

drop policy if exists "Logística Reversa visível para todos os usuários autenticados"
  on public.logistica_reversa;
create policy "Logística Reversa visível para todos os usuários autenticados"
  on public.logistica_reversa for select
  using (auth.uid() is not null);

drop policy if exists "Usuários podem inserir solicitações de logística reversa"
  on public.logistica_reversa;
create policy "Usuários podem inserir solicitações de logística reversa"
  on public.logistica_reversa for insert
  with check (auth.uid() is not null);

drop policy if exists "Apenas admins podem atualizar solicitações"
  on public.logistica_reversa;
create policy "Apenas admins podem atualizar solicitações"
  on public.logistica_reversa for update
  using (auth.uid() is not null);

commit;