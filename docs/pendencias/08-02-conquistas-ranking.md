# 8.2 — Conquistas no ranking

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por diff: `git show db8f658 -- src/pages/Ranking.tsx` mostra a remoção literal de `achievements: 0, // Simplified for now` e a troca da query embutida por `supabase.rpc('get_leaderboard', {...})`. Código atual (grep): src/pages/Ranking.tsx:147 `achievements: Number(u.achievements_count) || 0`. Banco ao vivo: get_leaderboard (origin/contexto:docs/contexto/supabase/functions.md:75) retorna `achievements_count bigint` na assinatura, grantees `authenticated, service_role`, e a coluna de consumidores lista `src/pages/Ranking.tsx`. Commit db8f658 é de 99ca866..HEAD (fix(audit) PR #213, 2026-11-20) e trata também dos itens 2.7/2.8/2.10 — não é exatamente 'achievements' no título, mas o diff da linha prova a correção.
