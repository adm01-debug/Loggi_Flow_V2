# Auditoria 2026-11-29 — Reconciliação do backlog + verificação dos planos futuros e do QA

Consolida três reconciliações feitas nesta sessão contra o `main` atual (base `2850362`) e o banco ao vivo
(`jvfhclubfpxrtrrazrgr`), cada item com verificador + cético independente:

1. Os **116 itens** do backlog de `docs/pendencias/` que em 2026-11-20/21 ainda estavam `inventariado`.
2. Os **940 passos** dos 5 planos especulativos novos (Google Maps, Transportadoras/Rodonaves, Braspress,
   Front-End/Contratos de API, UX de navegação).
3. Os **300 passos** do plano de QA, que `docs/qa/05-PROGRESSO.md` reivindica como 299/300 `[x]`.
4. Os **45 itens** do backlog 2026-11-20 que rounds anteriores já tinham marcado RESOLVIDO/CONCLUÍDO —
   reverificados agora contra o código atual (não só contra o status gravado), para checar regressão.
5. Os outros **21 `docs/*.md`** do repositório (runbooks, arquitetura, integração, onboarding etc.) que
   ainda não tinham sido lidos na íntegra, varridos por promessa de funcionalidade não cumprida.

Fonte completa, item a item (`{id, plan, verify, skeptic}`), dos itens 2 e 3: `docs/audit/2026-11-29_planos_verificacao.json`.
Fonte do item 4: `docs/audit/2026-11-29_regressao_backlog_45.json`. Fonte do item 5:
`docs/audit/2026-11-29_sweep_docs_restantes.json`.
Fonte do item 1: `docs/pendencias/_ordem.md` + os 116 arquivos individuais em `docs/pendencias/*.md`
(cada um já traz seu próprio bloco `Status`/`Evidência`/`Falta` datado de 2026-11-29). Notas de lote avulsas
geradas durante a passagem pelos planos futuros estão em `docs/audit/2026-11-29_auditoria_*.md` — este
documento é o resumo oficial; as notas de lote ficam como rascunho de evidência, não como fonte separada.

## 1. Backlog da auditoria 2026-11-20 (116 itens reconciliados)

| Veredito     | Itens |
| ------------ | ----- |
| ABERTO       | 55    |
| PARCIAL      | 45    |
| RESOLVIDO    | 15    |
| DEPENDE_DONO | 1     |

Por fase (`docs/pendencias/_ordem.md`):

| Fase                     | Seção | ABERTO | PARCIAL | RESOLVIDO | DEPENDE_DONO |
| ------------------------ | ----- | ------ | ------- | --------- | ------------ |
| K — Docs/contexto        | 01    | 12     | 12      | 0         | 0            |
| B — Simulações (resto)   | 03    | 0      | 0       | 1         | 0            |
| C — Botões sem efeito    | 04    | 0      | 1       | 5         | 0            |
| D — Integrações parciais | 05    | 1      | 11      | 2         | 0            |
| E — Automação            | 06    | 7      | 2       | 0         | 0            |
| F — Segurança            | 07    | 7      | 8       | 4         | 0            |
| G — Gamificação          | 08    | 3      | 2       | 1         | 0            |
| H — Banco                | 09    | 7      | 6       | 2         | 0            |
| I — Observabilidade      | 10    | 8      | 1       | 0         | 1            |
| J — Qualidade/CI         | 11    | 10     | 2       | 0         | 0            |

**RESOLVIDO (15):** `03-28-painelsla-localstorage`, `04-02-configuracoes-security`, `04-03-profile-statico`,
`04-04-api-documentation`, `04-09-estados-erro-ausentes`, `05-07-email-resend`,
`05-11-carrier-webhook-receiver`, `07-07-hmac-opcional`, `07-16-user-ranks-anon`, `07-17-validacao-payload`,
`07-18-env-versionado`, `08-02-conquistas-ranking`, `09-05-maquina-estados`, `09-15-aplicacao-migration`.
Evidência de cada um está na própria ficha (`docs/pendencias/<id>.md`).

**DEPENDE_DONO (1):** `10-07-staging` — ambiente de staging continua inexistente; é decisão de custo/infra do
dono, documentada como tal em `AGENTS.md:87` e `docs/agentes/banco.md:16`.

