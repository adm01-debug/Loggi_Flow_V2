# 8.4 — Loja de recompensas / tabelas

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — migration aplicada e resgate validado em producao (2026-12-03)
- **Evidência (2026-11-29)**: Confirmado: src/hooks/gamification/useGamification.ts:95 queryKey ["rank_badges"] (lê de `achievements`) e :130 queryKey ["task_gifts"] (lê de `reward_items`); comentário em :16-19 já descreve que rank_badges/task_gifts/update_user_streak 'não existem (404/403)' mas as queryKeys não foram renomeadas. `git log --oneline 99ca866..HEAD -- src/hooks/gamification/useGamification.ts src/pages/LojaRecompensas.tsx` mostra só 3 commits (SortIcon/budget, estados de erro 04-09, auditoria de cobertura UI) — nenhum tocou essas queryKeys. Banco ao vivo: `docs/contexto/supabase/tables/public/` só tem reward_items.md e reward_purchases.md — rewards, reward_redemptions, user_gamification, task_gifts, rank_badges de fato não existem como tabelas. Achado adicional confirmado: src/pages/LojaRecompensas.tsx:155 chama `supabase.rpc('purchase_reward', {p_user_id: user.id, ...})`, e purchase_reward (functions.md:121) tem grantees = `service_role` apenas, sem `authenticated` — ou seja, uma chamada de usuário logado deveria ser negada por falta de EXECUTE. Não executei a chamada real (sem sessão de usuário autenticado disponível nesta tarefa somente-leitura), então o efeito em runtime fica NÃO VERIFICADO por request real, mas a ausência de EXECUTE para authenticated no snapshot é evidência direta de bloqueio.
- **Falta (2026-11-29)**: 1) Renomear as queryKeys em useGamification.ts:95 e :130 para nomes reais (achievements/reward_items, ou as chaves de src/lib/queryKeys.ts:57) e corrigir o comentário em :16-19. 2) Confirmar com request real (login de usuário comum) se o resgate na Loja falha por falta de EXECUTE em purchase_reward; se falhar, é preciso migration com GRANT EXECUTE para authenticated e a função validando p_user_id = auth.uid() (DDL em produção, decisão do dono).
- **Resolução parcial (2026-12-02)** — item 1 da ficha:
  `src/hooks/gamification/useGamification.ts` usava `queryKey: ["rank_badges"]` e
  `queryKey: ["task_gifts"]`, nomes de tabelas que **não existem** no banco, para queries que leem
  `achievements` e `reward_items`. As chaves passaram a ter o nome da tabela real (nenhum outro arquivo
  as invalidava — `grep` confirmou 0 consumidores), e o comentário de topo foi corrigido: a lista citava
  `rewards` (inexistente) e dizia que `update_user_streak` não existe, quando a função existe e o que
  falta é `EXECUTE` para `authenticated` (ficha `08-01`).
- **Falta (continua)**: item 2 — confirmar com request real de usuário comum se o resgate na Loja falha
  por falta de `EXECUTE` em `purchase_reward`. Exige login de usuário comum em produção; se falhar, a
  correção é migration com `GRANT EXECUTE`, que é DDL em produção.

