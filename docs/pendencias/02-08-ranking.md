# 2.8 — Ranking com embed/user_levels inválido e período não tratado

- **Problema**: consulta usa relations/cols não existentes e período fixo; conquistas
  mostram 0.
- **Fix**: realinhar a query Ranking às views/tabelas reais; tratar período.
- **Status**: resolvido
- **Verificado**: Fix PR #212: Ranking usa RPC get_leaderboard (full_name/avatar/achievements reais) + user_levels.rank_display p/ badge; período monthly/weekly filtra por last_activity_date no front. typecheck/eslint/build verdes.

## Execução (2026-12-10) — achado da auditoria 2026-12-05, ficha 02-08: período ainda era de fachada

O PR #212 só filtrava quem aparecia (por `last_activity_date`), mas `get_leaderboard` sempre
ordenava/retornava `total_xp` vitalício — "ranking semanal" era o de sempre, só com gente de fora
cortada, e quem nunca teve `last_activity_date` preenchido entrava mesmo sem atividade nenhuma. A
assinatura da função já tinha `period_filter` (usado por `Relatorios.tsx`, sempre com `'all'`) desde
algum PR anterior, mas o corpo nunca implementava os outros dois valores — trabalho parcial que esta
sessão terminou.

- **Fix**: `supabase/migrations/20261210020000_get_leaderboard_periodo.sql` — `period_filter` agora
  soma, via `audit_logs` (gatilho `audit_log_trigger` em `user_levels`), o delta de `total_xp` dentro
  da janela (`weekly`=7 dias, `monthly`=30 dias) e ordena por isso; `all` mantém o comportamento
  original. `src/pages/Ranking.tsx` passa `period_filter: period` na chamada e parou de refiltrar no
  cliente por `last_activity_date` (campo removido da query de `user_levels`, que agora só busca
  `rank_display`).
- **Pendente do dono**: migration **não aplicada** em produção — decisão do dono, sem staging.
- **Verificado**: `npx tsc --noEmit` 0 erros; `npx eslint src/pages/Ranking.tsx` limpo; SQL revisado
  linha a linha (sem executar — MCP do Supabase aceita DDL direto em produção, não é diagnóstico).
  `deno`/execução real da function: NÃO VERIFICADO, só aplicável após a migration subir.
- **Status**: RESOLVIDO (2026-12-10), migration pendente de aplicação
