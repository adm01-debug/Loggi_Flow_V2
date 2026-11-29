# 7.16 — user_ranks legível por anon

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por mim: migration supabase/migrations/20261124175600_rls_fecha_leitura_anon.sql:13-15 faz DROP da policy 'Ranks são visíveis por todos' e CREATE da policy 'Ranks visíveis a usuários autenticados' FOR SELECT TO authenticated USING (true), no commit 3fa1ab4 (PR #454, 'fix: fecha leitura anônima em bio_sync_alert_rules, system_heartbeat e user_ranks'). Snapshot do banco ao vivo (git show origin/contexto:docs/contexto/supabase/tables/public/user_ranks.md) confirma: RLS habilitado=sim, 1 policy única, exatamente essa, roles=authenticated, USING true — a policy aberta não existe mais. Grants mostram anon ainda com SELECT na tabela, mas como RLS está habilitado e não há policy permissiva para anon, o Postgres devolve 0 linhas para esse role (comportamento padrão de RLS sem policy aplicável).
