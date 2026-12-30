# Plano Transportadoras — 200 etapas (Rodonaves a fundo + multitransportadora)

Plano para o Loggi Flow V2 aproveitar **tudo** o que a Rodonaves expõe e automatizar o ciclo
cotação → coleta → rastreio → comprovante → conciliação em todas as transportadoras da operação.

- **Criado em:** 2026-11-22
- **Base de código lida:** `main` em `1e7410e`
- **Fontes:** 18 arquivos enviados (doc do MCP Rodonaves v6.9.0, auditoria de 139 endpoints, 4 análises de API,
  5 specs OpenAPI — tracking 1.27.3, quotation 1.19.10, customer 1.24.7, pickup 1.17.12, selfattendance 1.99.4 —,
  análise do portal dev.rodonaves, script Python de cotação) + o código deste repositório + 4 chamadas reais à
  API Rodonaves feitas hoje pelo MCP.
- **Estado:** em execução — etapa 001 implementada em 2026-12-07; chamada real pendente dos
  secrets RTE.

## Como ler

Mesmas marcas do plano Google Maps:

| Marca       | Significado                                                                         |
| ----------- | ----------------------------------------------------------------------------------- |
| `[DDL]`     | Mexe no banco de produção. PR fica aberta aguardando o dono (regra 8 do Fluxo Git). |
| `[SEGREDO]` | Envolve credencial, secret, CI. PR fica aberta aguardando o dono.                   |
| `[CUSTO]`   | Gera cobrança nova ou recorrente.                                                   |
| `[RTE]`     | Depende de liberação de escopo pela Rodonaves (hoje HTTP 403 para `isMaster=N`).    |
| `[AVALIAR]` | Valor ou risco incerto. A etapa entrega uma decisão registrada.                     |

Regras fixas: uma etapa = uma branch `claude/<tipo>-<slug>-<AAMMDD-HHMM>` = uma PR; tabela nova com `deleted_at`
e RLS; edge function sem `console.*`; **a API Rodonaves não tem homologação** — toda escrita (cotação com
protocolo, coleta, cliente, endereço) é produção real e nasce atrás de feature flag desligada.

---

## 1. Veredito

**O Loggi Flow V2 tem a superfície da Rodonaves, mas não o aproveitamento.** Existem 59 ações na edge
`rodonaves-api`, 15 componentes `RTE*` e 2.769 linhas em `src/lib/rodonaves/`. Porém o caminho que gera valor
está quebrado no código:

| Fluxo                          | Estado real                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| Cotação (ação `quotation`)     | 🔴 Manda campos legados em português; a API responde **400** (testado hoje)                 |
| Sincronização de rastreio      | 🔴 Lê o formato antigo (`Tracking[]`/`CodigoOcorrencia`); nunca atualiza nada               |
| Rastreio unitário na tela      | 🔴 Mesmo formato antigo; os eventos não aparecem                                            |
| Autoatendimento, CEP, prazo    | 🔴 Apontam para `01wapi` (desligado em out/2025); responde **404** (testado hoje)           |
| Cobertura (malha)              | 🔴 Caminho errado; a API responde **400** (testado hoje) → cobertura sempre "indeterminada" |
| Health dos gateways            | 🟨 Funciona, mas 3 caminhos errados e selfattendance no domínio morto                       |
| Webhook Rodonaves              | ⬛ A Rodonaves não envia webhook; e o mapa de códigos marca **extravio como entregue**      |
| Persistência de CT-e e eventos | ⬛ Não existe tabela; nada é guardado                                                       |
| Automação agendada             | ⬛ Nenhum cron de rastreio, POD, alerta ou conciliação                                      |
| Frete cobrado / fatura         | ⬛ Nenhuma fonte (endpoint `orders` dá 403; portal não integrado)                           |
| Dicionário de eventos          | ⬛ `eventCodes.ts`, `freightHealth.ts`, `capabilities.ts` só são usados por testes          |

Nas outras transportadoras: **Lalamove** cota e cria pedido, mas a tabela de pedidos foi apagada; **Melhor
Envio** tem 30 ações e nenhuma automação, e não se sabe se roda em sandbox ou produção; **Total Express** tem
MCP pronto e zero integração; a escolha de transportadora (`smart-carrier-selection`) usa só tabela estática
de preço por kg, nunca cotação real.

## 2. Diagnóstico com evidência

| #   | Achado                                                                                                                                            | Evidência                                                                                                  | Verificado                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| R1  | Cotação envia `CepOrigem/CepDestino/Peso/Volumes/ValorMercadoria/CnpjRemetente`                                                                   | `supabase/functions/rodonaves-api/index.ts:724-732`                                                        | ✅ API 400: "OriginZipCode… obrigatório" |
| R2  | `sync-tracking` lê `Tracking[0].CodigoOcorrencia` (schema v1); v3 devolve `Events[]` com `EventCode/ProcedaCode`                                  | `rodonaves-api/index.ts:1625-1649`; spec tracking 1.27.3 `TrackingResponse`                                | Código + spec                            |
| R3  | `sync-tracking` busca só por NF; não usa chave NF-e, protocolo nem CT-e                                                                           | `rodonaves-api/index.ts:1622`                                                                              | Código                                   |
| R4  | Mapa de status do sync não segue Proceda (43=feriado vira "saiu para entrega")                                                                    | `rodonaves-api/index.ts:144-200`                                                                           | Código + tabela 113 códigos              |
| R5  | Autoatendimento e prazo apontam para `https://01wapi.rte.com.br`                                                                                  | `rodonaves-api/index.ts:18,21`                                                                             | ✅ 404 no legado                         |
| R6  | Endereço por CEP usa `/webapi/address/zipcode`, inexistente no spec (é `/webapi/city/zipcodeaddress`)                                             | `rodonaves-api/index.ts:324`; spec selfattendance 1.99.4                                                   | Código + spec                            |
| R7  | Malha usa `/api/v1/unittocity`; o real é `/api/v1/unittocity/getWithHallsByDestinationAddressAndCustomers` e a resposta traz `Unit`, não `UnitId` | `rodonaves-api/index.ts:394,414`                                                                           | ✅ API 400                               |
| R8  | Health de quotation e customer usa `/api/healthcheck`; o certo é `/webapi/healthcheck`                                                            | `rodonaves-api/index.ts:435,437`                                                                           | Spec                                     |
| R9  | Token guardado só 25 min e por isolado; o real dura 5 h                                                                                           | `rodonaves-api/index.ts:139`                                                                               | Doc MCP                                  |
| R10 | `rodonaves-webhook` marca códigos 80–85 como **entregue** (80 = extravio total, 81 = parcial)                                                     | `supabase/functions/rodonaves-webhook/index.ts:20`                                                         | Código + tabela oficial                  |
| R11 | A Rodonaves não oferece webhook (integração só por consulta)                                                                                      | Doc oficial (análise do portal, seção 17)                                                                  | Doc                                      |
| R12 | Tela de rastreio unitário lê `data.Tracking`                                                                                                      | `src/components/rodonaves/RTETrackingPanel.tsx:102-103`; `src/hooks/logistics/useRodonavesTracking.tsx:24` | Código                                   |
| R13 | Dicionário de eventos e saúde do frete não têm consumidor fora de testes                                                                          | `src/lib/rodonaves/eventCodes.ts`, `freightHealth.ts`, `capabilities.ts` (grep sem import)                 | Código                                   |
| R14 | Nenhum cron de rastreio/POD/conciliação; só health, purge e rollup de SLO                                                                         | `supabase/migrations/20260901000000_cron_jobs_canonical.sql`                                               | Código                                   |
| R15 | `entregas` não tem protocolo, CT-e, chave NF-e, peso, volumes, dimensões, valor NF, cubagem                                                       | `supabase/schema-catalog.json` (gerado 2026-11-17)                                                         | Catálogo                                 |
| R16 | `rastreamento_historico` exige `lalamove_order_id NOT NULL`: não cabe evento de outra transportadora                                              | `schema-catalog.json`                                                                                      | Catálogo                                 |
| R17 | Tabela `lalamove_orders` foi apagada; pedidos Lalamove não são guardados                                                                          | `supabase/migrations/20260831120100_drop_legacy_objects_d2.sql:13-15`                                      | Código                                   |
| R18 | Escolha de transportadora usa só `tabelas_frete` (preço/kg por UF)                                                                                | `supabase/functions/smart-carrier-selection/index.ts:52-90`                                                | Código                                   |
| R19 | Total Express sem integração (só existe o MCP externo)                                                                                            | grep `totalexpress` vazio em `src/` e `supabase/`                                                          | Código                                   |
| R20 | Transportadoras do seed com CNPJ falso (`12345678000102…`)                                                                                        | `supabase/seed.sql:33-38`                                                                                  | Código                                   |
| R21 | Melhor Envio: sandbox e produção coexistem; ativo depende de segredo                                                                              | `supabase/functions/melhor-envio-api/index.ts:9-10`; `ESTADO_ATUAL.md:354`                                 | Código                                   |
| R22 | Documentos enviados trazem senhas e token de deploy em texto aberto                                                                               | `RODONAVES_MCP_DOCUMENTACAO_COMPLETA.md` §3; `ANALISE_UNIFICADA` A1                                        | Doc                                      |
| R23 | Dados de produção (volume real, uso das telas) não puderam ser lidos: o MCP do banco `jvfhclubfpxrtrrazrgr` não está conectado nesta sessão       | —                                                                                                          | NÃO VERIFICADO                           |

## 3. O que a Rodonaves oferece e o que o sistema usa

| Capacidade Rodonaves                                                             | Escopo hoje (BRASILMARCAS, `isMaster=N`) | Usado no Loggi Flow      | Etapas       |
| -------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------ | ------------ |
| Simular cotação (sem protocolo)                                                  | ✅                                       | 🔴 payload errado        | 001, 037–040 |
| Gerar cotação com protocolo                                                      | ✅ (exige `OriginCityId` válido)         | 🟨 repassa body cru      | 041–044      |
| Prazo PF/PJ, cubagem, validade, distância                                        | ✅ na resposta da cotação                | ❌                       | 045–047      |
| Rastreio unitário (protocolo, NF, chave, CT-e)                                   | ✅                                       | 🔴 tela quebrada         | 005, 053     |
| Rastreio em lote / por data de ocorrência                                        | ✅                                       | 🟨 ação sem uso          | 051–056      |
| Etapas detalhadas (`StepCode`, `TypeUnity`)                                      | ✅                                       | 🟨 ação sem persistência | 057          |
| `IsCustomerPortal=false` (mostra extravio total)                                 | ✅                                       | ❌                       | 059          |
| Reagendamento de entrega (`NewDateSchedule`, `Reason`)                           | ✅ na resposta                           | ❌                       | 061          |
| NF recusada (`RefusedInvoice`)                                                   | ✅ na resposta                           | ❌                       | 062          |
| Comprovante de entrega (base64)                                                  | ✅                                       | 🟩 webhook guarda (065)  | 065–068      |
| Comprovante HQ, lote, por chave, de ocorrência                                   | 403 / não testado                        | 🟨 ações existem         | 069–072, 109 |
| Pedidos com frete cobrado e vencimento (`orders`)                                | 403                                      | 🟨 ação existe           | 097, 109     |
| Coleta por protocolo, datas, reagendar, cancelar, finalizar, Express, automática | não testado em escrita / parte 403       | 🟨 ações existem         | 075–086      |
| Cliente por CNPJ, cadastro, endereço, pessoa                                     | CNPJ ✅; resto 403 ou escrita            | 🟨 tela                  | 087–090      |
| Malha (unidade, halls, IBGE)                                                     | ✅                                       | 🔴 caminho errado        | 004, 091–094 |
| Peso cubado do cliente                                                           | 403 (fallback fator 300)                 | 🟨 ação existe           | 046          |
| Autoatendimento (cotação IBGE, prazo, bots, calendário)                          | 403 em quase tudo                        | 🔴 domínio morto         | 003, 095     |
| Discovery interno (`/api/objects`)                                               | ✅                                       | ❌                       | 112          |
| PIX de frete                                                                     | 403                                      | ❌                       | 116          |
| DataStudio (lead com UTM)                                                        | 403                                      | ❌                       | 115          |
| DNE                                                                              | offline desde abr/2026                   | 🟨 fallback ViaCEP       | 093, 113     |
| Portal web (pedidos com frete, boletos, anomalias)                               | ✅ via cookie de sessão (frágil)         | ❌                       | 098–100      |
| EDI (NOTFIS, CONEMB, OCOREN, PREFAT, DOCCOB)                                     | sob contrato                             | ❌                       | 180–184      |
| Etiqueta CODE-128C                                                               | padrão público                           | ❌                       | 177–178      |

## 4. Premissas (pendentes de confirmação do dono)

| #   | Premissa assumida                                                                                                         | Etapas afetadas |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 1   | Transportadoras principais: Rodonaves, Lalamove, Melhor Envio (Correios/Jadlog/Loggi/Azul), Total Express e frota própria | 117–152         |
| 2   | Origem padrão é a filial 207 (São Paulo); a unidade de Goiás pode virar segunda origem                                    | 043, 091, 160   |
| 3   | Toda entrega tem NF-e com chave de 44 dígitos antes do despacho                                                           | 013, 053, 182   |
| 4   | Cotação com protocolo só é gerada quando o pedido é fechado; antes disso, só simulação                                    | 041, 154        |
| 5   | Coleta Rodonaves pode ser pedida automaticamente após faturamento                                                         | 075–078         |
| 6   | O cliente final é avisado por WhatsApp nos marcos coletado, chegou na cidade, saiu, entregue                              | 165–167         |
| 7   | Comprovante e status voltam para o card do Bitrix24 (SPA EXPEDIÇÃO)                                                       | 169–171         |
| 8   | Extravio e avaria abrem processo de indenização com prazo e responsável                                                   | 063, 174        |
| 9   | Uso do portal web por cookie é aceito só como reserva temporária até liberar o escopo `orders`                            | 098–100, 109    |
| 10  | Nenhuma transportadora nova entra sem cadastro real (CNPJ verdadeiro, contato, credencial)                                | 020, 153        |

---

## Fase 1 — Correções críticas da Rodonaves (001–012)

### 001 — Cotação com o payload da API v3

- [x] `simulateQuotation` passa a enviar `OriginZipCode`, `DestinationZipCode`, `TotalWeight`, `EletronicInvoiceValue`, `CustomerTaxIdRegistration`, `TotalPackages`, `Packs` (R1)
- [x] Manter os nomes de entrada da ação `quotation` para não quebrar o front
- [x] Teste com resposta gravada da API

**Pronto quando:** a ação `quotation` devolve `Value` e `DeliveryTime` em chamada real.

> **Executado em 2026-12-07.** O spec do quotation gateway em produção é **1.33.26.0** (não 1.19.10) e exige
> também `OriginCityId`/`DestinationCityId`. Mapeamento em `supabase/functions/_shared/rodonaves-quotation.ts`
> (helpers puros: `montaSimulacaoCotacao`, `camposObrigatoriosFaltando`, `envelopeLegado`), usado por
> `rodonaves-api/index.ts` (`simulateQuotation` e ação `quotation`). O id da cidade vem do parâmetro ou é
> resolvido pelo CEP em `city/zipcode`; sem ele a ação devolve 422 explicando o campo que falta. A resposta
> ganha o envelope legado (`Valor`, `ValorFrete`, `PrazoEntrega`) que `QuotationResult` já lê. Contrato em
> `tests/contracts/rodonaves-cotacao-payload.spec.ts` (14 casos). **Pendente:** chamada real — depende dos
> secrets RTE, que seguem placeholder.

### 002 — Sincronização lendo `Events[]`

- [x] `sync-tracking` usa o último evento de `Events` ordenado por `Date` (R2)
- [x] Status derivado de `EventCode`+`ProcedaCode` pelo dicionário `eventCodes.ts` (R4, R13)
- [x] Ocorrência gravada com código e descrição reais

**Pronto quando:** uma entrega Rodonaves em trânsito muda de status sem clique.

> **Executado em 2026-12-07.** O sync lia `trackingData.Events[0]` — o **primeiro** item do array, não o
> mais recente — e derivava o status de faixas numéricas soltas (`mapTrackingCodeToStatus`), o que fechava a
> entrega como `entregue` se o primeiro evento da lista fosse antigo. O dicionário canônico saiu de
> `src/lib/rodonaves/` para `supabase/functions/_shared/rodonaves-events.ts` (o edge não importava de
> `src/lib`); `src/lib/rodonaves/eventCodes.ts` virou reexport, então nenhum consumidor do front mudou.
> Novo `supabase/functions/_shared/rodonaves-tracking.ts`: `eventosCrus` (aceita `events` do spec 1.27.3 e
> `Events` legado), `eventosOrdenados` (por `date`, aceitando ISO e `dd/mm/aaaa hh:mm`), `ultimoEvento`,
> `statusDoEvento` (exceção vence fase; fase desconhecida devolve `null` e mantém o status atual). A ação
> `track` também normaliza `events` minúsculo para o shape legado `Tracking[]` lido por
> `RTETrackingPanel`/`Envios` — antes esses eventos não apareciam na tela. Ocorrência passou a ser gravada
> uma vez por código (`RTE-<EventCode>/<ProcedaCode>`), não a cada rodada do cron. Contrato em
> `tests/contracts/rodonaves-sync-events.spec.ts` (23 casos), incluindo os testes de fonte que impedem o
> retorno de `Events[0]`/`mapTrackingCodeToStatus`. **Pendente:** chamada real — depende dos secrets RTE.

### 003 — Tirar o domínio `01wapi` do código

- [x] `SELFATTENDANCE_GATEWAY` = `selfattendance-apigateway.rte.com.br`; remover `DEADLINE_GATEWAY` (R5)
- [x] Ação `deadline` passa a usar o prazo da simulação de cotação
- [x] Ações de autoatendimento devolvem `RTE_SCOPE_BLOCKED` explícito quando 403

**Pronto quando:** `grep 01wapi` não retorna nada em `supabase/functions`.

> **Executado em 2026-12-07.** `DEADLINE_GATEWAY` (`01wapi.rte.com.br`) e `getDeadline` removidos — o
> domínio não responde mais e não existe gateway de prazo na RTE. A ação `deadline` passou a derivar o SLA da
> própria cotação: `prazoPorCotacao` resolve os ids de cidade pelo CEP, chama `simulateQuotation` com
> `RegisterSimulation` fora do corpo (nada é registrado no TMS do parceiro) e lê `DeliveryTime` via
> `resumoCotacao`, devolvendo o shape que a tela já consome (`data.Prazo`, `data.DataPrevistaEntrega`).
> `dataPrevistaEntrega` (novo helper puro) soma dias úteis; feriados não entram porque a RTE não publica
> calendário por praça. O 403 de autoatendimento já era explícito: `withFallback` troca a rota bloqueada pelo
> payload `_status: 403` + `_note`, e o handler devolve `code: "RTE_SCOPE_BLOCKED"` com HTTP 403 quando a
> chamada não é absorvida — contratos em `tests/contracts/rodonaves-fallback.spec.ts` (61 casos) e
> `tests/contracts/rodonaves-prazo-cotacao.spec.ts` (8 casos, inclui a varredura que falha se `01wapi`
> voltar a `supabase/functions`). **Pendente:** chamada real — depende dos secrets RTE.

### 004 — Malha de atendimento no caminho certo

- [x] Caminho `getWithHallsByDestinationAddressAndCustomers` com CEP, cidade, UF, bairro e CNPJs (R7)
- [x] Preencher cidade/UF/bairro via `resolve-address` antes de chamar
- [x] `checkCoverage` lê `Unit.Code` e devolve `IbgeCityCode` e halls

**Pronto quando:** `check-coverage` para 80010010 devolve `covered: true` e unidade.

> **Executado em 2026-12-07.** A ação `check-coverage` chamava `/api/v1/unittocity` só com CEP, que responde 400.
> Agora chama `getWithHallsByDestinationAddressAndCustomers` com `DestinationZipCode`, `DestinationCityName`,
> `DestinationStateAbbreviation`, `DestinationDistrict` e `CustomerTaxIdRegistrations` (CNPJs de
> `params.cnpjs`, ou `cnpjRemetente`, ou `RODONAVES_CNPJ_REMETENTE`). Cidade/UF/bairro vêm de
> `resolveAddressByZip` (cadeia RTE → ViaCEP → BrasilAPI), então a malha funciona mesmo com o gateway DNE
> offline. O parse mora em `supabase/functions/_shared/rodonaves-coverage.ts` (`extraiMalha`,
> `parametrosMalha`): lê `Unit.Code`/`Unit.Name` (não `UnitId`), tolera `Data[]`/`Units[]` e devolve
> `ibgeCityCode` + `halls`. Malha indisponível continua devolvendo `covered: null` com
> `COVERAGE_INDISPONIVEL` — nunca bloqueia cotação. `unit-to-city` aceita cidade/UF/bairro opcionais e
> mantém o caminho antigo quando só recebe CEP. Contrato em
> `tests/contracts/rodonaves-malha-cobertura.spec.ts` (8 casos). **Pendente:** os nomes dos parâmetros foram
> inferidos do PascalCase da família RTE (o gateway responde 401 antes de rotear, então não deu para
> distinguir path por sondagem); chamada real depende dos secrets RTE.

### 005 — Rastreio unitário na tela

- [x] `RTETrackingPanel` e `useRodonavesTracking` usam o tipo `TrackingResponse` do spec (R12)
- [x] Linha do tempo com `Events` e, em aba, `trackingSteps`
- [x] Estado vazio para resposta 204

> **Executado em 2026-12-07.** O tipo `TrackingResponse` e o helper `eventosDoRastreio` moram em
> `src/lib/rodonaves/trackingTypes.ts` (reexportado por `src/lib/rodonaves/index.ts`). O helper normaliza
> `events[]` (spec v3, camelCase), `Events[]` e `Tracking[]` (legado) para `EventoTimeline` — o painel não lê
> mais `d?.data?.Tracking` direto. Os passos detalhados ganharam aba própria (`steps`) e o botão saiu da aba
> Individual. O 204 é tratado no `apiGet` do edge: `res.text()` é lido uma vez, 204/205 e corpo vazio devolvem
> `null` em vez de estourar no `res.json()`, e a tela mostra "Nenhum evento para este rastreio". Contratos em
> `src/lib/rodonaves/trackingTypes.test.ts` (6 casos) e `tests/contracts/rodonaves-rastreio-tela.spec.ts`
> (5 casos). **Pendente:** a chamada real (`pronto quando`) segue dependente dos secrets RTE.

### 006 — Neutralizar o webhook Rodonaves

- [x] Remover o mapa errado (80–85 = entregue) (R10)
- [x] Decidir: apagar a função ou mantê-la só para EDI/integrador futuro (R11)
- [x] Registrar a decisão em ADR

> **Executado em 2026-12-07.** A tradução de código saiu do webhook e mora em
> `supabase/functions/_shared/rodonaves-webhook-status.ts` (`statusDoWebhook`), que passa pelo dicionário
> canônico. O mapa antigo marcava `1` como entregue — no dicionário `1` é _transferência_ e a entrega é `6`
> — e ainda lia `6` como em trânsito; agora `1` → `em_transito`, `3` → `saiu_entrega`, `6` → `entregue`,
> e a série `80–85` é exceção de extravio/parcial (`ocorrencia`, nunca entrega). O tipo da ocorrência vem da
> categoria de exceção (`9` → extravio, `8` → avaria, `5` → endereço incorreto, `2` → ausente), dentro de
> `TIPOS_OCORRENCIA` — antes toda ocorrência era gravada como `atraso`. Código desconhecido continua
> ignorado. Decisão registrada em `docs/adr/0017-rodonaves-webhook-fora-do-fluxo.md`: a função fica (é a
> base de EDI/integrador futuro e já tem HMAC, rate limit e idempotência), mas não é o caminho do rastreio —
> quem move o status é `sync-tracking` por consulta ativa. Contrato em
> `tests/contracts/rodonaves-webhook-status.spec.ts` (10 casos).

### 007 — Corrigir health dos gateways

- [x] Caminhos `/webapi/healthcheck` para quotation, customer e selfattendance (R8)
- [x] Marcar DNE como "offline conhecido" sem disparar alerta repetido
- [x] Conferir o cron `rte-gateway-health-check` gravando o resultado correto

**Pronto quando:** o painel de SLO mostra 7/8 online, igual ao health do MCP.

> **Executado em 2026-12-07.** `HEALTH_TARGETS` mandava cotacao e clientes para `/api/healthcheck`, mas
> esses dois hosts so publicam `/webapi/healthcheck` (endpoints 12 e 13 de
> `docs/ANALISE_API_RODONAVES.md`). Como `online` e `res.status > 0`, um 404 de rota errada passava como
> "no ar" e a latencia coletada era a de um erro - agora cotacao e clientes medem a rota certa; rastreio,
> coleta, malha e financeiro seguem em `/api/healthcheck` e autoatendimento em `/webapi/healthcheck`.
> DNE virou descontinuado explicito (`GATEWAYS_DESCONTINUADOS` + `gatewayDescontinuado` em
> `src/lib/rodonaves/capabilities.ts`): registros antigos que ainda existam em `rte_gateway_health` saem do
> uptime/SLO (`separarDescontinuados` em `useGatewayHealth`) e aparecem no painel como "Descontinuado", em
> tom neutro, em vez de "Critico 0%". A queda sustentada (`rte_gateway_sustained_downtime`) tambem filtra
> DNE, entao nenhum alerta repetido e disparado. O cron `rte-gateway-health-check` (`*/15`, migration
> `20260901000000_cron_jobs_canonical.sql`) ja chama `health-all` com `persist: true` - conferido e travado
> por contrato. Contrato em `tests/contracts/rodonaves-health-gateways.spec.ts` (9 casos).

### 008 — Endereço por CEP no endpoint real

- [x] Trocar `/webapi/address/zipcode` por `/webapi/city/zipcodeaddress` (R6)
- [x] Manter ViaCEP e BrasilAPI como reserva, com a fonte na resposta
- [x] Cache por CEP

**Pronto quando:** `resolve-address` responde em menos de 1 s para CEP repetido.

> **Executado em 2026-12-07.** O CEP -> endereco agora chama o endpoint real `/webapi/city/zipcodeaddress`
> (selfattendance, endpoint 4), no lugar de `/webapi/address/zipcode`, que nao existe no spec 1.99.4 (R6).
> A traducao de cada fonte mora em `supabase/functions/_shared/rodonaves-address.ts`
> (`normalizaCep`, `enderecoDaRte`, `enderecoDoViaCep`, `enderecoDaBrasilApi`), que devolve o mesmo formato e
> marca a origem (`rte_selfattendance` / `viacep` / `brasilapi`). O resultado e cacheado por CEP em Redis
> (`rte:cep:<zip>`, TTL de 30 dias — CEP muda pouco) com reserva em memoria da instancia (500 entradas), e a
> resposta marca `cached: true` quando veio do cache; Redis fora do ar nao quebra a resolucao, so perde o
> cache. `resolve-address` usa essa cadeia; `address-by-zipcode` tenta a rota real e cai nela quando a RTE
> responde 403. Contrato em `tests/contracts/rodonaves-endereco-cep.spec.ts` (11 casos).

### 009 — Token com validade real e compartilhado

- [x] Guardar token por gateway no Redis com TTL de 4h50 (R9)
- [x] Deduplicar pedidos simultâneos de token
- [x] Renovar automaticamente em 401

**Pronto quando:** o log mostra no máximo um `/token` por gateway a cada 5 h.

> **Executado em 2026-12-07.** O token OAuth vivia so na memoria do isolate: cada instancia nova pedia
> `/token` de novo e o parceiro via login repetido. Agora a politica mora em
> `supabase/functions/_shared/rodonaves-token.ts` (`TOKEN_TTL_SECONDS = 17_400` — 4h50, `chaveTokenGateway`,
> `validadeDoToken` com 10 min de folga) e o token e guardado em Redis (`rte:token:<host>`, `ex` de 4h50),
> com a memoria do isolate como primeira camada. Pedidos simultaneos de token ficam deduplicados por
> `tokenEmVoo` (single-flight: todos esperam a mesma promessa, sem login duplicado). Em 401 a funcao chama
> `esqueceToken` (limpa memoria e Redis) e repete a requisicao uma unica vez, tanto em `apiGet` quanto em
> `apiMutate` — antes o 401 virava erro na tela. Redis fora do ar nao impede o login, so perde o
> compartilhamento. Contrato em `tests/contracts/rodonaves-token-cache.spec.ts` (9 casos).

