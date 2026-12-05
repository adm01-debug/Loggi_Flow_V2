# 8.1 — Streak de dias consecutivos

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: README.md:25, DOCUMENTATION.md:82.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — migration aplicada e conferida no banco de producao (2026-12-05)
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

## Aplicação (2026-12-03) — migration aplicada e defeito encontrado

`20261202120000_streak_por_auth_uid.sql` aplicada em produção e registrada em `schema_migrations`. O
front (`authService.updateStreak`) já chama `update_user_streak()` sem parâmetro, que resolve o dono por
`auth.uid()` e tem `EXECUTE` para `authenticated`.

**Defeito encontrado ao testar de verdade.** Com a sessão de um usuário real
(`d4de4b33-…`, `streak_days = 5`, `last_activity_date = null`, 250 moedas):

```sql
begin;
set local request.jwt.claims = '{"sub":"d4de4b33-…","role":"authenticated"}';
set local role authenticated;
update user_levels set streak_days = 4, last_activity_date = current_date - 1 where user_id = auth.uid();
select public.update_user_streak();          -- esperado: 5
select streak_days from user_levels;          -- obtido: 1  ← defeito
rollback;
```

A função tratava "sem data registrada" como "nunca entrou", mas `streak_days` já pode estar preenchido
(3 dos 7 usuários estão nesse estado). Resultado: na primeira chamada a sequência exibida em
`Header`, `Ranking` e `Profile` **caía de 5 para 1** — regressão visível para o usuário.

Corrigido em `20261203140000_fix_streak_preserva_sequencia.sql`:

- histórico sem data → **preserva** o `streak_days` atual e só grava a data de hoje (não derruba mais);
- continua incrementando quando a última atividade foi ontem e reiniciando quando faltou um dia;
- continua idempotente no mesmo dia e fail-closed sem sessão;
- a versão `update_user_streak(p_user_id)` (service_role) ganhou a mesma proteção, para não zerar
  sequência quando o backoffice chamar.

Validado executando como `authenticated` de verdade (transação revertida — dados reais conferidos intactos
depois: 5 / 4 / 3 / 1 / 0 / 0 / 0):

| cenário                                        | esperado | obtido                                        |
| ---------------------------------------------- | -------- | --------------------------------------------- |
| `streak_days = 4`, última atividade ontem      | 5        | 5                                             |
| `streak_days = 5`, `last_activity_date = null` | 5        | 5 (antes: 1)                                  |
| `streak_days = 3`, última atividade há 3 dias  | 1        | 1                                             |
| `streak_days = 0`, `last_activity_date = null` | 1        | 1                                             |
| `streak_days = 7`, última atividade hoje       | 7        | 7 (idempotente)                               |
| sem sessão                                     | erro     | `update_user_streak: sem usuario autenticado` |

**Por que a função grava mesmo o RLS barrar `authenticated`**: a policy de UPDATE em `user_levels` foi
removida de propósito em `20260314203713` (o usuário conseguia editar as próprias moedas). O `UPDATE`
direto sob `authenticated` afeta 0 linhas — conferido. Mas `update_user_streak` é `SECURITY DEFINER` com
dono `postgres`, então roda como dono e grava. É por isso que o caminho certo é só o RPC.

## Conferência em produção (2026-12-05)

A ficha ficou em `CORRIGIDO` sem fechar. Medido direto no banco de produção:

| item | resultado |
| --- | --- |
| `20261202120000_streak_por_auth_uid.sql` em `schema_migrations` | **sim** |
| `20261203140000_fix_streak_preserva_sequencia.sql` em `schema_migrations` | **sim** |
| `update_user_streak()` (sem parâmetro) existe | sim, `EXECUTE` para `authenticated` = **true** |
| `update_user_streak(uuid)` continua para `service_role` | sim, `authenticated` = **false** (sem IDOR) |
| corpo em produção tem o ramo de histórico sem data | `IF v_last_activity IS NULL THEN v_new_streak := COALESCE(NULLIF(v_new_streak,0),1)` |

O ramo que evita a queda de 5 para 1 **está no banco**. A sequência exibida em `Header`, `Ranking` e
`Profile` sobe de verdade quando o usuário abre o app.
