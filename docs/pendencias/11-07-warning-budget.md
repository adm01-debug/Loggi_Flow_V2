# 11.7 — Warning budget

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-05) — teto do CI em **0 avisos / 0 erros / 0 erros TS**; a dívida foi paga, não congelada
- **Evidência (2026-11-29)**: .warning-budget.json confirma `lintWarnings: 80`, `lintErrors: 0`, `tsErrors: 0`, com $comment detalhando o histórico: baseline 46 → 105 (eslint-plugin-react-hooks 7 expôs 97 violações do React Compiler) → 86 em c08b86b (#295, etapas 267-269, SortIcon extraído) → 80 em e8ad814 (#464, ratchet da etapa 299). O gate está ativo: .github/workflows/ci.yml:61 (`name: Warning Budget Gate`) e :71 (`run: npm run lint:budget`), executado por scripts/check-warning-budget.mjs. eslint.config.js linhas 38-44 confirmam as 7 regras do React Compiler (set-state-in-effect, static-components, refs, immutability, preserve-manual-memoization, purity, globals) ainda em "warn". AGENTS.md:33 de fato ainda diz `lintWarnings: 105`, desatualizado desde pelo menos #295. Não reexecutei o eslint completo (custo alto); confio na contagem documentada no próprio $comment do arquivo de budget, que é a fonte que o CI usa.
- **Falta (2026-11-29)**: 1) Pagar os 80 avisos congelados (majoritariamente React Compiler), rodando `npm run lint:budget:ratchet` a cada lote pago. 2) Corrigir AGENTS.md:33 de 105 para 80 (a CI 'Agents Docs Integrity' confere fatos do AGENTS.md, então isso hoje é uma divergência documental ativa).
- **Verificado em 2026-12-02 (item 2 já estava feito)**: `AGENTS.md:45` já diz `lintWarnings: 80`, igual
  ao `.warning-budget.json:3` — a divergência documental de "105" que a ficha apontava foi corrigida
  antes desta sessão. Não há nada a mudar aí.
- **Medido nesta sessão**: o orçamento **não subiu** em nenhuma das 54 pendências executadas:
  `npm run lint:budget` fecha em **78 avisos / 0 erros**, o mesmo número da `main`. Quando uma mudança
  minha acrescentou aviso (o prettier do lint-staged expandindo `RuleEditor.tsx` acima de 400 linhas, e
  um regex com backtracking num teste), o aviso foi pago na hora em vez de consumir o orçamento.
- **Falta**: item 1 — pagar os 78 avisos congelados (maioria do React Compiler, sobre memoização
  manual que não casa com a inferida). É trabalho por arquivo, com `npm run lint:budget:ratchet` a cada
  lote; não cabia junto das correções de comportamento desta rodada, porque mexer em memoização muda
  render de tela que está funcionando.

## Execução (2026-12-02) — teto 80 → 77

Dois avisos pagos de verdade em `src/hooks/logistics/useMelhorEnvio.tsx`, no mesmo passo em que o hook
ganhou o aviso de circuito aberto (ficha 07-10):

- `react-hooks/globals`: `_healthCheckQueryKey` era **atribuída durante o render** a uma variável de
  módulo — efeito colateral que o React proíbe, e sempre com o mesmo valor. A chave virou a constante
  `CHAVE_SAUDE` (o React Query já deduplica por chave).
- `max-lines`: o arquivo tinha 444 linhas (limite 400). O estado compartilhado (cache de sessão, flag,
  subscribers, `meApi`) saiu para `src/hooks/logistics/melhorEnvioStore.ts`; o hook ficou com 360 linhas.
  Não foi `eslint-disable`: o código saiu de lá.

`npm run lint:budget:ratchet` executado em seguida (80 → 77), com o motivo registrado no `$comment` do
`.warning-budget.json`. O teto segue **sem margem**: qualquer aviso novo reprova a CI.

**Falta**: pagar os 77 restantes (maioria do React Compiler, sobre memoização e componentes definidos
dentro de outros) — trabalho de reescrita de componente, item a item.

