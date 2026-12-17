# 1.12 — Service worker manual

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: public/sw.js com cache-first/stale-while-revalidate/network-first.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02) — bug de push corrigido; runtimeCaching segue como escolha do dono
- **Evidência (2026-11-29)**: public/sw.js voltou na PR #276 (e4b7844) e tem 31 linhas: install (:1), activate (:2), push (:3) e notificationclick (:20), sem nenhuma referência a cache. Quem o registra é src/hooks/notifications/usePushNotifications.tsx:126 (register('/sw.js')). vite.config.ts:48-74 usa VitePWA({registerType:'autoUpdate', includeAssets, manifest}) sem workbox, runtimeCaching, strategies ou filename. Portanto não há stale-while-revalidate para API nem network-first para HTML. Os documentos continuam prometendo: docs/PLANO_MELHORIAS_2026.md:48 ('✅ 4.5 Service Worker — Cache (cache-first assets, stale-while-revalidate API, network-first HTML)'), docs/INVENTARIO_FUNCIONALIDADES.md:115 ('PWA / Offline ✅ Produção `public/sw.js`') e DOCUMENTATION.md:408. A mensagem do commit 8a35843 (#198) diz que o vite-plugin-pwa gera um /sw.js workbox que sobrescreve o manual no build. Se isso vale hoje, o public/sw.js de push vira o sw.js do workbox em produção. NÃO VERIFICADO: node_modules/vite-plugin-pwa não está instalado e dist/ não existe, então não rodei o build.
- **Falta (2026-11-29)**: Escolher um caminho: (a) configurar workbox.runtimeCaching no VitePWA (vite.config.ts:48) com as três estratégias; ou (b) corrigir docs/PLANO_MELHORIAS_2026.md:48, docs/INVENTARIO_FUNCIONALIDADES.md:115 e DOCUMENTATION.md:408. À parte: rodar o build e conferir se o dist/sw.js gerado pelo workbox sobrescreve o public/sw.js de push, porque os dois usam o mesmo nome sw.js.
- **Bug de produção achado e corrigido (2026-12-02)**: o item "à parte" da ficha — conferir se o
  `dist/sw.js` do workbox sobrescreve o `public/sw.js` de push — **era verdade, e quebrava o push**.
  Medido rodando `npm run build`: `dist/sw.js` saía com o service worker do workbox e
  `grep -c 'addEventListener("push"' dist/sw.js` = **0**. Como
  `usePushNotifications.tsx:126` registra `/sw.js`, a notificação push nunca chegava em produção.
  Correção: `public/sw.js` virou `public/push-sw.js` e o `vite.config.ts` ganhou
  `workbox.importScripts: ["/push-sw.js"]`, então o único service worker do escopo passa a ter
  precache **e** os handlers de push. Medido no build novo: `dist/sw.js` contém
  `importScripts("/push-sw.js")` e `dist/push-sw.js` tem o handler. Teste de regressão:
  `tests/contracts/push-service-worker.spec.ts` (4 casos).
- **Decisão sobre `runtimeCaching` (caminho b)**: as três estratégias prometidas não foram
  configuradas; `docs/PLANO_MELHORIAS_2026.md`, `docs/INVENTARIO_FUNCIONALIDADES.md` e
  `DOCUMENTATION.md` passaram a dizer o que existe (precache do bundle, sem `runtimeCaching` de API).
  Configurar cache de API é decisão de comportamento offline (o que pode ficar velho na tela) e fica
  para quando o dono pedir.
