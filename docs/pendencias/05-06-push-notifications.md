# 5.6 — Push notifications parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO (2026-12-02) — chave VAPID vem do servidor; configurar os secrets segue com o dono
- **Evidência (2026-11-29)**: Confirmado por leitura direta: supabase/functions/push-send/index.ts:135 faz `supabase.from('push_subscriptions').select('*')` e :187 deleta inscrição expirada; o arquivo lê os secrets VAPID_SUBJECT/VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY em getVapid() (:30-33). src/pages/Notificacoes.tsx:183 renderiza <PushNotificationCard/> (import :8), que usa usePushNotifications (src/components/notifications/PushNotificationCard.tsx:4,14). usePushNotifications.tsx:13-17 tem a chave VAPID demo hardcoded ('BEl62iUYgUivxIkv69yViEuiBIa...') comentada como 'demo public key'; não há VITE_VAPID_PUBLIC_KEY nem leitura de chave real no front (grep 'VAPID' em src/ só mostra esse hook). `grep sendPushNotification src/` fora do próprio hook = zero resultados: função sem chamador. `grep push-send supabase/functions/*.ts` fora do próprio arquivo = zero: nenhuma edge/cron invoca push-send. Tabela push_subscriptions existe no snapshot do banco ao vivo (origin/contexto docs/contexto/supabase/tables/public/push_subscriptions.md, RLS habilitado). docs/contexto/supabase/edge-functions.md confirma 'Management API desabilitada' — não dá para verificar se os secrets VAPID_* estão configurados em produção, então NÃO VERIFICADO é o rótulo correto, não um 'provavelmente'.
- **Falta (2026-11-29)**: 1) Trocar a chave demo em usePushNotifications.tsx:13-17 por uma chave pública real equivalente ao VAPID_PUBLIC_KEY do push-send (hoje são pares diferentes, então inscrições feitas no navegador não recebem nada). 2) Garantir que VAPID_SUBJECT/VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY estejam configurados como secret de produção. 3) Ligar algum evento real (ex. SLA, atraso) ou ao menos um botão de teste ao push-send, já que sendPushNotification não tem chamador. 4) Confirmar entrega ponta a ponta.
- **Resolução (2026-12-02)** — a outra metade do push quebrado. A ficha `01-12` corrigiu o service
  worker (o `sw.js` publicado não tinha handler de `push`); aqui estava o **par de chaves errado**:
  - `usePushNotifications.tsx` assinava a inscrição com uma chave VAPID de **demonstração** fixa no
    código (`BEl62iUYgUivx...`, a chave de exemplo do `web-push`), enquanto o `push-send` assina o envio
    com `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` dos secrets. Pares diferentes ⇒ o navegador **recusa** o
    push e a inscrição nunca recebe nada, mesmo com tudo "funcionando" na tela.
  - `push-send` ganhou a ação **`public-key`**, que devolve a chave pública do próprio servidor (chave
    pública é pública por definição — ela precisa ir ao navegador) e **503 `vapid_not_configured`**
    quando não há VAPID nos secrets.
  - O front passou a buscar a chave nessa ação e, se não vier, **não cria inscrição**: avisa que o
    servidor não tem VAPID configurado, em vez de registrar uma inscrição que nunca receberá nada.
  - Teste: `tests/contracts/push-service-worker.spec.ts` (7 casos) prende o contrato dos dois lados,
    incluindo a proibição de a chave de demo voltar ao front.
- **Falta (do dono)**: garantir que `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` estão nos
  secrets de edge function em produção (`supabase secrets set`, nomes em
  `scripts/ops/set_missing_secrets.sh`). Sem eles o front agora **avisa** em vez de fingir.

## Reconfirmação (2026-12-10) — achado da auditoria 2026-12-05 confirmado, decisão do dono

Re-verificado hoje: `sendPushNotification` (`src/hooks/notifications/usePushNotifications.tsx:232-259`)
continua sem nenhum chamador fora do próprio hook — `grep -rn "sendPushNotification" src supabase` só
acha a própria definição e o retorno do hook. `PushNotificationCard.tsx` usa só
`isSupported/permission/isSubscribed/subscribe/unsubscribe`, nunca `sendPushNotification`. A inscrição
push funciona (permissão, chave VAPID, service worker); o que falta é algum evento de negócio (ou um
botão de teste) chamar a função — e isso nunca foi feito.

**Decisão do dono**: qual evento deve disparar push (atraso de SLA, entrega concluída, nova atribuição) e
para quem (motorista, operador, cliente) — muda comportamento de produto e gera volume de chamadas ao
`push-send`. Caminho mínimo de validação, sem decidir o gatilho de produção: botão de teste em
`PushNotificationCard.tsx` chamando `sendPushNotification` do próprio hook.

## Execução (2026-12-17) — botão de teste ligado, caminho ponta a ponta exercitável

Feito o caminho mínimo que a decisão de 2026-12-10 apontava, sem escolher o gatilho de negócio (que
continua decisão do dono):

- `PushNotificationCard.tsx` passou a consumir `sendPushNotification` do próprio hook e ganhou o botão
  **"Enviar teste"**, visível apenas quando a inscrição está ativa (`isSubscribed`). O envio mira o próprio
  usuário logado — contrato já garantido pelo `push-send`, que para usuário autenticado força
  `targetUserId = user.id` (`supabase/functions/push-send/index.ts`).
- Resultado vira toast: `sent > 0` ⇒ sucesso; `sent === 0` ⇒ erro explicando que a inscrição não recebeu,
  com a dica de conferir VAPID no runtime do `push-send`.
- `grep -rn "sendPushNotification" src` agora acha dois pontos: a definição no hook e o chamador no card.
- Verificado localmente: `npx tsc --noEmit` exit 0 (0 erros) e `npx eslint
  src/components/notifications/PushNotificationCard.tsx` exit 0.

**Continua com o dono**: 1) VAPID nos secrets de produção; 2) escolha do gatilho de negócio que dispara
push automaticamente (atraso de SLA, entrega concluída, nova atribuição) e para quem.