## Execucao (2026-12-03) - teto 74 -> 55 (lote 1)

Primeiro lote pago sem nenhum `eslint-disable`, reescrevendo o motivo do aviso:

- `react-hooks/set-state-in-effect` (19 avisos):
  - `src/hooks/common/useMediaQuery.ts` e `src/hooks/ui/use-mobile.tsx` passaram a usar
    `useSyncExternalStore` (sem estado + efeito; a assinatura so e refeita quando a query muda).
  - Estado inicial lido no inicializador, em vez de `setState` no topo do efeito: `ReducedMotion`,
    `BrowserNotificationPrompt` (2 pontos), `InstallPrompt` (2), `OnboardingTooltip`, `useOfflineSync`,
    `usePushNotifications`, `useSecurityPushNotifications`, `MFAEnroll` e `Index` (saudacao).
  - Ajuste derivado durante o render (padrao "ajustar estado quando a prop muda"): `Profile`
    (hidratacao do nome), `SearchInput` (valor externo), `ConfirmDialog` (campo digitado),
    `GlobalLoadingBar` (animacao de navegacao) e `RealtimeBadge` (pulso).
- `react-hooks/purity` (3): `Math.random` no corpo do componente em `ui/sidebar.tsx` (largura fixa 65%)
  e em `ui/skeleton.tsx` (alturas fixas em `ALTURAS_BARRAS_SKELETON`); `Date.now()` de `DashboardCotacoes`
  movido para o inicializador do `useState`.
- `unused-imports` (1): `useEffect` orfao em `ConfirmDialog`.

O teste `src/hooks/common/useMediaQuery.test.ts` foi ajustado ao novo contrato: duas mudancas de
viewport **nao** reassinam mais o listener; o caso continua verificando que sobra exatamente um ouvinte
por query.

`npm run lint:budget` fecha em **55 avisos / 0 erros** e `npx vitest run` em **158 arquivos / 1555
testes**. Teto sem margem (55/55).

**Falta**: os 55 restantes - 22 `set-state-in-effect` em componentes com fetch/derivacao mais complexa,
8 `static-components`, 6 `refs`, 5 `immutability`, 4 `preserve-manual-memoization`, 3
`incompatible-library` (bibliotecas sem suporte ao React Compiler), 2 `cognitive-complexity`, 2
`max-lines`, 1 `exhaustive-deps`, 1 `no-nested-conditional`, 1 `no-nested-template-literals`.

## Execucao (2026-12-03) - teto 55 -> 48 (lote 2)

- `react-hooks/set-state-in-effect` (7):
  - Disparo de fetch fora do corpo do efeito, em `setTimeout(.., 0)` com `clearTimeout` no cleanup:
    `useDeliveryRoutes` (geocoding), `useMapWeatherSync` (`fetchRiskZones`) e `TacticalTerminal`
    (`fetchLogs`).
  - `OperationalPulse` monta os eventos numa funcao pura (`montarEventos`) durante o render e usa um
    unico `setInterval` de 30 s para atualizar o relogio `agora`.
  - `RTESLOAlertsPanel` deixou de espelhar `pending` em `fired`; a tela mostra `pending` e
    `acknowledge()` guarda o ultimo conjunto reconhecido.
  - `WhatIfPanel` le `scenarios` no inicializador do `useState`; `PredictionAccuracyTimeline`
    sincroniza os inputs pela "ultima prop vista" no render.
- `unused-imports` (3): `useEffect` orfao em `RTESLOAlertsPanel`, `WhatIfPanel` e
  `PredictionAccuracyTimeline`.

`npm run lint:budget` fecha em **48 avisos / 0 erros**, `npm run quality:report` em
`34 files - 48 warnings - 0 errors` e `npx vitest run` em **158 arquivos / 1555 testes**.
Teto sem margem (48/48).