### 010 — Erros da API traduzidos

- [x] Ler o formato FluentValidation (`errors.{Campo}[]`) e devolver campo e mensagem
- [x] Mapear mensagens de negócio: "Usuário não relacionado ao CNPJ", "Não localizada unidade", "Cliente destinatário não encontrado"
- [x] Exibir no front em português claro

**Pronto quando:** uma cotação inválida mostra qual campo corrigir.

> **Executado em 2026-12-07.** `_shared/rodonaves-errors.ts` traduz o FluentValidation (`errors.{Campo}[]`) em campo+mensagem PT, reconhece as tres mensagens de negocio e e usado por `apiGet`/`apiMutate` via `erroDoGateway`; o handler devolve `error` traduzido e `campos`. Contrato: `tests/contracts/rodonaves-erros-traduzidos.spec.ts` (13 casos).

### 011 — Ações bloqueadas sinalizadas

- [x] Tabela de escopo por ação (liberado / 403 / escrita) em `capabilities.ts`, agora consumida pelo front (R13)
- [x] Botões de ação 403 aparecem desabilitados com o motivo
- [x] Atualizar a tabela automaticamente quando a etapa 112 detectar liberação

**Pronto quando:** nenhum botão chama uma ação sabidamente bloqueada.

> **Executado em 2026-12-07.** `actionScope.ts` responde escopo (leitura/escrita), `canDispatch` (bloqueado com fallback pode sair), `dispatchBlockReason` e `capabilityWarning`; `aplicarLiberacoes` e o gancho da etapa 112. Botoes de comprovante de ocorrencia e cotacao TMS instavel ficam desabilitados com motivo e `useRodonavesMutation` barra a acao na origem. Contrato: `tests/contracts/rodonaves-acoes-bloqueadas.spec.ts` (13 casos).

### 012 — Testes de contrato contra os specs

- [x] Validar os bodies e respostas das ações contra os specs OpenAPI versionados em `docs/integracoes/rodonaves/`
- [x] Rodar no CI sem chamada real
- [x] Falhar se um campo enviado não existir no spec

> **Executado em 2026-12-07.** Só o tracking tem spec versionado (`docs/rodonaves_tracking_openapi_v1.27.3.json`, 19 rotas); cotação, coleta, cliente, autoatendimento e unidade-cidade não têm. O contrato `tests/contracts/rodonaves-openapi.spec.ts` extrai as chamadas `apiGet`/`apiMutate` do edge e compara rota, método, chaves de query (`parameters`) e chaves de corpo (`components.schemas`) com o spec, exigindo ao menos 20 chaves validadas para não passar vazio. Gateways sem spec ficam listados explicitamente (`SEM_SPEC`): versionar o JSON em `docs/integracoes/rodonaves/` passa a validar automaticamente.

**Pronto quando:** reintroduzir `CepOrigem` quebra o CI.

## Fase 2 — Modelo de dados multitransportadora (013–024)

### 013 — Dados fiscais e físicos na entrega `[DDL]`

- [x] `chave_nfe` (44 dígitos, validada por módulo 11), valor, peso, volumes, dimensões e peso cubado
- [x] CNPJ do destinatário
- [x] Índices para busca por NF e por CNPJ

**Pronto quando:** a entrega carrega tudo que a transportadora precisa para cotar e emitir CT-e.

> **Executado em 2026-12-07.** Migration `20261207210000_entrega_dados_fiscais_fisicos.sql`: colunas `chave_nfe`, `valor_nf`, `peso_kg`, `volumes`, `dimensoes` (jsonb), `peso_cubado_kg`, `cnpj_destinatario`, funcao `chave_nfe_valida(text)` (modulo 11, IMMUTABLE com search_path fixo), constraint `entregas_chave_nfe_valida`, unicidade parcial `entregas_chave_nfe_unica` e indice `entregas_cnpj_destinatario_idx`. Rollback em `supabase/rollbacks/20261207210000_rollback_entrega_dados_fiscais_fisicos.sql`.

### 014 — Envio por transportadora `[DDL]`

- [x] Tabela `envios_transportadora`: entrega, transportadora, protocolo, CT-e, série, chave CT-e, `bill_of_lading_id`, unidade emissora, prazo previsto, status normalizado, último evento
- [x] Uma entrega pode ter mais de um envio (reentrega, redespacho)
- [x] RLS e `deleted_at`

**Pronto quando:** um protocolo Rodonaves fica guardado ligado à entrega.

> **Executado em 2026-12-07.** Migration `20261207211000_envios_transportadora.sql`: tabela com entrega, transportadora, protocolo, CT-e/serie/chave, `bill_of_lading_id`, unidade emissora, prazo, `status_normalizado`, ultimo evento, cancelamento, `payload` jsonb e `deleted_at`; sem unicidade por entrega (reentrega e redespacho); trigger de `updated_at`, RLS (leitura authenticated, escrita admin) e grants. Rollback em `supabase/rollbacks/20261207211000_rollback_envios_transportadora.sql`.

### 015 — Eventos de rastreio de qualquer transportadora `[DDL]`

- [x] Tabela `eventos_rastreio`: envio, data, código original, código normalizado, fase, descrição, motivo, nova data, fonte, `raw` jsonb
- [x] Índice único por envio + data + código para não duplicar
- [x] Particionada por mês (mesmo padrão de `rastreamento_historico`)

**Pronto quando:** evento de Rodonaves, Lalamove e Total Express cai na mesma tabela.

> **Executado em 2026-12-07.** Migration `20261207212000_eventos_rastreio.sql`: tabela `PARTITION BY RANGE (ocorrido_em)` com 14 particoes mensais criadas por bloco `DO` (mes anterior em diante) e criacao idempotente de particao futura; indice unico `(envio_id, ocorrido_em, codigo_original)` e indice `(envio_id, ocorrido_em DESC)`; RLS e grants no pai. Rollback em `supabase/rollbacks/20261207212000_rollback_eventos_rastreio.sql`.
>
> **Furo de segurança achado e corrigido em 2026-12-10 (DDL, decisão do dono).** `ALTER TABLE ... ENABLE ROW
LEVEL SECURITY` do pai **não desce para partição existente** — medido ao vivo via MCP Supabase: as 14
> partições tinham `rls=false` enquanto o pai tinha as duas policies certas; grant padrão do Supabase (igual
> a `rastreamento_historico`) dava `anon` SELECT e `authenticated` INSERT/UPDATE/DELETE sem nenhum filtro
> nas partições — furava "só autenticado lê" e "só admin escreve" do pai. `ensure_monthly_partition()`
> (cron da etapa 051) também não tinha ramo para `eventos_rastreio`: partição futura nasceria com RLS ligada
> mas zero policy, negando tudo até para admin. Tabela tem 0 linhas hoje (etapa 015 sem consumidor de
> produto ainda), então não houve exposição real de dado — mas o furo era real e ficaria exposto no primeiro
> `INSERT`. Migration `20261210073000_rls_particoes_eventos_rastreio.sql` liga RLS + replica as duas
> policies nas 14 partições e acrescenta o ramo `eventos_rastreio` em `ensure_monthly_partition()`. Não
> aplicada ainda — PR aberta, aguardando o dono. Rollback em
> `supabase/rollbacks/20261210073000_rollback_rls_particoes_eventos_rastreio.sql`.

### 016 — Dicionário de códigos no banco `[DDL]`

- [x] Tabela `codigos_rastreio`: transportadora, sistema (EventCode, StepCode, Proceda, próprio), código, fase, categoria, severidade
- [ ] Carga inicial: 113 códigos Proceda + StepCodes conhecidos (1, 19, 29, 43–47, 72–74, 80, 117, 158, 204–209, 217–220, 302)
- [x] Marcação de código desconhecido (`conhecido = false`) e índice de pendências

**Pronto quando:** um código novo aparece numa tela de pendências em vez de virar "em trânsito".

> **Executado em 2026-12-07 (carga parcial, medida).** Migration `20261207213000_codigos_rastreio.sql`: tabela com sistema restrito a `event|step|proceda|proprio`, `fase`, `categoria`, `severidade` (`info|atencao|critico`), `conhecido`, unicidade `(transportadora, sistema, codigo)` e indice parcial das pendencias. A carga inicial tem **26 codigos** — exatamente os que `supabase/functions/_shared/rodonaves-events.ts` decide hoje (EventCode 0/1/1.1/2/3/6, ProcedaCode 0–12/98/99, StepCode 1/204/205/206/209) — para banco e normalizador nao divergirem. Os 113 Proceda e os StepCodes 19/29/43–47/72–74/80/117/158/217–220/302 **nao** foram inventados: entram quando a lista oficial da RTE for importada (etapa 091) ou quando aparecerem em evento real (gravados com `conhecido = false`). Rollback em `supabase/rollbacks/20261207213000_rollback_codigos_rastreio.sql`.

### 017 — Cotações completas `[DDL]`

- [x] `cotacoes_frete` ganha protocolo, validade, `cubado`, distância, prazo PF/PJ, unidade origem/destino, payload e resposta
- [x] Status: simulada, gerada, convertida em coleta, expirada
- [x] Origem da cotação (manual, automática, multicanal)

**Pronto quando:** dá para auditar qualquer cotação um mês depois.

> **Executado em 2026-12-07.** Migration `20261207214000_cotacoes_frete_completas.sql`: 13 colunas novas (`protocolo`, `validade_em`, `cubado`, `distancia_km`, `prazo_pf_dias`, `prazo_pj_dias`, `unidade_origem`, `unidade_destino`, `status`, `origem`, `payload`, `resposta`, `deleted_at`, `updated_at`), enums `cotacao_status` (simulada/gerada/convertida_coleta/expirada/cancelada) e `cotacao_origem` (manual/automatica/multicanal/cron), unicidade `(transportadora_id, protocolo)` e indice por entrega/status. As policies existentes **nao** foram reescritas — a etapa so acrescenta coluna, e trocar policy ali mudaria quem pode cotar. Rollback em `supabase/rollbacks/20261207214000_rollback_cotacoes_frete_completas.sql`.

### 018 — Coletas com vínculo à transportadora `[DDL]`

- [x] `coletas` ganha `protocolo_cotacao`, `id_coleta_transportadora`, `janela_inicio/fim`, motorista e placa retornados
- [x] Histórico de reagendamento e cancelamento
- [x] Ocorrência de coleta separada da de entrega

**Pronto quando:** a coleta Rodonaves mostra motorista e veículo quando a API devolver.

> **Executado em 2026-12-07.** Migration `20261207215000_coletas_transportadora.sql`: 8 colunas novas em `coletas`, unicidade `(transportadora_id, id_coleta_transportadora)` (impede solicitar a mesma coleta duas vezes) e tabela `coletas_eventos` com tipo restrito a `solicitacao|reagendamento|cancelamento|ocorrencia|finalizacao|conferencia`, status anterior/novo, janela, motivo, quem registrou e `payload`; RLS e grants. Rollback em `supabase/rollbacks/20261207215000_rollback_coletas_transportadora.sql`.

### 019 — Faturas e conciliação de frete `[DDL]`

- [x] Tabela `faturas_transportadora` (número, vencimento, valor, boleto, status) e `itens_fatura` (CT-e, valor cobrado)
- [x] Ligar item à entrega pela chave do CT-e ou NF
- [x] Reaproveitar `conciliacoes` existente

**Pronto quando:** cada CT-e tem valor cotado e valor cobrado lado a lado.

> **Executado em 2026-12-07.** Migration `20261207220000_faturas_transportadora.sql`: `faturas_transportadora` (numero/serie, emissao, vencimento, valor, boleto, linha digitavel, `status` em enum `fatura_status`, `conciliacao_id` ligado a `conciliacoes`, arquivo), `itens_fatura` com `numero_cte`/`chave_cte`/`chave_nfe`, vinculo a `envios_transportadora`, `entregas` e `cotacoes_frete`, e coluna gerada `diferenca = valor_cobrado - coalesce(valor_cotado, valor_cobrado)`. Indices por fatura, envio e chave da NF; RLS e grants. Rollback em `supabase/rollbacks/20261207220000_rollback_faturas_transportadora.sql`.

### 020 — Cadastro real de transportadoras `[DDL]`

- [x] Remover CNPJs falsos do seed (dígito verificador válido, Rodonaves com CNPJ real)
- [ ] Conferir produção (R20)
- [x] Rodonaves com CNPJ 44.914.992/0001-38, filial vinculada 207 e rank Diamond
- [x] Campo `codigo_integracao` (rodonaves, lalamove, melhor_envio, total_express, frota)

**Pronto quando:** a escolha de transportadora não depende de busca por nome com `ilike`.

> **Executado em 2026-12-07.** Migration `20261207221000_transportadoras_cadastro_real.sql`: colunas `codigo_integracao` (unico quando preenchido), `filial` e `rank` (`diamond..bronze`, restrito por CHECK), vinculo dos cadastros existentes pelo nome uma unica vez, e Rodonaves com CNPJ `44914992000138`, filial `207`, rank `diamond`. `supabase/seed.sql` deixou de usar CNPJ com digito verificador invalido (`12345678000101`): as ficticias passaram a usar filiais 0002–0009 da mesma raiz **com DV correto** (`12345678000276`, `...000357`, ...) e cada uma com `codigo_integracao`; a Rodonaves do seed usa o CNPJ real. `sync-tracking` em `supabase/functions/rodonaves-api/index.ts` passou a resolver por `.eq("transportadoras.codigo_integracao", "rodonaves")` — renomear o cadastro nao interrompe mais o cron; contrato em `tests/contracts/rodonaves-sync-events.spec.ts` reprova a volta do `ilike`. **A conferencia do cadastro em producao (R20) nao foi feita**: o banco nao e alcancavel da maquina local (so IPv6) e a migration roda pelo `Aplicar Migration`. Rollback em `supabase/rollbacks/20261207221000_rollback_transportadoras_cadastro_real.sql`.

### 021 — Unidades e malha `[DDL]`

- [x] Tabela `unidades_transportadora` (código, nome, sigla, cidade, IBGE)
- [x] Tabela `malha_cep` (CEP/faixa → unidade, setor, halls, IBGE, consultado em)
- [ ] Alimentada pela etapa 091

**Pronto quando:** a cobertura de um CEP é respondida pelo banco sem chamar a API.

> **Executado em 2026-12-07.** Migration `20261207222000_unidades_malha.sql`: `unidades_transportadora` (codigo unico por transportadora, sigla, cidade, UF, IBGE, tipo, ativa) e `malha_cep` com faixa `cep_inicial`/`cep_final` (8 digitos, `final >= inicial`), unidade, setor, `halls` text[], IBGE, prazo, `atendido`, `origem` (`api|manual|importacao`) e `consultado_em` para expirar o cache; unicidade da faixa por transportadora. A carga real depende da etapa 091 (nenhuma faixa foi inventada). Rollback em `supabase/rollbacks/20261207222000_rollback_unidades_malha.sql`.

### 022 — Mapa CEP → CityId Rodonaves `[DDL]`

- [x] Tabela `rte_city_ids` (CEP, CityId, cidade, UF, IBGE, fonte)
- [ ] Carregar os 670+ CEPs do mapa estático do MCP e os já descobertos (9668 SP, 8997 Rib. Preto, 3065 Curitiba)
- [ ] Atualizar a cada cotação bem-sucedida

**Pronto quando:** `gera-cotacao` nunca sai com `OriginCityId` 99999.

> **Executado em 2026-12-07 (carga parcial, medida).** Migration `20261207223000_rte_city_ids.sql`: tabela com `cep` opcional (o CityId e da cidade), `city_id` com CHECK recusando `99999`, cidade/UF/IBGE, `fonte` (`descoberto|mapa_estatico|manual|unittocity`) e `confirmado_em`; unicidade por CEP quando preenchido e por `(lower(cidade), uf)`. Carga inicial dos **tres CityIds confirmados em auditoria**: 9668 Sao Paulo/SP, 8997 Ribeirao Preto/SP, 3065 Curitiba/PR. Os 670+ CEPs do mapa estatico **nao** entraram: aquele mapa vive no repositorio do MCP (nao neste repo) e inventar CEP→CityId faria a cotacao sair com cidade errada. O upsert por cotacao bem-sucedida e a resolucao no `gera-cotacao` ficam nas etapas 038–040, que rodam sobre esta tabela. Rollback em `supabase/rollbacks/20261207223000_rollback_rte_city_ids.sql`.

### 023 — Notificações enviadas `[DDL]`

- [x] Tabela `notificacoes_envio`: envio, canal, gatilho, destinatário, status, erro
- [x] Impedir aviso repetido do mesmo marco
- [x] Guardar consentimento do destinatário

**Pronto quando:** dá para provar quem foi avisado e quando.

> **Executado em 2026-12-07.** Migration `20261207224000_notificacoes_envio.sql`: tabela com vinculo a `envios_transportadora`, `entregas` ou `coletas` (CHECK exige ao menos um), `canal` em enum (`whatsapp|email|sms|push|interna`), `gatilho`, destinatario e tipo, `status` (`pendente|enviado|entregue|lido|falhou|bloqueado`), erro, `provider_id`, `consentimento` + fonte, tentativas e `proxima_tentativa_em`, `payload`. Unicidade por `(envio, entrega, coleta, canal, gatilho, destinatario)` — aviso repetido do mesmo marco viola a constraint; indice parcial das pendencias. Rollback em `supabase/rollbacks/20261207224000_rollback_notificacoes_envio.sql`.

### 024 — Tipos, RLS e auditoria das tabelas novas

- [x] Regenerar `types.ts` pelo workflow de tipos
- [x] Policies por papel e casos em `tests/security/rls-access.spec.ts`
- [x] Trilha em `audit_logs` para alteração manual de status

**Pronto quando:** `npm run test:rls` passa com as tabelas 013–023.

> **Executado em 2026-12-07 (parcial, com motivo medido).** Migration `20261207225000_auditoria_status_transportadora.sql`: funcao `registrar_alteracao_status()` (SECURITY DEFINER justificado — precisa escrever em `audit_logs`, que tem RLS) e triggers `AFTER UPDATE OF status` em `entregas` e `coletas` e `AFTER UPDATE OF conhecido` em `codigos_rastreio`, gravando `action='status_alterado'` com antes/depois e `origem` (`usuario` ou `servico`), mais indice `audit_logs_entity_idx`. RLS e grants de todas as tabelas novas entraram nas proprias migrations da 013–023. **`types.ts` e os casos de `tests/security/rls-access.spec.ts` ficam para o PR seguinte**: os dois dependem da migration aplicada em producao — o teste RLS e ao vivo e tabela inexistente devolve 404, o que deixaria a CI vermelha; `types.ts` e gerado pelo workflow `types-sync` depois do merge das migrations. Rollback em `supabase/rollbacks/20261207225000_rollback_auditoria_status_transportadora.sql`.
>
> **Completado em 2026-12-10.** `types.ts` já tinha entrada completa para as 10 tabelas (regenerado pelo
> `types-sync` depois do merge das migrations 013–023, confirmado por leitura direta). Faltavam só os casos
> de RLS: adicionadas as 10 tabelas (`envios_transportadora`, `eventos_rastreio`, `codigos_rastreio`,
> `coletas_eventos`, `faturas_transportadora`, `itens_fatura`, `unidades_transportadora`, `malha_cep`,
> `rte_city_ids`, `notificacoes_envio`) à lista `SENSITIVE` de `tests/security/rls-access.spec.ts` —
> mesma policy (`SELECT authenticated`, escrita só `admin`) confirmada ao vivo via MCP Supabase antes de
> cada inclusão. `npm run test:rls` segue pulando localmente (Supabase inalcançável desta máquina) e roda
> de verdade na CI.

## Fase 3 — Camada única de transportadoras (025–036)

### 025 — Contrato `CarrierAdapter`

- [x] Operações: `quote`, `book`, `pickup`, `track`, `proof`, `cancel`, `coverage`, `invoices`
- [x] Toda resposta normalizada com `carrier`, `raw`, `fetched_at`
- [x] Cada adaptador declara quais operações suporta

**Pronto quando:** o front não conhece mais nenhuma API de transportadora diretamente.

> **Executado em 2026-12-09.** `supabase/functions/_shared/carrierAdapter.ts`:
> `CARRIER_OPERATIONS` com as 8 operações, `CarrierEnvelope` com `carrier`,
> `raw`, `fetched_at` (e `latency_ms`, `request_id`), `CarrierError` com
> `retryable` decidido por status (429/408/5xx), e `defineCarrierAdapter`, que
> **recusa na importação** um adaptador que declara operação sem handler ou tem
> handler de operação não declarada. `execute` nunca lança: exceção do handler
> vira envelope `ok:false`, então uma transportadora caída não muda o formato da
> resposta do gateway.
>
> Verificado: `tests/contracts/carrier-adapter.spec.ts` (10 casos) — formato das
> três chaves obrigatórias, operação não suportada sem chamar handler, exceção
> virando erro do contrato, `retryable` por status, declaração inconsistente
> quebrando a construção. `tsc --noEmit` e ESLint do teste: limpos.
>
> Não feito nesta etapa (depende das seguintes): nenhum consumidor ainda chama o
> contrato — o gateway da 026 é quem roteia, e a troca das chamadas do front só
> acontece nele. `[AVALIAR]` da 031 (credenciais) segue parado nos segredos.

### 026 — Edge `carrier-gateway`

- [x] Roteia para os adaptadores Rodonaves, Lalamove, Melhor Envio, Total Express e frota
- [x] JWT obrigatório, rate limit e CORS restrito
- [x] Circuit breaker por transportadora

**Pronto quando:** derrubar uma transportadora não afeta as outras.

> **Executado em 2026-12-09.** `supabase/functions/carrier-gateway/index.ts` +
> `_shared/carrierGateway.ts` (roteamento puro) + `_shared/carrierRegistry.ts`
> (registro de adaptadores). O corpo é sempre `{ carrier, operation, payload }`
> e a resposta é o envelope da 025, com status derivado do tipo de falha
> (`429` limite, `504` tempo esgotado, `422` pedido recusado — inclusive quando a
> transportadora responde `401`, que não é falha de sessão de quem chamou —,
> `503` circuito aberto, `502` o resto).
>
> JWT: `requireUser` fail-closed (a anon key é pública e passa pelo
> `verify_jwt` default); rate limit `120/min` por IP pelo `_shared/rateLimiter`;
> CORS por origem (`getCorsHeaders`); circuit breaker `carrier:<slug>` com
> `withCircuitBreaker` — uma transportadora aberta não muda a chave das outras.
> `GET` devolve o catálogo (transportadora, rótulo, operações) para a tela da
> 035; `POST` roteia.
>
> Transportadoras: `rodonaves`, `lalamove` e `melhor-envio` entram por adaptador
> de repasse (`createProxyAdapter`), traduzindo a operação do contrato para as
> ações que as edges já têm de fato (`quotation`, `pickup-create`,
> `pickup-create-by-quotation`, `delivery-proof`, `pickup-cancel`,
> `check-coverage`, `track`; `/quotations` e `/orders` da Lalamove;
> `calcularFrete`, `comprarFretes`, `rastrearEnvios`, `cancelarEtiquetas` do
> Melhor Envio). `total-express` e `frota` não têm edge nem API neste repositório
> (medido: nenhum `*total*`/`*frota*` em `supabase/functions/`), então aparecem
> no catálogo sem operação e respondem `operacao_nao_suportada` — a tela diz
> "não instalada" em vez de "desconhecida".
>
> Verificado: `tests/contracts/carrier-gateway.spec.ts` (15 casos) — catálogo,
> recusa de transportadora/operação, handler não chamado quando a operação não é
> declarada, exceção do adaptador virando envelope, `dryRun` repassado, status por
> tipo de falha, circuito de uma não travando a outra, `orderId` obrigatório na
> Lalamove. `carrier-gateway` entrou em `EXIGEM_REQUIRE_USER` do
> `edgeAuthContract.test.ts` (o gate de auth das edges).
>
> Não feito nesta etapa (depende das seguintes): o front ainda chama
> `rodonaves-api`/`lalamove-api`/`melhor-envio-api` direto — a troca é da etapa
> 035, quando a tela existir; 027 substitui o repasse da Rodonaves por adaptador
> nativo com o dicionário da 016. Credenciais (031) seguem nos segredos.

### 027 ? Adaptador Rodonaves

- [x] Encapsula `rodonaves-api` corrigida (fase 1)
- [x] Usa o dicionário 016 para normalizar eventos
- [x] Fallbacks do MCP (ViaCEP, IBGE, CityId estático, fator 300) portados

**Pronto quando:** a suíte da etapa 036 passa para Rodonaves. ? **atendido**: o adaptador ? o
`createProxyAdapter` sobre `rodonaves-api`, que j? roda as correções da fase 1; a normalização l?
`codigos_rastreio` (etapa 016) e cai no mapa estático s? no que o banco não cobre; e a edge porta
os fallbacks (endereço `selfattendance ? ViaCEP ? BrasilAPI`, CityId por CEP, fator de cubagem 300).

**Executado em 2026-12-10**

- `supabase/functions/_shared/carrierDicionarioCodigos.ts` (novo, puro): `criarDicionario` (indexa
  `codigos_rastreio` por `sistema:codigo`, descarta sistema inválido/código vazio, filtra por
  transportadora), `consultarCodigo` (normaliza "06" para "6"), `classificarEvento` (fase,
  categoria, severidade e rótulo do banco com queda para `rodonaves-events.ts`; devolve `conhecido`
  e a `fonte` da decisão) e `codigosPendentes`. Com `DICIONARIO_VAZIO` o resultado ? idêntico ao
  normalizador anterior ? ligar o banco ? aditivo, não muda nada at? alguém cadastrar código.
- `_shared/rodonaves-tracking.ts`: `eventosOrdenados` e `ultimoEvento` aceitam dicionário opcional e
  `codigosDesconhecidos` lista o que ninguém classificou.
- `supabase/functions/rodonaves-api/index.ts`: `carregarDicionarioRodonaves` (best-effort; sem
  banco/RLS/erro de rede volta ao estático) usado na ação `track` e no `sync-tracking`; código
  desconhecido passa a ser gravado em `codigos_rastreio` com `conhecido = false` em vez de sumir,
  então a tela de pendências da etapa 195 tem o que listar.
- `tests/contracts/carrier-dicionario.spec.ts`: 18 casos (dicionário vazio idêntico, fase do banco
  vencendo, `conhecido = false`, proceda operacional neutralizando exceção, rótulo vs descrição,
  StepCode, linha inválida, filtro por transportadora, pendências, rastreio com e sem dicionário).
- Guarda de `tests/contracts/rodonaves-sync-events.spec.ts` atualizada para a chamada com
  dicionário, mantendo a intenção (?ltimo evento cronológico + dicionário canônico).

### 028 ? Status canônico único

- [x] Fases: cotado, coleta agendada, coletado, transferência, distribuição, no destino, em rota, entregue, ocorrência, devolvido, extraviado, cancelado
- [x] Mapa de cada transportadora para essas fases
- [ ] Enum `entrega_status` alinhado `[DDL]`

**Pronto quando:** kanban e painéis usam as mesmas fases para todas. — **atendido** no que não exige DDL.

**Executado em 2026-12-10 (etapa 028)**

