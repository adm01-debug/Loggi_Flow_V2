# 8.7 — Notificações de conquista AchievementUnlockModal

- **Origem**: seção 8 (GAMIFICAÇÃO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por mim: `grep -rn AchievementUnlockModal src/` deu 0 resultado em código; só aparece em DOCUMENTATION.md:91 ('AchievementNotification.tsx, AchievementUnlockModal.tsx') e nos próprios docs de auditoria/pendência. O que existe de fato é AchievementNotificationContainer (src/components/achievements/AchievementNotification.tsx), importado tanto em src/components/layout/MainLayout.tsx:16/117 quanto em src/components/LazyProviders.tsx:3/21. Verifiquei a árvore de componentes em src/App.tsx:196-199: LazyProviders envolve AppRoutes, e MainLayout (que monta o container de novo) é renderizado dentro de AppRoutes em toda página que o usa (ex. src/pages/Analytics.tsx). Logo o container é montado duas vezes simultaneamente em qualquer página com MainLayout — o achado lateral do outro agente está confirmado, não é só suspeita.
- **Falta (2026-11-29)**: Corrigir DOCUMENTATION.md:91 (trocar AchievementUnlockModal.tsx pelo que existe) e remover a montagem duplicada de AchievementNotificationContainer (está em LazyProviders.tsx:21 E em MainLayout.tsx:117 — manter só uma).
