# 6.8 — Agendamento 30 min × cache 6 h

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: Regra documentada.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado lendo o código: cron ao vivo (origin/contexto:docs/contexto/supabase/cron.md:33, job 99 `predict-delays-every-30min`, `*/30 * * * *`, body `{}`) chama `predict-delays-scheduled`, que invoca `predict-delays` sem nenhum parâmetro (supabase/functions/predict-delays-scheduled/index.ts: `invokeFunction("predict-delays", {}, ...)`). `predict-delays/index.ts:40-47` lê `ai_delay_predictions` com `analyzed_at >= agora-6h` e devolve cache (`cached: true`) antes de gerar previsão nova; `grep -n 'force|refresh' supabase/functions/predict-delays/index.ts supabase/functions/predict-delays-scheduled/index.ts` = 0 ocorrências. `git log --oneline 99ca866..HEAD -- supabase/functions/predict-delays/index.ts supabase/functions/predict-delays-scheduled/index.ts` mostra só #211, #251, #275, #365, #382 (clima, safeFetch, timeout, mensagem de erro) — nenhum tocou a janela de cache ou o parâmetro de força.
- **Falta (2026-11-29)**: Igual ao apontado: alinhar cron (30 min) e cache (6 h) — ou cron passa a 6 h, ou cache cai para <=30 min, ou `predict-delays-scheduled` passa um parâmetro de força que `predict-delays` respeite. Mudar o cron (job 99) é DDL em produção e exige decisão do dono.
