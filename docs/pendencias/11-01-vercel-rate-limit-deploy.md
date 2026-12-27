# 11.1 — Vercel bloqueia deploy por rate limit (plano Hobby)

- **Sintoma**: o check `Vercel – loggi-flow-v2` falha em toda PR nova com
  `Deployment rate limited — retry in 24 hours`
  (`https://vercel.com/tipromos-projects?upgradeToPro=build-rate-limit`).
  Medido em 2026-12-21 nas PRs #1239, #1240, #1241 e #1242.
- **Causa**: limite diário de deployments do plano Hobby do time `tipromos-projects`.
  Cada push em PR gera um preview; com várias PRs abertas o limite (100/dia) estoura.
  Nao e erro de codigo: o `vite build` local gera `dist` em ~7,6 MB, abaixo do teto do CI.
- **Efeito**: o check vermelho deixa a PR `BLOCKED` mesmo com todo o CI do GitHub verde,
  e o preview para revisar a tela nao e publicado.
- **Opcoes (decisao do dono, envolve custo)**:
  1. Upgrade do time para Pro (remove o limite, aumenta build minutes);
  2. Manter Hobby e reduzir pushes por PR (agrupar commits) e limitar PRs simultaneas;
  3. Tornar `Vercel – loggi-flow-v2` nao obrigatorio no `github-settings-baseline.json`
     e validar a tela no preview da `main`.
- **Status**: RESOLVIDO por medição em 2026-12-27 — o check vermelho é de um projeto Vercel **órfão**, não de rate limit de plano.

## Execução 2026-12-27 — causa raiz medida

O diagnóstico acima ("limite Hobby de 100 deploys/dia") estava **errado**. Medido com `vercel` CLI (59.5.0):

- `vercel teams ls` → a conta `joaquim995-2652` tem **um único time**: `promo-brindes-2027` ("Promo Brindes 2027").
- `vercel project ls --scope tipromos-projects` → `Error: The specified scope does not exist`. O time
  `tipromos-projects`, dono do projeto `prj_nlhANvvSlulm7XwtN46kKeMhEKdw` que gera o check
  `Vercel – loggi-flow-v2`, **não existe mais** na conta.
- O projeto **vivo** é `loggi-flow-v2` do time `promo-brindes-2027`, com domínio `https://loggi.gift.app.br` e
  deploy mais recente de **3 h** antes desta medição. Ele está saudável.

Ou seja: o check `Vercel – loggi-flow-v2` que aparece vermelho em toda PR vem do projeto morto, cujo app da
Vercel ainda está instalado no repositório e continua criando status de commit. O projeto que importa
deploya normalmente.

### Por que isso não bloqueia mais

O código já trata o caso como não-bloqueante, verificado em `scripts/ci/fila-merge.mjs` e coberto por teste:

```
scripts/ci/fila-merge.unit.mjs:137
assert.equal(classificar(pr(1, { statusCheckRollup: [...verdes, check('Vercel', 'FAILURE')] }), OBRIGATORIOS), 'aguardando');
```

`OBRIGATORIOS` vem de `required_status_checks.contexts` da `main`, que **não** lista `Vercel – loggi-flow-v2`.
O check vermelho deixa a PR `BLOCKED` visualmente, mas o auto-merge dispensa — confirmado por 36 merges entre
2026-12-26 22:37 e 2026-12-27 08:47 com esse check vermelho presente em todas.

### O que sobra

A integração morta continua poluindo as PRs. Removê-la exige a tela de instalações do GitHub
(`Settings > GitHub Apps > Vercel > Configure`), que a API do GitHub não expõe para escrita por token de
usuário — **NÃO VERIFICADO** se o app `vercel` aparece instalado com acesso a este repositório (a listagem de
`/user/installations` não retorna apps com as permissões do token atual). A leitura de check-runs do commit
`origin/main` mostra apenas `github-actions` e `supabase`; o status `Vercel – loggi-flow-v2` vem por
**commit status** (`/commits/:sha/status`), com `creator.login: null`, o que é consistente com app instalado.

Não é bloqueio de entrega: nenhuma PR fica presa por isso.
