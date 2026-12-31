-- Rollback de 20270101040000_e123_leitura_sensivel_com_papel.sql.
--
-- Devolve as seis tabelas a leitura ampla para authenticated, como estavam
-- antes (medido na producao: usando (true)).
begin;

drop policy if exists "E123 leitura com papel" on public.clientes;
drop policy if exists "E123 leitura com papel" on public.fornecedores;
drop policy if exists "E123 leitura com papel" on public.itens_fatura;
drop policy if exists "E123 leitura com papel" on public.notificacoes_envio;
drop policy if exists "E123 leitura com papel" on public.permissions;
drop policy if exists "E123 leitura com papel" on public.automation_audit_logs;

create policy "Authenticated users can view clientes" on public.clientes
  for select to authenticated using (true);
create policy "Authenticated users can view fornecedores" on public.fornecedores
  for select to authenticated using (true);
create policy "Authenticated can read itens_fatura" on public.itens_fatura
  for select to authenticated using (true);
create policy "Authenticated can read notificacoes_envio" on public.notificacoes_envio
  for select to authenticated using (true);
create policy "Authenticated users can view permissions" on public.permissions
  for select to authenticated using (true);
create policy "Authenticated read automation_audit_logs" on public.automation_audit_logs
  for select to authenticated using (true);

drop function if exists public.pode_ler_dado_sensivel(uuid);

commit;