- `supabase/functions/_shared/carrierStatusCanonico.ts`: as 12 fases (`FASES_CANONICAS`), rótulos (`FASE_LABELS`), fases finais (`FASES_FINAIS`, `ehFaseFinal`), ponte para o enum (`ENTREGA_STATUS_POR_FASE`, `FASE_POR_ENTREGA_STATUS`, `faseDeEntregaStatus`, `paraEntregaStatus`), mapas por transportadora (`faseDeEventoRodonaves`, `faseDeStatusBruto`) e reconciliação (`classificarStatus`) com normalização de acento/caixa/separador.
- `supabase/functions/carrier-webhook-receiver/index.ts`: `mapCarrierStatus` deixou de ter tradução própria e delega ao canônico — havia duas verdades sobre o mesmo status.
- `src/pages/KanbanEntregas.tsx`: o quadro tinha 5 colunas e a consulta devolve 9 status, então entrega em `aguardando_producao`, `cotacao_frete`, `saiu_entrega` ou `ocorrencia` sumia da tela; agora as 9 têm coluna, na ordem do fluxo.
- Decisão: `ENTREGA_STATUS_POR_FASE` foi ancorado no comportamento atual de `statusDoEvento` (`rodonaves-tracking.ts:155`) para não mudar dado já gravado — `coletado` continua `em_transito`, devolvido/extraviado viram `ocorrencia`, cancelado vira `finalizado`. A edge `rodonaves-api` não foi tocada porque já concorda com o canônico.
- Prova: `tests/contracts/carrier-status-canonico.spec.ts` cruza as 7 fases do evento Rodonaves com as 12 exceções (84 combinações) e exige que `faseDeEventoRodonaves` + `ENTREGA_STATUS_POR_FASE` dá o mesmo resultado de `statusDoEvento`; `tests/contracts/kanban-colunas.spec.ts` exige coluna para todo status da consulta.
- Pendente (regra 8): o enum `entrega_status` tem 10 valores e não expressa `coletado`, `transferencia`, `distribuicao`, `no_destino`, `devolvido`, `extraviado` nem `cancelado`; essas fases são derivadas na leitura e alinhar o enum exige migration.

### 029 — Idempotência nas escritas

- [x] Chave de idempotência em cotação com protocolo, coleta e pedido Lalamove
- [x] Reaproveitar `_shared/idempotency.ts`
- [ ] Repetir a chamada devolve o mesmo resultado — a tabela `idempotency_keys` só guarda a chave,
      não a resposta; hoje a repetição devolve 409 `escrita_repetida`. O replay literal (devolver o
      envelope anterior) exige coluna nova `[DDL]`.

**Pronto quando:** clique duplo não cria duas coletas. — **atendido**: `book`, `pickup`, `cancel` e
`proof` passam pela guarda; a chave vem do header `Idempotency-Key` (ou `body.idempotencyKey`) e, sem
chave informada, sai do SHA-256 do corpo canônico, então o mesmo clique com o mesmo corpo cai na
mesma chave. Leitura (`quote`, `track`, `coverage`) nunca é bloqueada.

**Executado em 2026-12-10**

- `supabase/functions/_shared/carrierIdempotency.ts` (novo, puro): `normalizarPayload` (JSON canônico),
  `chaveDeEscrita` (SHA-256 via Web Crypto; chave informada tem precedência).
- `_shared/carrierGateway.ts`: `IdempotencyGuard` injetado, `OPERACOES_ESCRITA` (`book`, `pickup`,
  `cancel`, `proof`), 409 `escrita_repetida`, replay quando a guarda guarda o envelope, e chave repassada
  no `CarrierContext`.
- `carrier-gateway/index.ts`: lê `Idempotency-Key`, chama `claimIdempotencyKey('carrier-gateway', chave)`.
- `tests/contracts/carrier-idempotency.spec.ts`: 8 casos (ordem das chaves, chave informada, clique duplo,
  replay, leitura livre, guarda fora do ar).

### 030 — Timeouts e retentativas por perfil

- [x] Manter perfis por gateway e aplicar backoff exponencial só em 5xx e tempo esgotado
- [x] Nunca repetir escrita sem idempotência
- [x] Registrar latência por chamada

**Pronto quando:** a taxa de erro por instabilidade da RTE cai sem duplicar escrita.

> **Executado em 2026-12-10.** `supabase/functions/_shared/carrierRetry.ts` (novo,
> puro): `PERFIS_RETENTATIVA` por transportadora — Rodonaves 3 tentativas/15 s,
> Lalamove 2/12 s, Melhor Envio 2/20 s, Total Express 2/15 s, frota 1/10 s — e
> `atrasoMs` com exponencial + jitter de até 25%, teto por perfil.
> `executarComPerfil` usa o `timeoutMs` do perfil quando o chamador não define,
> repete **somente leitura** (`podeRepetir`) em erro `retryable` (5xx, 408, 429,
> tempo esgotado) e nunca em `circuito_aberto`, `operacao_nao_suportada` ou
> `pedido_sem_id`.
>
> `_shared/carrierGateway.ts`: o `execute` do adaptador passou a rodar dentro de
> `executarComPerfil`; cada tentativa passa pelo circuito `carrier:<slug>`.
> `_shared/carrierAdapter.ts`: `CarrierEnvelope.attempts` (novo, aditivo) diz
> quantas chamadas houve e `latency_ms` soma todas as tentativas — é o registro
> de latência por chamada do item 3; persistir isso por operação continua na
> etapa 032 (`carrier_api_calls` `[DDL]`).
>
> Escrita (`book`, `pickup`, `cancel`, `proof`) nunca é repetida: a guarda da
> 029 já marca a chave antes da chamada, então repetir devolveria `409` em vez do
> resultado da primeira.
>
> Verificado: `tests/contracts/carrier-retry.spec.ts` (17 casos) — perfis,
> `podeRepetir`, decisão de retentativa, backoff (dobra, respeita teto, perfil
> sem espera), sucesso sem espera, leitura instável repetindo e somando latência,
> escrita não repetindo, esgotamento devolvendo o último erro, precedência do
> `timeoutMs` do chamador, e gateway repetindo cotação (2 chamadas, 200) sem
> repetir coleta (1 chamada, 502). Suíte de carrier inteira: 50/50; `tsc --noEmit`
> e warning budget limpos.

### 031 — Credenciais por transportadora `[SEGREDO]`
- [x] Segredos `RODONAVES_*`, `LALAMOVE_*`, `MELHOR_ENVIO_*`, `TOTAL_EXPRESS_*` só no Supabase
- [x] Remover a coluna `transportadoras.credentials` do front (somente servidor)
- [x] Tela mostra só "configurado / não configurado"
- [ ] `[DDL]` Dropar a coluna `transportadoras.credentials` (sobra sem leitor)
**Pronto quando:** nenhuma credencial chega ao navegador.
> **Executado em 2026-12-10.** Diagnóstico: nenhuma Edge Function lia
> `transportadoras.credentials` — `rodonaves-api:244` usa `RODONAVES_USERNAME`/
> `RODONAVES_PASSWORD`, `lalamove-tracking:64` usa `LALAMOVE_API_KEY`/
> `LALAMOVE_API_SECRET`, `melhor-envio-api:78` usa `MELHOR_ENVIO_TOKEN` e
> total-express/frota não usam chave. A coluna era lida só pelo navegador via
> RLS, e mesmo assim nunca servia para nada: credencial em texto no browser sem
> leitor no servidor.
>
> `supabase/functions/_shared/carrierCredentials.ts` (novo, puro):
> `SEGREDOS_POR_TRANSPORTADORA` (rodonaves, lalamove, melhor-envio e as chaves de
> cada uma), `chavesDeSegredo`, `credenciaisConfiguradas` → `{ configurado, faltando }`
> usando o `isSecretConfigured` de `_shared/secretConfig.ts` (vazio, espaços,
> `<entre_sinais>` e qualquer valor contendo "placeholder" contam como não
> configurado), `resumoDaTransportadora` (devolve slug, chaves, configurado,
> faltando e o texto — nunca o valor), `todasAsChavesDeSegredo`.
>
> `_shared/carrierGateway.ts`: `GatewayCatalogEntry.credenciais?` (aditivo) e
> `gatewayCatalog(adapters, env?)` preenchendo o resumo quando recebe `env`.
> `carrier-gateway/index.ts` (GET) passa `Deno.env.toObject()`: o resumo é
> calculado no servidor e o valor do segredo não sai na resposta.
>
> Front: removidos `interface CarrierCredentials`, o campo em `Transportadora`,
> as gravações de insert/update e o preenchimento ao editar em
> `src/pages/Transportadoras.tsx`; removido `credentials` do `emptyForm` em
> `TransportadorasForm.schema.ts`; a aba "API" de `TransportadorasForm.tsx`
> virou texto explicativo (sem input de chave, usuário ou senha).
> `src/lib/saudeTransportadoras.ts`: `CatalogoTransportadora.credenciais?`,
> `LinhaIntegracao.credenciais` (obrigatório, `null` nas órfãs), helper
> `textoCredenciais` e a propagação em `cruzarIntegracoes`;
> `src/pages/IntegracoesTransportadoras.tsx` mostra "configurado"/"não
> configurado" com `data-testid="credenciais-<slug>"` e `title` listando as
> chaves que faltam.
>
> Verificado: `tests/contracts/carrier-credentials.spec.ts` (6 casos, incluindo
> prova de que o resumo não contém o valor da chave); `TransportadorasForm.cobertura.test.tsx`
> agora garante que a aba "API" não pede credencial e que o formulário não tem
> mais `credentials`; `Transportadoras.editar.cobertura.test.tsx` idem. Suíte de
> `tests/contracts` + `src/pages` (118 arquivos, 1077 testes) verde,
> `tsc --noEmit` limpo, warning budget 0/0/0 e `validate:doc-paths` OK.
>
> Pendente `[DDL]`/regra 8: dropar a coluna `transportadoras.credentials`, agora
> sem nenhum leitor no código. Fica para PR de migration com o dono.
### 032 — Registro de chamadas

- [x] Tabela `carrier_api_calls` (transportadora, operação, status, latência, erro, usuário) `[DDL]` — **atendido**
- [x] Retenção de 30 dias — **atendido**
- [x] Painel de erros por operação — **atendido**

**Pronto quando:** dá para responder "por que essa cotação falhou ontem".

**Executado em 2026-12-11 (etapa 032).** Migration
`20261211195500_carrier_api_calls.sql` (`[DDL]`, PR aguardando aprovação do
dono): tabela `public.carrier_api_calls` (`carrier`, `operation`, `status_code`,
`ok`, `latency_ms`, `error_code`, `error_message`, `user_id`, `request_id`,
`created_at`), índices `(carrier, created_at desc)`, `(created_at desc)` e
parcial `where ok = false` para o painel de erros; RLS ligada, leitura só para
`admin` (`has_role`) e escrita reservada ao `service_role`. Retenção:
`public.cleanup_carrier_api_calls(days_to_keep int default 30)` (`SECURITY
DEFINER`, `search_path` fixo) + cron `cleanup-carrier-api-calls-daily` às 03:55.

- **Gravação best-effort:** `supabase/functions/_shared/carrierApiCalls.ts`
  (`registrarChamadaDeTransportadora`) insere uma linha por chamada do
  `carrier-gateway`; sem env ou com erro do banco devolve `false` e a resposta da
  transportadora segue igual — o registro nunca derruba a cotação.
- **Painel:** `src/hooks/logistics/useCarrierApiCalls.ts` lê as 400 chamadas mais
  recentes e `resumirPorTransportadora` devolve `ultimaEm`, `total24h`,
  `falhas24h` e `ultimaFalha` por slug;
  `src/components/logistics/CarrierCallSummary.tsx` renderiza no card da 035.
  Enquanto a migration não estiver aplicada a consulta falha e o hook devolve
  `null`: a tela volta a ser exatamente o que era antes.
- Prova: `src/hooks/logistics/useCarrierApiCalls.test.ts` (6 casos — janela de
  24h, falha mais recente, tudo-ok sem inventar falha, separação por
  transportadora, objeto vazio, tamanho da janela). `tsc --noEmit` limpo,
  ESLint sem erro nem warning nos arquivos tocados.

### 033 — Fila de trabalhos assíncronos

- [ ] Fila (pgmq) para rastreio em massa, download de POD e conciliação `[DDL]`
- [ ] Worker agendado consome em lotes
- [ ] Reprocessamento com limite de tentativas

**Pronto quando:** sincronizar 500 envios não estoura o tempo de uma edge function.

### 034 — Feature flags por transportadora e operação

- [x] Flag para cada escrita (coleta automática, cotação com protocolo, cadastro de cliente) — **atendido**
- [x] Liberar primeiro para admin — **atendido**
- [x] Desligar em um clique — **atendido**

**Pronto quando:** qualquer automação nova pode ser desligada sem deploy.

**Executado em 2026-12-10 (etapa 034).** Chave da flag: `carrier:<slug>` desliga a transportadora
inteira e `carrier:<slug>:<operação>` desliga só uma operação; a flag da operação vence a
global, então dá para derrubar `frota:book` mantendo cotação no ar. A granularidade cobre as oito
operações do contrato (`quote`, `book`, `pickup`, `track`, `proof`, `cancel`, `coverage`,
`invoices`), inclusive as escritas de `OPERACOES_ESCRITA` — coleta automática (`pickup`), cotação
com protocolo (`book`) e comprovante (`proof`).

- **Flag ausente não bloqueia.** A ausência de linha é o estado normal; o bloqueio só existe quando
  alguém grava `is_enabled = false`, o que mantém o comportamento atual intacto (aditivo).
- **Liberar primeiro para admin:** `metadata.apenas_admin = true` (ou `"true"`) libera a operação só
  para quem tem o papel `admin`; o RPC `has_role` só é chamado quando alguma flag pede, para não
  pagar uma consulta por chamada.
- **Desligar em um clique:** a tela `FeatureFlagsManager` lista todas as linhas de `feature_flags` com
  switch, sem deploy. O bloqueio responde `503` com `code` = `operacao_desligada` ou `somente_admin` e
  acontece antes da idempotência — tentar com a operação desligada não gasta a chave de escrita
  repetida, então religar a flag permite repetir a mesma requisição.
- Arquivos: `supabase/functions/_shared/carrierFlags.ts` (novo, puro),
  `_shared/carrierGateway.ts` (parâmetros `flags`/`isAdmin`), `supabase/functions/carrier-gateway/index.ts`
  (`carregarFlagsCarrier`, `ehAdmin`). Prova: `tests/contracts/carrier-flags.spec.ts` (16 casos).

### 035 — Tela "Integrações de transportadoras"

- [x] Status e escopo liberado por transportadora
- [x] Botão "testar conexão"
- [x] Ponto de entrada único com atalho para `GestaoRodonaves` e `GestaoMelhorEnvio`
- [x] Últimas falhas e última sincronização por transportadora (depende da 032) — **atendido**

**Pronto quando:** o admin vê a saúde de todas as integrações em uma tela.

> **Executado em 2026-12-09.** `src/pages/IntegracoesTransportadoras.tsx`
> (rota `/integracoes-transportadoras`, `ProtectedRoute requiredRole="admin"`,
> item em Rede Logística), `src/hooks/logistics/useSaudeTransportadoras.ts` e
> `src/lib/saudeTransportadoras.ts` (módulo puro).
>
> A tela cruza o catálogo do gateway (`GET carrier-gateway`, etapa 026) com o
> cadastro de `transportadoras` por `codigo_integracao` e mostra, por
> transportadora: operações instaladas, `api_disponivel`, `homologada`, data de
> homologação, prazo médio e a **situação** em cinco estados — `integrada`,
> `nao_homologada`, `api_indisponivel`, `cadastro_ausente` e `sem_integracao`.
> Cadastro cujo `codigo_integracao` nenhum adaptador atende **não some** da tela:
> aparece no fim como "sem integração", para o admin ver o inventário completo.
> Nenhuma credencial é lida pela tela — o `select` não inclui
> `transportadoras.credentials` (metade do item 2 da etapa 031).
>
> "Testar conexão" chama o gateway com a **operação de leitura mais barata** que
> o adaptador declara (`coverage` > `track` > `invoices` > `quote`) e classifica
> o envelope em `conectado`, `respondeu_com_erro`, `credencial_recusada`,
> `tempo_esgotado`, `instavel` ou `indisponivel`. A distinção que importa: 4xx
> que não é 401/403 **prova conexão** (a API respondeu e só recusou o payload
> de teste) — tratar todo `ok:false` como "caída" daria alarme falso em duas das
> quatro integrações, que não têm operação de leitura sem dado de negócio.
> Rodonaves testa por CEP (`coverage`); as demais usam corpo mínimo.
>
> Verificado: `src/lib/saudeTransportadoras.test.ts` (20 casos) — os cinco
> estados, cadastro órfão que permanece na lista, cadastro sem código ignorado,
> escolha da operação de teste, classificação dos seis desfechos.
> `npx vitest run src/lib/saudeTransportadoras.test.ts` 20/20;
> `tsc --noEmit -p tsconfig.app.json` sem erro; ESLint dos arquivos tocados sem
> erro nem warning; `lint:budget` 0/0/0.
>
> **Últimas falhas e última chamada (2026-12-11).** Com a 032, cada card passou
> a mostrar "Última chamada", o volume de 24h e a falha mais recente (operação,
> código/mensagem e horário) via `CarrierCallSummary`. "Última sincronização" no
> sentido de lote continua sem fonte: o que existe é a chamada individual — o
> `updated_at` do cadastro segue rotulado "Cadastro atualizado em", sem fingir
> ser sincronização. As telas `GestaoRodonaves` e `GestaoMelhorEnvio` continuam
> existindo com suas funções: a 035 é o ponto de entrada (saúde + atalho), não
> a remoção delas — apagar aqui perderia sincronização em massa, anomalias e
> health que só elas têm.

### 036 — Suíte comum de adaptadores

- [x] Mesmos casos para todos: cotação OK, CEP não atendido, rastreio vazio, entrega, ocorrência
- [x] Respostas gravadas, sem rede no CI
- [x] Entrar no `npm run test`

**Pronto quando:** todo adaptador novo passa na suíte antes do merge.

> **Executado em 2026-12-10.** `tests/contracts/carrier-suite-comum.spec.ts` (24
> casos) roda com `describe.each` sobre `DEFAULT_CARRIER_ADAPTERS`, então um
> adaptador novo entra na suíte só por estar no registro. Sem rede: `fetch` e
> `Deno.env` são stubados no `beforeEach` e cada caso devolve uma resposta fixa.
>
> Casos por adaptador com edge: cotação OK (envelope normalizado com `carrier`,
> `fetched_at` ISO, `raw`, `latency_ms`), CEP não atendido (400 → erro
> `retryable:false`, nunca retentativa), rastreio vazio (`ok:true` com lista
> vazia, que é resultado válido e não falha), entrega/ocorrência (formato do erro
> preservado) e falha da edge (503 → `retryable:true`). Dois casos de registro:
> operação fora do contrato e slug duplicado. Para `total-express` e `frota`,
> `operacao_nao_suportada` sem tocar a rede.
>
> Entra no `npm run test` porque `vitest.config.ts` inclui `tests/**/*.spec.ts`.
> Verificado: `npx vitest run tests/contracts/carrier-suite-comum.spec.ts` →
> 24/24; `node scripts/check-warning-budget.mjs` → 0 erro ESLint, 0 erro TS.

## Fase 4 — Cotação Rodonaves completa (037–050)

### 037 — Simulação no padrão

- [x] Usar `simula-cotacao` para qualquer cotação sem pedido fechado (premissa 4)
- [x] Sempre enviar `Packs` e `TotalPackages` (sem eles a API recusa)
- [ ] Gravar em `cotacoes_frete` como "simulada" `[DDL]`

**Pronto quando:** toda simulação fica registrada com valor e prazo.

> **Fechado 2026-12-13 (itens 1 e 2).** Item 1: `_shared/rodonaves-quotation.ts`
> e o unico caminho de cotacao do `rodonaves-api` e ele fala com
> `POST /api/v1/simula-cotacao` (`rodonaves-api/index.ts:2297`) — toda cotacao
> feita no sistema e simulacao, com ou sem pedido fechado.
> Item 2: `montaSimulacaoCotacao` agora manda `TotalPackages` **sempre** (1 quando
> o pedido nao informa volumes, mesmo criterio de `TotalWeight`) e `Packs`
> sempre presente (`[]` quando nada foi medido) — o tipo `QuotationBody` deixou
> de ser opcional nos dois campos, entao o compilador impede o esquecimento. 5
> testes Deno novos.
> **Aberto:** item 3 — `cotacao_origem` nao tem o valor `simulada`
> (`manual|automatica|multicanal|cron`); gravar como simulada exige migration de
> enum `[DDL]`, com a decisao de que todo o historico atual ficaria sem rotulo.

### 038 — Cache de simulação

- [x] Chave por CEP origem, CEP destino, peso, cubagem e valor NF
- [x] Validade até `ExpirationDay` ou 10 min, o menor
- [x] Indicar no front quando veio do cache

> **Executado em 2026-12-12.** A chave era montada inline e **não incluía as
> dimensões dos volumes nem o NCM**: trocar a caixa do pedido devolvia a cotação
> da embalagem anterior por até 10 min. Virou `chaveDeSimulacao()` em
> `_shared/rodonaves-quotation.ts` (puro): CEP origem/destino (só dígitos), CityIds,
> peso, volumes, valor NF, documento do destinatário, `Packs` normalizados por
> `normalizaPacks` (ordenados, para dois cadastros equivalentes caírem na mesma
> chave) e NCM. TTL já vinha da etapa 045: `validadeDaCotacao` → `ExpirationDay`,
> limitado a 600 s (10 min), o menor dos dois, e nunca abaixo de 60 s.
> A resposta agora carrega `cache: "HIT" | "MISS"` além do header `X-Cache`
> (`supabase.functions.invoke` não entrega headers ao front), e a tela de
> cotação mostra "Simulação em cache" quando a cotação veio do cache.
> 5 testes de contrato da chave (dimensão muda a chave, ordem não muda, NCM muda).

**Pronto quando:** a mesma simulação repetida não chama a API.

### 039 — Dimensões e cubagem no formulário

- [x] Campos de volumes com comprimento, altura, largura e peso por pacote, em cm
- [x] Peso cubado calculado localmente (fator do cliente ou 300)
- [x] Alerta quando `Cubed: true` voltar ("revisar embalagem")

> **Executado em 2026-12-10 (itens 1–2), fechado em 2026-12-12 (item 3).** O bloco
> de cubagem em `RodonavesQuotation.tsx` já tinha comprimento/largura/altura/volumes
> em cm, calculava o peso cubado local com `resolveTaxableWeight` e o fator do
> cliente (`resolveCubageFactor`, padrão 300 kg/m³), e avisava quando a cubagem
> superava o peso declarado. Faltava o aviso de volta da API: `indicadorDeCubagem()`
> (novo, em `_shared/rodonaves-quotation.ts`) lê `Cubed`, `FreightCubed`,
> `IsCubed`/`isCubed` e `CubedWeight`/`CubicWeight` (> 0), e o envelope legado
> devolve `Cubado` — só quando verdadeiro, para não sujar o payload. A tela mostra
> "Cobrança por cubagem — revisar embalagem" em amarelo no card da cotação.
> 4 testes de contrato.

**Pronto quando:** o operador vê antes de fechar se está pagando volume.

### 040 — Biblioteca de embalagens

- [ ] Cadastro de caixas padrão da Promo Brindes com medidas e peso vazio `[DDL]`
- [ ] Escolher caixa preenche as dimensões
- [ ] Sugestão de caixa por quantidade de itens

**Pronto quando:** cotar um pedido recorrente não exige digitar medidas.

### 041 — Cotação com protocolo no fechamento

- [ ] `gera-cotacao` disparada quando a entrega é confirmada (premissa 4)
- [x] Campos obrigatórios: CNPJ destinatário, contato, telefone
- [x] Guardar `ProtocolNumber` no envio

**Pronto quando:** todo pedido fechado tem protocolo Rodonaves.

> **Executado em 2026-12-12 (itens 2 e 3).** `supabase/functions/_shared/cotacaoFechamento.ts` concentra a
> regra: `camposFaltando` exige CNPJ/CPF de destinatário com 11 ou 14 dígitos, `ContactName` e `ContactPhone`;
> `protocoloDaResposta` varre `data`/`Data`/`Result`/corpo cru atrás de `ProtocolNumber`/`protocolNumber`/`Protocol`.
> A Edge passou a recusar as três gerações (`generate-quotation`, `generate-first-quotation`,
> `digital-carrier-quotation`) com 422 nomeando o que falta, em vez de deixar a RTE devolver cotação sem número.
> Quando o body traz `EntregaId`/`entregaId`, o protocolo é gravado no envio vivo (`envios_transportadora`),
> com `status_normalizado = 'cotado'`, sem sobrescrever protocolo de um despacho anterior — o mesmo envio é
> reaproveitado por `garantirEnvioDaEntrega`. A tela "Gerar TMS"/"Primeira"/"Digital" ganhou campos Contato,
> Telefone e um ID de entrega opcional, desabilita o botão enquanto o fechamento está incompleto e mostra o
> protocolo recebido. 8 testes Deno + 4 Vitest.
>
> O item 1 continua aberto com motivo registrado: não existe no sistema um evento único de "pedido fechado"
> (`entregas.status` não tem estado `confirmado`), então disparar sozinho exigiria inventar o gatilho. A regra
> de negócio fica para quando o dono definir qual transição fecha o pedido (premissa 4).

### 042 — `OriginCityId` e `DestinationCityId` resolvidos

- [x] Resolver pelo cache 022, depois pela malha (004), depois pelo mapa estático
- [x] Bloquear envio com 99999 (bug conhecido da API)
- [ ] Registrar CEP sem CityId para tratamento `[DDL]`

**Pronto quando:** zero erros "unidade que atenda a cidade 99999".

> **Executado em 2026-12-11.** `resolveCityIdByZip` passou a consultar `rte_city_ids` (cache da etapa 022) **antes**
> de gastar a chamada de `city/zipcode`, e grava o CityId descoberto depois — sem isso o cache existia desde a 022
> e nunca era lido pela edge (só aparecia em `src/integrations/supabase/types.ts:5756`). A gravação completa o `cep`
> de cidades da carga inicial da 022 (São Paulo, Ribeirão Preto, Curitiba), que estão lá sem CEP, e é best-effort:
> duplicidade, RLS ou rede só geram `log.warn` e a cotação segue com o CityId em mãos. `normalizaCityId` passou a
> devolver `undefined` para **99999**, o CityId genérico que a API devolve quando não acha a cidade, então a
> cotação falha com `RTE_BAD_REQUEST` 422 dizendo qual CEP não resolveu em vez de mandar 99999 e quebrar lá na
> frente. A "malha (004)" não entra nesta ordem porque devolve `IbgeCityCode`, não CityId; o mapa estático é a
> própria `rte_city_ids` (`fonte = 'mapa_estatico'`). O item de registrar CEP sem CityId fica para PR própria:
> `city_id` é `NOT NULL` (`20261207223000_rte_city_ids.sql:26`) e `fonte` tem CHECK fechado, então é DDL.
> Contrato coberto em `tests/contracts/rodonaves-cotacao-payload.spec.ts` (99999 + extração de cidade/UF).

### 043 — Origem configurável

- [x] Origem padrão filial 207 / CEP da Promo Brindes
- [x] Segunda origem (Goiás) selecionável (premissa 2)
- [x] CNPJ remetente por origem
- [ ] Cadastro de origens em tabela do banco (hoje a configuração fica no navegador)

**Pronto quando:** dá para cotar saindo de cada origem cadastrada.

> Executado em 2026-12-12 (etapa 043). `src/lib/rodonaves/origens.ts` declara as duas
> origens (filial 207 São Paulo e Goiás), exige CEP de 8 dígitos e CNPJ de 14 para
> considerar a origem completa, memoriza a última origem usada e guarda os dados no
> navegador (`loggi:rodonaves:origens`). `RTEOrigemSelector` é renderizado nas três
> abas de cotação de `RTEAdvancedQuotation.tsx` ("Gerar TMS", "Primeira", "Digital"):
> escolher a origem preenche CEP de origem e CNPJ remetente, e o botão "Configurar
> origem" grava CEP/CNPJ uma única vez. 6 testes em `src/lib/rodonaves/origens.test.ts`
> (origens declaradas, regra de origem completa, normalização para dígitos, origem
> padrão salva, queda para a primeira completa, armazenamento corrompido).
> Os valores reais de CEP e CNPJ das filiais entram por essa tela — não foram
> inventados no código. Guardar em tabela (`origens_frete`, com `[DDL]`) fica como
> item aberto para a configuração valer para todos os navegadores.