- **Resolução do item 2 (2026-12-02) — código e migration prontos, migration NÃO aplicada**:
  - **Medido no banco ao vivo** (`SUPABASE - LOGGI FLOW V2 - MCP`, só SELECT, 2026-12-02):
    `information_schema.routine_privileges` para `public.purchase_reward` devolve **apenas**
    `postgres` e `service_role` com EXECUTE — `authenticated` não tem. `pg_proc` tem **uma única**
    assinatura, `purchase_reward(uuid,uuid)`. Causa raiz confirmada: o `REVOKE ALL ... FROM PUBLIC,
anon, authenticated` de
    `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql:45-52`. Logo, o
    resgate do entregador é negado por falta de EXECUTE (42501).
  - **Por que não foi só dar GRANT**: a assinatura atual recebe `p_user_id`; com EXECUTE para
    `authenticated` qualquer usuário resgataria premiando-se com as moedas de outro (IDOR).
  - **Feito** (padrão da ficha 08-01): `supabase/migrations/20261202200000_purchase_reward_por_auth_uid.sql`
    cria a sobrecarga `public.purchase_reward(p_reward_item_id uuid)`, que resolve o dono por
    `auth.uid()` (fail-closed sem sessão) e **delega** para `purchase_reward(uuid,uuid)` — saldo,
    estoque, débito, baixa de estoque e insert em `reward_purchases` continuam sendo a mesma regra, sem
    reescrita nem duplicação. `REVOKE` de PUBLIC/anon + `GRANT EXECUTE` para `authenticated,
service_role`. A versão com `p_user_id` não foi tocada e segue para `service_role` (nenhum
    consumidor removido — `grep` em `src/`, `supabase/functions/`, `scripts/`, `tests/` só encontra a
    chamada da Loja). Rollback:
    `supabase/rollbacks/20261202200000_rollback_purchase_reward_por_auth_uid.sql` (só `DROP FUNCTION
public.purchase_reward(uuid)`).
  - **Tela** (`src/pages/LojaRecompensas.tsx`): a chamada passou a ser
    `supabase.rpc("purchase_reward", { p_reward_item_id })` (:177-180) — sem id de usuário vindo do
    cliente. Erro de permissão/função ausente (42501, 42883, PGRST202/PGRST203) virou mensagem honesta
    ("Resgate indisponível no momento: a liberação do resgate ainda não foi aplicada no banco. Nenhuma
    moeda foi debitada."), em vez de erro cru — a tela continua de pé **antes** da migration. Erro de
    negócio da função (`Moedas insuficientes`, `Item sem estoque`) continua chegando ao usuário como
    está. Corrigido também o que o `onSuccess` invalidava: era `["user-level"]`/`["gamification-user"]`,
    chaves que não existem; passou a invalidar `["userLevel", user.id]` (`useGamification.ts:78`),
    `["reward_items"]` (:135) e `["reward-purchases", user.id]` (`useRewardPurchases.tsx:19`), então o
    saldo e o histórico atualizam depois do resgate. Item com `stock = 0` agora fica desabilitado com
    rótulo "Sem estoque" (antes dizia "Resgatar" e só falhava no servidor).
  - **Testes**: `src/pages/LojaRecompensas.test.tsx` (novo, 5 casos).
    `npx vitest run src/pages/LojaRecompensas.test.tsx` → **5 passed**. Com o código antigo restaurado
    na tela: **4 failed | 1 passed** (o caso que passa nos dois é o repasse da mensagem de negócio, que
    já funcionava). `npx eslint src/pages/LojaRecompensas.tsx src/pages/LojaRecompensas.test.tsx` → sem
    saída (0 avisos, 0 erros). `npx tsc --noEmit` → sem saída.
  - **NÃO VERIFICADO**: a migration **não foi aplicada** (tarefa só de leitura no banco), então o
    resgate concluindo de verdade não foi observado em runtime; e nenhum request com login de usuário
    comum foi feito. A evidência do bloqueio é o catálogo de privilégios acima.
- **Falta (continua, decisão do dono)**: aplicar
  `supabase/migrations/20261202200000_purchase_reward_por_auth_uid.sql` no banco
  `jvfhclubfpxrtrrazrgr` (DDL em produção) e, depois, confirmar um resgate real com usuário comum
  (saldo cai, linha em `reward_purchases`, estoque decrementado). Até isso, a Loja mostra a mensagem
  honesta e nenhum resgate conclui.

## Aplicação (2026-12-03) — RESOLVIDO

Migration `20261202200000_purchase_reward_por_auth_uid.sql` aplicada em produção e registrada em
`schema_migrations` (284 versões). Teste real, em transação revertida (nada ficou gravado — conferido
depois: `reward_purchases` com 0 linhas e saldo de volta em 250):

```sql
begin;
set local request.jwt.claims = '{"sub":"d4de4b33-…","role":"authenticated"}';
set local role authenticated;
select public.purchase_reward((select id from reward_items
  where available and (stock is null or stock > 0) and coins_cost <= 250 order by coins_cost limit 1));
rollback;
```

Resultado com a **versão de 1 argumento que a tela chama**:
`{"success":true,"coins_spent":75,"purchase_id":"…","remaining_coins":175}` — mesma saída da versão
antiga de 2 argumentos. Ou seja: a Loja resgata de verdade, o saldo cai e o registro da compra é
inserido, com `auth.uid()` no lugar do id vindo do cliente.

Sem sessão, fail-closed continua: `select public.purchase_reward(gen_random_uuid())` →
`purchase_reward: sem usuario autenticado`. A versão de 2 argumentos segue existindo para
`service_role`.
