# 8.6 — GamificationPanel, BadgeCard, GiftCard, AchievementBadge, CompactAchievementBadge

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado por mim via grep: BadgeCard.tsx e GiftCard.tsx só aparecem em seus próprios arquivos (0 importador externo em src/, tests/). AchievementBadge é reexportado só por src/components/achievements/index.ts:4, e `grep -rn "components/achievements"` em src/ e tests/ não achou nenhum importador desse barrel. CompactAchievementBadge só é usado dentro de AchievementBadge.tsx:5. GamificationPanel de fato saiu no commit cdc670d (PR #526), substituído por Conquistas.tsx/LojaRecompensas.tsx conforme a própria mensagem do commit.
- **Falta (2026-11-29)**: Remover os quatro arquivos mortos (BadgeCard.tsx, GiftCard.tsx, AchievementBadge.tsx, CompactAchievementBadge.tsx) e a linha 4 de src/components/achievements/index.ts, ou ligá-los a uma tela.
- **Decisão (2026-12-02)**: **remover**, não ligar a uma tela. Os 4 arquivos (`BadgeCard.tsx`,
  `GiftCard.tsx`, `AchievementBadge.tsx`, `CompactAchievementBadge.tsx`) não tinham **nenhum**
  consumidor, e a tela de conquistas que existe de verdade (`src/pages/Conquistas.tsx`) já desenha o
  cartão com raridade, ícone e XP por conta própria. Ligar os componentes mortos àquela tela trocaria o
  visual de uma tela que funciona, sem pedido de ninguém; manter duas implementações da mesma coisa, uma
  delas morta, é exatamente o que faz o próximo agente "consertar" a errada.
  Saiu também o `achievementRarity.ts`, que existia só para servir os dois componentes removidos, e a
  linha do barrel `src/components/achievements/index.ts` — que ganhou o comentário registrando a
  decisão, para ninguém recriar.
- **Verificado**: `npm run build` OK, `npm run check-circular` sem ciclo, `npx vitest run` sem
  regressão, budget 78/80.