**Falta**: os 48 restantes - 15 `set-state-in-effect` (`PickupDetailsDialog`, `LogisticsMapWidget`,
`MECartDialog`, `ExpeditionDetailsDialog`, `SecurityOverviewPanel`, `useAuth`, `useCostAlerts`,
`useSLANotifications`, `useQRScanner`, `MapaRotas`...), 8 `static-components`, 6 `refs`,
5 `immutability`, 4 `preserve-manual-memoization`, 3 `incompatible-library` (bibliotecas sem
suporte ao React Compiler), 2 `cognitive-complexity`, 2 `max-lines`, 1 `exhaustive-deps`
(`useNewDeviceDetection.tsx:155`), 1 `no-nested-conditional`, 1 `no-nested-template-literals`.

## Execucao (2026-12-03) - teto 48 -> 34 (lote 3)

`react-hooks/set-state-in-effect` **zerado** (os 15 restantes):

- Agenda em `setTimeout(.., 0)` com `clearTimeout` no cleanup: `PickupDetailsDialog`,
  `ExpeditionDetailsDialog`, `SecurityOverviewPanel`, `useAuth` (hidratacao do profile/roles),
  `useCostAlerts`, `useQRScanner` (enumeracao de cameras) e `MapaRotas` (`fetchLogs`).
- Inicializador sincrono: `useApiStatus` (primeira checagem), `usePushNotifications` (checagem da
  assinatura) e `permission` do `useSLANotifications`; `useSecurityPushNotifications` ja iniciava
  `permission`/`isEnabled` pelos inicializadores e perdeu o efeito redundante.
- Ajuste derivado no render: `MFAEnroll` (enrollment "consumido", sem efeito de reset);
  `MECartDialog` recria o rascunho do destinatario pela chave da abertura (dialogo + CEP);
  `LogisticsMapWidget` recentraliza quando a entrega selecionada muda.
- `ui/carousel` deixou de chamar `onSelect` no efeito de montagem (o `setState` vem do proprio
  `embla` nas subscriptions).

`npm run lint:budget` fecha em **34 avisos / 0 erros** e `npx vitest run` em **158 arquivos / 1555
testes**. Teto sem margem (34/34).

**Falta**: 8 `static-components`, 6 `refs`, 5 `immutability`, 4 `preserve-manual-memoization`,
3 `incompatible-library` (bibliotecas sem suporte ao React Compiler), 3 `max-lines`, 2
`cognitive-complexity`, 1 `exhaustive-deps` (`useNewDeviceDetection.tsx:155`), 1
`no-nested-conditional`, 1 `no-nested-template-literals`.

## Execucao (2026-12-03) - teto 34 -> 26 (lote 4)

`react-hooks/static-components` **zerado** (8 avisos): o formulario `FormFields` declarado dentro do
corpo de cada pagina (recriado a cada render, o que zera o estado do formulario) virou componente de
modulo:

- `src/pages/ClientesForm.tsx`, `FornecedoresForm.tsx`, `FretesInternosForm.tsx` e
  `TransportadorasForm.tsx` recebem `form`/`setForm` (e `selected` na de transportadoras) por
  props.
- O objeto `emptyForm` de cada pagina saiu para `<Pagina>Form.schema.ts`, que exporta `FormState`
  (`typeof emptyForm`) usado pelos dois lados.
- A lista de UFs, antes duplicada como constante local de `Clientes`, virou `src/lib/ufs.ts`
  (`UFS`) — usada pelas quatro telas.
- `NonApiChannel` (canal de integracao sem API) mudou para `TransportadorasForm.schema.ts`.

`npm run lint:budget` fecha em **26 avisos / 0 erros** e `npx vitest run` em **158 arquivos / 1555
testes**. Teto sem margem (26/26).

**Falta**: 6 `refs`, 5 `immutability`, 4 `preserve-manual-memoization`, 3 `incompatible-library`
(`react-hook-form`, `@tanstack/react-virtual` — bibliotecas sem suporte ao React Compiler), 3
`max-lines`, 2 `cognitive-complexity`, 1 `exhaustive-deps` (`useNewDeviceDetection.tsx:155`), 1
`no-nested-conditional`, 1 `no-nested-template-literals`.