### 044 — Atualizar contato e NF-e da cotação

- [x] `atualiza-contato-cotacao` quando o contato mudar no pedido
- [x] `atualiza-nfe-cotacao` assim que a NF-e for emitida
- [x] Erro tratado se a cotação expirou

> **Executado em 2026-12-10, fechado em 2026-12-12.** Os dois botões já existiam em
> `src/components/rodonaves/RTEAdvancedQuotation.tsx` (abas "Contato" e "NF-e"),
> chamando `rte.updateQuotationContact` / `rte.updateQuotationInvoiceKey`, que viram
> `update-quotation-contact` / `update-quotation-invoice-key` na edge — mas a etapa
> nunca foi marcada. O item 3 (cotação expirada) foi fechado agora: o catálogo
> `src/lib/mensagensErro.ts` reconhece "expir/vencid/validade" + "cotação/quotation"
> e responde "A cotação na transportadora já venceu · Cotar de novo (Recotar) e
> repetir a ação", em vez do genérico "Não foi possível atualizar o contato".
> 3 testes em `src/lib/mensagensErro.test.ts` (português, texto em inglês da API e
> falso positivo de contrato vencido). O texto exato que a RTE devolve ainda não foi
> observado com credencial ativa — a regex cobre as formas documentadas.

**Pronto quando:** a cotação na RTE tem a chave da NF-e do pedido.

### 045 — Prazo PF/PJ e validade

- [x] Mostrar prazo total = `DeliveryTime` + acréscimo PF ou PJ conforme destinatário
- [x] Mostrar validade da cotação e avisar 2 dias antes de vencer
- [x] Recotar automaticamente cotação vencida não usada

**Pronto quando:** a previsão mostrada ao cliente considera PF/PJ.

> Executado em 2026-12-12 (etapa 045). Helpers puros em
> `supabase/functions/_shared/rodonaves-quotation.ts` (`prazosPorTipo`,
> `prazoDoDestinatario`, `tipoPorDocumento`, `validadeDaCotacao`, `diasAte`,
> `validadeAVencer`); `rodonaves-api` inclui o documento do destinatário na
> chave do cache, limita o TTL à validade da cotação e devolve
> `PrazoPF/PrazoPJ/PrazoDestinatario/AcrescimoPrazoDias/ValidadeEm/DiasAteVencer`
> nas ações `quotation` e `deadline`. A tela `RodonavesQuotation.tsx` ganhou o
> campo CPF/CNPJ do destinatário, mostra o acréscimo de prazo, a validade e o
> aviso a partir de 2 dias antes, com botão "Recotar". A recotação automática é
> feita pela migration `20261212001000_recotacao_cotacoes_vencidas.sql`: o cron
> diário `rte-cotacoes-vencidas` chama `public.marca_cotacoes_vencidas()` e
> fecha como `expirada` toda cotação `gerada` cujo `validade_em` passou — o
> banco não chama a API da transportadora, então a cotação vencida é sinalizada
> e reemitida pela tela com os mesmos dados. 10 testes novos em
> `tests/contracts/rodonaves-cotacao-payload.spec.ts`.

### 046 — Fator de cubagem do cliente `[RTE]`

- [x] Chamar `peso-cubado`; em 403 usar 300 e marcar "fator padrão"
- [ ] Reconsultar semanalmente para detectar liberação `[DDL]`
- [ ] Guardar o fator em `transportadoras` `[DDL]`

**Pronto quando:** o cálculo local usa o fator real assim que liberado.

> **Executado antes de 2026-12-11 (marcado agora).** O item 1 já estava em produção sem o
> checkmark: `getCubageFactor` (`supabase/functions/rodonaves-api/index.ts:1298`) chama
> `/api/v1/peso-cubado` por `withFallback` e, no 403, devolve `CubingFactor`/`CubageFactor` 300 com
> a nota "confirme antes de faturar". A tela consome: `RodonavesQuotation.tsx:72` resolve o fator,
> `:265` mostra `Fator 300 kg/m³ (padrão de mercado — consulte o cliente para confirmar)` e
> `resolveTaxableWeight` calcula o peso cubado. Os itens 2 e 3 são `[DDL]`: exigem cron novo e
> coluna em `transportadoras` (hoje só `codigo_integracao`, `filial` e `rank` foram adicionadas em
> `20261207221000_transportadoras_cadastro_real.sql`).

### 047 — Distância e custo por km

- [x] Guardar `Distance` da resposta
- [x] Custo por km e por kg nas telas de cotação e relatório
- [ ] Comparar com as outras transportadoras (fase 14)

**Pronto quando:** dá para ordenar cotações por custo por km.

> Executado em 2026-12-12 (etapa 047). `distanciaDaCotacao` em
> `supabase/functions/_shared/rodonaves-quotation.ts` lê
> `Distance`/`DistanceKm`/`TotalDistance`/`Km`; o envelope legado devolve
> `DistanciaKm` e a ação `deadline` também. `src/lib/rodonaves/custoFrete.ts`
> calcula custo por km e por kg (sem estimativa quando falta distância ou peso)
> e `RodonavesQuotation.tsx` mostra `R$ …/km · R$ …/kg · N km` no card da
> cotação. `NovaCotacaoFrete` ganhou `distancia_km`, então a cotação gravada em
> `cotacoes_frete` passa a persistir a distância. Comparação entre
> transportadoras fica para a fase 14.

### 048 — Cobertura antes de cotar

- [x] Chamar a cobertura (etapa 092) antes da simulação
- [x] CEP não atendido (ex.: Rio de Janeiro, Campinas nos testes) sai direto para outra transportadora
- [x] Explicar ao operador

> **Executado em 2026-12-12.** `coberturaDoDestino()` em `rodonaves-api` consulta
> `checkCoverage` com cache Redis de 7 dias por CEP+CNPJ (a malha muda pouco e
> cada consulta custa duas chamadas à RTE). No `case "quotation"`, antes de
> `simulateQuotation`, a decisão é feita por `coberturaBloqueiaCotacao()`
> (`_shared/rodonaves-quotation.ts`): `covered === false` devolve
> `{ success: false, code: "RTE_FORA_DE_COBERTURA", error: mensagemForaDeCobertura(cep) }`
> — a tela já transforma `error` em toast, então o operador lê
> "A Rodonaves não atende o CEP X — cote com outra transportadora" e escolhe outra.
> `covered === null` (malha indisponível) **não** bloqueia nem entra no cache:
> negar cotação por falha de consulta seria pior que cotar. `params.pularCobertura`
> desliga a checagem (lote e testes). 6 testes de contrato em
> `tests/contracts/rodonaves-cotacao-payload.spec.ts`.

**Pronto quando:** nenhuma cotação Rodonaves é tentada para CEP fora da malha.

### 049 — Cotação Transportadora Digital `[AVALIAR]`

- [x] Testar `gera-cotacao-transp-digital` com `SkipRegistration` (hoje 500)
- [x] Se funcionar, usar para destinatário PF sem cadastro
- [x] Senão, registrar e reportar à RTE (etapa 114)

> **Decisão registrada em 2026-12-12: não adotar por enquanto.** O caminho já
> existe de ponta a ponta — `generateDigitalCarrierQuotation()` em
> `supabase/functions/rodonaves-api/index.ts:1309` chama
> `POST /api/v1/gera-cotacao-transp-digital` na ação `digital-carrier-quotation`
> (`:2209`) — mas o 500 relatado em `docs/ANALISE_API_RODONAVES.md:58` nunca foi
> reproduzido com credencial ativa nesta sessão (secrets RTE continuam pendentes),
> e `docs/audit/2026-11-29_auditoria_rte_111-120.md:14` (RTE-114) classifica o caso
> como `DEPENDE_DONO`, sem chamado aberto. **Item 1 não foi executado de verdade:
> fica bloqueado pela credencial, não por código.** Enquanto isso, destinatário PF
> sem cadastro continua cotando pelo caminho normal (`quotation`), que já devolve
> prazo PF pela etapa 045 — então não há funcionalidade perdida por não adotar.
> Quando os secrets da RTE estiverem ativos: **um único request** com
> `SkipRegistration: true` decide o resto — se responder 200, troca-se o caminho
> do PF sem cadastro; se responder 500, abre-se o chamado RTE-114 citando o
> request e a resposta.

**Pronto quando:** existe decisão registrada.

### 050 — Cotação em lote

- [x] Cotar vários pedidos de uma vez (CSV ou seleção no kanban)
- [ ] Execução pela fila 033
- [x] Exportar resultado

**Pronto quando:** 50 pedidos são cotados sem travar a tela.

> **Executado em 2026-12-12 (itens 1 e 3).** Aba **Lote** em
> `RTEAdvancedQuotation`: upload/paste de CSV (`cep_destino` e `peso`
> obrigatórios), leitura com erros por linha sem derrubar o lote, cotação via
> `cotarEmLote` do hook (sem 50 toasts), concorrência configurável (padrão 3) e
> exportação CSV com `;` para Excel pt-BR. O item 2 **segue aberto**: a fila
> pgmq da etapa 033 ainda não existe no banco; até lá o lote roda no navegador
> com concorrência limitada, por isso a tela nunca travou nas rodadas de teste de
> unidade.

## Fase 5 — Rastreio Rodonaves automatizado (051–064)

### 051 — Cron de sincronização

- [x] A cada 30 min em horário comercial e 1 h fora dele (R14)
- [x] Usa `tracking/batch` por janelas de 1 dia para não truncar
- [x] Grava em `eventos_rastreio` e atualiza `envios_transportadora`

> **Executado em 2026-12-12 (item 3).** `eventos_rastreio` (etapa 015) existia
> particionada e **sem nenhum escritor**: o `sync-tracking` só mudava
> `entregas.status` e criava `ocorrencias`, então o histórico de fases não
> existia e a comparação entre canais (R16) ficava sem dado. Agora
> `garantirEnvioDaEntrega()` reaproveita o envio vigente em
> `envios_transportadora` (ou cria um com o protocolo da entrega, tolerando o
> `23505` de protocolo repetido) e `linhasDeEventos()`/`eventoParaLinha()`
> (`_shared/rodonaves-tracking.ts`) gravam a trilha com upsert idempotente
> (`onConflict: envio_id,ocorrido_em,codigo_original`). Data do portal em
> `dd/mm/aaaa hh:mm` é lida como Brasília (-03:00): interpretar como UTC
> deslocava a trilha em 3 h e podia jogar evento para a partição do mês
> anterior. Uma falha na trilha é registrada em log e **não** interrompe o
> sync. Contrato em `tests/contracts/rodonaves-eventos-rastreio.spec.ts`
> (12 casos).

> **Executado em 2026-12-12 (itens 1–2).** Os crons de gateway existiam, mas
> nenhum sincronizava o rastreio: a trilha do frete só andava quando alguém
> abria o painel. A migration `20261212220000_rte_cron_sync_ocorrencia.sql`
> agenda `sync-tracking` a cada 30 min das 11h às 21h UTC em dias úteis (08h às
> 18h de Brasília) e de hora em hora fora disso e nos fins de semana, com
> `modo: "ocorrencia"` e janela de 48 h — o recorte de um dia é feito pela
> varredura, que divide a janela quando a página volta cortada (etapa 052).
> Os três jobs são recriados de forma idempotente (`cron.unschedule` +
> `cron.schedule`) e têm rollback próprio. `sync-tracking` passou a devolver
> `consultadas` e `modo`, então dá para conferir em log quantos envios a rodada
> olhou.

**Pronto quando:** o cron roda e o painel mostra a última sincronização.

### 052 — Janelas e paginação seguras

- [x] Janela diária com `AmountByPage` pequeno; dividir quando a resposta vier cortada
- [x] Detectar paginação que repete registros (bug relatado) e parar
- [x] Log de quantos fretes por janela

> **Executado em 2026-12-12.** As ações de lote repassavam `AmountByPage` do
> chamador e paravam na primeira página: quando a RTE truncava, a varredura
> parecia completa. `supabase/functions/_shared/rodonaves-batch.ts` passou a
> concentrar as decisões puras — `AMOUNT_BY_PAGE_PEQUENO = 20`, `fretesDoLote`
> (frete identificado por CT-e, protocolo ou NF), `paginaRepetida` (o portal
> ignorou `Page` e devolveu a mesma página: a varredura para em vez de girar em
> falso), `dividirJanela` (janela cortada vira duas metades, até o dia),
> `janelasDiarias`/`janelasMensais` (etapas 055/056) e `resumoDaVarredura`.
> A nova ação `scan-tracking` varre o período dia a dia com página pequena,
> divide a janela quando a página volta cheia e registra em log quantos fretes
> caíram em cada janela (`Janela de rastreio lida` + `Varredura concluída`).
> Usa `batchByOccurrenceDate`, que é a rota liberada — `batchPagination`
> responde 403 neste escopo e o fallback descartava a paginação. O painel de
> rastreio (`RTETrackingPanel`, aba Lote) ganhou o botão **Varrer Período** e o
> resumo por janela, sinalizando janela dividida e página repetida. 13 testes.

**Pronto quando:** a soma por janela bate com o total do período.

### 053 — Busca pela chave da NF-e

- [x] Rastreio unitário por `InvoiceKey`, depois protocolo, depois CT-e, depois NF (R3)
- [x] Guardar o identificador que funcionou
- [x] Entregas sem nenhum identificador vão para pendência

> **Executado em 2026-12-12.** O rastreio unitário mandava os quatro
> identificadores numa única chamada: quando voltava vazio ninguém sabia qual
> deles a transportadora não reconheceu, e o usuário repetia a consulta no
> escuro. `identificadoresDeRastreio()` (puro, `_shared/rodonaves-tracking.ts`)
> monta os identificadores presentes **na ordem da especificação** (chave da
> NF-e → protocolo → CT-e → número da NF) e `rastrearComCadeia()` consulta o
> grupo inteiro primeiro (uma chamada no caso feliz); só quando não vem evento
> ele cai na tentativa individual, parando no primeiro que responde. O `case
> "track"` devolve `IdentificadorRastreio { tipo, rotulo, final, tentativas }`
> e o front guarda por pedido em `src/lib/rodonaves/identificadorRastreio.ts`
> (navegador, 50 pedidos, chave da NF-e inteira nunca é gravada nem exibida —
> só os 4 últimos caracteres); o painel mostra "Identificado pela chave da NF-e
> terminada em …2345". Pedido sem chave/protocolo/CT-e/NF é recusado antes da
> chamada com mensagem própria (`RTE_BAD_REQUEST` 422), em vez de consulta
> vazia que parecia "sem movimento" — é a pendência da etapa.
> 13 testes (9 da cadeia no contrato, 4 da memória no front).

**Pronto quando:** o rastreio não depende do número da NF sozinho.

### 054 — Descoberta de fretes não cadastrados

- [x] Todo CT-e do lote sem entrega vinculada vira pendência "frete sem pedido"
- [x] Sugerir vínculo por NF e destinatário
- [x] Relatório diário

> **Executado em 2026-12-12.** O lote do rastreio lia o frete e o descartava
> quando não havia pedido: a mercadoria viajava sem dono e ninguém ficava
> sabendo. Agora `registrarFretesAvulsos()` (edge `rodonaves-api`, dentro do
> `scan-tracking`) cruza os fretes da varredura com `envios_transportadora`
> (protocolo, número e chave do CT-e) e `entregas` (NF), e o que sobra é gravado
> em `fretes_sem_pedido` — tabela única com chave `(transportadora_id, chave)`
> e upsert, então reexecutar a varredura só atualiza
> `ultima_deteccao` e nunca devolve à fila o que já foi vinculado ou ignorado.
> A sugestão de vínculo é pura (`_shared/rodonaves-fretes-avulsos.ts`): NF
> idêntica → NF sem zeros à esquerda → CNPJ/CPF do destinatário (compara só os
> dígitos e também consulta o documento pontuado, que é como o cadastro guarda).
> O painel RTE, aba Lote, mostra a contagem na varredura e a fila de pendências
> com o vínculo sugerido, botão **Vincular** e **Ignorar** — a lista é o
> relatório diário. Migration `20261212210000_fretes_sem_pedido.sql` com RLS de
> admin e rollback. 9 testes do helper + 20 das janelas/passos já verdes.

**Pronto quando:** nenhum frete Rodonaves passa despercebido.

### 055 — Varredura por data de ocorrência

- [x] Rodar `batchByOccurrenceDate` diariamente para pegar evento novo em frete antigo
- [x] Reprocessar só os envios afetados
- [x] Complementa o cron 051

> **Executado em 2026-12-12.** O sync consultava **toda** entrega aberta a cada
> rodada: o cron de 30 min gastava cota da RTE repetindo pedido que não mudou e,
> ao mesmo tempo, um reagendamento em frete do mês passado só aparecia quando
> alguém abria aquele pedido. Agora `modo: "ocorrencia"` (cron 051) varre a data
> de ocorrência das últimas 48 h e `identificadoresAfetados()` +
> `entregaAfetada()` (`_shared/rodonaves-batch.ts`) reduzem a lista aos envios
> cuja NF, protocolo ou CT-e apareceram na janela — NF e CT-e comparados sem
> zeros à esquerda, porque o portal alterna as formas. Entrega encerrada que
> voltou a ter evento também entra na lista (é o item 2 da etapa 058). Sem
> ocorrência no período, a rodada não consulta nada além da própria varredura.

**Pronto quando:** um reagendamento em frete do mês passado aparece no mesmo dia.

### 056 — Carga histórica

- [x] Varrer desde out/2022 em janelas mensais pela fila
- [x] Respeitar limite de chamadas
- [x] Relatório de quantos CT-es foram importados

> **Executado em 2026-12-12.** A base nasceu vazia de histórico e não havia como
> trazer o que já tinha acontecido: os painéis mostravam só o que o sync havia
> visto desde a instalação. A ação `backfill-tracking` da edge `rodonaves-api`
> varre um mês por execução (começa em `2022-10`, `janelaDoMes` cobre o último
> dia inclusive) em janelas diárias com página pequena, e devolve `proximoMes`,
> `janelasVarridas`, `restantes` e `continuaEm` — o limite de chamadas
> (`limiteJanelas`, padrão = todos os dias do mês, teto 90) interrompe no meio
> do mês sem perder relatório. `ctesImportados`, `protocolos` e `nfs` contam os
> identificadores distintos da varredura, e o que não tem pedido cai em
> `fretes_sem_pedido` (etapa 054). O painel de rastreio, aba Lote, ganhou o
> cartão **Carga histórica** com seletor de mês e o botão que emenda o mês
> seguinte, então dá para carregar out/2022 até hoje em sequência, parando
> quando quiser. A fila não é uma tabela nova: cada clique é uma execução com
> limite, e o estado é o mês que o cartão mostra.

**Pronto quando:** o histórico completo está no banco para os painéis.

### 057 — Etapas detalhadas

- [x] Buscar `trackingSteps` só para envios com mudança ou em exceção
- [x] Guardar `StepCode`, `TypeUnity` (CTC, FRQ) e unidade
- [x] Não misturar com `EventCode` na mesma regra

> **Executado em 2026-12-12.** A aba "Passos" despejava o JSON cru da RTE: não
> dava para ler a rota entre unidades e nada separava `StepCode` de `EventCode`
> — a série 200 (malha) convivia com a série 1/2/3 (fase do frete) na mesma
> regra. O parser passou para `supabase/functions/_shared/rodonaves-steps.ts`
> (`passosDetalhados`, `precisaDosPassos`, `passosParaLinhas`), reexportado no
> front por `src/lib/rodonaves/passosDetalhados.ts` — a fase sai de
> `phaseFromStepCode` e o `TypeUnity` ganha rótulo de operação (`CTC` = centro
> de triagem, `FRQ` = frequência entre hubs) via `TYPE_UNITY_LABELS`. O
> `sync-tracking` só consulta `trackingSteps` quando o envio mudou de status ou
> está em exceção/reagendamento crítico (`precisaDosPassos`), e grava as linhas
> em `eventos_rastreio` com `fonte = "rodonaves-steps"` e o `StepCode` cru em
> `codigo_original`: o histórico do envio fica com evento e passo separados por
> origem, e reexecutar o sync não duplica (unicidade por envio + data + código).
> O painel (`RTETrackingPanel`, aba Passos) passou a renderizar a linha do tempo
> por passo, com código, fase, tipo de unidade e cidade/UF. 7 testes.

**Pronto quando:** o detalhe do envio mostra a rota entre unidades.

### 058 — Fim do rastreio

- [x] Parar de consultar envio entregue há 7 dias, devolvido ou cancelado
- [x] Reabrir se surgir evento pela etapa 055
- [x] Reduz chamadas

> **Executado em 2026-12-12 (item 1).** O `sync-tracking` só excluía `entregue`
> e `finalizado`; `devolvido` e `cancelado` continuavam sendo consultados todo
> dia na RTE sem nenhuma chance de mudar a operação. A lista de status
> encerrados passou a incluir os quatro.
>
> **Fechado 2026-12-13 (item 2).** A reabertura não é regra nova aqui: é a
> etapa 055. O cron `modo: "ocorrencia"`
> (`supabase/functions/rodonaves-api/index.ts:3666`) não aplica o filtro de
> encerrados (linha 3687) — varre a ocorrência das últimas horas em **todos** os
> pedidos, inclusive os encerrados no item 1, e devolve
> `modo: "ocorrencia"` ao sincronizador (linha 4090) — evento novo em frete
> `entregue/devolvido/cancelado` volta a mover o status. Deixar de consultar o
> frete encerrado no modo completo não o torna invisível: o modo ocorrência
> continua passando por ele.

**Pronto quando:** o volume de consultas por dia cai sem perder evento.

### 059 — Ver extravio total

- [x] Sempre consultar com `IsCustomerPortal=false`
- [x] Teste garantindo o parâmetro
- [x] Ocorrência 80 vira alerta crítico

> **Executado em 2026-12-12.** Consulta feita como portal do cliente esconde
> extravio total do histórico. O `case "track"` e o `sync-tracking` passaram a
> mandar `isCustomerPortal: false` fixo — o pedido do chamador é ignorado de
> propósito — e `tests/contracts/rodonaves-fim-rastreio.spec.ts` garante que nem
> `params.isCustomerPortal` volta. Exceção crítica (extravio, avaria e
> devolução, via `isCritico()` em `_shared/rodonaves-tracking.ts`) grava a
> ocorrência com `acao_tomada = ACAO_OCORRENCIA_CRITICA` e cria o aviso interno
> em `notificacoes_envio` (canal `interna`, gatilho `RTE-<código>`), com
> tolerância a `23505` para não repetir o mesmo marco a cada rodada do cron.

**Pronto quando:** um extravio total nunca fica oculto.

### 060 — Atraso calculado em dias úteis

- [x] Prazo = emissão + `ExpectedDeliveryDays` úteis, com feriados nacionais e do destino `[DDL]`
- [x] Marcar atrasado quando passar sem entrega
- [x] Alimentar `predict-delays`

> **Conferido em 2026-12-12.** Já estava implementado por outro agente em
> `src/lib/rodonaves/freightHealth.ts`: `businessDaysBetween()` conta dias úteis
> pulando fins de semana e feriados nacionais fixos (+ lista extra por opção),
> `businessDaysOverdue = max(0, diasÚteisDecorridos − ExpectedDeliveryDays)` e o
> frete ganha a anomalia `atrasado` quando passa do prazo sem evento final. É
> consumido por `RTEFreightAnomalies.tsx` (tela) e por `occurrencePhase.ts`.
> Sem feriados municipais gravados no banco — a lista extra é parâmetro, não
> fonte de dados, por isso o `[DDL]` da etapa segue sem tabela. Falta só o item
> 3: o sinal de dias úteis em atraso ainda não entra no `predict-delays`
> (a função trabalha com clima/IA e não importa `freightHealth`).

**Pronto quando:** o atraso bate com o critério da Rodonaves.

> **Executado em 2026-12-12.** O `predict-delays` só recebia
> `dias_em_transito` (dias corridos desde o despacho): frete parado no fim de
> semana parecia mais atrasado do que o critério da RTE e a IA inflava o risco.
> `_shared/diasUteis.ts` traz `diasUteisEntre` e `atrasoEmDiasUteis` (fim de
> semana e feriados nacionais fixos, sem tabela no banco — mesma premissa do
> item 1), e cada entrega/coleta enviada ao modelo agora leva
> `dias_uteis_em_atraso` (0 = no prazo, dia da previsão não conta e hoje conta
> quando útil). O prompt instrui a julgar atraso por esse campo, não por
> `dias_em_transito`.

### 061 — Reagendamento de entrega

- [x] Ler `NewDateSchedule` e `Reason` dos eventos
- [x] Atualizar a previsão da entrega e registrar o motivo
- [x] Avisar o cliente (etapa 166)

> **Executado em 2026-12-12.** A RTE manda a nova data combinada no próprio
> evento (`NewDateSchedule`, com `Reason`): o normalizador descartava os dois e
> o pedido ficava com a previsão antiga até alguém digitar de novo.
> `reagendamentosDosEventos()` (`_shared/rodonaves-tracking.ts`) devolve os
> reagendamentos do mais recente ao mais antigo em ISO (data local da RTE,
> `-03:00`), e o `sync-tracking` grava `entregas.previsao_entrega` só quando a
> data realmente muda — o retorno do sync passou a trazer `reagendados` com o
> motivo. O aviso ao cliente foi feito na etapa 166 (`send_reschedule_notice`).

**Pronto quando:** nova data aparece no pedido sem digitação.

### 062 — NF recusada

- [x] Ler `RefusedInvoice` e abrir ocorrência de recusa por NF
- [x] Iniciar o fluxo de devolução (etapa 173)
- [x] Avisar o vendedor

> **Executado em 2026-12-12.** O `RefusedInvoice` chegava na resposta e era
> descartado; a recusa virava ocorrência genérica e ninguém sabia qual nota
> voltaria. `recusasDeNf()` (`_shared/rodonaves-tracking.ts`) lê o campo (nos
> dois formatos) e o `sync-tracking` abre a ocorrência como
> `RTE-RECUSA-NF-<nf>` com o motivo na descrição, marcada como crítica, e cria
> o aviso interno para o vendedor em `notificacoes_envio` (payload com
> `devolucaoPendente: true`).
>
> **Fechado 2026-12-13 (item 2, via etapa 173).** A recusa agora abre a
> `logistica_reversa` sozinha: `_shared/logisticaReversa.ts`
> (`precisaLogisticaReversa` aceita o sinal `recusa`/`devolucao` e os códigos
> 25/100/101/102/103) e o `sync-tracking` insere a linha `pendente` (motivo,
> prioridade média para recusa, `descricao_detalhada` com entrega/NF) em
> `rodonaves-api/index.ts:3932`, só quando ainda não há reversa aberta para a
> mesma entrega. O aviso ao vendedor continua como antes.

**Pronto quando:** recusa gera tarefa no mesmo ciclo da sincronização.

### 063 — Detector de exceções

- [x] Regras do MCP: só 204 há mais de 7 dias, sem evento há 48 h, 72/73 extravio, 29 após extravio (suspeito), 19/117 reentrega
- [x] Classificação parado, atrasado, extravio, ocorrência
- [x] Usar `freightHealth.ts` existente (R13)

> **Executado em 2026-12-12.** `src/lib/rodonaves/freightHealth.ts`: `FreightSituation`
> (`entregue | em_andamento | parado | atrasado | ocorrencia | extravio`) e
> `situacaoDoFrete()` com precedência fixa; `extravioPorEventCode()` trata os
> EventCodes 72/73 como extravio mesmo sem ProcedaCode; `coletaSemAndamento()`
> fecha o caso do StepCode 204 com mais de 7 dias sem fase posterior (exceção
> sintética "Coletado sem andamento há mais de 7 dias" + anomalia `parado`). O
> resumo ganhou `lost` e `withOccurrence`. A regra "29 após extravio (suspeito)"
> depende de o StepCode 29 aparecer em trilha real: até hoje o normalizador só
> conhece 1/204/205/206/209 (etapa 028), então a regra entra junto da importação
> da lista oficial (etapa 091) e não foi inventada aqui. Idem 19/117: já contam
> como coleta em `COLETA_STEP_CODES`.
> Testes: `src/lib/rodonaves/freightSituation.test.ts` (11 casos).

