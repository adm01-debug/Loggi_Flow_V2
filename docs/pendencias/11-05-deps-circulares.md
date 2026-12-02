# 11.5 — Dependências circulares proibidas via madge

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Detalhe**: ADR 0006.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmei cada ponto por leitura direta: (1) docs/adr/0006-governance-limits.md:12 ainda diz "Dependências Circulares: Proibição total de dependências circulares, verificada via madge". (2) package.json:39 só tem `"check-circular": "madge --circular src"`; madge também está em devDependencies (package.json:160). (3) `grep -rn "madge\|check-circular" .github/workflows/ .husky/ .lintstagedrc.json` não achou nada — nenhum workflow/hook roda o script. (4) Rodei eu mesmo `npx madge --circular --extensions ts,tsx --ts-config tsconfig.json src` na main (HEAD 25d0c96, mesma base do 2850362): "Found 3 circular dependencies" — confirmei as 3 importações cruzadas lendo o código: src/components/common/ConfirmDialog.tsx:103 (`export { DeleteButton } from "./DeleteButton"`) × DeleteButton.tsx:4 (`import { ConfirmDialog }`); src/lib/predictions/mitigationRecommender.ts:7 (`import type { ROIReport } from "./mitigationROI"`) × mitigationROI.ts:6 (`import type { MitigationPriority } from "./mitigationRecommender"`); src/components/achievements/AchievementBadge.tsx:5 (`import { CompactAchievementBadge }`) × CompactAchievementBadge.tsx:3 (`import { AchievementBadgeData, rarityConfig } from "./AchievementBadge"`). (5) RESOLVI o NÃO VERIFICADO do outro agente: rodei `npx madge --circular src` (exatamente o comando do package.json, sem --extensions/--ts-config) e o resultado é "Processed 0 files ... No circular dependency found!" — ou seja, o script como está escrito hoje nem lê os arquivos .ts/.tsx, é um falso negativo silencioso, pior do que só "nunca roda". `git log --oneline 99ca866..HEAD` nos arquivos envolvidos (package.json, eslint.config.js, ADR, os 6 arquivos dos 3 ciclos, ci.yml) não mostra nenhum PR que tenha tocado isso.
- **Falta (2026-11-29)**: 1) Desfazer os 3 ciclos (ConfirmDialog/DeleteButton, mitigationRecommender/mitigationROI, AchievementBadge/CompactAchievementBadge). 2) Corrigir o script check-circular para incluir `--extensions ts,tsx --ts-config tsconfig.json` (hoje ele roda e passa, mas sem processar nenhum arquivo). 3) Fazer o script rodar no CI (mudança de workflow/branch protection = decisão do dono). Alternativa: corrigir o ADR 0006 para dizer que hoje nada verifica dependência circular.
- **Resolução (2026-12-02)**: os 3 ciclos foram desfeitos no código e o script passou a enxergar os
  arquivos.
  1. `package.json` → `"check-circular": "madge --circular --extensions ts,tsx --ts-config tsconfig.json src"`.
     Antes processava 0 arquivo e passava vazio; agora processa 696 e os 3 ciclos apareceram de fato.
  2. `ConfirmDialog.tsx` reexportava `DeleteButton`, que importa `ConfirmDialog` — reexport removido
     (o barrel `src/components/common/index.ts:35` já exporta `DeleteButton`, nada quebra).
  3. `AchievementBadge.tsx` ↔ `CompactAchievementBadge.tsx`: `AchievementBadgeData` e `rarityConfig`
     saíram para `src/components/achievements/achievementRarity.ts`; `AchievementBadge` reexporta os dois
     para não quebrar quem já importava de lá.
  4. `mitigationRecommender.ts` ↔ `mitigationROI.ts`: `MitigationPriority` saiu para
     `src/lib/predictions/mitigationPriority.ts` (reexportado pelo recommender para os 6 consumidores
     existentes). Era ciclo só de tipo, mas foi desfeito no código em vez de escondido por config.
- **Verificado**: `npm run check-circular` → `No circular dependency found` (696 arquivos);
  `npm run typecheck` limpo; `npx vitest run src/lib/predictions/` → 86 passed.
- **Falta (continua do dono)**: chamar `check-circular` no CI exige mexer em workflow/branch protection.
