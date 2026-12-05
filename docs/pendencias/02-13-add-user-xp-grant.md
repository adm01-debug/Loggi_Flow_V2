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
