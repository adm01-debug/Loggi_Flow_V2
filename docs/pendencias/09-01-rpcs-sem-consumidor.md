# 9.1 — RPCs sem nenhum consumidor

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: Banco tem RPCs sem uso.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02) — ADR 0009 marca as duas RPCs como removidas
- **Evidência (2026-11-29)**: Confirmado no snapshot origin/contexto (manifest.json gerado_em 2026-11-29T12:18:47Z, sobre o HEAD atual): docs/contexto/supabase/functions/public/ só lista 7 das 13 RPCs citadas (calculate_level, get_calibrated_tolerance, get_current_organization_id, get_leaderboard, has_permission, mcp_exec, mcp_exec_many) — get_dashboard_metrics_fast, get_carrier_performance_fast, xp_for_level, validate_payload_schema, jsonb_recursive_merge e system_health_check não existem mais. git log confirma os PRs: ccea0b6 (#547) remove fast-metrics+system_health_check, 93aaf77 (#549) remove xp_for_level. functions.md:104 mostra has_permission vem da migration 20261126170000_remove_tabelas_mortas_sem_consumidor.sql, grants authenticated+service_role, e o único hit em src/ é o types.ts gerado (sem chamador real). functions.md confirma consumidores: get_leaderboard em src/pages/Ranking.tsx:69, calculate_level é 'called_by public.add_user_xp' (functions.md:35) e add_user_xp é chamado em src/hooks/gamification/useGamification.ts:174, get_current_organization_id aparece em policies.md nas linhas de audit_logs e fretes_internos. mcp_exec/mcp_exec_many com EXECUTE só para service_role (functions.md:110-111). ADR 0009:31 ('Acesso via RPCs get_dashboard_metrics_fast() e get_carrier_performance_fast()') não foi tocado desde a49bf31 (#147) e continua citando as duas RPCs já removidas.
- **Falta (2026-11-29)**: Acrescentar nota de 'superado' em docs/adr/0009-database-performance-perfection.md:31 (RPCs _fast removidas no PR #547). has_permission sem consumidor é decisão já tomada (MANTER), não precisa de ação.

## Execução (2026-12-02) — RESOLVIDO

`docs/adr/0009-database-performance-perfection.md:31` citava `get_dashboard_metrics_fast()` e
`get_carrier_performance_fast()` como o caminho de acesso às MVs. Medido em
`origin/contexto:docs/contexto/supabase/functions.md`: **nenhuma das duas existe** — foram removidas no
PR #547 junto com seus consumidores. O ADR ganhou um bloco `> SUPERADO` dizendo isso e listando as 9
RPCs `_fast` que restam (todas do painel `/admin/db-health`, todas com consumidor: medido com
`grep -rhoE "[a-z_]+_fast" src/ supabase/functions/`).

`has_permission` sem consumidor era decisão já tomada (MANTER) — sem ação.
