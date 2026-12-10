# 5.2 — Integração Lalamove parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO em 2026-12-03 — ambiente no servidor, evento desconhecido tratado e pedido persistido
- **Evidência (2026-11-29)**: Verifiquei no código em main@2850362. Sandbox fixo confirmado: supabase/functions/lalamove-tracking/index.ts:48 (`useSandbox = true` no parâmetro default de lalamoveRequest) e :96 (`const { useSandbox = true } = body`); src/hooks/logistics/useLalamoveTracking.tsx:65 (`useSandbox = true` no default do hook); src/pages/RastreamentoMotorista.tsx:40 chama `useLalamoveTracking(selectedOrder || null)` sem 3º argumento, logo sandbox. HMAC: supabase/functions/_shared/webhookSignature.ts:36-40 usa laço XOR de comprimento fixo (constant-time) — correto, não é mais `===`; lalamove-webhook/index.ts:64-75 chama verifyWebhookHmac. Dedupe: marcador em webhook_events_processed gravado em lalamove-webhook/index.ts:133-140, ANTES do switch (linha 154); o switch (154-224) não tem `default` — evento desconhecido cai direto no `return success:true` final (linha ~226), sem registrar nem rejeitar. Tabelas: `git ls-tree origin/contexto docs/contexto/supabase/tables/` não lista nenhum arquivo lalamove_* (135 arquivos de tabela no total, zero lalamove). src/hooks/logistics/useLalamoveOrders.tsx:27-85 só faz `supabase.functions.invoke('lalamove-api', ...)` em 4 mutations (getQuotation, createOrder, getOrder, cancelOrder), nenhuma grava em tabela. PRs citados existem: 99ca866 (#207), 1857f7c (#288), 21a5d27 (#347), 232c7d5 (#348).
- **Falta (2026-11-29)**: 1) Tirar useSandbox=true fixo em lalamove-tracking/index.ts:48,96 e useLalamoveTracking.tsx:65, decidindo o ambiente no servidor como foi feito no Melhor Envio (#522); 2) adicionar `default` no switch de lalamove-webhook/index.ts:154-224 que rejeite ou registre evento desconhecido, em vez de cair no success:true; 3) persistir os pedidos/cotações de useLalamoveOrders.tsx em tabela com RLS, ou documentar que não há persistência.
- **Resolução (2026-12-02)** — item 1 da ficha, o que mentia na tela:
  `lalamove-tracking` lia `useSandbox` do **corpo da requisição com padrão `true`** (`index.ts:48,96`) e
  o hook do front mandava `true` por padrão (`useLalamoveTracking.tsx:65`). Resultado: a tela de
  rastreio **em produção** falava com `rest.sandbox.lalamove.com` e mostrava posição de motorista de
  ambiente de teste.
  - `supabase/functions/_shared/lalamoveAmbiente.ts` (novo) decide o ambiente **no servidor**, com a
    mesma regra já aplicada ao Melhor Envio na etapa 008: **produção sempre**, exceto com
    `LALAMOVE_SANDBOX=true` **e** fora do projeto `jvfhclubfpxrtrrazrgr` — a trava impede que teste bata
    na conta real e que produção caia no sandbox por descuido.
  - `lalamoveRequest` perdeu o 4º parâmetro; o `useSandbox` do corpo é **ignorado de propósito**, então
    chamador antigo que ainda mande `useSandbox: true` não muda nada.
  - O hook perdeu o parâmetro (`useLalamoveTracking(orderId, coletaId?)`) e parou de mandar o campo.
  - Teste: `_shared/lalamoveAmbiente.test.ts`, 4 casos (inclui produção recusando o sandbox e valores
    diferentes de `true` não ligando nada).
- **Falta**: item 2 (`default` no switch de `lalamove-webhook`) e os demais itens da ficha seguem em
  aberto; são menores e não mudam ambiente.

## Execução (2026-12-02) — item 2 RESOLVIDO

`lalamove-webhook/index.ts`: o `switch` de eventos não tinha `default`, então um
evento novo ou renomeado pela Lalamove caía fora de todos os `case` e a função
respondia `{ success: true }` — o Lalamove parava de reenviar e o evento
desaparecia sem rastro. Agora o `default` registra `log.warn`, grava alerta em
`rastreamento_alertas` (`alert_type: "evento_desconhecido"`) e responde **202**
com `{ success: false, tratado: false }`.

**Falta**: item 3 (persistir pedidos/cotações de `useLalamoveOrders` em tabela
com RLS) é DDL em produção — decisão do dono.

## Execução (2026-12-03) — item 3 RESOLVIDO

Os itens 1 e 2 já estavam feitos (conferidos no código): `lalamove-tracking/index.ts:54-69,107` decide o
ambiente no servidor e ignora `useSandbox` do corpo; `lalamove-webhook/index.ts` tem `default` que grava
alerta `evento_desconhecido` e responde `202 {success:false, tratado:false}` em vez de `success:true`.

Item 3 — persistência:

- **Cotação** já persistia: `CotacaoMultiCanal.tsx:140` (`registrarCotacaoExterna`) grava em
  `cotacoes_multicanal` (que tem RLS e `version`).
- **Pedido** não persistia: `createOrder` devolvia o `orderId` só para o toast. Agora, logo após
  `assertCircuitoFechado`, grava a primeira linha em `rastreamento_historico`
  (`order_status = 'pedido_criado:<status>'`, lat/lng `0`), que já é a tabela que o webhook usa e tem policy
  de INSERT para usuário autenticado. Falha de gravação é logada e **não** desfaz o pedido, que já existe no
  Lalamove.

Verificado: `npx tsc --noEmit` limpo; `npx eslint` limpo; `npm run validate:no-console` OK.

Observação: `createOrder` não é chamado por nenhuma tela hoje (só `getQuotation` em
`CotacaoMultiCanal.tsx:294`); a persistência fica pronta para quando a criação de pedido ganhar UI.

## Execução (2026-12-10) — achado da auditoria 2026-12-05, RESOLVIDO

A auditoria encontrou dois defeitos novos, que o item 3 acima não cobria:

1. **Cotação com coordenadas falsas**: `CotacaoMultiCanal.tsx` chamava `lalamove.getQuotation` com
   `{ lat: 0, lng: 0, address: cepOrigem }` para origem e destino — a Lalamove cobra por distância real
   entre os pontos, então a cotação saía calculada a partir do meio do Atlântico, sem nunca avisar.
   **Corrigido**: geocodifica os CEPs via `useGeocoding().geocodeAddress` (helper já existente, usa
   `geocode-address`) antes de montar os `stops`; se a geocodificação falhar, lança erro em vez de seguir
   com coordenada inválida — extraído para `cotarLalamove()` para não inflar a complexidade cognitiva do
   laço de canais automáticos.
2. **Analytics corrompida pelo lat/lng=0 do pedido**: a linha inicial `pedido_criado` que `createOrder`
   grava em `rastreamento_historico` (item 3 acima) usa `latitude: 0, longitude: 0` como sentinela — a
   coluna é `NOT NULL` sem default, confirmado no catálogo (`information_schema.columns`), então não há
   como omitir. `useTrackingAnalytics.tsx` somava essa linha na distância/velocidade de **todo** pedido,
   criando um "trecho" fantasma até o meio do Atlântico na primeira iteração. **Corrigido**: filtra pontos
   `lat===0 && lng===0` antes do cálculo (`analyzeTrackingData`, agora exportado e testado em
   `useTrackingAnalytics.test.ts`). Hoje sem efeito em produção — `select count(*) from
rastreamento_historico` = 0 linhas (integração ainda com `lalamove_enabled` desligada) — mas corrige o
   cálculo antes que a integração entre em uso real.
3. **`lalamove-api` sem auth** (`index.ts:78+`, citado pela mesma linha da auditoria): já corrigido na
   PR #913 (ficha 07-06, segunda onda) — não duplicado aqui.

**Verificado**: `npx vitest run src/hooks/logistics/useTrackingAnalytics.test.ts` (2 testes, passou);
`npm run typecheck` limpo; `npx eslint` 0 erros/0 warnings nos arquivos tocados.
