# 2.13 — XP pelo front (add_user_xp)

- **Problema**: migrations 20260711183644:42 e 20260711192237:25 revogaram EXECUTE
  de authenticated para add_user_xp; nenhuma migration posterior reconcedeu.
  `useGamification.ts:159` (addXP) + onboarding (`useOnboarding.tsx:148`) falham com
  "permission denied for function add_user_xp".
- **Fix**: migration 20261120120000 reconcede o grant (replay-safe, idempotente).
- **Status**: RESOLVIDO — grant aplicado e conferido em produção (2026-12-04)
- **Verificado**: assinatura da função conferida; grant idêntico ao original
  (migration 20260314203713:64).

## Conferência em produção (2026-12-04)

```sql
select has_function_privilege('authenticated','public.add_user_xp(uuid,integer,integer)','EXECUTE');
-- t
select version from supabase_migrations.schema_migrations where version like '2026112012%';
-- 20261120120000
```

O grant está no ar: `useGamification.ts` (addXP) e `useOnboarding.tsx` conseguem chamar
`rpc("add_user_xp")` de novo. Nada pendente nesta ficha.

## Achado #1 da auditoria exaustiva de 2026-12-05 — grant correto, função sem checagem de dono

O grant estar presente não significa que o RPC é seguro: `add_user_xp(p_user_id, p_xp_amount,
p_coins_amount)` nunca comparava `p_user_id` com quem chamou. Qualquer usuário `authenticated`
podia invocar o RPC diretamente (fora da UI, com DevTools ou curl) passando o `user_id` de
**outra conta** e creditar XP/moeda nela — moeda trocável em `purchase_reward`
(`LojaRecompensas.tsx`). `purchase_reward` já usa o padrão correto (wrapper de 1 argumento que lê
`auth.uid()` e delega para a versão com `p_user_id`, sem grant direto nela para
`authenticated` — conferido via `pg_proc`/`information_schema.routine_privileges` em 2026-12-09);
`add_user_xp` tinha só uma assinatura, com `authenticated` direto nela.

**Corrigido em 2026-12-09** (migration nova, não aplicada — decisão/ação do dono):
`supabase/migrations/20261209233000_add_user_xp_exige_dono.sql` adiciona, dentro da função,
`IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN RAISE EXCEPTION ... END IF;`. Chamada
via PostgREST como `authenticated` (tem `auth.uid()`) só passa se for o próprio dono; chamada via
`service_role`/`postgres` (sem JWT, `auth.uid()` nulo) continua livre, para não travar uma futura
automação server-side. Único call site confirmado (`useGamification.ts:210`) já sempre manda o
próprio `userId` da sessão — a UI não é afetada.

**Status**: PARCIAL — grant OK (ficha original), checagem de dono só na migration (precisa ser
aplicada em produção pelo dono).
