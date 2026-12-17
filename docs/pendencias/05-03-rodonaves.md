# 5.3 — Integração Rodonaves (RTE) parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO em 2026-12-03 — UI de pickup ligada, hook morto já removido; validação em produção segue com o dono
- **Evidência (2026-11-29)**: Contagem exata em src/lib/rodonaves/capabilities.ts confirmada por grep: 27 `status: "bloqueado"`, 10 `status: "nao_testado"`, 2 `status: "instavel"`, 21 `status: "liberado"` = 60 ações, igual ao claim. pickup-create/:184, pickup-reschedule/:190, pickup-cancel/:191, pickup-automatic/:197 são `nao_testado`; generate-quotation/:139-141 e generate-first-quotation/:145-147 são `instavel` (nota HTTP 500 na RTE). resolve-address/:134 e check-coverage/:280 estão na matriz como `liberado` (cobertos, não mais 'fora da matriz'). isActionAvailable usado em RTECustomerManager.tsx:22,204,299 (PR #444 432bb7a existe); RTEFreightAnomalies importado em GestaoRodonaves.tsx:14,201 (PR #445 a55968b existe); fallbacks 403 confirmados por PRs #446 (45763bb) e #448/#450 (0db0c2a/26568aa). src/components/rodonaves/index.ts exporta RTEPickupActions e RTECepAutoFill (linhas 1-2), e `grep -rln RTEPickupActions\|RTECepAutoFill` não acha nenhum importador fora do próprio componente/barrel, e nenhum arquivo importa `.../components/rodonaves` (o barrel). useRodonavesWebhook.tsx:22 chama `supabase.functions.invoke('rodonaves-webhook', {body: payload})` sem header de assinatura, enquanto rodonaves-webhook/index.ts:62-75 exige `x-rodonaves-signature` com verifyWebhookHmac (fail-closed) — logo dá 401; o hook só é reexportado em src/hooks/index.ts:114, nenhuma tela chama `useRodonavesWebhook`. Gateways dne/payments só aparecem no healthcheck: rodonaves-api/index.ts:449-450.
- **Falta (2026-11-29)**: 1) Importar RTEPickupActions (ou equivalente) em alguma página para dar UI a pickup-cancel, ou removê-lo junto com RTECepAutoFill se decidido não usar; 2) remover useRodonavesWebhook.tsx (chamada sem HMAC que sempre dá 401) e sua linha em src/hooks/index.ts:114; 3) validar em produção as 10 ações nao_testado (pickup-create/-reschedule/-cancel/-automatic etc.) e as 2 instavel (generate-quotation, generate-first-quotation) — depende de executar coleta real com a RTE, decisão do dono sobre quando.

## Execução (2026-12-02) — item 2 RESOLVIDO

`src/hooks/logistics/useRodonavesWebhook.tsx` removido, junto com a linha de
export em `src/hooks/index.ts`. Era código morto e quebrado: nenhuma tela o
chamava (`grep` em `src/` só achava o próprio arquivo e o export) e
`rodonaves-webhook/index.ts:70` exige HMAC `RODONAVES_WEBHOOK_SECRET`, que o
cliente não tem — a chamada respondia 401 sempre.

**Falta**: itens 1 e 3 da ficha (UI para `RTEPickupActions` e validação das 10
ações `nao_testado` em produção) seguem — a validação exige conta ativa na
Rodonaves, ou seja, o dono.

## Execução (2026-12-03) — item 1 RESOLVIDO

`RTEPickupActions` era código pronto (consulta por protocolo, datas disponíveis, reagendamento e
cancelamento) exportado em `src/components/rodonaves/index.ts:1`, mas **nenhuma tela o renderizava** — o
hook `useRodonavesTracking` expõe tudo que ele chama (`cancelPickup`, `reschedulePickup`,
`getAvailablePickupDates`, `getPickupByProtocol`, `pickupResult`, `availableDatesResult`, `isCanceling`,
`isRescheduling`, linhas 387-405), então apagar seria jogar trabalho fora.

Agora `src/components/coletas/PickupDetailsDialog.tsx`:

- calcula `ehRodonaves` pelo nome da transportadora vinculada à coleta (`/rodonaves|\brte\b/i`);
- mostra a aba **RTE** (`grid-cols-5` em vez de `grid-cols-4`) com o componente, e a releitura da coleta
  (`onStatusUpdate`) no fim de cada ação, para a ficha refletir o que a RTE respondeu.

Item 2 já estava resolvido: `useRodonavesWebhook.tsx` não existe mais e não há referência no `src`
(conferido por busca em todos os `.ts/.tsx`).

Verificado: `npx tsc --noEmit` limpo; `npx eslint` sem erro (1 warning herdado de
`set-state-in-effect` na linha 113, anterior a esta mudança); `npx vitest run src/components/coletas
src/hooks/logistics` → **36 passed**.

**Falta (do dono)**: item 3 — validar as 10 ações `nao_testado` e as 2 `instavel` contra a RTE real,
executando uma coleta de verdade.

## Execução (2026-12-10) — "Cancelar Coleta" sem confirmação (achado novo, pós item 1)

Ligar `RTEPickupActions` a uma tela real (execução de 2026-12-03 acima) trouxe um risco que não existia
quando o componente era código morto: o botão "Cancelar Coleta" chamava `rte.cancelPickup` **direto** ao
clicar, sem nenhuma confirmação — um clique acidental cancelava de verdade o protocolo na Rodonaves, sem
volta. O próprio componente já importa `useConfirm` (usado no guard de Esc do reagendamento), só não
aplicava ao cancelamento.

**Feito:** `src/components/rodonaves/RTEPickupActions.tsx`, `handleCancel` — antes de chamar
`rte.cancelPickup`, abre `confirm({ type: "danger", title: "Cancelar coleta na Rodonaves?", ... })`; só
cancela se o usuário confirmar. Nenhum import novo, nenhuma dependência nova.

**Verificado**: `npx tsc --noEmit` e `npx eslint` limpos; teste de cobertura
(`RTEPickupActions.cobertura.test.tsx`) ajustado para o novo fluxo (clicar não cancela mais direto; só o
`onConfirm` cancela) — 50/50 passando nos 4 arquivos de teste tocados/relacionados.

**Status**: resolvido o risco de cancelamento acidental. Item 3 (validar as 10 `nao_testado`/2 `instavel`
contra a RTE real) continua pendente do dono.
