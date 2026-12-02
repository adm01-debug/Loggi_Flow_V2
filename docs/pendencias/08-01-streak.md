# 8.1 — Streak de dias consecutivos

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: README.md:25, DOCUMENTATION.md:82.
- **Estado real**: verificar na execução.
- **Status**: PRONTO PARA APLICAR (2026-12-02) — migration escrita; aplicar em producao e a decisao do dono
- **Evidência (2026-11-29)**: Confirmado: src/services/api/authService.ts:39-54 (updateStreak) só faz `supabase.from('user_levels').update({ last_activity_date: today })` — comentário na própria função (linhas 40-45) admite que o RPC update_user_streak retornava 403 e que streak_days não é tocado. Snapshot do banco ao vivo (origin/contexto:docs/contexto/supabase/functions.md:135): public.update_user_streak tem coluna de grantees = `service_role` apenas (sem authenticated), sem uso em triggers.md (nenhum trigger em user_levels calcula streak — só update_user_levels_updated_at e on_user_level_up/update_user_rank) nem em cron.md (grep por 'streak' vazio). Tela continua lendo o valor estagnado: src/components/layout/Header.tsx:202 `{userLevel?.streak_days || 0} dias`; src/pages/Ranking.tsx:145 `streak: u.streak_days || 0` e sort em :389; src/pages/Profile.tsx:253 `{stats.streak_days}`. README.md:25 e DOCUMENTATION.md:89 continuam prometendo 'Streak de dias consecutivos'.
- **Falta (2026-11-29)**: (a) Fazer streak_days subir de verdade — migration com GRANT EXECUTE de update_user_streak para authenticated reescrita com auth.uid() em vez de p_user_id, ou trigger/edge function, e authService.updateStreak voltando a chamar o RPC (DDL em produção, decisão do dono); ou (b) remover a promessa/exibição (README.md:25, DOCUMENTATION.md:89, Header.tsx:199-203, coluna/sort de streak em Ranking.tsx e Profile.tsx).
- **Resolução (2026-12-02)**: caminho (a) da ficha, com a migration escrita e o front já preparado.
  - **Por que não bastava dar `EXECUTE`**: `public.update_user_streak(p_user_id uuid)` recebe o usuário
    **por parâmetro**. Dar `EXECUTE` dessa versão a `authenticated` seria IDOR — qualquer usuário
    mexeria na sequência de outro. Por isso a migration cria uma **sobrecarga sem parâmetro**, que usa
    `auth.uid()`, e só ela recebe `EXECUTE` para `authenticated`. A versão com `p_user_id` continua
    existindo para `service_role`, sem nada removido.
  - **Arquivos**: `supabase/migrations/20261202120000_streak_por_auth_uid.sql` e o rollback
    `supabase/rollbacks/20261202120000_rollback_streak_por_auth_uid.sql`. A função é fail-closed (sem
    sessão, levanta exceção), idempotente no mesmo dia e recomeça a sequência quando falta um dia.
  - **Front já pronto**: `authService.updateStreak` chama `supabase.rpc("update_user_streak")` e **cai
    no comportamento antigo** (gravar só `last_activity_date`) se o RPC der erro. Ou seja: funciona
    antes e depois de a migration ser aplicada, sem quebrar nada no intervalo.
- **Falta (do dono)**: aplicar a migration em produção — `aplicar-migration.yml` por
  `workflow_dispatch`, com `arquivo=supabase/migrations/20261202120000_streak_por_auth_uid.sql` e
  `confirmacao=APLICAR`. Só a partir daí a sequência exibida em `Header.tsx`, `Ranking.tsx` e
  `Profile.tsx` passa a subir de verdade.
