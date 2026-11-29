# 7.14 — mcp_exec / mcp_exec_many

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Snapshot ao vivo (origin/contexto docs/contexto/supabase/functions.md:110-111): `public.mcp_exec` e `public.mcp_exec_many` são SECURITY DEFINER, `search_path=pg_catalog, public`, coluna de EXECUTE mostra só `service_role` (sem anon/authenticated). Comentário no banco: 'Executor SQL do MCP ... (service_role only)'. scripts/audit/exceptions.json:3-4 já trata as duas como tooling aceito ('Tooling do destino; não existe na origem'). `grep mcp_exec supabase/migrations/*.sql` continua vazio — sem migration versionando a função ou os grants. Assinaturas em src/integrations/supabase/types.ts:6233-6234 (`mcp_exec`, `mcp_exec_many`).
- **Falta (2026-11-29)**: Risco de exposição a anon/authenticated está descartado pelo próprio snapshot do banco. Falta versionar mcp_exec/mcp_exec_many numa migration idempotente com REVOKE explícito de PUBLIC/anon/authenticated, para que um rebuild não perca ou afrouxe o grant. É DDL em produção — decisão do dono.
