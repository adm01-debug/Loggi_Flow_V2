-- E123: fecha a leitura de tabelas sensiveis para quem nao tem papel de leitura.
--
-- Medido na producao (jvfhclubfpxrtrrazrgr, pg_policies): 146 regras de SELECT
-- para authenticated, das quais 48 sao using (true) — qualquer usuario logado,
-- inclusive e2e@, sonda-redirect-* e probe.*, le CNPJ de cliente, contato,
-- valor de item de fatura e trilha de auditoria.
--
-- Esta migracao NAO mexe nas 17 particoes eventos_rastreio_* (e o rastreio que o
-- atendente consulta) nem na gamificacao (achievements, comments, user_levels,
-- user_ranks), que a tela mostra a todos de proposito.
begin;

-- SECURITY DEFINER justificado: a policy precisa saber o papel do usuario, mas
-- user_roles nao e legivel por anon; a funcao so devolve booleano e fixa o
-- search_path.
create or replace function public.pode_ler_dado_sensivel(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
      from public.user_roles r
     where r.user_id = _user_id
       and r.role::text in ('admin', 'dev')
  ) or exists (
    select 1
      from public.profiles p
     where p.id = _user_id
       and lower(coalesce(p.cargo, '')) in (
         'administrador', 'comercial', 'financeiro', 'compras',
         'logistica', 'operador', 'suporte'
       )
  );
$function$;
revoke all on function public.pode_ler_dado_sensivel(uuid) from public, anon;
grant execute on function public.pode_ler_dado_sensivel(uuid) to authenticated;

do $trava$
declare
  t text;
  alvo text[] := array[
    'clientes', 'fornecedores', 'itens_fatura', 'notificacoes_envio',
    'permissions', 'automation_audit_logs'
  ];
begin
  foreach t in array alvo loop
    if to_regclass('public.' || t) is null then
      raise exception 'E123: tabela public.% nao existe; nao da para travar a leitura', t
        using errcode = '42P01';
    end if;
    -- A regra antiga abre para qualquer logado; a nova exige papel. Regras
    -- permissivas de RLS se somam, entao a antiga tem de sair.
    execute format('drop policy if exists %I on public.%I', 'E123 leitura com papel', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.pode_ler_dado_sensivel(auth.uid()))',
      'E123 leitura com papel', t
    );
  end loop;
end
$trava$;

-- Remove as regras antigas amplas das mesmas tabelas (nomes exatos da producao).
drop policy if exists "Authenticated users can view clientes" on public.clientes;
drop policy if exists "Authenticated users can view fornecedores" on public.fornecedores;
drop policy if exists "Authenticated can read itens_fatura" on public.itens_fatura;
drop policy if exists "Authenticated can read notificacoes_envio" on public.notificacoes_envio;
drop policy if exists "Authenticated users can view permissions" on public.permissions;
drop policy if exists "Authenticated read automation_audit_logs" on public.automation_audit_logs;

commit;