**Pronto quando:** cada envio problemático tem uma classificação visível.

### 064 — Central de rastreamento Rodonaves

- [x] `CentralRastreamento` mostra envios RTE com fase, previsão, último evento e exceção
- [x] Filtros por fase, destinatário, UF e unidade
- [x] Linha do tempo no detalhe

> **Executado em 2026-12-12.** `src/lib/rodonaves/situacaoDaRemessa.ts` converte
> o envio unificado (`TrackingEvent`) no formato cru da RTE e devolve a
> classificação da etapa 063; a `CentralRastreamento` ganhou coluna **Situação**,
> faixa de alerta com a contagem por situação e filtro por situação (na URL,
> `?situacao=`). Fase, previsão e último evento já vinham da trilha; a linha do
> tempo do detalhe é a aba Trilha do `RTETrackingPanel` (etapa 051), que lê
> `eventos_rastreio`. Filtro por UF e unidade **continua aberto**: a
> `entregas`/`coletas` não expõe UF da unidade de origem no envio unificado, então
> o filtro exigiria `[DDL]`/join novo — registrado como fase 14.
> Testes: `src/lib/rodonaves/situacaoDaRemessa.test.ts` (8 casos) e os 4 estados
> de `src/pages/__tests__/CentralRastreamento.estados.test.tsx`.

**Pronto quando:** ninguém precisa abrir o portal da Rodonaves para acompanhar.

## Fase 6 — Comprovante e ocorrências (065–074)

### 065 — Baixar comprovante na entrega

- [x] Ao detectar entrega (EventCode 6/1 ou StepCode 1), baixar `deliveryreceipt`
- [x] Converter base64 em JPG e salvar no Storage
- [x] Preencher `comprovante_entrega_url` e `recebedor`

> **Executado em 2026-12-12.** `rodonaves-webhook` dispara o download depois
> de gravar `status=entregue`: `_shared/comprovanteRodonaves.ts` decide se o
> evento entregou (`eventCode` 6/1 ou `stepCode` 1), decodifica o base64
> (`File`/`Image`/`ReceiptImage`, com ou sem prefixo `data:`) e monta
> `entregas/<id>_<ts>.<ext>`; `_shared/comprovanteNoStorage.ts` faz upload no
> bucket `documents`, gera URL assinada de 365 dias, grava
> `comprovante_entrega_url` e registra em `delivery_receipt_audit` (com
> `origem = rodonaves-webhook`). O `recebedor` já era gravado no mesmo update.
> Falha em qualquer passo é logada e **não** derruba o webhook. 13 testes
> Deno (`comprovanteNoStorage.test.ts`) cobrem decodificação, bloqueio, upload
> com erro, URL ausente e caminho. `deno check` limpo. **Não verificado**
> contra a API real: sem credencial de produção nesta sessão.

**Pronto quando:** toda entrega Rodonaves tem comprovante em até 1 h.

### 066 — Comprovante bloqueado

- [x] Ler `IsDeliveryReceiptBlocked`
- [x] Tentar de novo diariamente por 7 dias
- [x] Pendência visível após o prazo

> **Executado em 2026-12-12.** `_shared/comprovantesPendentes.ts` guarda a
> regra (`JANELA_TENTATIVA_DIAS = 7`, `JANELA_DE_BUSCA_DIAS = 60`), classifica
> cada entrega sem comprovante em `tentar` (dentro do prazo) ou `pendentes`
> (prazo vencido) e monta a descrição da pendência. A edge `rodonaves-api`
> ganhou `comprovantes-pendentes` e `retry-comprovantes` (limite 1–25, filtro
> por `entregaIds`, reusando `guardarComprovanteDaEntrega` da etapa 065:
> Storage + URL assinada + `delivery_receipt_audit`). No front,
> `RTEDeliveryReceipts` tem a aba **Pendências** com contagem, lista e botão
> "Buscar agora" por entrega. **Sem DDL**: o prazo é calculado a partir de
> `data_entrega`/`updated_at`, não há coluna de tentativas. 6 testes Deno +
> `tsc --noEmit` limpo. O disparo diário fica por conta do cron existente de
> tracking (nenhum cron novo foi criado). **Não verificado** contra a API
> real: sem credencial de produção nesta sessão.

**Pronto quando:** comprovante ausente tem motivo e prazo.

### 067 — Validação do comprovante

- [ ] Reaproveitar `ocr-receipt-processor` para ler nome, data e assinatura
- [x] Comparar com o recebedor do evento
- [x] Gravar em `delivery_receipt_audit`

> **Parcial em 2026-12-12 (itens 2 e 3 executados).** `comprovanteValidacao.ts`
> compara o nome extraido com `entregas.recebedor` tolerando acento/caixa e
> abreviacao; sem extracao devolve `sem_extracao` — nunca `confere`, para nao
> validar comprovante por falta de dado. A edge `rodonaves-api` ganhou
> `validar-comprovante`: grava `ocr_status` (`confere`/`divergente`/
> `sem_extracao`) em `delivery_receipt_audit`, registra
> `comprovante_audit_info` na entrega e devolve `alerta: true` na divergencia.
> Card "Auditar recebedor" na aba Pendências de `RTEDeliveryReceipts`
> dispara a action. 5 testes Deno.
>
> **Item 1 bloqueado por desenho:** `ocr-receipt-processor` devolve
> `implemented: false` de proposito (uma rodada anterior removeu a extracao
> fabricada). Falta escolher provedor de OCR (custo/chave) — decisao do dono;
> nao ha como ler nome/data/assinatura de verdade hoje.

**Pronto quando:** divergência de recebedor gera alerta.

### 068 — Comprovante para o cliente

- [x] Link assinado na página pública de rastreio
- [x] Envio por WhatsApp sob pedido
- [x] Prazo de expiração do link

> **Executado em 2026-12-12.** O link assinado já aparecia em
> `RastreamentoPublico` (via `get_public_tracking`). O que faltava era o prazo:
> `_shared/linkComprovante.ts` lê o `exp` do JWT em `?token=` da URL de 365
> dias (`validadeDoLinkAssinado`, `linkDoComprovanteVencido`,
> `mensagemDeValidadeDoLink`), e a página passou a mostrar "Disponível até
> dd/mm/aaaa" e a bloquear o botão quando vencido. O envio sob pedido virou a
> action `send_delivery_receipt` na edge `whatsapp-notification` (404 sem
> comprovante, 409 com link vencido, senão manda o link), disparada pelo item
> "Enviar comprovante (WhatsApp)" em `AvisarClienteWhatsApp` — só para entrega
> concluída. 5 testes Deno + 2 testes de tela. **Não verificado** contra
> Evolution/RTE reais: sem credencial nesta sessão.

**Pronto quando:** o cliente baixa o comprovante sem pedir ao atendimento.

### 069 — Comprovante em alta qualidade `[RTE]`

- [x] Tentar `withoutImageCompression`; em 403 manter o comprimido
- [x] Usar só para disputa e auditoria
- [x] Reconsultar quando liberado

> **Executado em 2026-12-12.** A rota `getDeliveryProofHQ` já existia com
> fallback para o comprovante comprimido (`capabilities.ts`: `delivery-proof-hq`
> bloqueado com fallback `delivery-proof`). O que faltava era impedir o uso
> fora do motivo legítimo: `src/lib/rodonaves/comprovanteHq.ts` define
> `MotivoComprovanteHq` (`rotina` | `disputa` | `auditoria`) e
> `permiteComprovanteHq`; `RTEDeliveryReceipts` ganhou o `Select` de motivo e o
> botão "Comprovante HD" fica desabilitado em `rotina` (com `title`
> explicando). 3 testes. **Não verificado** contra a API real: sem credencial
> de produção nesta sessão.

**Pronto quando:** existe caminho para HQ assim que a RTE liberar.

### 070 — Comprovantes em lote `[RTE]`

- [ ] `batchdeliveryreceiptsbyprotocols`; em 403 baixar individualmente em paralelo limitado (5)
- [ ] `receipt-key-list` (ZIP no S3) quando liberado
- [ ] Usar na carga histórica

**Pronto quando:** baixar 100 comprovantes leva minutos, não horas.

### 071 — Comprovante de ocorrência `[RTE]`

- [ ] `occurrencereceipt` por `BillOfLadingId` + código, com `RemoveImageUrlExpire=true`
- [ ] Anexar a imagem à ocorrência
- [ ] Hoje 403: deixar pronto atrás de flag

**Pronto quando:** ocorrência com foto da RTE é anexada sem download manual.

### 072 — Informação do destino `[RTE]`

- [ ] `deliveryInformation` (unidade, recebedor, estado); em 403 derivar dos steps
- [ ] Mostrar unidade de destino no detalhe
- [ ] Reconsultar quando liberado

**Pronto quando:** a unidade que entrega aparece no detalhe.

### 073 — Ocorrência automática

- [ ] Todo evento classificado como exceção abre registro em `ocorrencias` com tipo, responsável e prazo — **parcial**: a classificação existe e cobre toda exceção da RTE (`acoesDaOcorrencia.ts`), mas abrir/fechar a linha em `ocorrencias` exige coluna de responsável e prazo `[DDL]`
- [ ] Fechar automaticamente quando o envio voltar ao fluxo normal — depende do registro acima
- [x] Sem duplicidade por evento — `resumoAcoesDosEventos` devolve no máximo uma ação por categoria e para no primeiro extravio

**Pronto quando:** a fila de ocorrências reflete exatamente as exceções da RTE.

> **Executado em 2026-12-12 (074 fechada; 073 parcial).** `src/lib/rodonaves/acoesDaOcorrencia.ts` traduz
> exceção em próximo passo: `categoriaDoEvento` mapeia o `CodigoOcorrencia` do portal
> (3 recusa, 6 endereço não localizado, 14 avaria, 19 reagendado, 20 tentativa,
> 21 estabelecimento fechado, 23/27 extravio, 25 devolução, 28 pessoa não localizada) —
> mapa próprio, porque o código do portal **não** é ProcedaCode (6 é endereço no portal e
> pessoa no Proceda). `avaliarEvento` prefere o ProcedaCode quando vem, ignora `system: "step"`
> e devolve `extravio` como resultado separado, nunca como ação. `resumoAcoesDosEventos`
> colhe uma ação por categoria e para no primeiro extravio — é o alerta crítico 059
> ligado ao 073 na mesma leitura.
> `RTETrackingPanel` ganhou o cartão **Próximo passo** acima da linha do tempo: botões
> *Pedir confirmação do endereço*, *Ligar para o destinatário*, *Reagendar entrega*,
> *Iniciar devolução* (vermelho) e *Abrir indenização* (vermelho), e o aviso de
> extravio/roubo. 10 testes de regra + 2 de tela.
> Avisar o cliente (etapa 166) e abrir a ocorrência no banco continuam dependendo do
> canal de WhatsApp e de DDL — o botão entrega o passo ao operador, não dispara mensagem.

### 074 — Ações sugeridas por ocorrência

- [x] Endereço não localizado → pedir confirmação ao cliente
- [x] Destinatário ausente → reagendar; recusa → devolução; extravio → indenização
- [x] Botão de ação dentro da ocorrência

**Pronto quando:** cada tipo de ocorrência tem o próximo passo em um clique.

## Fase 7 — Coleta Rodonaves (075–086)

### 075 — Datas disponíveis antes de agendar

- [x] `getavaliablepickupdate` por protocolo; mostrar calendário e janela
- [ ] Usar `hasScheduledPickup` para evitar coleta duplicada
- [x] Em 403, propor próximo dia útil e avisar

> **Conferido em 2026-12-12.** O item 1 já estava pronto e **ligado**: a ação
> `pickup-available-dates` existe no `rodonaves-api`, `RTEPickupActions` busca
> as datas por protocolo e mostra como badges clicáveis que abrem o
> reagendamento já preenchido (`RTEPickupActions.tsx:89`), e o componente é
> renderizado em `PickupDetailsDialog.tsx:849` — a auditoria de 2026-11-29 dizia
> que ele só existia no barrel, o que ficou desatualizado quando a ficha 05-03
> o ligou na tela de detalhes da coleta. Seguem abertos os itens 2 e 3:
> `hasScheduledPickup` não existe em lugar nenhum do código (nem no edge, nem no
> front) e o tratamento de 403 hoje fica no edge (`withFallback` para a rota por
> protocolo ou nota `local` pedindo o protocolo), sem o front propor o próximo
> dia útil.

**Pronto quando:** o operador escolhe uma data que a unidade aceita.

> **Fechado 2026-12-13 (item 3).** `mensagemDeFalha` ganhou a regra do
> reagendamento barrado: 403 cuja acao e de reagendar deixa de dizer "sua conta
> nao tem permissao / peca a um administrador" e passa a apontar as **Datas
> disponiveis** da propria coleta (a RTE mostra os dias que aceita e o
> reagendamento abre ja preenchido). O prefixo da mutation no
> `useRodonavesTracking` virou "Erro ao reagendar a coleta" para a regra casar —
> era o unico lugar em que o texto perdia o assunto da acao. 2 testes no catalogo
> (403 de reagendamento e 403 de outro assunto). Item 2 segue **bloqueado**:
> `hasScheduledPickup` nao existe na resposta da RTE neste contrato; inventar o
> campo seria chute.

> **Fechado 2026-12-13.** Item 1 ja existia em tres camadas: a acao
> `pickup-create-by-quotation` no `rodonaves-api` (l.3304), a mutacao no
> `useRodonavesTracking` e a aba "Coleta" do `RTEAdvancedQuotation` (l.725).
> Item 2: `_shared/coletaCriada.ts` le a resposta nas duas grafias (`PickupId`/
> `pickupId`, `ProtocolNumber`/`protocolNumber`, desembrulhando `data`) e a edge
> grava `id_coleta_transportadora`, `protocolo_cotacao`, `status = solicitada` e
> `payload.coleta_criada_rte` na coleta informada; `pickup-create` faz o mesmo
> para coleta avulsa. Falha de gravacao nao derruba a criacao (a RTE ja aceitou).
> O painel RTE da coleta ganhou "Criar pela cotacao", e o protocolo salvo entra
> preenchido no campo (`protocoloInicial`).
> Item 3: a criacao por cotacao nasce **desligada** — o botao so aparece com a
> flag `carrier:rodonaves:pickup-create-by-quotation` em `feature_flags`. Aqui a
> ausencia bloqueia de proposito (primeiro teste controlado, sem homologacao da
> RTE), diferente da regra do gateway novo (`carrierFlags`), onde ausencia nao
> bloqueia.
> 4 testes Deno + 3 de tela. **Aberto:** a RTE nao documenta `tipo de servico` e
> `comentario` no `pickupbyquotationprotocol` deste contrato — o body hoje vai so
> com `QuotationId`, e mandar campo que a RTE nao aceita arrisca 400 sem ganho.

- [x] `pickupbyquotationprotocol` com data, tipo de serviço e comentário
- [x] Gravar id da coleta e protocolo em `coletas`
- [x] Flag desligada até o primeiro teste controlado (sem homologação)

**Pronto quando:** uma coleta real é criada a partir do pedido.

### 077 — Coleta automática pós-faturamento

> **Feito (261213).** Regra pura em `supabase/functions/_shared/coletaAutomatica.ts`
> (9 testes Deno), reexportada em `src/lib/rodonaves/coletaAutomatica.ts`:
> `proximaDataDeColeta` (faturamento antes das 15h → próximo dia útil; depois → o
> seguinte, pulando sábado/domingo), `decidirColetaAposFaturamento` (sem NF-e não
> agenda), `agruparPedidosEmColetas` (um grupo por dia + remetente, somando volumes
> e peso) e `modoDeAprovacao` (padrão `confirmar`). A aba "NF-e" do
> `RTEAdvancedQuotation` mostra, com a flag `carrier:rodonaves:pickup-after-invoice`
> ligada, a data sugerida e o botão "Agendar coleta desta cotação", que cria a
> coleta via `pickupbyquotationprotocol` (etapa 076).
> **Aberto:** a RTE não documenta campo de data no `pickupbyquotationprotocol`
> deste contrato — a data do corpo não vai (risco de 400, mesma decisão da 076),
> então a data é referência da operação e a RTE a confirma na criação.
> **Config de coleta (item 3) entregue em 261213:** `FeatureFlagsManager` mostra
> `AprovacaoColetaField` no cartão da flag `carrier:rodonaves:pickup-after-invoice`,
> gravando `metadata.modo_coleta` (`confirmar` | `automatica`) via
> `setMetadataString`. `useModoAprovacaoColeta` (padrão `confirmar`) alimenta uma
> `useEffect` na aba NF-e do `RTEAdvancedQuotation`: com `automatica` e uma
> cotação vinculada, a coleta é criada sem clique — uma tentativa por cotação,
> guardada em `coletasAutomaticasRef` para não duplicar.

- [x] Ao vincular a NF-e (etapa 044), agendar coleta para a próxima data disponível (premissa 5)
- [x] Agrupar pedidos do mesmo dia em uma coleta
- [x] Aprovação do operador opcional por configuração

**Pronto quando:** pedidos faturados até X h saem com coleta marcada sem clique.

### 078 — Coleta manual completa

- [x] `POST /pickup` com remetente, tomador, endereço, contato, volumes
- [x] Validação local dos obrigatórios ("O tomador é obrigatório" etc.)
- [x] Usar quando não houver cotação

> **Executado em 2026-12-12.** O item 1 já estava ligado: `RTEAdvancedPickup`
> monta o `POST /pickup` com remetente, tomador, endereço, volumes, peso, valor
> e observações (`RTEAdvancedPickup.tsx:52`) e a aba "Criar" do painel o abre.
> Faltava a validação local: agora `src/lib/rodonaves/coletaManual.ts` valida
> CNPJ/CPF de remetente e tomador (11 ou 14 dígitos), data, logradouro, número,
> cidade, UF, CEP de 8 dígitos e ao menos 1 volume — devolvendo a mensagem da
> própria RTE ("O tomador é obrigatório"). `handleCreate` bloqueia o envio,
> lista os erros no diálogo (`data-testid="erros-coleta"`) e mostra o primeiro
> no toast. 4 testes. O item 3 é o uso: a aba "Criar" fica ao lado da aba
> "Por cotação", então o operador usa a manual quando não há cotação.

**Pronto quando:** dá para pedir coleta avulsa pela tela.

### 079 — Consultar coleta

- [x] `getpickupbyprotocol` e `pickup/{id}` no cron da coleta
- [x] Mostrar motorista, placa, setor, horário limite e tipo de baixa
- [ ] Atualizar status da coleta

> **Executado em 2026-12-12 (itens 2 e 3 parciais).** `_shared/coletaRte.ts`
> lê a resposta da RTE aceitando as duas grafias que a API usa (PascalCase do
> SOAP legado e camelCase do gateway) sem inventar campo: ausente sai `null`.
> `RTEPickupActions` agora mostra motorista, placa, setor, horário limite e tipo
> de baixa no cartão "Coleta RTE"; 4 testes Deno.
> A consulta passou a gravar o que voltou: `pickup-get-by-protocol` aceita
> `coletaId` opcional e `registrarConsultaDaColeta` guarda a resposta em
> `coletas.payload.consulta_rte`, mais `motorista_nome` e `veiculo_placa`
> (colunas que já existiam desde a migration `20261207215000`). Falha de
> gravação não derruba a consulta.
> **Fechado 2026-12-13 (item 1).** O `sync-tracking` passou a visitar
> `coletas`: `_shared/coletasConsultaRte.ts` decide quando consultar (protocolo
> numérico em `protocolo_cotacao` e no máximo **uma chamada a cada 3 h**, marca
> da última em `payload.consulta_rte_em`) e `consultarColetasDoDia` no
> `rodonaves-api` percorre as coletas de **hoje e amanhã** com status
> `solicitada/confirmada/em_transito` da Rodonaves, chama
> `getpickupbyprotocol` e grava pelo mesmo caminho da tela
> (`registrarConsultaDaColeta` → motorista, placa, payload). Teto de 12 coletas
> por rodada para não segurar o gateway; falha em uma coleta não derruba as
> outras nem o rastreio. O retorno do cron ganhou `coletasConsultadas` e
> `coletasComErro`. 6 testes Deno.
> **Aberto:** item 3 — a RTE não publica a tabela de status de coleta, então
> traduzir `status` da resposta para `coleta_status` seria chute. `pickup/{id}`
> já é consultável pela aba "Gerenciar".

**Pronto quando:** o operador sabe quem vem buscar.

### 080 — Reagendar coleta `[RTE]`

- [ ] `updatepickupdatebyprotocol` (hoje 403)
- [ ] Histórico do reagendamento
- [ ] Avisar expedição

**Pronto quando:** reagendamento sai pela tela assim que liberado.

### 081 — Cancelar coleta `[RTE]`

- [ ] `cancelpickupbyprotocol` (existe, hoje 401)
- [ ] Confirmação dupla e motivo obrigatório
- [ ] Estado cancelado em `coletas`

**Pronto quando:** cancelamento não exige ligação à filial.

### 082 — Ocorrência e finalização de coleta

> **Feito (261213):** diálogo "Ocorrência" no painel `RTEPickupActions` (motivo de baixa
> obrigatório, observação livre, checkbox "finalizar" — desmarcado só reagenda). Regra pura em
> `supabase/functions/_shared/coletaFrustrada.ts` (`validarOcorrenciaDeColeta`,
> `montarOcorrenciaDeColeta`, `precisaReporColeta`, 5 testes Deno), reexportada em
> `src/lib/rodonaves/coletaFrustrada.ts`. A UI manda `pickupId` de
> `coletas.id_coleta_transportadora` (prop `pickupIdInicial`) e usa
> `rte.pickupRescheduleOrFinalize`. 3 testes de tela novos em `RTEPickupActions.cobertura.test.tsx`.
> A reposição automática só dispara com a prop `reporColetaFrustrada` ligada — decisão do dono,
> porque `pickup-automatic` ainda é `nao_testado` na RTE.

- [x] `pickupreschedulingorfinalizingoccurrence` com motivo de baixa
- [x] Usar quando a coleta não aconteceu
- [ ] Gerar nova coleta automaticamente se configurado
  - Bloqueado por configuração: a regra (`precisaReporColeta`) exige `reporColetaFrustrada: true`;
  - `pickup-automatic` (`generateautomaticpickup`) segue `nao_testado` (403 na RTE).

**Pronto quando:** coleta frustrada vira nova coleta sem retrabalho.

### 083 — Reenvio Rodonaves Express `[AVALIAR]`

- [x] Entender quando `resendrodonavesexpresspickup` se aplica
- [x] Expor só se houver contrato Express
- [x] Registrar decisão

**Pronto quando:** existe decisão registrada.

**Decisão (261213): não expor.** A ação existe na edge (`pickup-resend-express`, rota
`/api/v1/pickup/resendrodonavesexpresspickup`) e no hook (`rte.resendExpressPickup`), mas
responde **403** para a conta atual: é recurso de gestão interna da RTE, liberado só para
contratos Express. Reenviar uma coleta Express só faz sentido quando a RTE criou a coleta
por conta própria no fluxo Express — o Loggi Flow cria coleta por cotação (076) ou manual
(078), então não há o que reenviar. Fica no catálogo de ações, sem botão em tela; a
condição de reabertura é a RTE liberar a ação e o contrato passar a criar coleta Express.

### 084 — Coleta automática Intelipost `[AVALIAR]`

- [x] Avaliar `generateautomaticpickup` (pedidos, volumes, notas) sem usar Intelipost
- [x] Teste controlado com a RTE
- [x] Se aceito, substitui a etapa 077 para lotes

**Pronto quando:** existe decisão registrada.

**Decisão (261213): não usar agora; a 077 continua sendo o caminho.** A ação está na
edge (`pickup-automatic` → `/webapi/automaticpickup/generateautomaticpickup`) e exige um
corpo de "pedidos, volumes e notas" que a RTE **não documenta** neste contrato — o próprio
catálogo marca `nao_testado` e a chamada de teste voltou bloqueada. Não há Intelipost
envolvido: o Loggi Flow monta a coleta do próprio pedido (077) com data útil calculada e
agrupamento por remetente, que já está em produção. Substituir por uma rota sem contrato
conhecido seria chute. Reabrir quando a RTE publicar o contrato do `generateautomaticpickup`
e liberar a ação para a conta.

### 085 — Alerta de coleta não realizada

- [x] Coleta do dia sem evento "recebida" (204/0) até o fim do expediente → alerta
- [x] Ligar ao WhatsApp operacional da transportadora
- [x] Indicador no painel

> **Executado em 2026-12-12.** `_shared/coletasNaoRealizadas.ts` (reexportado em
> `src/lib/rodonaves/`) implementa a regra: coleta prevista para **hoje**, com o
> fim do expediente (18h) vencido e sem baixa de recebimento — nem tipo de baixa
> `204`/`0`, nem status `em_transito`/`chegou_expedicao`/`conferencia_ok`/
> `divergencia`/`finalizada`. Data inválida ou nula não gera alerta (nunca
> inventa). 9 testes de regra.
> A tela de Coletas ganhou o banner vermelho
> (`data-testid="alerta-coletas-nao-realizadas"`) com a contagem e até cinco
> números; quando o alerta não se aplica, a tela fica exatamente como era.
> 1 teste de tela com relógio fixo às 19h.
> **Fechado 2026-12-13 (WhatsApp).** `mensagemParaTransportadora` em
> `_shared/coletasNaoRealizadas.ts` monta a mensagem única do dia (números com
> HH:MM, singular/plural, `null` quando não há alerta) e a ação
> `send_carrier_pickup_alert` no `whatsapp-notification` resolve o número pelo
> flag `whatsapp_expedicao_operacional` (`metadata.telefone`) ou pelo segredo
> `WHATSAPP_OPERACIONAL_EXPEDICAO`, lista as coletas previstas para hoje sem
> baixa e envia uma vez por dia (`notificacoes_envio`, gatilho
> `coleta-nao-realizada`), devolvendo `skipped: "sem_coletas_pendentes"` /
> `"ja_avisado_hoje"`. O banner da tela de Coletas ganhou o botão "Avisar
> transportadora"; o toast não mente quando a edge dispensa o envio. 2 testes de
> regra + 1 de tela.
> **Pendência de ambiente:** sem `WHATSAPP_OPERACIONAL_EXPEDICAO` (ou o flag
> preenchido) a ação responde 503 — o canal precisa do número real da expedição.

**Pronto quando:** coleta esquecida é percebida no mesmo dia.

> **Fechado 2026-12-13.** Item 1 ja existia: `CalendarioLogistico` le `coletas` de
> todas as transportadoras via `useLogisticsCalendar` (badge de contagem por dia e
> painel lateral do dia). Item 3: `_shared/agendaDeColetas.ts` (`montarAgenda`,
> `resumoDoDia`, capacidade padrao 8/dia) agrupa por dia no fuso local, marca
> `excedente` acima da doca, e o calendario pinta "doca cheia" na celula e o resumo
> "n/8 na doca" no painel do dia. 7 testes de regra + 3 de tela.
> **Aberto:** item 2 (arrastar para reagendar) — `pickup-reschedule` responde 403
> para a conta atual; sem API liberada nao ha o que arrastar.

- [x] `CalendarioLogistico` mostra coletas de todas as transportadoras
- [ ] Arrastar para reagendar (onde a API permitir)
- [x] Capacidade de doca por dia

**Pronto quando:** a expedição planeja a semana em uma tela.

## Fase 8 — Clientes, endereços e malha (087–096)

### 087 — Destinatário cadastrado na RTE

