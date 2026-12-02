# 8.5 — Hook duplicado

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: useGamification duplicado?
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado por mim: `ls src/hooks/gamification/` mostra só useAchievementNotifications.tsx, useGamification.ts e useRewardPurchases.tsx (useGamification.tsx não existe). `git show --stat cdc670d` prova que o commit 'remove useGamification.tsx, sombra do .ts' é parte do PR #526 (#526, merge 26/11). docs/agentes/regras-dominio.md:39-45 ainda lido por mim hoje contém 'Armadilha real: existem dois arquivos com o mesmo export — .../useGamification.ts ... e .../useGamification.tsx' — texto não corrigido. `git log -- docs/agentes/regras-dominio.md` mostra o último commit no arquivo é a49bf31 (#147), que não toca essas linhas.
- **Falta (2026-11-29)**: Corrigir docs/agentes/regras-dominio.md:39-45 (a armadilha dos dois arquivos não existe mais) e rodar node scripts/ci/check-claude-md-integrity.mjs.
- **Resolução (2026-12-02)**: a armadilha descrita em `docs/agentes/regras-dominio.md:39-45` **não
  existe mais**: `src/hooks/gamification/` tem um só `useGamification.ts` (o `.tsx` que duplicava o
  export já foi removido). O texto foi reescrito para registrar isso e listar o conteúdo real da pasta
  (`useGamification.ts`, `useAchievementNotifications.tsx`, `useRewardPurchases.tsx`), para ninguém
  continuar procurando um arquivo que não está lá.
  `node scripts/ci/check-claude-md-integrity.mjs` rodado: OK.