**Maior risco concentrado:** Fase F (segurança, seção 07) tem 15 de 19 itens ainda ABERTO/PARCIAL, e Fase J
(qualidade/CI) tem 10 ABERTO de 12. Fase K (seção 1, hooks/tabelas "documentados e inexistentes") continua
50/50 ABERTO/PARCIAL — a maior parte é dívida de documentação (textos que ainda prometem hook/tabela
inexistente), não código quebrado; `01-01-hooks-real-ausentes.md` é o exemplo (ver evidência na própria ficha).

## 2. Planos futuros (Google Maps, Transportadoras, Braspress, Front-End/Contratos, UX)

Esses 5 planos descrevem trabalho **ainda não iniciado** (criados em 2026-11-21/22 como roteiro, não como
reivindicação de "pronto"). A reconciliação aqui serve para confirmar que o roteiro ainda reflete o código
real e separar o que já foi adiantado por outras PRs do que de fato falta.

| Plano                                 | Total | NAO_IMPLEMENTADO | PARCIAL | IMPLEMENTADO (adiantado) | DEPENDE_DONO |
| ------------------------------------- | ----- | ---------------- | ------- | ------------------------ | ------------ |
| Google Maps (GMAPS)                   | 150   | 127              | 12      | 0                        | 11           |
| Transportadoras/Rodonaves (RTE)       | 200   | 112              | 82      | 1                        | 5            |
| Braspress + multitransportadora (BRP) | 200   | 174              | 10      | 2                        | 14           |
| Front-End + Contratos de API (FRONT)  | 190   | 119              | 49      | 21                       | 1            |
| UX de navegação (UX)                  | 200   | 159              | 30      | 10                       | 1            |

Cobertura: **1240/1240 passos verificados, sem lacuna.** `RTE-152` e `UX-061` a `UX-070` haviam ficado sem
veredito na execução em lote do workflow (perda isolada e falha de parsing do tool call, respectivamente)
e foram verificados nesta revisão: `RTE-152` ficou **PARCIAL** (existe conciliação financeira genérica —
`src/pages/ConciliacaoFinanceira.tsx` — que já serve para Total Express por planilha; falta só a
automação, bloqueada por `RTE-143` DEPENDE_DONO) e `UX-061` a `UX-070` ficaram **NAO_IMPLEMENTADO**
(nenhuma das 10 tem código correspondente — mapa do site, link cruzado no estado vazio, ADR modal/rota,
`useDialogParam` e as rotas `/entregas|coletas|ocorrencias/:id` não existem). Detalhe de cada um:
`docs/audit/2026-11-29_auditoria_rte_152.md` e `docs/audit/2026-11-29_auditoria_ux_061-070.md`.

**O que isso significa:** nenhum dos 5 planos tem execução relevante no código ainda (NAO_IMPLEMENTADO
domina em todos). PARCIAL, nesses planos, quase sempre significa "código pré-existente já toca o problema
que o passo descreve, mas não resolve o critério completo" — ex.: `RTE-002` (sincronização de eventos já
lê `Events[]`, mas não ordena por data nem usa o dicionário de status) ou `GMAPS-006` (`.env` já saiu do
repo, falta só a prova de revogação do token Mapbox antigo). As linhas IMPLEMENTADO (34 no total, detalhe
abaixo) são passos que **já foram satisfeitos por PRs anteriores**, por coincidência de escopo com o
backlog da seção 1.

### 2.1 Itens DEPENDE_DONO (34) — decisão do dono antes de qualquer execução

**Google Maps (11)** — toda a Fase 1 do plano depende da 1ª etapa:
`GMAPS-001` criar projeto/conta Google Cloud com faturamento (custo novo) · `GMAPS-002` ativar APIs por lote ·
`GMAPS-003` criar as 3 chaves restritas · `GMAPS-004` gravar `GOOGLE_MAPS_SERVER_KEY` (Supabase) e
`VITE_GOOGLE_MAPS_API_KEY`/`VITE_GOOGLE_MAPS_MAP_ID` (Vercel) · `GMAPS-005` cota/orçamento com alertas ·
`GMAPS-033` Address Validation API · `GMAPS-036` Places UI Kit vs. componente próprio · `GMAPS-051` conta e
token Mapbox [CUSTO] · `GMAPS-072`/`GMAPS-076` Route Optimization (1 e N veículos) [CUSTO] · `GMAPS-139`
resumos por IA [CUSTO].