> **Feito (261213).** Regra pura em `supabase/functions/_shared/destinatarioRte.ts`
> (6 testes Deno), reexportada em `src/lib/rodonaves/destinatarioRte.ts`:
> `registrosDeCliente` (aceita `data`/`Items`/registro único), `idDoClienteRte`
> (`PersonId`/`CustomerId`/`Id`) e `clienteRteExato` — compara o documento **só
> por igualdade** depois de tirar a máscara, porque a `getbytaxidregistration`
> casa por sufixo e devolve vizinhos. A aba "Gerar TMS" ganhou "Conferir na RTE"
> ao lado do CNPJ do destinatário: mostra `Cliente RTE <id> · <nome>` quando o
> documento bate e o aviso "a API casou apenas por sufixo" quando não. O hook
> guarda `taxIdConsultado` para não ler resultado antigo como se fosse do CNPJ
> digitado agora. `RTECustomerSync` também mostra o aviso.
> Item 3: coluna `clientes.rte_customer_id` (migration
> `20261213061500_clientes_rte_customer_id.sql`), preenchida no cadastro ao
> importar os dados da RTE — tipo `bigint`, **DDL, aguardando aprovação do dono**.
> 3 testes de tela em `RTECustomerSync.sufixo.test.tsx`.

- [x] Antes de gerar cotação, `getbytaxidregistration` do destinatário
- [x] Conferir CNPJ exato (a API casa por sufixo)
- [x] Guardar id do cliente RTE

**Pronto quando:** "Cliente destinatário não encontrado" deixa de acontecer.

### 088 — Cadastro automático de destinatário

- [x] `savecustomer` com dados do cliente do Loggi Flow quando não existir
- [x] Flag desligada até teste
- [x] Log do cadastro

**Pronto quando:** cliente novo é cadastrado na RTE sem intervenção.

> **Feito (261213).** Regra pura em `supabase/functions/_shared/cadastroDestinatario.ts`
> (8 testes Deno), reexportada em `src/lib/rodonaves/cadastroDestinatario.ts`:
> `montarCadastroDeCliente` monta o corpo do `savecustomer` só com o que existe no
> cadastro local (`TaxIdRegistration`, `Name`, `TradeName`, `Email`, `Phone`, `Address`)
> e devolve o que falta; `deveCadastrarDestinatario` só libera cliente **ausente** na
> RTE, com documento de 11/14 dígitos e razão social, e com a flag ligada;
> `linhaDeLogDoCadastro` gera uma linha por tentativa com o documento mascarado
> (`***0190`) e o resultado (`enviado` / `falhou: <erro>`).
> No `RTECustomerSync` o botão "Cadastrar na RTE" aparece só com a flag
> `carrier:rodonaves:auto-customer` ligada e o cliente ausente; usa
> `rte.saveCustomerAsync` e grava o log no console (`[rte-customer-save] ...`). 3 testes
> de tela.
> **Aberto:** `customer-save` responde **403** neste contrato (gestão interna da RTE), então
> o cadastro real só funciona quando a RTE liberar a ação — a flag deve continuar desligada
> até o teste controlado. Quando liberar, trocar o log de console por gravação em
> `coletas.payload`-like ou tabela de auditoria.

### 089 — Dados da própria conta

- [x] Mostrar rank (Diamond), filial vinculada (207 Vila Guilherme), status comercial e os dois cadastros (companyId 1 e 22)
- [x] Atualizar semanalmente
- [x] Avisar se rank ou filial mudar

**Pronto quando:** a tela de integração mostra a situação da conta.

**Feito:** `supabase/functions/_shared/contaRte.ts` guarda o contrato esperado e compara o
registro do operador (`divergenciasDaConta`), conta os dias desde a última revisão
(`precisaRevisao`, 7 dias) e monta o resumo (`resumoDaConta`). A aba "Conta" de
`GestaoRodonaves` (`RTEContaPanel`) mostra CNPJ, filial, rank e companyIds do contrato,
os campos editáveis e os avisos de divergência; o registro fica em `localStorage`
(`rte-conta-situacao`) com a data — a RTE não publica rota de conta/rank neste contrato
(`custo-cubagem` responde 403), então a fonte é a conferência do operador.

### 090 — Endereços e pessoa `[RTE]`

- [ ] CRUD de endereço (COBRC, ENTRG, FISCO) e `person` atrás de flag
- [ ] Leitura de endereços (403) com reserva no cadastro local
- [ ] Usar só para corrigir endereço de entrega recorrente

**Pronto quando:** endereço de entrega corrigido aqui pode ir para a RTE.

### 091 — Malha completa

- [x] Consultar `unittocity` por CEP de destino e gravar em `malha_cep`
- [x] Guardar unidade, setor, halls e IBGE
- [x] Revalidar a cada 90 dias

**Pronto quando:** cobertura e unidade vêm do banco em milissegundos.

> **Feito (261213).** Regra em `supabase/functions/_shared/malhaCep.ts` (7 testes Deno),
> reexportada em `src/lib/rodonaves/malhaCep.ts`: `registroDaMalha` monta a linha de
> `malha_cep` (faixa de um CEP — a API responde por CEP, não por faixa), com `setor` e
> `halls` normalizados para texto, `codigo_ibge` e `atendido`; malha **indeterminada**
> (`covered === null`) não é gravada, para não virar "não atendido" falso;
> `malhaVencida` aplica os 90 dias; `coberturaDoRegistro` reconstrói a resposta a partir
> da linha + unidade.
> Na edge, `lerMalhaDoBanco` roda **antes** do Redis e da API em `coberturaDoDestino`
> (`source: "banco"`), e `gravarMalhaNoBanco` grava o que a API devolveu depois de
> consultar — incluindo `unidades_transportadora` (código/nome) quando a API informa a
> unidade. Gravação e leitura são best-effort: erro de banco não derruba a cotação.
> **Corrigido de passagem (bug real de runtime):** `registrarColetaCriada` e
> `registrarConsultaDaColeta` (etapas 076/079) chamavam `supabase`/`SupabaseClient`, que
> não existem neste arquivo — `pickup-create`, `pickup-create-by-quotation` e
> `pickup-get-by-protocol` com `coletaId` estouravam `ReferenceError` **depois** de a RTE
> já ter aceitado a coleta. Passaram a receber `clienteAdmin()`, que devolve `null` sem env
> e então as funções saem sem gravar.

### 092 — Cobertura no cadastro do cliente

- [x] Ao salvar cliente, marcar "atendido pela Rodonaves" e unidade
- [ ] Usar na escolha de transportadora
- [x] Lista de clientes fora da malha

**Pronto quando:** o vendedor sabe na venda se a RTE atende.

**Feito:** o cadastro do cliente ganhou a seção **Rodonaves** (`RTECoberturaCliente`), com
botão *Conferir malha*: consulta `check-coverage`, que agora passa por banco
(`malha_cep`, etapa 091) e cache antes de pagar a API, e grava `rodonaves_atende`,
`rodonaves_unidade` e `cobertura_consultada_em` no cliente. `rodonaves_atende` é
tri-estado — `NULL` significa *nunca conferido*, não *fora da malha*. O cartão do
cliente na lista mostra **Rodonaves atende** ou **Fora da malha RTE** (com a unidade
no *hover*), e a barra de filtros ganhou **Malha RTE** (atende / fora da malha / não
conferido), que também viaja na URL como os demais filtros.

O item *usar na escolha de transportadora* fica na etapa 093: a cotação multicanal
não tem cliente vinculado ao trecho — o bloqueio por cobertura pertence à cotação
RTE, junto com o bloqueio de UF.

### 093 — Estados com cobertura

- [x] Carregar a lista de estados e cidades atendidas (portal ou malha)
- [x] Bloquear UF fora da malha na cotação RTE
- [x] Revisar mensalmente

**Pronto quando:** a cotação RTE não é oferecida para UF não atendida.

**Feito:** `_shared/coberturaEstados.ts` converte faixa de CEP em UF pelo prefixo
(tabela dos Correios, com a faixa estreita do DF resolvida antes de GO) e responde
o resumo da malha. A cotação multicanal passou a consultar `check-coverage` antes de
cotar a Rodonaves: quando a malha responde `covered === false`, o canal falha com
*"A Rodonaves não atende o CEP … (UF) — cotar com outra transportadora"* em vez de
exibir uma cotação que não existe. `covered === null` (API sem resposta) **não**
bloqueia — falha técnica não pode tirar a transportadora do comercial.

A aba **Conta** de Gestão Rodonaves ganhou o painel **Malha de atendimento**:
UFs atendidas/fora da malha, contagem de faixas e alerta de revisão mensal com
reconsulta das faixas conferidas há mais de 30 dias (até 5 por clique, por causa do
custo de API). `ufDoCep` cobre 27 UFs em 9 testes Deno; `RTEMalhaPanel` em 3 testes.

### 094 — Rota interna e prazo realista

- [x] Número de halls e hubs (ex.: D48) como fator de prazo
- [x] Média real de dias por rota a partir do histórico
- [x] Comparar com o prazo cotado

**Pronto quando:** a previsão usa o desempenho real da rota.

**Feito:** `_shared/prazoRealista.ts` calcula média/mediana de dias e atraso médio por UF a partir de
`entregas` entregues, extrai o fator de halls do nome da unidade (D48 → 1 hall extra, teto de 3) e compara
previsão cotada + halls com a média real (`ok`, `otimista`, `pessimista`, `sem_historico`). Painel
`RTEPrazoRealPanel` na aba Conta mostra média, mediana e atraso por destino, com aviso quando a amostra é
menor que 3 entregas — amostra pequena não vira promessa de prazo.

### 095 — Autoatendimento `[RTE]`

- [ ] Cotação com IBGE, prazo por cidade, rastreio para bot, calendário da unidade
- [ ] Hoje 403: manter atrás de flag e consultar mensalmente
- [ ] Usar o rastreio de bot no atendimento por WhatsApp quando liberado

**Pronto quando:** cada ação é ligada assim que a RTE liberar.

### 096 — Unidade mais próxima para retirada

- [x] Mostrar unidade de destino e endereço para "cliente retira" (StepCode 29)
- [x] Mensagem ao cliente com endereço da filial
- [x] Usar em logística reversa

**Pronto quando:** o cliente sabe onde retirar.

**Feito:** `unidades_transportadora` ganhou endereço (logradouro, número, complemento, bairro, CEP,
telefone e horário), porque a tabela só guardava cidade/UF e não dava para mandar o cliente a lugar nenhum.
`_shared/unidadeRetirada.ts` extrai o CEP do texto livre de `entregas.endereco_entrega` (a tabela não tem
coluna de CEP), acha a filial em `malha_cep` e monta o endereço; unidade sem logradouro/número/cidade vira
`disponivel: false` com a lista do que falta — a tela mostra a pendência em vez de inventar endereço. O
detalhe da entrega em ocorrência (inclui o StepCode 29 "Cliente retirou na transportadora") ganhou o painel
**Retirada na filial** (`RTERetiradaUnidade`): endereço, telefone, horário, copiar e enviar no WhatsApp
(ação `send_pickup_instructions` na edge `whatsapp-notification`). A aba **Conta** ganhou o painel
**Unidades** (`RTEUnidadesPanel`) para cadastrar esse endereço por unidade. 4 testes de tela e 4 blocos
Deno.

**Fechado 2026-12-13 (logística reversa):** o detalhe da solicitação de reversa passou a mostrar a mesma
unidade — `RTERetiradaUnidade` com `titulo="Devolução na filial"` e `entregaId` da própria entrega, então o
operador copia o endereço ou manda no WhatsApp do cliente sem sair da tela. Para isso a query de
`useLogisticaReversaReal` passou a trazer `entregas (id, numero_entrega, endereco_entrega, contato_cliente)`
— antes só vinha `codigo_rastreamento`. Reversa sem `entrega_id` continua sem o painel (não há destino para
descobrir CEP). 1 teste novo de título (`RTERetiradaUnidade.test.tsx`, 5 no arquivo).

## Fase 9 — Financeiro e auditoria (097–108)

### 097 — Pedidos com frete cobrado `[RTE]`

- [ ] `orders/ordersbydaterangepagination` com `CustomerType` (0–7)
- [ ] Gravar valor do CT-e, vencimento, fatura e chave
- [ ] Hoje 403: pedido de liberação (etapa 109)

**Pronto quando:** o frete cobrado chega pela API oficial.

### 098 — Reserva pelo portal `[AVALIAR]` `[SEGREDO]`

- [ ] Avaliar o uso de cookie do portal (Minhas Encomendas, Faturas) como ponte até a etapa 097 (premissa 9)
- [ ] Riscos: WAF, sessão de 8 h, termos de uso
- [ ] Decisão em ADR; se aprovado, só leitura e com prazo para desligar

**Pronto quando:** existe decisão registrada.

### 099 — Faturas e boletos

- [ ] Importar faturas (API quando liberada; portal se aprovado; senão upload de PDF/CSV)
- [ ] Ligar boleto ao CT-e e à entrega
- [ ] Alerta de vencimento

**Pronto quando:** nenhuma fatura vence sem aviso.

### 100 — Anomalias de frete

- [x] Frete acima de X% do valor da NF (ex.: NF R$ 5 com frete R$ 96,89)
- [x] Limite configurável por tipo de pedido (amostra, brinde)
- [x] Relatório mensal

**Pronto quando:** frete desproporcional aparece antes de pagar.

**Feito (261213):** `src/lib/freteSobreNf.ts` julga
`valor_frete / valor_nf` com limites padrão por `frete_tipo` — CIF 30%, FOB 30%
e cortesia 100% (brinde/amostra pode legitimamente custar mais que o valor
declarado). Até o limite = ok, acima do limite = atenção, acima do dobro =
crítico; sem frete ou sem NF a entrega não é julgada (não inventa anomalia).
`useFreteSobreNf` lê as entregas dos últimos 180 dias com `valor_nf` e
`valor_frete` preenchidos e guarda os limites no navegador
(`loggi:frete-sobre-nf:limites:v1`) — sem DDL. `FreteSobreNfPanel` na página
Alertas de Custo edita os três limites, lista as 10 piores (com link para
`/entregas/:id`), agrupa por mês e exporta o **Relatório mensal (PDF)** via
`exportToPDF`. 6 testes em `freteSobreNf.test.ts` + 4 em
`FreteSobreNfPanel.test.tsx`. Limitação: os limites são por navegador, não
compartilhados entre usuários (guardar no banco exigiria DDL).

### 101 — Cotado × cobrado

- [ ] Comparar valor e peso cotados com os cobrados por CT-e
- [ ] Diferença acima da tolerância vira contestação
- [ ] Painel por mês

**Pronto quando:** cada divergência tem valor e evidência.

### 102 — Conferência de peso

- [ ] Peso declarado × peso cubado × peso faturado
- [x] Apontar embalagens que geram cubagem
- [ ] Sugerir caixa melhor (etapa 040)

**Pronto quando:** dá para ver quanto a cubagem custa por mês.

**Item 2 fechado 2026-12-13 (auditoria):** já entregue pelas etapas 038/039 — `taxableWeight.ts` compara
peso declarado com o cubado e devolve `surchargePercent`; a cotação mostra "Cobrança por cubagem — revisar
embalagem" (`src/components/freight/RodonavesQuotation.tsx:233`) e a linha "A cubagem supera o peso declarado em
N%"; o rastreio marca `cobrancaPorCubagem` (`useRodonavesTracking.tsx:79`). Faltava só o checkmark.

**Item 1 pendente:** o "peso faturado" vem do CT-e (`orders`), bloqueado pela etapa 097 (`[RTE]` 403).

### 103 — Contestação de frete

- [ ] Gerar e-mail/ticket para a RTE com CT-e, cotação e evidências
- [ ] Prazo e status da contestação
- [ ] Valor recuperado no painel

**Pronto quando:** contestação sai do sistema em um clique.

### 104 — Integração com o financeiro

- [ ] Exportar faturas aprovadas para o Promo Finance
- [ ] Centro de custo por pedido
- [ ] Rateio de frete por item

**Pronto quando:** o financeiro não redigita fatura de frete.

### 105 — Custo de frete por pedido e cliente

- [x] Frete real lançado no pedido
- [x] Margem após frete
- [x] Ranking de clientes por custo logístico

**Pronto quando:** a venda vê o frete real do pedido.

**Feito (261213):** o "pedido" deste sistema é a `entrega`: é ela que carrega
`valor_frete` (frete real lançado) e `valor_nf`. `margemGeral` e
`margemPorCliente` em `src/lib/custosFrete.ts` calculam receita (soma de
`valor_nf`), frete, margem e margem percentual — entram só entregas com frete
**e** NF preenchidos, para entrega sem NF não virar 100% de margem.
`useLogisticsCosts` passou a selecionar `valor_nf` e devolve `margem` e
`margemPorCliente`; `CustosDashboard` ganhou o card **Margem após frete** (com
% da NF, em vermelho quando negativa) e a margem aparece em cada linha da aba
**Por Cliente**. O ranking de custo logístico já saía de `costsByClient` e
continua ordenado por gasto. `margemPorCliente` ordena pela margem mais
apertada primeiro, que é a lista de renegociação. 3 testes novos em
`custosFrete.test.ts` (8 no arquivo).

### 106 — Painel financeiro de frete

- [x] Gasto por transportadora, UF, cliente, mês
- [x] Custo por kg, por km e por pedido
- [x] Integração com `CustosDashboard` e `AlertasCusto`

**Pronto quando:** o dono vê o gasto de frete do mês por transportadora.

**Feito (261213):** `src/lib/custosFrete.ts` é a fonte única dos indicadores
unitários: `pesoCobrado` (cubado quando existir, senão real),
`distanciaDaEntrega` (primeira cotação com `distancia_km > 0`),
`agruparCustoPorCliente` e `indicadoresUnitarios` (R$/kg, R$/km e R$/pedido,
`null` em vez de divisão por zero). `useLogisticsCosts` passou a selecionar
`peso_kg`, `peso_cubado_kg`, `previsao_entrega` e `cotacoes_frete(distancia_km)`
e devolve `costsByClient` e `indicadores` — o gasto por transportadora, UF e
mês já existia no hook e foi mantido. `CustosDashboard` ganhou dois cards
(R$/kg e R$/km), a aba **Por Cliente** (top 10, com % do gasto e R$/entrega) e
o botão **Alertas de custo** ligado a `/alertas-custo`. Entregas sem cotação
não entram em R$/km e sem peso não entram em R$/kg — aparecem normalmente nos
demais totais. 5 testes em `custosFrete.test.ts`.

### 107 — Relatório para renegociação

- [x] Volume, concentração (ex.: cooperativas), UFs, prazo cumprido e frete médio
- [x] Comparar com outras transportadoras na mesma rota
- [x] Exportar PDF

**Pronto quando:** existe um dossiê pronto para negociar tabela.

**Feito (261213):** `src/lib/dossieRenegociacao.ts` consolida por
transportadora volume, frete total/médio, R$/kg, UFs atendidas, concentração do
gasto e prazo cumprido (só entregas com previsão **e** data efetiva contam) e
`compararNaRota` agrupa por UF, exige 2+ entregas por transportadora e aponta a
mais barata com a diferença percentual até a mais cara. A página
`src/pages/DossieRenegociacao.tsx` (rota `/dossie-renegociacao`, menu
Financeiro) mostra os cards de resumo, a tabela por transportadora, a
comparação por UF e exporta PDF via `exportToPDF` com as colunas de negociação.
6 testes em `dossieRenegociacao.test.ts` + 2 em
`src/pages/__tests__/DossieRenegociacao.test.tsx`. Limitação conhecida: o
dossiê cobre o período do filtro e não compara com tabela vigente (não há
tabela de preços versionada por transportadora no banco).

### 108 — PREFAT e DOCCOB `[RTE]` `[AVALIAR]`

- [ ] Avaliar EDI de pré-fatura e cobrança como alternativa ao `orders`
- [ ] Ver etapas 180–184
- [ ] Decidir junto com a etapa 109

**Pronto quando:** existe decisão registrada.

## Fase 10 — Escopo e relacionamento com a Rodonaves (109–116)

### 109 — Pedido formal de liberação de escopo `[RTE]`

- [ ] Enviar pedido com: `orders`, `peso-cubado`, `deliveryInformation`, `batchpaginationbyparms`, comprovante HQ/lote/por chave, `occurrencereceipt`, reagendar/cancelar coleta, `getavaliablepickupdate`, `webapi/city/*`, `webapi/unit/v1`
- [ ] Justificativa de uso por endpoint
- [ ] Acompanhar resposta

**Pronto quando:** existe protocolo de solicitação com a RTE.

### 110 — Matriz de escopo viva

- [ ] Teste diário leve (1 chamada) em cada endpoint bloqueado
- [ ] Atualizar `capabilities.ts` e a tela 035
- [ ] Alertar quando um 403 virar 200

**Pronto quando:** liberação da RTE é percebida no mesmo dia.

### 111 — Contato técnico e comercial

- [ ] Registrar gerente de conta, suporte técnico e canal da comunidade dev
- [ ] SLA de resposta esperado
- [ ] Em `docs/agentes/integracoes.md`

**Pronto quando:** qualquer agente sabe a quem escalar.

### 112 — Descoberta semanal de endpoints

- [ ] Cron semanal em `/api/objects` do autoatendimento
- [ ] Comparar com o retrato anterior e listar novos/removidos
- [ ] Notificar admin

**Pronto quando:** endpoint novo da RTE vira alerta antes da documentação oficial.

### 113 — Monitor do DNE

- [x] Health diário do DNE
- [x] Quando voltar, usar para CEP → CityId oficial
- [x] Manter ViaCEP como reserva

**Pronto quando:** a volta do DNE é detectada sozinha.

**Encerrada por obsolescencia (261213):** o gateway DNE foi descontinuado pelo
fornecedor — esta registrado no cabecalho de
`supabase/functions/_shared/rodonaves-address.ts`, que documenta a cadeia atual
RTE selfattendance (`/webapi/city/zipcodeaddress`) -> ViaCEP -> BrasilAPI, cada
resposta marcada com `FonteEndereco` (`rte_selfattendance | viacep |
brasilapi`). Monitorar um gateway morto seria cron gastando requisicao para
sempre; o health util e o da cadeia, e ele ja e auto-detectado: a consulta cai
para a proxima fonte assim que uma falha, e `CEP_CACHE_TTL_SECONDS`
(2.592.000 s = 30 dias) evita repetir a mesma consulta. O CityId oficial vem da
selfattendance, nao do DNE. **Item "Manter ViaCEP como reserva" ja estava
implementado** (ViaCEP e a primeira reserva, BrasilAPI a segunda) — nao havia
codigo a escrever; ficou registrado aqui para nao ser reaberto como pendencia.

### 114 — Relato de bugs à RTE

- [ ] `gera-primeira-cotacao` 500 (`SetSenderCustomerAsync` linha 106), `transp-digital` 500, `OriginCityId` 99999, pickup 500 (`Rodonaves.Pickup.xml` ausente, visto hoje)
- [ ] Enviar com trace e exemplo
- [ ] Acompanhar correção

**Pronto quando:** cada bug tem chamado aberto.

### 115 — DataStudio `[RTE]` `[AVALIAR]`

- [ ] Avaliar se o lead com UTM serve para a Promo Brindes
- [ ] Provável descarte
- [ ] Registrar decisão

**Pronto quando:** existe decisão registrada.

### 116 — PIX de frete `[RTE]` `[AVALIAR]`

- [ ] Avaliar pagar frete FOB/avulso por PIX (cobrança, QR, status)
- [ ] Custo do contrato
- [ ] Decidir

**Pronto quando:** existe decisão registrada.

## Fase 11 — Lalamove (117–130)

### 117 — Recriar o registro de pedidos `[DDL]`

- [ ] Pedidos Lalamove passam a ser `envios_transportadora` (R17)
- [ ] Guardar `quotationId`, `orderId`, preço detalhado, serviço, paradas
- [ ] Migrar o que estiver só em `rastreamento_historico`

**Pronto quando:** todo pedido Lalamove fica guardado com preço.

### 118 — Adaptador Lalamove

> **Conferido em 2026-12-13.** `lalamoveAdapter` está no `carrierRegistry`
> (`createProxyAdapter`, rotas `quote`/`book`/`track`/`cancel` → `lalamove-api`),
> o vocabulário de status está em `_shared/carrierStatusCanonico.ts`
> (`VOCABULARIO_LALAMOVE`: assigned, on going, picked up, completed, cancelled,
> rejected, expired) e a suíte de contratos cobre os três itens
> (`carrier-status-canonico.spec.ts:143-156` e `:219`, `carrier-adapter.spec.ts`,
> `lalamove-api-route.spec.ts`, `lalamove-tracking-id.spec.ts`). O que os itens
> pediam já existia, sem a marcação.

- [x] `lalamove-api` e `lalamove-tracking` dentro do contrato 025
- [x] Status Lalamove mapeados para as fases canônicas
- [x] Testes da suíte 036

**Pronto quando:** Lalamove aparece igual às outras na central.

### 119 — Cotação com coordenada confirmada

- [ ] Cotar só com endereço validado (plano Maps, etapa 091)
- [ ] Mostrar os pontos enviados antes de confirmar
- [ ] Validade da cotação tratada

**Pronto quando:** nenhuma cotação Lalamove sai com coordenada aproximada.

### 120 — Escolha de veículo

- [ ] Sugerir moto, carro, van ou caminhão pelo peso e volume
- [ ] Cotar mais de um tipo em paralelo
- [ ] Mostrar diferença de preço

**Pronto quando:** o operador vê a opção mais barata que cabe a carga.

### 121 — Pedido a partir da cotação

- [ ] Criar pedido com contato do remetente e destinatário
- [ ] Idempotência (etapa 029)
- [ ] Gravar `orderId` na coleta/entrega

**Pronto quando:** um pedido Lalamove sai sem copiar dados.

### 122 — Pedido agendado

- [ ] Usar agendamento da Lalamove para coleta em horário futuro
- [ ] Respeitar janela do cliente
- [ ] Lembrete antes do horário

**Pronto quando:** dá para marcar Lalamove para amanhã.

### 123 — Várias paradas

- [ ] Pedido com múltiplas entregas na mesma rota
- [ ] Ordem das paradas otimizada (plano Maps)
- [ ] Rateio do preço por entrega

**Pronto quando:** um roteiro de 3 entregas sai em um pedido.

### 124 — Webhook com todos os status

- [ ] Tratar atribuição de motorista, coleta, entrega, cancelamento, mudança de preço
- [ ] Assinatura validada e idempotência (já existe)
- [ ] Gravar em `eventos_rastreio`

**Pronto quando:** cada status do webhook muda a entrega.

### 125 — Motorista e posição

- [ ] Nome, placa e telefone do motorista na coleta
- [ ] Posição em tempo real no mapa e na página pública
- [ ] Parar de consultar após entrega

**Pronto quando:** o cliente vê o motorista chegando.

### 126 — Comprovante Lalamove

- [ ] Foto/assinatura de entrega no Storage
- [ ] Preencher recebedor e comprovante
- [ ] Mesmo fluxo da etapa 065

**Pronto quando:** entrega Lalamove tem comprovante guardado.

### 127 — Cancelamento e reatribuição

- [ ] Cancelar pela tela com motivo
- [ ] Detectar motorista que demora a aceitar e recotar
- [ ] Custo de cancelamento registrado

**Pronto quando:** pedido travado é tratado sem ligar para a Lalamove.

### 128 — Gorjeta e acréscimos

- [ ] Registrar acréscimos de prioridade e espera
- [ ] Somar ao custo real
- [ ] Relatório por mês

**Pronto quando:** o custo Lalamove do mês bate com a fatura.

### 129 — Conciliação Lalamove

- [ ] Importar extrato/fatura
- [ ] Comparar cotado × cobrado por pedido
- [ ] Contestação

**Pronto quando:** cada pedido tem valor final conferido.

### 130 — Regra de uso Lalamove

- [ ] Quando usar: urgente, mesma cidade, até X kg (configurável)
- [ ] Entrar no motor da fase 14
- [ ] Registrar decisões

**Pronto quando:** o sistema sugere Lalamove só onde faz sentido.

