# 6.8 — Agendamento 30 min × cache 6 h

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: Regra documentada.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02) — capacidade pronta e desligada; ligar o refresh de 30 min = decisão de custo do dono
- **Evidência (2026-11-29)**: Confirmado lendo o código: cron ao vivo (origin/contexto:docs/contexto/supabase/cron.md:33, job 99 `predict-delays-every-30min`, `*/30 * * * *`, body `{}`) chama `predict-delays-scheduled`, que invoca `predict-delays` sem nenhum parâmetro (supabase/functions/predict-delays-scheduled/index.ts: `invokeFunction("predict-delays", {}, ...)`). `predict-delays/index.ts:40-47` lê `ai_delay_predictions` com `analyzed_at >= agora-6h` e devolve cache (`cached: true`) antes de gerar previsão nova; `grep -n 'force|refresh' supabase/functions/predict-delays/index.ts supabase/functions/predict-delays-scheduled/index.ts` = 0 ocorrências. `git log --oneline 99ca866..HEAD -- supabase/functions/predict-delays/index.ts supabase/functions/predict-delays-scheduled/index.ts` mostra só #211, #251, #275, #365, #382 (clima, safeFetch, timeout, mensagem de erro) — nenhum tocou a janela de cache ou o parâmetro de força.
- **Falta (2026-11-29)**: Igual ao apontado: alinhar cron (30 min) e cache (6 h) — ou cron passa a 6 h, ou cache cai para <=30 min, ou `predict-delays-scheduled` passa um parâmetro de força que `predict-delays` respeite. Mudar o cron (job 99) é DDL em produção e exige decisão do dono.
- **Decisão e resolução (2026-12-02)**: a terceira saída da ficha (parâmetro de força), **desligada por
  padrão**, porque as outras duas mexem em custo sem autorização.
  - **O problema medido**: cron 99 roda `*/30 * * * *`, mas `predict-delays` devolve o cache de 6 h —
    11 de 12 execuções não geravam previsão nenhuma. Alinhar cache a 30 min (ou forçar sempre) é **12x
    mais chamada de IA** (`GOOGLE_API_KEY`), que é decisão de custo do dono; mudar o cron para 6 h é
    DDL em produção.
  - **O que entra**: `predict-delays` passou a aceitar `{ force: true }` no corpo, que pula o cache.
    `predict-delays-scheduled` só manda `force` quando a feature flag
    **`predict_delays_force_refresh`** existe **e** está ligada — para isso entrou
    `isFlagEnabled` em `_shared/featureFlags.ts` e `src/lib/featureFlagValue.ts`, onde **flag ausente
    conta como desligada** (ao contrário de `isFlagDisabled`, que serve a kill-switch).
  - **Efeito hoje: nenhum.** A flag não existe no banco, então o comportamento e o custo são
    exatamente os de antes. Quando o dono quiser previsão de 30 em 30 minutos, basta inserir a linha
    e ligar o switch na aba **Automações** de Configurações (tela da ficha `06-04`), sem novo deploy:

    ```sql
    insert into public.feature_flags (key, is_enabled, description)
    values ('predict_delays_force_refresh', false,
            'Forca previsao nova a cada execucao do cron de 30 min (12x mais chamada de IA)')
    on conflict (key) do nothing;
    ```

    Inserir essa linha é escrita em produção, então fica para o dono aprovar.
- **Teste**: `src/lib/featureFlagValue.test.ts` ganhou 3 casos de `isFlagEnabled` (flag ausente, lista
  vazia, `is_enabled` false/null) — o ponto crítico é **não** ligar por acidente.
