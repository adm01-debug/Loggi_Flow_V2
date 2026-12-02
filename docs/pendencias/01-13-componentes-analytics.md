# 1.13 — Componentes DOCUMENTATION.md

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: DemandForecastChart, KPIBenchmarkDashboard, MonthlyComparisonChart, RegionHeatmap, TrendingBarChart e outros citados.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — nenhum fantasma sem marca; implementar as telas é decisão de produto
- **Evidência (2026-11-29)**: Conferi com find src supabase -iname para os 20 nomes do item (DemandForecastChart, KPIBenchmarkDashboard, MonthlyComparisonChart, RegionHeatmap, TransportadoraComparisonChart, TrendingBarChart, CommentSectionWithMentions, DataTable, TooltipWrapper, XPProgressCard, DeliveryMap, PushNotificationSettings, DriverTrackingMap, TrackingHeatmap, AchievementUnlockModal, useBitrix24, useDelayNotifications, useForm, useMentions, premiumToast): nenhum existe, e src/lib/ não tem arquivo de toast. O lado do documento foi corrigido em 972beb9 (#328) e 5938611 (#468). DOCUMENTATION.md marca os fantasmas com '❌ ... nao existe (verificado em 2026-11-23)' nas linhas 90, 141, 144, 145, 146, 147, 227, 228, 232 e 259, e com 'nao localizado em 2026-11-23' nas linhas 261, 349, 359 e 445. CommentSectionWithMentions, DataTable, TooltipWrapper e premiumToast não aparecem mais em DOCUMENTATION.md. Sobra um fantasma sem marca: DOCUMENTATION.md:91 ainda cita `AchievementUnlockModal.tsx` como 'Modal animado ao desbloquear conquista', e src/components/achievements/ só tem AchievementBadge.tsx, AchievementNotification.tsx, CompactAchievementBadge.tsx e index.ts. TEMPLATE_STRUCTURE.md:395/408/423/1006 (DataTable, TooltipWrapper, useForm) está num arquivo que diz na linha 3 'MOLDE, NAO DESCRICAO DESTE REPOSITORIO', então não conta como promessa.
- **Falta (2026-11-29)**: Marcar `AchievementUnlockModal.tsx` em DOCUMENTATION.md:91 como inexistente, no mesmo padrão '❌ ... nao existe' das outras linhas, ou tirar a citação. Os componentes não foram implementados; só entram em pauta se o dono pedir essas telas.
- **Parcial resolvido (2026-12-02)**: o último fantasma sem marca, `AchievementUnlockModal.tsx` em
  `DOCUMENTATION.md:91`, saiu da documentação — a linha aponta agora o `AchievementNotificationContainer`
  real e onde ele é montado (`src/components/LazyProviders.tsx`). Os outros componentes citados na ficha
  seguem marcados como inexistentes e só entram em pauta se o dono pedir essas telas.

## Fechamento (2026-12-02)

O último fantasma sem marca (`AchievementUnlockModal.tsx`) saiu do `DOCUMENTATION.md` e os
demais 19 nomes seguem marcados como inexistentes, com a data da conferência. Não há mais
documento prometendo componente que não existe — era essa a pendência.

Implementar as telas (DemandForecastChart, KPIBenchmarkDashboard, RegionHeatmap e companhia) é
pedido de produto: nenhuma delas tem rota, consumidor ou ficha de negócio pedindo. Fica fora do
backlog técnico até o dono pedir.
