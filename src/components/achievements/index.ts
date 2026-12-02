// Achievements Components - barrel export
// ============================================
//
// `AchievementBadge`, `CompactAchievementBadge`, `achievementRarity`,
// `BadgeCard` e `GiftCard` foram removidos em 2026-12-02 (ficha
// docs/pendencias/08-06-componentes-gamificacao.md): nenhum tinha consumidor, e
// a tela de conquistas que existe (src/pages/Conquistas.tsx) já desenha o
// cartão com raridade, ícone e XP por conta própria. Manter duas
// implementações da mesma coisa, uma delas morta, é o que faz o próximo agente
// "consertar" a errada.
export * from "./AchievementNotification";
