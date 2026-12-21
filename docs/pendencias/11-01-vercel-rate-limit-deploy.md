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
- **Status**: aberto — aguardando decisao do dono. O codigo das PRs afetadas foi validado
  localmente (`vite build` + `tsc` + `eslint` + `vitest`).
