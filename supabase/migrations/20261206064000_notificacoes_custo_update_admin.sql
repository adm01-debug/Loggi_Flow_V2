-- notificacoes_custo tinha policy de SELECT e de INSERT para admin, mas nenhuma
-- de UPDATE. Com RLS ligado, `update ... set lida = true` nao casava com nenhuma
-- policy e afetava zero linhas sem erro: a tela de Alertas de Custo mostrava a
-- contagem de notificacoes nao lidas e nao havia como dar baixa em nenhuma.
-- Mesmo escopo das outras duas: so admin.

drop policy if exists "Admins can update notificacoes_custo" on public.notificacoes_custo;

create policy "Admins can update notificacoes_custo"
  on public.notificacoes_custo
  for update
  to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));
