# 8.4 — Loja de recompensas / tabelas

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — chaves corrigidas (2026-12-02); GRANT de purchase_reward segue pendente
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