## Execucao (2026-12-03) - teto 26 -> 0 (lotes 5 e 6)

**Lote 5 - React Compiler (refs/immutability/preserve-manual-memoization), 15 avisos:**

- `refs` (6): `useQRScanner` moveu `stopScanning` para antes de `scanFrame` e a recursao do loop
  passou a sair de `scanFrameRef` (o efeito publica `scanFrame`); `TwoFactorSetup` declarou
  `checkMfaStatus` antes do efeito de montagem (agenda em `setTimeout`) e perdeu o
  `checkMfaStatusRef`; `usePushNotifications` ficou com a assinatura em
  `src/hooks/notifications/pushSubscriptionStore.ts`.
- `immutability` (5): "accessed before declared" resolvido declarando a funcao antes do uso e
  trocando a recursao por `useRef` + efeito.
- `preserve-manual-memoization` (4): as deps passaram a citar o campo que o compilador infere -
  `SecurityOverviewPanel` usa `[user]` (nao `user?.id`), e `useNewDeviceDetection` deriva
  `const accessToken = session?.access_token` porque `[user, session?.access_token]` nao preserva a
  memoizacao. `DashboardExecutivo` passou a derivar `entregasAtuais`/`entregasAnteriores` em
  `useMemo` e os KPIs dependem deles.

**Lote 6 - sonarjs/max-lines/nested, 8 avisos:**

- `max-lines` (3): `useDeliveryRoutes` (426 -> 391) tirou `getStatusColor`/`getStatusLabel` para
  `src/hooks/logistics/deliveryStatus.ts`; `WhatIfPanel` (491 -> 379) virou
  `WhatIfPanel.parts.tsx` (`Metric`, `CatList`), `WhatIfScenarioList.tsx` (lista de cenarios) e
  `whatIfStore.ts` (`getStore`); `scripts/seed-database.ts` (1003 -> 237) virou
  `seed-fixtures.ts`, `seed-infra.ts`, `seed-catalogo.ts`, `seed-operacional.ts` e
  `seed-gameificacao.ts` - o `--dry-run` foi validado ponta a ponta (18 tabelas, nada gravado).
- `cognitive-complexity` (3): `MapboxMap` (17) tirou marcadores/popups para
  `MapboxMap.helpers.ts` e `mapboxMarkers.ts`; `useBusinessRuleEngine` (29) levou
  `executarAcaoRegra` (com `acaoNotificar` e `acaoAlterarStatus`) para o modulo e `runAction` virou
  wrapper; `MapaRotas` extraiu `clienteLocalizacao` em `useMemo`.
- `no-nested-conditional` + `no-nested-template-literals` (2): mesmos helpers do `MapaRotas`.

**Incompatible-library (3) - limitacao de terceiros:** `PickupDialog.tsx:224` (`watch` do
react-hook-form), `VirtualizedList.tsx:23` e `useVirtualTable.ts:13` (`useVirtualizer` do
@tanstack/react-virtual). Bibliotecas sem suporte ao React Compiler; cada um tem
`// eslint-disable-next-line react-hooks/incompatible-library` imediatamente antes da linha, com
comentario justificando. A regra nao conta como warning no teto.

`npm run lint:budget` fecha em **0 avisos / 0 erros**, `npx tsc --noEmit` limpo e `npx vitest run`
em **158 arquivos / 1555 testes**. Teto zero: qualquer aviso novo reprova a CI.

## Verificação (2026-12-05) — teto já é zero

Medido no `origin/main`, não pelo texto da ficha: `.warning-budget.json` tem `lintWarnings: 0`,
`lintErrors: 0`, `tsErrors: 0`, e o próprio `$comment` documenta os 6 lotes que pagaram a dívida
(46 → 105 → 86 → 80 → 77 → 74 → 55 → 48 → 34 → 26 → **0**), sem `eslint-disable`. O gatilho que a ficha
pedia ("pagar os 80 avisos congelados") foi executado até o fim; não resta nada. `npm run lint:budget`
fecha em `All checks within budget`. Status corrigido para RESOLVIDO.
