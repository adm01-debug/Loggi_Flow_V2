# 7.14 — mcp_exec / mcp_exec_many

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — migration aplicada em producao (2026-12-03)
- **Evidência (2026-11-29)**: Snapshot ao vivo (origin/contexto docs/contexto/supabase/functions.md:110-111): `public.mcp_exec` e `public.mcp_exec_many` são SECURITY DEFINER, `search_path=pg_catalog, public`, coluna de EXECUTE mostra só `service_role` (sem anon/authenticated). Comentário no banco: 'Executor SQL do MCP ... (service_role only)'. scripts/audit/exceptions.json:3-4 já trata as duas como tooling aceito ('Tooling do destino; não existe na origem'). `grep mcp_exec supabase/migrations/*.sql` continua vazio — sem migration versionando a função ou os grants. Assinaturas em src/integrations/supabase/types.ts:6233-6234 (`mcp_exec`, `mcp_exec_many`).
- **Falta (2026-11-29, já endereçado em 2026-12-02)**: Risco de exposição a anon/authenticated está descartado pelo próprio snapshot do banco. Falta versionar mcp_exec/mcp_exec_many numa migration idempotente com REVOKE explícito de PUBLIC/anon/authenticated, para que um rebuild não perca ou afrouxe o grant. É DDL em produção — decisão do dono.
- **Evidência (2026-12-02)**: Fonte da verdade lida no banco oficial `jvfhclubfpxrtrrazrgr` pelo MCP `SUPABASE - LOGGI FLOW V2 - MCP` (`select pg_get_functiondef(oid), proacl from pg_proc ...`): as duas funções são `SECURITY DEFINER`, `search_path = pg_catalog, public`, owner `postgres`, e `proacl = {postgres=X/postgres,service_role=X/postgres}` — `has_function_privilege` devolve `false` para `anon`, `authenticated` e `public`, ou seja o EXECUTE de PUBLIC já está revogado no banco de hoje. O snapshot de `origin/contexto` está igual ao banco (diff vazio), então o snapshot citado em 2026-11-29 não estava defasado.
- **Pronto (2026-12-02)**: migration escrita em `supabase/migrations/20261202190500_versiona_mcp_exec.sql` com `CREATE OR REPLACE` das duas funções (corpo idêntico ao do banco — `md5(pg_get_functiondef)` confere: `fbbb22231874f7f8d4280ba6b4d62620` para `mcp_exec` e `fffc1adc7c334c38f0523a8ab9e32870` para `mcp_exec_many`), seguida dos `REVOKE` de PUBLIC/anon/authenticated, do `GRANT EXECUTE` a `service_role` e dos `COMMENT` que o banco já tem. Rollback em `supabase/rollbacks/20261202190500_rollback_versiona_mcp_exec.sql`.
- **Continua do dono (2026-12-02)**: a migration **não foi aplicada** — DDL em produção é decisão do dono e não existe staging. Ela é segura porque é NO-OP no banco atual: o corpo é byte a byte o que já está lá, `CREATE OR REPLACE` não mexe no ACL de função existente, e os `REVOKE`/`GRANT` repetem o grant atual. O ganho é só num rebuild do banco a partir das migrations, onde hoje as funções sumiriam (agentes de IA sem acesso ao banco) ou seriam recriadas sem os `REVOKE` (EXECUTE de PUBLIC aberto por padrão).

## Aplicação (2026-12-03) — RESOLVIDO

`20261202190500_versiona_mcp_exec.sql` aplicada em produção e registrada em `schema_migrations`.
Conferido depois dela (era o risco que a ficha cobria):

```sql
select proname, prosecdef, proconfig, array_to_string(proacl,' | ')
  from pg_proc where proname in ('mcp_exec','mcp_exec_many');
```

`prosecdef = true`, `proconfig = {search_path=pg_catalog, public}`, ACL
`postgres=X/postgres | service_role=X/postgres` — idêntico ao estado anterior e **sem EXECUTE para
anon/authenticated/PUBLIC**. Rebuild a partir das migrations agora recria as funções com o grant certo.