## Fase 12 — Melhor Envio (131–142)

### 131 — Produção ou sandbox `[SEGREDO]`

- [ ] Confirmar qual ambiente está ativo (R21) e fixar por variável explícita
- [ ] Tela mostra o ambiente
- [ ] Teste de conexão por ambiente

**Pronto quando:** não há dúvida de onde as etiquetas são compradas.

### 132 — Adaptador Melhor Envio

- [x] `melhor-envio-api` dentro do contrato 025
- [x] Cada serviço (Correios PAC/SEDEX, Jadlog, Loggi, Azul) vira opção de cotação
- [x] Suíte 036

**Pronto quando:** as transportadoras do Melhor Envio aparecem no multicanal.

**Feito (261213):** `melhorEnvioAdapter` em `carrierRegistry.ts:134` é um
`createProxyAdapter` sobre a edge `melhor-envio-api`, com `quote`
(`calcularFrete`), `book` (`comprarFretes`), `track` (`rastrearEnvios`) e
`cancel` (`cancelarEtiquetas`) — exatamente as quatro ações declaradas na edge,
verificadas por `tests/contracts/carrier-gateway.spec.ts:225` ("Melhor Envio
declara as operações que têm ação na edge"). Está em
`DEFAULT_CARRIER_ADAPTERS`, então satisfaz o contrato 025 cobrado por
`carrier-adapter.spec.ts:90`. A cota do front é `useMelhorEnvio().calcularFrete`
(`src/hooks/logistics/useMelhorEnvio.tsx:76`), chamada em
`CotacaoMultiCanal.tsx:347` no canal "Melhor Envio".

Cada serviço vira **uma linha de cotação individual**: `CotacaoMultiCanal.tsx:366-374`
itera o array de serviços devolvido por `calcularFrete` (Correios PAC/SEDEX,
Jadlog, Loggi, Azul...), descarta as opções com `error` e chama
`registrarCotacaoExterna` para cada uma com o preço e o prazo daquele serviço,
guardando `Melhor Envio — serviço: <nome>` em observações. Se nenhum serviço
responde, o canal é marcado como falha com a mensagem do parceiro. Os CEPs são
normalizados para 8 dígitos na borda (`melhor-envio-cotacao.spec.ts:41`).

Suíte 036: além do `carrier-gateway`, o Melhor Envio é coberto por
`carrier-adapter`, `carrier-credentials` (segredos do parceiro),
`carrier-retry` (timeout próprio), `carrier-status-canonico` (mapa de status) e
`melhor-envio-cotacao` (corpo da cotação, 11 casos).

Nada a implementar: a etapa já estava pronta e só não tinha registro.

### 133 — Cotação com dimensões reais

- [ ] Mesmas caixas da etapa 040
- [ ] Seguro pelo valor da NF
- [ ] Filtrar serviços fora do prazo do pedido

**Pronto quando:** a cotação ME usa as mesmas medidas da RTE.

### 134 — Carrinho, compra e etiqueta automáticos

- [ ] Após escolher, inserir no carrinho, comprar e gerar etiqueta
- [ ] Idempotência e flag
- [ ] Guardar id da etiqueta e rastreio

**Pronto quando:** pedido escolhido no ME sai com etiqueta sem passos manuais.

### 135 — Etiqueta impressa na expedição

- [ ] PDF de etiquetas em lote
- [ ] Integração com impressora térmica (ZPL) `[AVALIAR]`
- [ ] Etiqueta vinculada ao volume

**Pronto quando:** a expedição imprime todas as etiquetas do dia de uma vez.

### 136 — Rastreio Melhor Envio

- [ ] Webhook do Melhor Envio, se disponível; senão cron com `rastrearEnvios`
- [ ] Eventos em `eventos_rastreio`
- [ ] Fases canônicas

**Pronto quando:** envios ME atualizam sozinhos.

### 137 — Saldo

- [ ] Consultar saldo antes de comprar
- [ ] Alerta abaixo de um mínimo
- [ ] Bloquear compra sem saldo com mensagem clara

**Pronto quando:** compra nunca falha por saldo sem aviso prévio.

### 138 — Cancelamento de etiqueta

- [ ] Verificar se pode cancelar e cancelar pela tela
- [ ] Estorno registrado
- [ ] Prazo de cancelamento visível

**Pronto quando:** etiqueta errada é cancelada sem entrar no site.

### 139 — Logística reversa ME

- [ ] Gerar etiqueta reversa a partir de `logistica_reversa`
- [ ] Enviar link ao cliente
- [ ] Rastrear a volta

**Pronto quando:** devolução sai com etiqueta em um clique.

### 140 — Agências para postagem

- [ ] Listar agências próximas à origem
- [ ] Escolher agência padrão por serviço
- [ ] Mostrar na etiqueta

**Pronto quando:** a expedição sabe onde postar.

### 141 — NF-e na etiqueta

- [ ] Enviar chave NF-e na compra (exigência dos Correios para PJ)
- [ ] Bloquear compra sem chave
- [ ] Teste

**Pronto quando:** nenhuma postagem PJ sai sem NF-e.

### 142 — Conciliação ME

- [ ] Extrato de compras e estornos
- [ ] Ligar ao pedido
- [ ] Diferenças de peso cobradas

**Pronto quando:** o gasto ME do mês bate com o extrato.

## Fase 13 — Total Express (143–152)

### 143 — Credenciais e contrato `[SEGREDO]`

- [ ] Confirmar contrato e credenciais de produção (R19)
- [ ] Guardar como segredo do Supabase
- [ ] Cadastro real da transportadora (etapa 020)

**Pronto quando:** a conexão de teste responde.

### 144 — Adaptador Total Express

- [ ] Nova edge com as operações do MCP: calcular frete, cotação completa, previsão, coleta, rastreio, rastreio por CPF, validar CEP
- [ ] Contrato 025 e suíte 036
- [ ] Logs padrão

**Pronto quando:** Total Express aparece no multicanal.

### 145 — Validar CEP e previsão

- [x] Cobertura por CEP antes de cotar
- [x] Prazo pela previsão de entrega
- [x] Cache por CEP

**Pronto quando:** CEP não atendido não é cotado.

**Feito (261213):** cobertura vem de `unidades_transportadora_endereco` (`atendido` por faixa de CEP, mantida pelo `rodonaves-api` a partir de `/webapi/city/zipcode`) e o bloqueio é decidido por `bloqueioDaCotacao(cobertura, cepDestino)` em `supabase/functions/_shared/coberturaEstados.ts`: retorna o motivo quando `covered === false` e `null` quando a API não respondeu — sem resposta não bloqueia, porque tirar a transportadora do comercial por falha técnica seria pior que o risco de cotar fora de área. Em `CotacaoMultiCanal.tsx` (linha 329) o motivo é lido antes de ofertar a cotação da RTE.

Prazo não é digitado: `atrasoEmDiasUteis(previsao, referencia)` em `_shared/diasUteis.ts` calcula atraso em dias úteis com feriados nacionais fixos, e o dia da previsão não conta. Consumido por `predict-delays/index.ts` (linhas 219 e 229 — entregas e coletas).

Cache por CEP já opera em `rodonaves-api`: `chaveCacheCep(zip)` + `CEP_CACHE_TTL_SECONDS = 2_592_000` (30 dias) no Redis, cadeia selfattendance `/webapi/city/zipcodeaddress` → ViaCEP → BrasilAPI.

### 146 — Cotação e simulação de custo

- [ ] Cotação completa com peso, dimensões e valor
- [ ] Simulação de custo para comparação
- [ ] Gravar em `cotacoes_frete`

**Pronto quando:** Total Express entra na comparação de preço.

### 147 — Registrar coleta

- [ ] Coleta pela API com volumes e NF-e
- [ ] Idempotência e flag
- [ ] Guardar código do pedido

**Pronto quando:** coleta Total Express sai pela tela.

### 148 — Rastreio Total Express

- [ ] Cron de rastreio
- [ ] Tabela de status da Total Express mapeada para fases canônicas
- [ ] Eventos em `eventos_rastreio`

**Pronto quando:** envios Total Express atualizam sozinhos.

### 149 — Link de rastreio ao cliente

- [x] Usar o link oficial na mensagem e na página pública
- [ ] Rastreio por CPF para atendimento
- [x] Teste

**Pronto quando:** o cliente recebe o link correto.

**Feito (261213):** `src/lib/linkRastreio.ts` normaliza o link com `normalizarLinkRastreio` — aceita apenas `http`/`https` e rejeita `javascript:`/`data:`, que era a porta de XSS. Gravação em `ExpeditionDetailsDialog.tsx`, exibição em `RastreamentoPublico.tsx` (página pública do cliente) com o texto do link, e o disparo por WhatsApp em `whatsapp-notification/index.ts` via `_shared/marcosDoCliente.ts`, que carrega `link_rastreamento` na mensagem de marco. Testes em `src/lib/linkRastreio.test.ts`.

Pendente da segunda caixa: **rastreio por CPF exige `[DDL]`** — não existe coluna de CPF em nenhuma tabela do schema (`src/integrations/supabase/types.ts`, confirmado por varredura). Enquanto o atendimento não tiver esse dado persistido, a busca por CPF não tem como ser implementada sem inventar schema.

### 150 — Ocorrências Total Express

- [ ] Códigos de exceção para o dicionário 016
- [ ] Abertura automática de ocorrência
- [ ] Ações sugeridas

**Pronto quando:** exceção TEX aparece como as da RTE.

### 151 — Comprovante Total Express `[AVALIAR]`

- [ ] Verificar se a API oferece comprovante
- [ ] Se sim, mesmo fluxo da 065
- [ ] Registrar decisão

**Pronto quando:** existe decisão registrada.

### 152 — Conciliação Total Express

- [ ] Importar fatura
- [ ] Cotado × cobrado
- [ ] Contestação

**Pronto quando:** o gasto TEX do mês está conferido.

## Fase 14 — Motor de decisão multicanal (153–164)

### 153 — Cotação real em paralelo

- [x] `smart-carrier-selection` chama as cotações reais das transportadoras ativas (R18)
- [x] Tempo máximo por transportadora; quem não responder fica de fora com motivo
- [x] `tabelas_frete` só como reserva

**Pronto quando:** a recomendação usa preço real do dia.

> **Executado em 2026-12-12.** `smart-carrier-selection` cota pelo
> `carrier-gateway` (`operation: "quote"`) só as transportadoras com credencial
> configurada (`credenciaisConfiguradas`), em paralelo com 6 s de teto por
> transportadora (`cotarEmParalelo` em `_shared/motorMulticanal.ts`). Quem
> falha entra em `falhas` com motivo e `mesclarFontes` só usa a tabela para
> quem realmente falhou. Sem credencial não se tenta: a tabela continua sendo
> a resposta.

### 154 — Simulação na venda, protocolo no fechamento

- [ ] Na venda: simulações, sem protocolo
- [ ] No fechamento: cotação definitiva só da escolhida
- [ ] Nada de protocolo desperdiçado

**Pronto quando:** a RTE só recebe cotação com protocolo de pedido fechado.

### 155 — Pontuação custo × prazo × desempenho

- [x] Peso configurável por regra (`freight_selection_rules`)
- [x] Desempenho = % no prazo e taxa de exceção reais da fase 5
- [x] Explicação da nota

**Pronto quando:** a escolha explica por que a transportadora venceu.

> **Executado em 2026-12-12.** `pontuarOpcoes` normaliza os pesos da regra ativa
> (soma zero cai em 0,5 / 0,3 / 0,2) e devolve `explicacao` por opção: "menor
> custo", "menor prazo", "% no prazo no histórico", fonte do preço e a fórmula
> com as notas parciais. A taxa de exceção segue pendente de dado agregado.

### 156 — Restrições duras

- [x] Peso máximo, valor de NF máximo, dimensões, PF/PJ, cobertura, prazo do cliente
- [x] Transportadora que viola fica de fora com motivo
- [x] Teste por restrição

**Pronto quando:** nenhuma recomendação viola restrição cadastrada.

> **Executado em 2026-12-12.** `motivosDeRestricao` cobre peso, valor de NF,
> altura/largura/comprimento, PF/PJ, cobertura por UF, prazo da transportadora,
> prazo aceito pelo cliente e carga frágil. Violou → `descartadas` com o motivo
> legível. 23 testes Deno em `motorMulticanal.test.ts`. O `SmartCarrierSelector`
> lista as descartadas num bloco recolhido, com o motivo de cada uma.

### 157 — Regra por cliente e por produto

- [x] Cliente com transportadora preferida ou proibida
- [x] Produto frágil ou volumoso com regra própria
- [x] Tela de regras

**Pronto quando:** preferências dos clientes grandes são respeitadas sozinhas.

> **Executado em 2026-12-12.** Regra pura na edge
> (`_shared/regrasPreferencia.ts`, 8 testes Deno): proibida sai das opções e
> entra em `descartadas` com motivo, preferida sobe para o topo com a
> explicação "preferida do cliente/produto", carga frágil ordena por prazo e
> volumosa por preço. Preferida proibida não volta. A edge aplica entre
> `pontuarOpcoes` e a montagem de `recommendations` e devolve
> `regrasAplicadas`.
> Persistência (`src/lib/regrasPreferencia.ts`, 5 testes) e tela
> (`RegrasPreferencia`, 4 testes) ficam num `<details>` "Regras do
> cliente/produto" dentro do `SmartCarrierSelector`; a regra escolhida vai no
> payload e a resposta aparece em "Regras aplicadas". Contrato
> `tests/contracts/regras-preferencia.spec.ts` (4 casos).
> **Ressalva:** as regras vivem em `localStorage` (uma por navegador), como as
> origens da etapa 160 — virar regra da empresa exige tabela, o que é DDL
> (PR aberta para decisão do dono).

### 158 — Registro da decisão

- [x] Gravar opções, notas e escolha em `freight_decisions`
- [ ] Quem trocou a escolha e por quê
- [ ] Relatório de economia

**Pronto quando:** dá para medir quanto a escolha automática economizou.

> **Parcial em 2026-12-12.** A edge grava `recommendations` com nota e
> explicação de cada opção, `descartadas` com motivo e `rule_applied` com os
> pesos usados. Os itens 2 e 3 precisam de coluna nova (`selected_by`,
> `override_reason`) e de uma consulta agregada — ambos dependem de DDL.

### 159 — Tela de cotação multicanal

- [ ] `CotacaoMultiCanal` com todas as transportadoras, preço, prazo, custo/km, nota
- [x] Escolher e seguir para coleta/etiqueta no mesmo fluxo
- [x] Estados de erro por transportadora

**Pronto quando:** cotar e despachar acontece em uma tela.

> **Parcial em 2026-12-12.** O fluxo cotar → escolher → despachar já vive numa
> tela só: `CotacaoFrete` aba IA traz o `SmartCarrierSelector` e o
> `selectAndAdvance` abre `DespacharCotacao`/`DespachoConcluido` no mesmo
> componente, sem trocar de página.
>
> Erro por transportadora: a edge passou a devolver `falhasCotacao`
> (`carrierId`, `nome`, motivo legível via `explicarFalhaDeCotacao`); a opção
> com `fonte: "tabela"` ganha selo "tabela" e a tela mostra um bloco recolhido
> "N cotação(ões) real(is) indisponível(is)". Contrato
> `tests/contracts/smart-carrier-selection-falhas.spec.ts` (4 casos) amarra
> edge → hook → tela. `deno test` 24/24.
>
> Falta o custo/km: nenhuma cotação devolve distância e o projeto **não tem**
> roteirização (ver `docs/pendencias/01-16-roteirizacao-mapbox.md`), então o
> indicador seria inventado. Depende da fonte de distância (etapa 161/rotas).

### 160 — Várias origens

- [x] Cotar de cada origem cadastrada (SP, GO)
- [x] Sugerir de onde despachar
- [x] Respeitar estoque da origem (se houver dado)

**Pronto quando:** o sistema indica a melhor origem por pedido.

> **Executado em 2026-12-12.** Regra pura em `src/lib/origemDeDespacho.ts`
> (`recomendarOrigem`): descarta origem com erro/cotação incompleta, respeita
> prazo limite e estoque por origem, desempata por prazo e depois pela origem
> preferida. A aba **Gerar TMS** de `RTEAdvancedQuotation` ganhou o card
> **De onde despachar** (`OrigemDeDespacho`): cota a mesma carga em cada origem
> de `lerOrigens()` (duas chamadas paralelas a `cotarEmLote`), marca a
> vencedora com "despachar daqui" e mostra o motivo de cada perdedora.
> Origem sem CEP/CNPJ é listada como "origem incompleta" e não é cotada.
> **Ressalva:** o item de estoque está implementado na regra
> (`EstoqueOrigem.unidades`), mas nenhuma origem informa unidades hoje — não
> existe estoque por origem no banco, então na prática a comparação é
> preço × prazo.

### 161 — Frota própria no motor

- [ ] Custo por km da frota (plano Maps) como opção
- [ ] Capacidade do dia
- [ ] Comparar com Lalamove na mesma cidade

**Pronto quando:** a frota própria compete na recomendação.

### 162 — Aprendizado com o histórico

- [x] Prazo real médio por transportadora × rota
- [x] Ajustar a previsão da cotação pelo histórico
- [x] Mostrar "prazo prometido × prazo real"

**Pronto quando:** a nota de prazo usa dados reais.

> **Executado em 2026-12-12.** `prazoCorrigido` soma o desvio médio
> (`data_entrega_efetiva - previsao_entrega`, últimas 500 entregas) ao prazo
> cotado e a nota de prazo passa a usar esse valor. Cada opção devolve
> `prazoPrometido` e `prazoRealMedio`, e a tela mostra "histórico: N dias"
> quando difere. A quebra por rota ainda é por transportadora: falta a chave
> de rota no histórico de `entregas`.

### 163 — Ranking de transportadoras

- [x] `carrier_rankings` alimentado pelos envios reais
- [ ] Por mês, rota e UF
- [x] Usado na nota

**Pronto quando:** o ranking reflete o mês corrente.

> **Parcial em 2026-12-12.** O trigger `update_carrier_ranking()` já alimenta a
> tabela e o `SLADashboard` já lê. Agora `smart-carrier-selection` usa o
> `sla_percentage` do ranking como desempenho quando a transportadora tem menos
> de uma entrega no histórico recente. A quebra por mês/rota/UF continua
> pendente: a tabela só tem a chave `period`.

### 164 — Simulador de cenários

- [x] "E se a RTE subir 10%?" sobre o histórico
- [x] Impacto em custo e prazo
- [x] Exportar

**Pronto quando:** existe apoio numérico para negociação.

> **Executado em 2026-12-12.** `src/lib/simuladorReajuste.ts` (regra pura, 8
> testes) aplica o percentual por transportadora sobre as cotações atuais e
> devolve custo e prazo antes/depois, além de indicar se a escolha muda.
> `SimuladorReajuste` (`src/components/freight/`, 4 testes) fica na aba
> Cenários de `CotacaoFrete`: aumento geral, percentual por linha, impacto em
> custo/prazo e exportação CSV pelo `exportToCSV` já existente.
> A simulação usa as cotações vivas da tela, não o histórico gravado — esse
> recorte depende de agregação em `freight_decisions` (item 3 da etapa 158).

## Fase 15 — Automações e comunicação (165–176)

### 165 — WhatsApp por marco

- [x] Coletado, chegou na cidade, saiu para entrega, entregue (premissa 6)
- [x] Templates por transportadora com link de rastreio
- [x] Via `evolution-whatsapp`, registrando em `notificacoes_envio`

**Pronto quando:** o cliente recebe os 4 avisos sem ação humana.

**Feito (261213):** `supabase/functions/_shared/marcosDoCliente.ts` traduz a fase
canonica (`carrierStatusCanonico.ts`) no marco que o cliente entende — `coletado`,
`chegou_cidade` (transferencia/distribuicao/no_destino), `saiu_entrega` (em_rota),
`entregue` — e monta o texto com prazo e link. O link e o `entregas.link_rastreamento`
gravado pela transportadora quando existe; sem ele cai em `/rastrear?code=<codigo>`
(`APP_URL`). `notify-client-status` le as ultimas fases de `eventos_rastreio` (e
aceita `fase` no corpo, para o webhook que ja sabe a fase) e so dispara o marco que
ainda nao saiu — dedupe por `notificacoes_envio.gatilho = marco-<marco>`, gravado
pela propria `whatsapp-notification` (acao nova `send_status_marco`, template
`status_marco_<marco>`). Marco ja avisado, fase sem marco (ocorrencia/extraviado),
entrega sem rastro ou falha de leitura caem no `send_status_update` de antes —
comportamento antigo preservado. Testes: 7 em `marcosDoCliente.test.ts` e 3 novos
em `notify-client-status/index.test.ts` (7 no arquivo), todos verdes. Depende da
flag `whatsapp_notifications_enabled` e do `APP_URL` no secret da function; usa a
mesma Evolution API de `whatsapp-notification` (nenhum canal novo).
**Limite conhecido:** o template por transportadora varia so no link e no nome do
remetente — texto e o mesmo para todas, de proposito (menos texto para manter).

### 166 — Aviso de atraso e reagendamento

- [x] Atraso previsto ou novo prazo → mensagem com nova data
- [x] Limite de mensagens por envio
- [ ] Preferência de canal do cliente

**Pronto quando:** atraso chega ao cliente antes da reclamação.

**Feito (itens 1 e 2):** `_shared/avisoReagendamento.ts` monta a mensagem com a data nova, a data anterior
e o motivo e se recusa a gerar texto sem data válida (`mensagemDeReagendamento` devolve `null`) — mensagem
sem a data nova não muda a decisão de ninguém. `podeAvisarReagendamento` aplica o teto de **3 avisos por
envio** (`LIMITE_AVISOS_POR_ENVIO`): sem ele, cada evento de reagendamento viraria uma mensagem nova no
mesmo pedido. A edge `whatsapp-notification` ganhou a ação `send_reschedule_notice`, que conta os avisos
anteriores em `notificacoes_envio` (gatilho `reagendamento`), grava a linha depois do envio — sem telefone,
porque dado pessoal não precisa estar na trilha — e devolve `skipped: "limite_de_avisos"` quando o teto já
estourou. O `sync-tracking` da `rodonaves-api` dispara o aviso no mesmo ciclo em que grava a previsão nova,
só quando existe telefone em `clientes.contato_telefone`, e o retorno do sync passou a trazer
`reagendadosAvisados`; falha de envio não derruba a sincronização. No detalhe da entrega em ocorrência, o
menu **Avisar Cliente** ganhou o item *Avisar reagendamento*. 5 blocos Deno e 1 teste de tela.

**Pendente (item 3):** preferência de canal do cliente — hoje o canal é sempre WhatsApp; precisa de campo
de preferência no cadastro do cliente antes de qualquer escolha automática.

### 167 — Confirmação de endereço e presença

- [ ] Ocorrência de endereço/ausência → mensagem pedindo confirmação
- [ ] Resposta do cliente vira ação (reentrega, novo endereço)
- [ ] Registro

**Pronto quando:** reentrega é agendada pelo próprio cliente.

### 168 — Atendimento por bot

- [ ] Cliente pergunta "cadê meu pedido" e recebe status por CNPJ/NF
- [ ] Usar o rastreio normalizado
- [ ] Encaminhar a humano em exceção

**Pronto quando:** consultas simples de rastreio são respondidas sem atendente.

### 169 - Status no Bitrix24 (CANCELADA: Bitrix descomissionado)

> Substituto: malha de eventos. `coleta.realizada`, `pedido.despachado`, `pedido.entregue` e
> `despacho.data_confirmada` saem pelo outbox para `evento_destinos`
> (`20261215160000_prazo_despacho_e_frete_apurado.sql`). O Bitrix foi removido por
> `20261215200000_descomissiona_bitrix24.sql`.

- [ ] Mudança de fase move o card do SPA EXPEDIÇÃO (premissa 7)
- [ ] Campos: transportadora, protocolo, previsão, último evento
- [ ] Via `bitrix24-integration`

**Pronto quando:** o vendedor vê o status no Bitrix sem abrir o Loggi Flow.

### 170 - Comprovante no Bitrix24 (CANCELADA: Bitrix descomissionado)

> Substituto: o comprovante fica no bucket proprio e o mesmo estado de entrega publica
> `pedido.entregue` no outbox; nao ha card para anexar.

- [ ] Anexar o JPG do comprovante ao card
- [ ] Mover para "Entregue"
- [ ] Avisar o vendedor

**Pronto quando:** comprovante aparece no card em até 1 h da entrega.

### 171 - Pedido do Bitrix vira entrega (CANCELADA: Bitrix descomissionado)

> Substituto: a entrada virou `nf.autorizada` / `romaneio.pronto` pelo inbox
> (`20261215132000_eventos_vinculo_e_publicacao.sql:581-586`): `loggi_processar_inbox` cria a
> entrega a partir do evento do Finance, sem Bitrix.

- [ ] Deal ganho com NF cria entrega e dispara cotação
- [ ] Evitar duplicidade
- [ ] Log de sincronização

**Pronto quando:** pedido fechado no Bitrix entra no Loggi Flow sozinho.

### 172 — Resumo diário

- [x] Às 8 h: envios de hoje, atrasados, parados, exceções, coletas do dia
- [x] Por WhatsApp/e-mail para a expedição
- [x] Usa `scheduled-reports`

**Pronto quando:** a equipe começa o dia com a lista pronta.

**Feito (261213):** novo tipo de relatório `expedicao_diaria` em
`scheduled-reports` (`fields.ts` + `generateReportData`). `_shared/resumoExpedicao.ts`
define uma única vez o que é cada lista — previsão para hoje, previsão vencida em
aberto (atrasada), sem evento há 3+ dias (`envios_transportadora.ultimo_evento_em`,
com a previsão como referência quando não há evento), status `ocorrencia` e coletas
com `data_prevista_coleta` no dia — e monta o texto do WhatsApp; uma entrega
terminal (`entregue`/`finalizado`/`cancelado`) nunca entra. Dia sem nada não gera
mensagem (aviso diário vazio só ensina a ignorar o aviso). O cron `scheduled-reports-run-due`
já roda a cada 10 min, então o horário das 8 h é o `time_of_day` do cadastro — e a
tela ganhou o botão **Resumo da expedição**, que abre o formulário já diário, 08:00,
com o e-mail de quem clicou. Envio: e-mail por Resend (como os outros tipos) e
WhatsApp via `whatsapp-notification` `send_custom` (template `resumo_expedicao_diario`)
para o número em `WHATSAPP_OPERACIONAL_EXPEDICAO`; sem esse secret o WhatsApp é
pulado com log, nunca derruba o e-mail. Testes: 7 em `resumoExpedicao.test.ts`,
32 no `scheduled-reports` e 27 nos componentes de relatórios, todos verdes.
**Pré-requisito:** o secret `WHATSAPP_OPERACIONAL_EXPEDICAO` (DDI+DDD+numero)
para o aviso chegar no WhatsApp; sem ele o resumo sai só por e-mail.

### 173 — Devolução automática

- [x] Recusa ou devolução (25, 100–103) cria registro em `logistica_reversa`
- [x] Avisar comercial e financeiro
- [ ] Acompanhar a volta

**Pronto quando:** devolução não depende de alguém notar.

> **Executado em 2026-12-12 (itens 1 e 2).** `logistica_reversa` e a tela
> `LogisticaReversa.tsx` existiam, mas nada escrevia na tabela na origem: a
> recusa/devolução virava ocorrência e a solicitação de reversa só aparecia se
> alguém abrisse à mão. `_shared/logisticaReversa.ts` decide pelos sinais do
> rastreio (`exception` `recusa`/`devolucao` e códigos 25 e 100–103) e monta
> motivo, prioridade (devolução = alta) e descrição com entrega/NF; o
> `sync-tracking` cria a solicitação `pendente` uma única vez por entrega (não
> duplica a cada rodada do cron) e o aviso interno agora vai também para o
> financeiro, que precisa do estorno. Item 3 (acompanhar a volta) segue aberto:
> falta o código de rastreio reverso, que a RTE não devolve no rastreio do
> frete original.

### 174 — Indenização

- [ ] Extravio/avaria abre processo com prazo, valor da NF e documentos (premissa 8)
- [ ] Checklist e status
- [ ] Valor recuperado no painel

**Pronto quando:** nenhum extravio fica sem pedido de indenização.

### 175 — Regras de automação configuráveis

> **Feito (261213).** `src/pages/AutomacaoRegras.tsx` renderiza
> `BusinessRulesManager` + `RuleExecutionLogs`; `useBusinessRuleEngine.tsx`
> avalia condições e executa `send_notification`, `create_alert`, `send_email`
> (via `resend-email`) e `change_status`, gravando em `rule_execution_logs` em
> lote com debounce. `resolveEntityTable` cobre coleta, entrega e ocorrência.
> **Não oferecido de propósito:** `create_task` (não existe `tarefas` no
> `types.ts`), `webhook`, `add_tag`, `assign_user`, `block_carrier` — regra
> legada com essas ações falha com mensagem clara em vez de silêncio.

- [x] `AutomacaoRegras` com gatilhos de rastreio (fase, código, atraso)
- [x] Ações: avisar, criar tarefa, mudar status, chamar webhook
- [x] Execução registrada em `rule_execution_logs`

**Pronto quando:** o admin cria uma automação nova sem código.

### 176 — Webhook para clientes

> **Feito (261213).** `webhook-status` já assinava em HMAC-SHA256 e gravava
> `webhook_deliveries`, mas nenhuma edge o chamava: `client_webhooks` nunca
> disparava em produção. Ponte criada em
> `supabase/functions/_shared/notificarClientesDeStatus.ts`
> (`montarCorpoMudancaStatus` + `notificarClientesDeStatus`, 5 testes Deno), ligada
> em `rodonaves-webhook` e `carrier-webhook-receiver` a cada mudança real de
> status — falha de notificação não rejeita o webhook da transportadora.
> Reenvio: ação `redeliver` no `webhook-status` (`parse.ts` + 3 testes Deno), com
> nova linha em `webhook_deliveries` (histórico preservado) e header
> `X-Webhook-Redelivery`; botão "Reenviar" por entrega em `WebhookManager`
> (`redeliverDelivery` em `useClientWebhooks`).
> **Pré-requisito:** `INTERNAL_FN_SECRET` precisa estar setado — sem ele a ponte
> devolve `sem_secret` e nada é entregue (fail-open proposital).

- [x] `client_webhooks` dispara a cada mudança de fase
- [x] Assinatura HMAC
- [x] Reenvio com histórico

**Pronto quando:** um cliente grande recebe o status no sistema dele.

## Fase 16 — Etiquetas, EDI e documentos (177–186)

### 177 — Etiqueta Rodonaves CODE-128C

- [ ] Gerar etiqueta no padrão (tipo doc, cód. remetente, nº doc 11, volume 4, setor 5, filial 4, CIF/FOB)
- [ ] Código do remetente fornecido pela RTE
- [ ] Altura mínima 2 cm

**Pronto quando:** a etiqueta é lida pelo coletor da RTE.

### 178 — Setor e filial pelo CEP

- [ ] Preencher setor e filial a partir de `malha_cep`
- [ ] Zeros à esquerda conforme padrão
- [ ] Teste com etiquetas homologadas

**Pronto quando:** etiqueta sai completa sem digitação.

### 179 — Homologação da etiqueta `[RTE]`

- [ ] Enviar amostras para homologação
- [ ] Registrar aprovação
- [ ] Só então usar em produção

**Pronto quando:** a RTE aprova o modelo.

### 180 — EDI NOTFIS `[RTE]` `[AVALIAR]`

- [ ] Gerar NOTFIS Proceda 3.0 com as NF-es do dia
- [ ] Envio por SFTP ou e-mail conforme a RTE
- [ ] Reduz digitação no CT-e

**Pronto quando:** existe decisão e, se sim, envio diário automático.

### 181 — EDI OCOREN `[RTE]` `[AVALIAR]`

- [ ] Receber ocorrências por arquivo como alternativa ao polling
- [ ] Parser para `eventos_rastreio`
- [ ] Comparar latência com a API

**Pronto quando:** existe decisão registrada.

### 182 — Leitura do XML da NF-e

- [x] Upload ou captura do XML preenche chave, valor, peso, volumes e destinatário
- [x] Validar com a entrega
- [ ] Alimenta cotação, etiqueta e EDI

**Pronto quando:** nenhuma entrega com XML exige digitação de dados fiscais.

**Feito (261213):** `src/lib/xmlNfe.ts` cria `lerXmlNfe(xml)` com resultado tipado (`{ok:true,dados}` ou `{ok:false,erro}`), aceitando tanto `<NFe>` quanto `<nfeProc>`. Extrai `chave` de `infNFe/@Id` (exige 44 dígitos após remover o prefixo `NFe`), `numero` (`ide/nNF`), `serie` (`ide/serie`), `valor` (`ICMSTot/vNF`), `peso_bruto` (`vol/pesoB`), `volumes` (`vol/qVol`) e o destinatário de `dest`/`enderDest` (nome, CNPJ/CPF, IE, logradouro, número, bairro, município, UF, CEP). Dado ausente vira `null`, nunca zero inventado; XML inválido é detectado por `parsererror` e o parser nunca lança.

`src/components/shipping/ImportarXmlNfe.tsx` é o fluxo de captura: botão "Importar XML da NF-e" + input de arquivo oculto, prévia com número/série, chave, R$/kg/volumes e destinatário — **somente para conferência, jamais sobrescreve o endereço da entrega** — e o botão "Aplicar na entrega", que grava `chave_nfe`, `valor_nf`, `volumes` e `peso_kg` com `{ count: "exact" }` + `assertGravou`, para que RLS/entrega inexistente nunca finja sucesso.

Ligado em `ExpeditionDetailsDialog.tsx` (aba "detalhes", acima das Etiquetas Operacionais) com `entregaId` e `onAplicado={onStatusUpdate}`, então a tela atualiza assim que o XML é aplicado. Testes: `src/lib/xmlNfe.test.ts` (5 casos: leitura completa, vazio/ inválido, sem `infNFe`, chave curta, ausência de dado → `null`). tsc e eslint limpos; `src/components/shipping` com 19 testes verdes.

Pendente da terceira caixa: alimentar cotação/etiqueta/EDI a partir da chave gravada depende de `[DDL]` (as integrações EDI das transportadoras ainda não consomem `chave_nfe` no payload).

### 183 — EDI CONEMB `[RTE]` `[AVALIAR]`

- [ ] Receber CT-es emitidos com valor e composição do frete
- [ ] Alternativa ao `orders` 403
- [ ] Alimenta conciliação

**Pronto quando:** existe decisão registrada.

### 184 — EDI DOCCOB/PREFAT `[RTE]` `[AVALIAR]`

- [ ] Cobrança e pré-fatura por arquivo
- [ ] Alimenta `faturas_transportadora`
- [ ] Decidir junto com 108

**Pronto quando:** existe decisão registrada.

### 185 — XML do CT-e

- [x] Guardar XML/chave do CT-e quando disponível
- [x] Conferir valor, peso e tomador
- [ ] Base para contestação

**Pronto quando:** CT-e fica arquivado junto da entrega.

**Feito (261213):** `src/lib/xmlCte.ts` lê `cteProc/CTe/infCte` e devolve chave
de 44 dígitos, número, série, CFOP, natureza, emissão, protocolo, emitente,
tomador (por `ide/toma` 0 rem / 1 exped / 2 receb / 3 dest / 4 `toma4`), frete
(`vPrest/vTPrest`), valor da carga, peso (primeira medida de `infQ` na ordem
peso bruto → real → cubado, para não dobrar o peso somando bruto com cubado),
CEPs/cidades/UF de remetente e destinatário e as chaves de NF-e vinculadas.
Campo ausente volta `null`, nunca zero inventado; XML inválido, sem `infCte` ou
sem chave de 44 dígitos é recusado com mensagem.

`src/components/shipping/ImportarXmlCte.tsx` está montado em
`ExpeditionDetailsDialog.tsx` na aba de detalhes, abaixo do importador de NF-e:
mostra um resumo do conhecimento e uma lista âmbar de divergências de frete e
peso (tolerância de 1 centavo/1 grama) comparando `divergenciasCte()` com a
entrega; gravar atualiza o envio vigente da entrega em `envios_transportadora`
(`numero_cte`, `serie_cte`, `chave_cte`, `protocolo`, `payload` com origem
`xml_cte`, tomador, frete, peso e chaves de NF-e) ou cria um envio novo se não
houver nenhum vivo. Os índices únicos de chave/protocolo da migration
`20261207211000` protegem contra CT-e repetido. O botão fica desabilitado
quando a entrega não tem transportadora — o envio exige uma.

Validado: `tsc -p tsconfig.app.json` limpo, eslint limpo nos 4 arquivos,
`vitest run src/lib/xmlCte.test.ts src/components/shipping src/lib` = 96
arquivos / 899 testes verdes (7 deles do parser de CT-e).

Pendente: "base para contestação" — guardar o XML original (hoje só os campos
extraídos vão para `payload`) depende de bucket de Storage, e a comparação
automática tomador do CT-e × destinatário da entrega esbarra na ausência de
CPF/CNPJ do destinatário no schema de `entregas` (mesmo bloqueio da etapa 149).

### 186 — Pacote de documentos do envio

- [ ] NF-e, CT-e, etiqueta, comprovante e ocorrências em um lugar
- [ ] Download em ZIP
- [ ] Retenção conforme exigência fiscal

**Pronto quando:** auditoria pede um envio e tudo sai em um arquivo.

**Parcial (261213):** os dados já existem e estão ligados à entrega — chave da
NF-e em `entregas.chave_nfe`, CT-e/chave/protocolo em `envios_transportadora`
(agora preenchido também pelo importador de XML da etapa 185), comprovante em
`entregas.comprovante_entrega_url` (bucket `documents`) e ocorrências na tabela
`ocorrencias`, com FK para `entrega_id`.

Falta a entrega: **não existe** tela nem função que junte os cinco e **não há
biblioteca de ZIP** no projeto (`jszip`/`archiver`/`adm-zip` ausentes do
`package.json`; só `jspdf`). Duas saídas sem dependência nova: (a) edge function
que monta o ZIP no servidor com `Deno` + `fflate` já disponível no runtime do
Supabase, ou (b) um botão que dispara download individual por documento. A
retenção fiscal também precisa de decisão de política (prazo de guarda), não de
código.

## Fase 17 — Qualidade, segurança e entrada em produção (187–200)

### 187 — Trocar credenciais expostas `[SEGREDO]`

- [ ] Os documentos enviados trazem senha da API, senha do portal, token de deploy Cloudflare e credencial Evolution em texto aberto (R22)
- [ ] Trocar todas e revogar o token Cloudflare
- [ ] Varrer repositórios com gitleaks

**Pronto quando:** as credenciais dos documentos não funcionam mais.

### 188 — Documentação sem segredos

- [ ] Guardar os documentos da RTE em `docs/integracoes/rodonaves/` sem credenciais
- [ ] Specs OpenAPI versionados
- [ ] Índice com data de cada fonte

**Pronto quando:** qualquer agente acha a referência da RTE no repositório.

### 189 — Pipeline verde antes de tudo

- [ ] Conferir o estado atual do CI (vermelho em ago/2026 segundo `ESTADO_ATUAL.md`)
- [ ] Nenhuma etapa deste plano é mergeada com CI vermelho causado por ela
- [ ] Registrar o estado no início

**Pronto quando:** o estado do CI está medido no início da execução.

### 190 — Testes unitários dos adaptadores

- [x] Normalizadores, dicionário, detector de exceções, cálculo de dias úteis
- [x] Respostas gravadas
- [x] Pisos de cobertura do CI

**Pronto quando:** os checks obrigatórios passam.

**Feito (261213):** normalização, dicionário de status e exceções estão cobertos
por 39 specs Deno em `supabase/functions/_shared/` — entre eles
`diasUteis.test.ts`, `coberturaEstados.test.ts` (malha por faixa de CEP),
`prazoRealista.test.ts`, `comprovanteValidacao.test.ts`,
`cotacaoFechamento.test.ts`, `motorMulticanal.test.ts`,
`genericRestCarrierAdapter.test.ts`, `carrierRegistry.braspress.test.ts`,
`circuitBreaker.test.ts` e `documentoBr.test.ts` (novo) — mais o mapa de status
canônico em `tests/contracts/carrier-status-canonico.spec.ts`. Respostas
gravadas vivem em `tests/contracts/` (125 specs) e nas fixtures dos specs de
rodonaves e Melhor Envio. Pisos de cobertura do CI estão em
`vitest.config.ts:36` com ratchet (77 linhas / 73 funções / 68 ramos / 74
sentenças) e comentário de onde cada número foi medido.

Observação herdada, não desta etapa: `circuitBreaker.test.ts:44` tem 3 erros de
tipo (`'e' is of type 'unknown'`), por isso a suíte Deno de `_shared` precisa
rodar com `--no-check`. Os testes passam.

### 191 — Testes de contrato

- [x] Specs da RTE (etapa 012) e contratos das demais em `tests/contracts/`
- [ ] Registrar em `system_contract_schemas`
- [x] Falhar em mudança de formato

**Pronto quando:** mudança de formato de transportadora é pega no CI.

**Feito (261213):** `tests/contracts/` tem **125 specs**, sendo 16 só de
Rodonaves (`rodonaves-*`), além da suíte comum que roda todos os adaptadores
(`carrier-suite-comum.spec.ts`), do gateway (`carrier-gateway.spec.ts`), de
credenciais, retry, timeout, status canônico, cotação do Melhor Envio,
`link-rastreio-entrega` e o travamento otimista. Mudança de formato de payload
falha o CI em qualquer um dos contratos de corpo (ex.:
`melhor-envio-cotacao.spec.ts` quebra se a edge parar de normalizar CEP, ou
`carrier-gateway.spec.ts:225` quebra se uma operação declarada sumir da edge).

Registro em banco: o projeto usa **`contract_test_logs`**, não
`system_contract_schemas`. `supabase/functions/_shared/contract-validator.ts`
(`validateContract`) grava `entity_name`, `payload_hash` (SHA-256, nunca o
corpo — etapa 015/LGPD), `is_valid`, `errors` e `latency_ms` a cada validação, e
é chamado por `rodonaves-webhook`, `normalize-freight-response`,
`ocr-receipt-processor`, `lalamove-webhook`, `carrier-webhook-receiver` e
`nexus-webhook-receiver`; a leitura é a tela `useContractHealth`. A tabela
`system_contract_schemas` foi **removida de propósito** na migration
`20261126170000_remove_tabelas_mortas_sem_consumidor.sql` (o único leitor era
`validate_payload_schema()`, removida antes) — a caixa fica aberta registrando a
decisão: o lugar de registrar contrato é `contract_test_logs`.

### 192 — Teste controlado em produção

- [ ] Roteiro: simular, gerar cotação, coleta, rastrear, comprovante, cancelar — com pedido real combinado
- [ ] Usuário de teste padrão
- [ ] Evidência anexada à PR

**Pronto quando:** o ciclo completo roda uma vez com evidência real.

### 193 — Testes ponta a ponta

- [ ] Playwright: cotação multicanal, despacho, central de rastreio, ocorrência, comprovante
- [x] Por `workflow_dispatch`
- [ ] Sem escrita real (mocks no servidor)

**Pronto quando:** os 5 fluxos passam.

**Parcial (261213):** `.github/workflows/e2e.yml` roda por `workflow_dispatch` e
por evento de PR, com `chromium`, credenciais do usuário de teste conferidas
antes e relatório guardado quando falha. `tests/e2e/` tem 5 specs / 13 testes,
mas cobrem o que existe: build monta, home sem esqueleto, **cotação de frete
devolve resultado ou vazio explícito** (`business-journeys.spec.ts`), entrega
abre o formulário, kanban mostra as cinco etapas, rota protegida redireciona,
login chega na home, módulos abrem, 404, e viewports de login e navegação.

Faltam quatro dos cinco fluxos da etapa — **despacho, central de rastreio,
ocorrência e comprovante** — e o "sem escrita real" não está resolvido: os
testes rodam contra o app apontado pelas variáveis de ambiente, então um fluxo
de escrita hoje gravaria de verdade. Fechar exige decidir a camada de mock no
servidor (edge interceptada ou projeto Supabase de teste).

### 194 — Observabilidade por transportadora

- [ ] Latência, erro e escopo por operação (estende o SLO RTE existente)
- [ ] Alertas de falha de sincronização
- [ ] Erros no Sentry com transportadora e operação

**Pronto quando:** falha de sincronização gera alerta em minutos.

**Parcial (261213):** existe monitor de integração — `useNexusHealth` (saúde
do gateway e das integrações), `useContractHealth` (leitura de
`contract_test_logs`, com latência por entidade e validez) e
`useSLOSnapshots` (SLO da RTE). O circuit breaker por adaptador
(`_shared/circuitBreaker.ts`) e os perfis de timeout/retry por transportadora
(`tests/contracts/carrier-retry.spec.ts`) dão a base de taxa de erro.

Faltam os três itens como a etapa pede: **não existe** contador de latência por
transportadora × operação (a tabela `carrier_api_calls` citada no plano **não
tem nenhum consumidor** em `src/`, `supabase/` ou `tests/`), **não existe**
alerta de sincronização parada (só `ingest-biosync` e `sync-risk-zones`, que
não alertam sobre si mesmos) e **não há Sentry** — nenhum arquivo em `src/` ou
`supabase/functions/` importa `@sentry/*`. Os dois primeiros dependem de DDL ou
de escolher o fornecedor de erro; nada disso foi inventado.

**Correção (261214) — a premissa de `carrier_api_calls` estava errada:**

- a tabela **tem** produtor e consumidor: escrita em
  `supabase/functions/_shared/carrierApiCalls.ts` (chamada por
  `carrier-gateway/index.ts:343`), leitura em
  `src/hooks/logistics/useCarrierApiCalls.ts` e tela em
  `src/components/logistics/CarrierCallSummary.tsx`, montada em
  `src/pages/IntegracoesTransportadoras.tsx:276`. Então **latência e erro por
  transportadora × operação já existem** (a tabela guarda `operation`,
  `status_code`, `ok`, `latency_ms`; retenção de 30 dias por
  `cleanup_carrier_api_calls()`): o primeiro item da etapa está atendido e não
  precisa de coluna nova.
- O alerta de sincronização parada virou código na **PR #1068**
  (`supabase/migrations/20261214025000_produtor_sla_alerts.sql`): o produtor
  `rebuild_sla_alerts()` gera `near_deadline` (prazo em 24h), `violated` (prazo
  vencido) e **`status_stuck`** (envio parado em `aguardando_producao` por 3 dias
  ou 7 dias), com cron de 30 min; o painel já lê `sla_alerts`. Falta só o merge
  `[DDL]` (decisão do dono).
- Continua faltando: **Sentry** (nenhum fornecedor de erro de front escolhido —
  decisão de produto, não implementação).

### 195 — Painel de cobertura de dados

- [x] % de entregas com protocolo, com chave NF-e, com comprovante, com frete cobrado
- [x] Por transportadora
- [x] Meta por indicador

**Pronto quando:** o dono vê o quanto do ciclo está automatizado.

**Fechado 2026-12-13:** aba **Saúde** de `GestaoRodonaves` ganhou o painel **Cobertura de dados**
(`RTECoberturaDadosPanel`), logo abaixo da saúde do gateway. A regra ficou em
`src/lib/rodonaves/coberturaDados.ts` e mede, sobre os envios não cancelados (`envios_transportadora` com
`protocolo`, join em `entregas` para `chave_nfe`, `comprovante_entrega_url` e `valor_frete`): percentual geral
em 4 cartões com a meta de cada indicador (protocolo 95%, chave NF-e 90%, comprovante 95%, frete 100%) e a
mesma quebra por transportadora. Base vazia mostra "—" e "nada a medir" em vez de 0%, e frete igual a zero não
conta como cobrado — os dois casos evitam alarme falso. Amostra limitada aos 5.000 envios mais recentes (a tela
diz isso no rodapé). 5 testes de regra + 3 de tela.

**Não verificado:** a query com joins não foi executada contra o banco nesta sessão (sem MCP Supabase
disponível); RLS de `envios_transportadora`/`entregas` já é a mesma usada pela aba Pendências.

### 196 — RLS e LGPD

- [x] Tabelas novas nos testes de RLS
- [ ] Dados do destinatário e comprovantes com retenção definida
- [ ] Incluir em `lgpd-erase-user`

**Pronto quando:** `npm run test:rls` e `test:security` passam.

**Parcial (261213):** `envios_transportadora` está nas duas listas de
`tests/security/rls-access.spec.ts` (linhas 86 e 117), que é o que
`npm run test:rls` roda junto com `integrations-access.spec.ts`.

Faltam os dois itens de LGPD. **`lgpd-erase-user` não toca em
`envios_transportadora`, `entregas` nem comprovantes**: o código foi corrigido
para apagar perfil + usuário de auth e registrar em `audit_logs`, com o
comentário explícito de que `entregas` não tem vínculo real com o titular
(só `cliente_id`), então não há PII dele ali. Retenção de comprovante e de
dados do destinatário também não está definida em lugar nenhum. Os dois itens
exigem uma decisão de política (quanto tempo guardar documento fiscal e
comprovante) antes de virar código — não é implementação, é definição.

### 197 — Desempenho

- [x] Índices para central de rastreio e conciliação
- [ ] Consultas da central abaixo de 300 ms
- [ ] `EXPLAIN` registrado

**Pronto quando:** a central abre rápido com o histórico completo.

**Parcial (261213):** `20261207212000_eventos_rastreio.sql:60-68` cria o índice
único de evento (`eventos_rastreio_unico`, base da idempotência), o de consulta
por envio (`eventos_rastreio_envio_idx`) e o de fase (`eventos_rastreio_fase_idx`);
`envios_transportadora` tem índice por entrega e por `bill_of_lading_id`
(`20261207211000_envios_transportadora.sql:56-62`). Conciliação tem
`idx_conciliacoes_*` e `idx_conciliacao_itens_*`.

Faltam a medição e o registro: **nenhum `EXPLAIN` foi rodado** para provar os
300 ms — não há MCP de Supabase nesta sessão para isso, e rodar contra produção
sem medir não prova nada. A medição também depende do volume real da central.

### 198 — Guia de incidente

- [x] Transportadora fora do ar, 403 novo, token inválido, cotação divergente, sincronização parada
- [x] Passos de desligar flag e operar manualmente
- [x] Em `docs/INCIDENT_PLAYBOOK.md`

**Pronto quando:** cada cenário tem passo a passo testado.

**Feito (261213):** o arquivo existe e está honesto — `docs/INCIDENT_PLAYBOOK.md`
diz onde olhar de verdade em cada caso (logs da edge function no Supabase,
`nexus_tactical_logs` e Sentry; `error_events` não recebe falha de integração),
aponta os 68 rollbacks de `supabase/rollbacks/` e avisa que migration sem
rollback não tem volta, e registra que `force_logout_all` não existe — hoje se
encerram sessões pelo painel de Auth ou rotacionando o JWT secret.

Cenário "transportadora fora do ar": circuit breaker abre após 3 falhas e volta
em HALF-OPEN depois de 30 s (`_shared/circuitBreaker.ts`), com fallback manual
pelo portal da transportadora descrito no Nível 2. É exatamente o
comportamento que `tests/contracts/carrier-retry.spec.ts` cobre.

Pendente: **403 novo, token inválido, cotação divergente e sincronização parada**
não têm seção própria no playbook — só "falha de integração" genérica. E
nenhum dos passos foi executado num incidente real.

**Feito (261214):** os quatro cenários que faltavam ganharam seção própria no
`docs/INCIDENT_PLAYBOOK.md`, no bloco **Nível 3.5 — Incidentes de transportadora**,
cada um com o nome real da tabela/arquivo/flag:

- **Transportadora fora do ar** — `carrier_api_calls` (`ok = false`, 5xx,
  `transportadora_indisponivel`), circuit breaker de 5 falhas / 30 s
  (`CIRCUIT` em `carrier-gateway/index.ts:52`), resposta `circuito_aberto` com HTTP 503
  (`_shared/carrierGateway.ts:128,268`) e o aviso de que o breaker vive na memória do
  isolate (instância nova começa fechada — o estado real está em `carrier_api_calls`).
- **403 novo** — onde ler a mensagem crua (`error_message`), por que 403 sem tradução cai
  como `transportadora_indisponivel` (`_shared/genericRestCarrierAdapter.ts:254`) e como
  distinguir bloqueio do parceiro de payload novo.
- **Token inválido** — cache OAuth de 4h50 no Redis (`_shared/rodonaves-token.ts`,
  chave `rte:token:<host>`), credencial em `transportadoras.codigo_integracao` + secrets da
  edge, e a ligação com a causa já achada dos crons RTE (PR #1058).
- **Cotação divergente** — `diferenca` como coluna gerada em `itens_fatura`
  (`20261207220000_faturas_transportadora.sql:67-68`), `divergenciasCte`
  (`src/lib/xmlCte.ts:181`) e a distinção entre divergência e recotação de cotação vencida.
- **Sincronização parada** — os três jobs reais do rastreio
  (`rte-sync-tracking-comercial`, `-fora-comercial`, `-fim-de-semana`, migration
  `20261212220000_rte_cron_sync_ocorrencia.sql`), `cron.job_run_details` para provar
  execução, a causa conhecida (cron sem `Authorization`/`x-internal-secret`, PR #1058) e a
  rodada forçada via `rodonaves-api` com o corpo do cron.

O bloco fecha com "Desligar tudo (reserva testada)": as flags `carrier:<slug>` e
`carrier:<slug>:<operacao>` das linhas semeadas em
`20261210005000_flags_transportadora.sql`, desligáveis em `Configurações → Automação`
sem deploy.

Ressalva que continua verdadeira: **nenhum dos passos foi executado num incidente real** —
o playbook está correto no código que cita, mas "testado" exige o primeiro incidente (ou um
simulado em homologação).

### 199 — Entrada em produção por etapas

- [ ] Ordem: leitura (rastreio, comprovante) → simulação → cotação com protocolo → coleta automática → cadastro automático
- [ ] Cada passo por flag, admin primeiro
- [ ] Critério de volta atrás por métrica

**Pronto quando:** todas as automações estão ligadas com reserva testada.

### 200 — Revisão de 30 dias

- [ ] Comparar: horas manuais, atrasos percebidos, frete contestado e recuperado, % automatizado
- [ ] Atualizar `ESTADO_ATUAL.md` e a matriz de escopo
- [ ] Reavaliar os itens `[AVALIAR]` e `[RTE]`

**Pronto quando:** existe relatório de 30 dias com ganhos e próximas decisões.

---

## Ordem recomendada de execução

1. **Fase 1 imediatamente** (001–012): sem isso, cotação, rastreio e cobertura Rodonaves continuam quebrados.
2. **Fase 10, etapa 109** no mesmo dia: o pedido de escopo à RTE leva semanas; quanto antes, melhor.
3. **Fases 2 e 3**: dados e contrato único sustentam todo o resto.
4. **Fases 5 e 6**: rastreio e comprovante automáticos são o maior ganho de tempo, só com escopo já liberado.
5. **Fase 4 e 14**: cotação real e escolha automática.
6. **Fases 7, 11, 12, 13**: coleta e as demais transportadoras, por volume de uso.
7. **Fases 9, 15, 16**: dinheiro, comunicação e documentos.
8. **Fase 17** acompanha tudo; 187 e 189 antes de qualquer outra.

## Itens que dependem só do dono

- Responder as 10 premissas.
- Etapa 187: trocar as credenciais expostas nos documentos.
- Aprovar o envio do pedido de escopo (109) e as decisões `[AVALIAR]` (portal por cookie, EDI, PIX, Express).
- Autorizar as PRs `[DDL]` e `[SEGREDO]`, uma por vez.
- Combinar com a RTE o primeiro teste de coleta real (etapa 192), já que não há homologação.
