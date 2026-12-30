-- Rollback de 20261230100000_alcada_financeira_no_servidor.sql (E106).
-- Devolve as policies exatamente como estavam antes (medido no repo):
--   logistica_reversa / freight_webhooks = policy ampla para authenticated.

begin;

drop function if exists public.registrar_autorizacao_gasto(text, uuid, numeric, text, jsonb);

drop trigger if exists trg_logistica_reversa_alcada on public.logistica_reversa;
drop function if exists public.logistica_reversa_exige_alcada();

drop view if exists public.freight_webhooks_sem_segredo;

-- freight_webhooks volta a ser so admin (estado da migration 20260628133303).
drop policy if exists "Alcada le webhooks de frete" on public.freight_webhooks;
drop policy if exists "Alcada grava webhooks de frete" on public.freight_webhooks;
drop policy if exists "Servidor acessa webhooks de frete" on public.freight_webhooks;
create policy "Admins manage freight_webhooks"
  on public.freight_webhooks for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- logistica_reversa volta as policies amplas de 20260512191343.
drop policy if exists "Leitura de logistica reversa" on public.logistica_reversa;
drop policy if exists "Abertura de logistica reversa sem dinheiro" on public.logistica_reversa;
drop policy if exists "Aprovacao de logistica reversa exige alcada" on public.logistica_reversa;
drop policy if exists "Atualizacao de logistica reversa" on public.logistica_reversa;
drop policy if exists "Servidor le e grava logistica reversa" on public.logistica_reversa;
create policy "Allow authenticated read logistica_reversa"
  on public.logistica_reversa for select to authenticated using (true);
create policy "Allow authenticated insert logistica_reversa"
  on public.logistica_reversa for insert to authenticated with check (true);
create policy "Allow authenticated update logistica_reversa"
  on public.logistica_reversa for update to authenticated using (true) with check (true);

drop table if exists public.autorizacoes_gasto;

drop function if exists public.eu_tenho_alcada_financeira();
drop function if exists public.tem_alcada_financeira(uuid);

commit;