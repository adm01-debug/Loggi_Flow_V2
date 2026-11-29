# 8.6 — GamificationPanel, BadgeCard, GiftCard, AchievementBadge, CompactAchievementBadge

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por mim via grep: BadgeCard.tsx e GiftCard.tsx só aparecem em seus próprios arquivos (0 importador externo em src/, tests/). AchievementBadge é reexportado só por src/components/achievements/index.ts:4, e `grep -rn "components/achievements"` em src/ e tests/ não achou nenhum importador desse barrel. CompactAchievementBadge só é usado dentro de AchievementBadge.tsx:5. GamificationPanel de fato saiu no commit cdc670d (PR #526), substituído por Conquistas.tsx/LojaRecompensas.tsx conforme a própria mensagem do commit.
- **Falta (2026-11-29)**: Remover os quatro arquivos mortos (BadgeCard.tsx, GiftCard.tsx, AchievementBadge.tsx, CompactAchievementBadge.tsx) e a linha 4 de src/components/achievements/index.ts, ou ligá-los a uma tela.
