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

**Status**: RESOLVIDO (2026-12-17) — grant OK (ficha original) e checagem de dono **no ar**.

## Conferência em produção (2026-12-17)

```sql
select version from supabase_migrations.schema_migrations where version like '20261209%';
-- 20261209233000_add_user_xp_exige_dono

select pg_get_functiondef('public.add_user_xp(uuid,integer,integer)'::regprocedure);
-- corpo vivo traz: if coalesce(auth.role(),'') <> 'service_role'
--   and coalesce(auth.uid(),'00000000-...'::uuid) <> p_user_id then raise exception ... errcode 42501
```

A versão que está no banco é mais estrita que a migration (`coalesce(auth.role(),'') <> 'service_role'`
em vez de `auth.uid() is not null`), então nenhuma aplicação posterior desfez a checagem. Medido também:
uma única assinatura (`variantes = 1` em `pg_proc`), `proconfig = search_path=""` e
`has_function_privilege('authenticated', 'public.add_user_xp(uuid,integer,integer)', 'EXECUTE') = true`.
Único call site (`useGamification.ts`) sempre passa o próprio `userId`.

## Problemas achados no banco ao vivo em 2026-12-17 (não corrigidos de propósito)

- **`search_path = ''`** nesta função. Hoje funciona porque o corpo só usa builtins e nomes
  `public.`-qualificados — mas `calculate_level` é chamado sem qualificar e a função viva repete a fórmula
  inline, então qualquer evolução do corpo quebra silenciosamente. O conserto (`search_path = 'public'`)
  é `alter function` e não muda comportamento; ficou de fora desta rodada para não misturar escopo.
  As seis funções **ainda** com `search_path` mutável foram fechadas em
  `supabase/migrations/20261217120000_search_path_explicito_funcoes_restantes.sql`.
- **`calculate_level` é código morto**: `add_user_xp` não a chama (repetição da fórmula), e a função de
  nível ficou sem uso. Deduplicar é DDL com efeito em regra de negócio (XP → nível) — decisão do dono.
- **`coalesce(auth.uid(), '00000000-…')`** trata chamada sem JWT como "outro usuário" e bloqueia; é o
  comportamento desejado, mas uma futura automação com `service_role` **sem** claim `role` cairia no erro
  `42501` (correto, mas a mensagem fala de "outro user_id" e confunde no log).
