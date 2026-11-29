# 6.5 — Alerta de regressão em tempo real

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: ADR 0012.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: src/features/db-observability/hooks/useDbRegressionAlerts.ts (lido por completo): o toast crítico tem ação 'Abrir painel' em onClick (linhas 34-38) que faz `window.location.href = '/admin/db-health'`. grep confirma o único ponto que chama o hook é src/pages/admin/DbHealth.tsx:46 (import em :42) — nenhum outro arquivo em src monta o hook. O cron 89 `db-regression-monitor-15m` está ativo no snapshot ao vivo (docs/contexto/supabase/cron.md). `git log --oneline 99ca866..HEAD` para useDbRegressionAlerts.ts e DbHealth.tsx não retornou nenhum commit.
- **Falta (2026-11-29)**: Igual à ficha: montar o hook num ponto global (layout autenticado, condicionado a admin) e tirar de DbHealth.tsx:46 para não duplicar a inscrição realtime.