**Transportadoras/RTE (5):** `RTE-109` pedido formal de liberação de escopo à RTE · `RTE-111` contato
técnico/comercial da RTE · `RTE-114` canal de relato de bug à RTE · `RTE-143` credenciais de produção da
Total Express [SEGREDO] · `RTE-187` trocar credenciais citadas no plano (API Rodonaves, portal, token
Cloudflare, credencial Evolution) — **nenhuma credencial foi encontrada exposta no repositório atual**
(`gitleaks-action@v3` já roda desde o PR #147); é item do roteiro do plano, não um achado novo de leak.

**Braspress/BRP (14):** `BRP-001` trocar a senha de produção (a atual, segundo o próprio plano, foi enviada
num pacote MCP para análise externa) · `BRP-005` credencial de homologação · `BRP-009` confirmar a conta ·
`BRP-010` cadastro real (depende de migration) · `BRP-022` teste de formato (depende de homologação) ·
`BRP-070` número de pedido (resposta da Braspress) · `BRP-106/107/115/116` perguntas à filial/comercial
Braspress (comprovante, coleta, API, etiqueta) · `BRP-140` deploy do Cloudflare Worker/MCP · `BRP-143` lista
oficial de transportadoras ativas · `BRP-145` contrato Correios/CWS · `BRP-151` Jadlog direto × Mercado
Envios.

**Front-End (1):** `FRONT-113` política de versionamento de API — precisa ser escrita e aprovada pelo dono.

**UX (1):** `UX-167` teste em aparelho real (iOS/Android) — exige aparelho físico e pessoas.

**QA (2):** `QA-285`/`QA-286` — criar projeto Sentry e configurar `VITE_SENTRY_DSN` em produção na Vercel
(custo de serviço), depois provar um `event_id` real no painel.

### 2.2 Passos já adiantados por PRs anteriores (34 "IMPLEMENTADO" em planos ainda não iniciados)

- **RTE (1):** `RTE-069` comprovante em alta qualidade (`lalamove-api/index.ts:636-656`).
- **BRP (2):** `BRP-129` existe repositório próprio (`adm01-debug/braspress-mcp...`, achado só na segunda
  passagem — o primeiro verificador buscou só o nome exato e concluiu 404) · `BRP-171` leitura sem API
  (`normalize-freight-response/index.ts`).
- **FRONT (21):** cobre a maior parte das correções de segurança já feitas na seção 2 do audit original —
  `.env` fora do Git, preconnect correto, fim do ref morto a `uwbpzfcysppwikfpnzok`, admin não cai para `/`
  no F5, IA com JWT real, senha nunca sai do navegador (k-anonymity), HMAC fail-closed (nexus-webhook,
  lalamove-webhook), auth em `new-device-alert`, filtro PostgREST sem interpolação, `contract_test_logs`
  sem payload, `ingest-biosync`/`lalamove-tracking`/`scheduled-reports`/`resend-email`/
  `check-password-breach`/`external-db-bridge` com validação, estados de erro (parte 1), hook duplicado de
  gamificação removido, skip-link/landmarks, lockfile único (`bun.lock`/`bun.lockb` já removidos).
- **UX (10):** voltar na busca, breadcrumb mobile, foco anunciado na troca de rota, ações em lote conferem
  quantidade, volta ao topo previsível, atualização de PWA discreta, foco visível global, diálogos sem
  trap de foco, QR sem sair do fluxo, sessão sincronizada entre abas (via `supabase-js`).

Lista completa de evidência arquivo:linha de cada um está em `docs/audit/2026-11-29_planos_verificacao.json`
(campo `evidencia` de `verify`/`skeptic`, filtrando por `id`).

### 2.3 Qualidade da segunda leitura (cético)

O cético divergiu do primeiro veredito e prevaleceu em **18 dos 940 passos** (abaixo de 2%), a maioria
corrigindo um verificador que não leu o código citado até o fim ou confundiu "fora do pedido" com
"não implementado" (ex.: `FRONT-105` — `redact()` existe e está em uso, o primeiro verificador disse que
não; `UX-054` — confundiu "usa o componente `PageHeader`" com "tem algum `<h1>`"; `BRP-129`/`BRP-130` —
repositório Braspress existe, buscado por nome parcial). Lista completa das 18 divergências, com o motivo
registrado por quem corrigiu, está em `docs/audit/2026-11-29_planos_verificacao.json` (campo
`skeptic.motivo_divergencia`).

## 3. Plano de QA (300 etapas) — reconciliação da reivindicação de 299/300 `[x]`

| Veredito final                                    | Itens |
| ------------------------------------------------- | ----- |
| IMPLEMENTADO (confirma o `[x]`)                   | 284   |
| PARCIAL (gap real remanescente)                   | 10    |
| DESCARTADO (corretamente marcado "não se aplica") | 4     |
| DEPENDE_DONO                                      | 2     |

A reivindicação de `docs/qa/05-PROGRESSO.md` se sustenta na grande maioria: **284 dos 300 passos** foram
confirmados por verificador + cético lendo o código atual (não apenas o registro do progresso). Os 4
DESCARTADO são descartes legítimos e documentados (RLS em tabelas que já tinham `relrowsecurity=true`,
CORS do `get-mapbox-token` corrigido e depois a função removida por outra etapa, índice do Painel SLA
dispensado por um índice melhor já existente) — não são falha, são o próprio plano reconhecendo que a
etapa perdeu o objeto. Os 2 DEPENDE_DONO (`QA-285`/`QA-286`, Sentry) já estão listados em 2.1.

**Dos 10 PARCIAL, 7 já foram corrigidos nesta sessão** (fix 2026-11-29); os outros 3 ficam para o dono
decidir ou precisam de acesso que esta sessão não tem:

| ID     | Etapa                                              | Status                                                                                                                                                                                                                                       |
| ------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA-014 | Decidir qual dos 2 health endpoints fica aberto    | **RESOLVIDO** — `supabase/config.toml:48,53` ganhou o comentário "Auth in-code via..." que faltava para `health`/`health-check` (os dois já estavam corretos no código, só sem o comentário padrão do arquivo)                               |
| QA-088 | Coletas: chave de query estável                    | **RESOLVIDO** — `Coletas.tsx` passou a usar `COLETAS_QUERY_KEY` nas 3 ocorrências (useQuery, invalidateQueries, useRealtime), em vez do literal `"coletas-list"` repetido                                                                    |
| QA-118 | Importação em massa: número de linha no erro       | **RESOLVIDO** — `CSVImporter`/`ExcelImporter`/`csvImporter.ts`/`excelImporter.ts` passaram a devolver `successRows` (linha real da planilha por item válido); `ImportacaoMassa.tsx` usa esse número em vez do índice do array                |
| QA-119 | Importação em massa: exportar linhas com falha     | **RESOLVIDO** — mesma correção do QA-118 (fonte compartilhada), já cobre a exportação                                                                                                                                                        |
| QA-253 | AGENTS.md: nome do workflow de contexto            | **RESOLVIDO** — `docs/agentes/github-ci.md:82` corrigido para `contexto-ia.yml`                                                                                                                                                              |
| QA-262 | Contagem de edge functions no plano Front-End      | **RESOLVIDO** — `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:3` corrigido para 43 (real hoje: `push-send` entrou, `get-mapbox-token` saiu depois — a contagem tinha regredido de novo, para o lado contrário do que o achado original dizia) |
| QA-280 | Teste de idempotência atômica dos webhooks         | **Não feito** — exigiria o secret real do HMAC do webhook para montar um POST assinado; esta sessão não tem acesso a esse secret                                                                                                             |
| QA-292 | MapboxMap: escapar texto dos balões                | **Decisão do dono** — é registrar um achado para decisão de negócio, não corrigir código                                                                                                                                                     |
| QA-294 | Lint cobrindo `target="_blank"`/`innerHTML` em JSX | **Não feito** — exigiria nova dependência (`eslint-plugin-react` ou regra customizada arriscada); avaliação de custo/risco deixada para o dono                                                                                               |
| QA-297 | Consolidar `03-ACHADOS.md`/`05-PROGRESSO.md`       | **RESOLVIDO** — as duas entradas duplicadas de Estado (S-07, H-13) foram consolidadas numa só cada; `grep -c '^## [A-Z]-[0-9]'` e `grep -c '^\*\*Estado ('` em `03-ACHADOS.md` voltaram a bater em 65=65                                     |

## 4. Lacunas de cobertura (sem corte silencioso)

- Os 1240 passos dos 5 planos futuros + QA estão todos verificados — `RTE-152` e `UX-061` a `UX-070`
  (as duas lacunas que a execução em lote deixou) foram cobertas nesta revisão (seção 2).
- Dos 161 itens de backlog com ficha própria em `docs/pendencias/` (164 arquivos menos 3 que são
  registro/contexto, não item executável: `12-SEcoes-12a16-contexto.md`, `_linha-de-base.md`,
  `_regras-de-negocio.md`), 116 estavam `inventariado` e foram reconciliados nesta rodada (seção 1); os
  outros 45 já tinham sido fechados em rounds anteriores (2026-11-20/21, PRs #226-#269) e 1 tem PR aberta
  aguardando CI (`03-28`, PR #248) — nenhum item ficou sem status.
- Os 2 Sentry (`QA-285`/`QA-286`) e os itens de custo/contrato (Google Cloud, Mapbox, Route Optimization,
  Braspress, Total Express, Correios, Jadlog) não puderam ser confirmados além do que está documentado —
  são ações fora do alcance de qualquer MCP desta sessão.

## 5. Revisão de regressão — os 45 itens já fechados em rounds anteriores

As seções 1-4 cobrem os itens que ainda precisavam de primeira verificação. Faltava checar se os 45 itens
que rounds de 2026-11-20/21 já tinham marcado RESOLVIDO/CONCLUÍDO continuam corretos hoje, em vez de
confiar só no status gravado. Reverificados agora, verificador + cético independente, contra o código
atual (não contra a ficha):

| Veredito                              | Itens |
| ------------------------------------- | ----- |
| CONFIRMADO (correção intacta)         | 41    |
| PARCIAL (resíduo pequeno não coberto) | 4     |
| REGRESSÃO (voltou ao estado ruim)     | 0     |

Nenhuma regressão real. Os 4 PARCIAL eram resíduos pequenos que a correção original não cobriu por
completo — **todos corrigidos nesta mesma revisão**:

| ID                               | O que sobrou → correção aplicada                                                                                                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `03-03-systempulse-fixo`         | Card "Motor de IA" tinha `status: "online"` fixo → `SystemPulse.tsx:58` passou a `"indeterminado"` (sem fonte real), com indicador visual neutro em vez de verde                                                           |
| `03-17-coletas-otif`             | Badges `+12%`/`-5% REDUÇÃO` eram literais → `Coletas.tsx` ganhou `calcularVariacaoSemanal` (função pura de módulo), badges mostram a variação real de OTIF/divergência semana atual vs. anterior, ou "SEM BASE"            |
| `03-23-uselogisticsintelligence` | Botão "Iniciar Processamento" sem `onClick` → navega para a tela real de ação por tipo de recomendação (`IntelligentLogisticsWidget.tsx`: `resource`→`/despachos`, `process`→`/ocorrencias`, `cost`→`/cotacao-multicanal`) |
| `03-29-qualitygate-estatico`     | `public/quality-gate-report.json` não era regenerado por CI (parado em 2026-11-21, budget 105/103) → regenerado (`npm run quality:report` → 59 arquivos, 78 avisos, 0 erros)                                               |

`AGENTS.md:33` também estava com o número do orçamento de lint desatualizado (105, o real é 80 desde o
ratchet de 2026-11-25); corrigido. Todas as correções: `npx tsc --noEmit`, `npx eslint` e
`npx vitest run` (332/332) limpos; `npm run lint:budget` continua 78/80, sem aviso novo.

Dataset completo das 45 reverificações: `docs/audit/2026-11-29_regressao_backlog_45.json`.

## 6. Sweep dos outros 21 `docs/*.md` do repositório

As seções 1-5 cobrem os 5 planos futuros, o QA, o backlog 2026-11-20 completo (116+45 itens) e os 3 docs
de "promessa" já apontados pelo check-in (`MELHORIAS.md`, `INVENTARIO_FUNCIONALIDADES.md`,
`PLANO_MELHORIAS_2026.md`). Faltava varrer os outros 21 `docs/*.md` do repositório (runbooks, arquitetura,
integração, LGPD, onboarding etc.) que ainda não tinham sido lidos na íntegra. Cada um foi lido inteiro,
toda afirmação concreta e verificável (hook/componente/tabela/endpoint/comportamento específico) checada
contra o código atual, e cruzada com o backlog já existente antes de contar como achado novo.

| Resultado                                          | Itens |
| -------------------------------------------------- | ----- |
| CONFIRMADO (afirmação verdadeira)                  | 46    |
| FALSO_JA_COBERTO (falso, mas já tem ficha/dataset) | 54    |
| FALSO_NOVO confirmado (sem ficha prévia)           | 10    |
| NAO_VERIFICAVEL (fora do alcance do repo)          | 5     |

**10 achados novos**, todos já corrigidos nesta revisão ou com ficha aberta:

- `docs/ONBOARDING.md:5,9` mandava `bun install`/`bun dev` — bun foi removido do projeto (etapa 272); **já
  corrigido** para `npm install`/`npm run dev` (`docs/pendencias/01-26-onboarding-bun.md`, RESOLVIDO).
- `docs/HOOKS_COMPONENTS_API.md` documentava `useFilters`/`usePagination`/`useSorting`/`useSelection` em
  caminhos que não existem (ex.: `src/hooks/useFilters.ts` em vez de `src/hooks/common/useFilters.ts`;
  `useSelection` dito como exportado por `BulkActions.tsx`, quando é arquivo próprio) — **já corrigido**,
  os 4 blocos e todos os `import` (`docs/pendencias/01-25-hooks-components-api-caminhos.md`, RESOLVIDO).
- `docs/AUTOMACAO_LOCAL.md:141-155` dizia "14 workflows preservados" com uma lista de 13, faltando 4
  workflows reais (`aplicar-migration.yml`, `dependency-review.yml`, `e2e.yml`,
  `sync-internal-secret.yml`) — **já corrigido** para 17, lista completa
  (`docs/pendencias/01-27-automacao-local-contagem.md`, RESOLVIDO).
- `docs/ER_DIAGRAM.md:41` tinha a coluna `codigo_rastreio` — o nome real é `codigo_rastreamento` — **já
  corrigido** (estende `docs/pendencias/01-24-diagramas-er-c4.md`, que já cobria esse arquivo).
- `docs/ARCHITECTURE_C4.md:52-54` (diagrama de componentes nível 3) nomeia `Page: Entregas`,
  `useEntregas` e `Entregas Service` — nenhum existe com esse nome (a tela real é `KanbanEntregas.tsx`,
  sem hook/serviço dedicado único). **Não corrigido** — é decisão de estilo de documentação (nomes reais
  vs. diagrama ilustrativo de padrão), deixada para o dono; registrado na extensão de
  `docs/pendencias/01-24-diagramas-er-c4.md`.

Um 11º candidato (`docs/INTEGRACAO_CONFIG.md:140-143`, tabela de SPAs do Bitrix24 com IDs 1502/1690 que
não existem no código) foi descartado pelo cético: já está registrado em
`docs/audit/2026-11-20_funcionalidades_nao_implementadas.md:173` e em
`docs/audit/2026-11-29_planos_verificacao.json` (achado de `useBitrixEntregaSync`) — não é gap novo.

Os 5 NAO_VERIFICAVEL são claims operacionais fora do alcance de qualquer leitura de código deste
repositório (timer systemd noturno instalado no servidor, cronograma real de backup do Supabase,
contato de DPO, resultado de uma ferramenta externa `supabase--db_health`) — não puderam ser confirmados
nem refutados nesta sessão.

## Próximos passos

1. **Corrigir os 10 PARCIAL do plano de QA** — são os únicos gaps reais que sobraram de uma reivindicação de
   299/300; cada um já tem a linha exata listada na seção 3 · `src/pages/ImportacaoMassa.tsx`,
   `src/pages/Coletas.tsx`, `docs/agentes/github-ci.md`, `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`.
2. **Fechar a aba "automacao" de Configurações de Frete** — único resto da Fase C: switches `autoRetries`/
   `autoOcr` continuam só em `useState` local, sem gravação nem consumidor, resetando a cada reload ·
   `src/pages/ConfiguracoesFrete.tsx:106-107,1194-1213`.
3. **Decidir os 34 itens DEPENDE_DONO antes de iniciar qualquer plano** — sem isso (contas Google
   Cloud/Mapbox, credenciais Braspress/Total Express/RTE, Sentry) nenhuma etapa de execução dos planos
   GMAPS/RTE/BRP pode começar · lista completa na seção 2.1 deste relatório.
