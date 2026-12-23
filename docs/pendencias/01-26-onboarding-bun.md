# 1.26 — docs/ONBOARDING.md manda usar bun (removido do projeto)

- **Origem**: sweep de documentação 2026-11-29 (achado novo, fora da auditoria 2026-11-20).
- **Estado real**: RESOLVIDO — `docs/ONBOARDING.md:5` ("2. Dependências: `bun install`") e `:9` ("6. Vite:
  `bun dev`") instruem o novo dev a usar bun, que não existe mais neste projeto.
- **Status**: RESOLVIDO (reconciliação 2026-11-29) — corrigido nesta revisão.
- **Evidência (2026-11-29)**: `bun.lock` e `bun.lockb` foram removidos do repositório (commit `b82d798`,
  "chore: remove bun.lock e bun.lockb (etapa 272), PR #515"); `package-lock.json` existe (660972 bytes).
  `AGENTS.md` ("Stack e comandos") declara npm como "o gerenciador do projeto e da CI (`npm ci`,
  `package-lock.json`, Node 20)". Sem `bun.lock`, `bun install` não reproduz as versões travadas pelo
  projeto; `package.json`'s script `dev` é `vite`, rodado hoje via `npm run dev`. Nenhuma ficha existente
  em `docs/pendencias/` nem os datasets de auditoria cobrem essas duas linhas.
- **Falta (2026-11-29)**: nada — `docs/ONBOARDING.md:5` e `:9` já trocados para `npm install` e
  `npm run dev` nesta revisão.
