# E2 — Plano Transportadoras (RTE-001 a RTE-200): planejado × implementado

- Plano: `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md` (200 etapas; o plano não marca nenhuma como feita, todas `[ ]`).
- Código conferido: `main` em `ac9d6bb` (2026-12-05), somente leitura. Fontes auxiliares: `docs/ANALISE_API_RODONAVES.md`, `docs/rodonaves_tracking_openapi_v1.27.3.json`, `docs/audit/2026-11-29_auditoria_rte_*.md`, `docs/audit/2026-12-05_backlog_docs_vs_realidade.md`.
- Banco: não consultado. Tudo que depende do banco está em "Checar no banco". Colunas e tabelas foram conferidas só em `src/integrations/supabase/types.ts`.
- Navegador: não aberto. Comportamento em tela é inferido do código.

## Resumo

| Status | Etapas |
|---|---|
| IMPLEMENTADO | 1 |
| PARCIAL | 61 |
| ERRADO | 12 |
| INICIADO-ABANDONADO | 2 |
| NÃO INICIADO | 84 |
| BLOQUEADO | 37 |
| OBSOLETO | 0 |
| DESCOMISSIONAR (Bitrix24) | 3 |
| **Total** | **200** |

BLOQUEADO por motivo:
- 22 dependem de liberação de escopo (403) ou contrato da Rodonaves: 046, 069–072, 080, 088, 090, 095, 097, 108, 109, 115, 116, 179–181, 183, 184, 049, 083, 084.
- 10 dependem de contrato e credencial da Total Express: 143–152.
- Os demais dependem de ação ou decisão do dono: 098, 111, 114, 187, 192.

### Os 10 itens de maior impacto no negócio

| # | Item | Etapa | Evidência | Efeito |
|---|---|---|---|---|
| 1 | **A cotação Rodonaves falha por dois motivos.** O pedido sai no formato antigo, e a API responde 400. Mesmo que a API respondesse, a tela trataria o sucesso como erro: a edge devolve o resultado sem o campo `success`, e o hook rejeita qualquer resposta sem ele. | 001, 037, 038 | `rodonaves-api/index.ts:856-865` (payload legado); `:1635` e `:1655` (`corsResponse(result)`, sem `success`); `useRodonavesTracking.tsx:101` (`if (!data?.success) throw`) | Nenhuma tela mostra preço Rodonaves (`/cotacao-frete` e `/cotacao-multicanal`). Corrigir só o payload não basta. |
| 2 | **Cancelar uma coleta real exige 1 clique, sem confirmação e sem flag. A edge também aceita a chave pública.** `rodonaves-api` não confere o papel do usuário: o cron a chama com a `anon_key`. | 081, 026, 034 | `RTEPickupActions.tsx:25-29,76`; `rodonaves-api/index.ts:1360-1374` (só rate limit, sem checar papel); `20260902120000_hardening_pos_auditoria.sql:108-118` (cron com `anon_key`) | Um clique errado, ou alguém de fora com a chave do site, cancela uma coleta ou cria cotação e coleta reais na transportadora. |
| 3 | **Ocorrência de coleta e datas por endereço mandam campos que a edge não lê.** | 082, 075 | `RTEAdvancedPickup.tsx:79-84` (`protocol, action, newDate`) contra `rodonaves-api/index.ts:1187-1199` (`pickupId, writeoffId…`); `RTEAdvancedPickup.tsx:71-77` (`senderZipCode…`) contra `:1115-1140` (`originUnit, cep…`) | As duas ações sempre falham. |
| 4 | **O rastreio Rodonaves não é automático.** Não há cron, só um botão. O sync lê `Events[0]` sem ordenar por data, busca só pela NF e grava ocorrência repetida a cada execução. | 051, 002, 053, 073 | `GestaoRodonaves.tsx:67`; `rodonaves-api/index.ts:1917-1987` (`Events[0]` em `:1950`, `insert` sem deduplicação em `:1970-1976`); nenhum `cron.schedule` de sync em `supabase/migrations/` | Status de entrega RTE não muda sozinho. A fila de ocorrências duplica. |
| 5 | **A cobertura Rodonaves sempre dá "indeterminada" e ninguém a consulta.** | 004, 048 | `rodonaves-api/index.ts:399` (caminho antigo `/api/v1/unittocity`), `:419`; `check-coverage` sem chamador em `src/` | Cota-se a RTE para CEP que ela não atende. |
| 6 | **A escolha automática de transportadora ignora o preço.** Ela usa a coluna inexistente `tabelas_frete.valor_total` e só tabela estática, nunca cotação real. | 155, 153 | `smart-carrier-selection/index.ts:176-181,197,219`; colunas de `tabelas_frete` em `types.ts` (sem `valor_total`) | A recomendação sai sem olhar custo. |
| 7 | **Tela multicanal:** Lalamove cotada em 0,0, Melhor Envio com caixa fixa de 20×20×20, e todo erro é engolido. | 159, 119, 133 | `CotacaoMultiCanal.tsx:252,261,297-298,311` | Preços errados ou ausentes, sem aviso. |
| 8 | **A conciliação casa o item pelo valor de qualquer entrega.** | 101 | `useConciliacao.tsx:255-262` (`refMatch \|\| valorMatch`) | Fatura duplicada ou de outra transportadora pode ser aprovada. |
| 9 | **O webhook genérico marca "saiu para entrega" como ENTREGUE.** `includes("entreg")` é testado antes de `saiu_entrega`, e grava `data_entrega_efetiva`. | 006, 028 | `carrier-webhook-receiver/index.ts:20-24` (antes do `saiu_entrega` em `:39`), aplicado em `:426-458` | Entrega dada como concluída antes da hora. Também afeta "não entregue" e "ocorrência na entrega". |
| 10 | **Prazo Rodonaves ainda usa o domínio desligado `01wapi`.** E o "testar conexão" da Rodonaves em Configurações sempre mostra erro. | 003, 035 | `rodonaves-api/index.ts:27,934-939`; `useIntegrationValidation.tsx:78` (`cnpjRemetente: 'test'`) contra `rodonaves-api/index.ts:1400-1408` (exige 11 caracteres) | "Calcular Prazo" sempre falha (404). O painel de integrações mente: mostra erro mesmo com a integração no ar. |

## Tabela por etapa

Legenda da fonte: `P:` = `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:<linha>`. `rapi` = `supabase/functions/rodonaves-api/index.ts`. `hook` = `src/hooks/logistics/useRodonavesTracking.tsx`.

### Fase 1 — Correções críticas Rodonaves

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-001 | Cotação com payload v3 | P:133 | ERRADO | `rapi:856-865` ainda envia `CepOrigem/Peso/Volumes…`; o sucesso sai sem `success` (`rapi:1635,1655`) e o hook rejeita (`hook:101`) | Nenhuma cotação Rodonaves chega à tela |
| RTE-002 | Sync lendo `Events[]` | P:141 | PARCIAL | Lê `Events` e `ProcedaCode` (`rapi:1949-1953`), mas usa `Events[0]` sem ordenar por `Date`, não usa `eventCodes.ts` e só roda por botão (`GestaoRodonaves.tsx:67`) | Status pode regredir para um evento antigo |
| RTE-003 | Tirar `01wapi` | P:149 | PARCIAL | Selfattendance já está no domínio novo (`rapi:30`); `DEADLINE_GATEWAY` segue `01wapi` (`rapi:27`) e a ação `deadline` usa esse domínio (`rapi:934-939`); o hook chama (`hook:223`) | "Calcular Prazo" sempre falha |
| RTE-004 | Malha no caminho certo | P:157 | ERRADO | Caminho antigo `/api/v1/unittocity` (`rapi:399`); lê `UnitId` (`rapi:419`); erro vira `covered:null` (`rapi:421-430`) | Cobertura sempre "indeterminada" |
| RTE-005 | Rastreio unitário na tela | P:165 | PARCIAL | A edge converte `Events` para `Tracking` (`rapi:1427-1443`), mas lê `EventDate/EventTime/City/State/Branch`, que não existem no spec (`TrackingEventResponse`: `date, occurrenceDate, description, eventCode, procedaCode…`). A tela lê `data.Tracking` (`RTETrackingPanel.tsx:102-103`). NÃO VERIFICADO em chamada real. | Eventos aparecem sem data e sem cidade |
| RTE-006 | Neutralizar webhook RTE | P:173 | PARCIAL | Mapa corrigido: 80–85 = ocorrência (`rodonaves-webhook/index.ts:22-28`; `rapi:177-185`). Sem ADR da decisão. Outro caminho ainda marca entregue errado (`carrier-webhook-receiver/index.ts:20-24`) | Entrega pode ser dada como concluída indevidamente |
| RTE-007 | Corrigir health | P:181 | PARCIAL | Selfattendance corrigido (`rapi:443-447`). Quotation e customer seguem em `/api/healthcheck` (`rapi:440,442`); o doc diz `/webapi/healthcheck` (`ANALISE_API_RODONAVES.md` tabelas quotation e customer). Qualquer HTTP, até 404, conta como "online" (`rapi:506-509`) | O painel de SLO pode mostrar online um gateway quebrado |
| RTE-008 | Endereço por CEP no endpoint real | P:189 | PARCIAL | `resolve-address` ainda usa `/webapi/address/zipcode` (`rapi:327-331`); cai para ViaCEP/BrasilAPI marcando a fonte (`rapi:340-372`); sem cache; sem chamador no front | Funciona só pelo fallback |
| RTE-009 | Token 5 h compartilhado | P:197 | PARCIAL | TTL de 290 min (`rapi:170-173`), mas só em memória do isolado (`rapi:125`); sem Redis, sem deduplicação e sem renovar em 401 | Login repetido a cada isolado novo |
| RTE-010 | Erros traduzidos | P:205 | PARCIAL | Códigos tipados com mensagem fixa em PT (`rapi:56-91,2031-2058`); o campo inválido (FluentValidation) não chega ao front | O operador não sabe qual campo corrigir |
| RTE-011 | Ações bloqueadas sinalizadas | P:213 | PARCIAL | `capabilities.ts` só é usado em `RTECustomerManager.tsx:205,393-516`; coleta, comprovante, pedidos e autoatendimento não consultam a matriz | Botões de ação bloqueada (403) continuam ativos |
| RTE-012 | Testes de contrato contra specs | P:221 | NÃO INICIADO | `docs/integracoes/rodonaves/` não existe; `tests/contracts/rodonaves-*.spec.ts` testam erro genérico e fallback, não os specs | Reintroduzir `CepOrigem` não quebra o CI |

### Fase 2 — Modelo de dados `[DDL]`

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-013–023 | Colunas fiscais em `entregas`; tabelas `envios_transportadora`, `eventos_rastreio`, `codigos_rastreio`, colunas novas em `cotacoes_frete`/`coletas`, `faturas_transportadora`/`itens_fatura`, `codigo_integracao`, `unidades_transportadora`/`malha_cep`, `rte_city_ids`, `notificacoes_envio` | P:231–311 | NÃO INICIADO | Nenhum desses nomes em `src/`, `supabase/functions` ou `supabase/migrations` (grep vazio). `types.ts`: `entregas` sem `chave_nfe/peso/volumes`; `cotacoes_frete` só com 9 colunas; `coletas` sem protocolo | Nada da RTE é guardado: protocolo, CT-e, eventos e fatura |
| RTE-020 (nota) | CNPJ real das transportadoras | P:287 | (incluso acima) | `supabase/seed.sql:36` ainda tem `12345678000102`; o sync e a coleta acham a RTE por nome (`rapi:1927-1929` usa `ilike`; `PickupDetailsDialog.tsx:275-277` usa regex). A migration `20261202190000` criou `codigo_externo`, mas só para o gateway de webhook | A escolha depende do nome digitado |
| RTE-024 | Tipos, RLS e auditoria das tabelas novas | P:319 | NÃO INICIADO | Depende de 013–023, que não existem. A auditoria 11-29 deu PARCIAL só pelo `audit_log_trigger` antigo de `entregas` | — |

### Fase 3 — Camada única

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-025 | Contrato `CarrierAdapter` | P:329 | NÃO INICIADO | grep `CarrierAdapter\|carrier-gateway` vazio; o ADR 0003 diz "Accepted" (`docs/adr/0003-multi-carrier.md:4`) | O front chama 3 APIs diretamente |
| RTE-026 | Edge `carrier-gateway` com JWT | P:337 | NÃO INICIADO | Não existe. Hoje `rodonaves-api` e `lalamove-api` não conferem o papel do usuário (só `verify_jwt` padrão; a `anon_key` passa) | Escrita real exposta à chave pública |
| RTE-027 | Adaptador Rodonaves | P:345 | NÃO INICIADO | — | — |
| RTE-028 | Status canônico único | P:353 | NÃO INICIADO | 3 mapas divergentes: `rapi:177-185`, `rodonaves-webhook/index.ts:13-31`, `carrier-webhook-receiver/index.ts:20-41` (este com bug "entreg") | Fases diferentes por transportadora |
| RTE-029 | Idempotência nas escritas | P:361 | NÃO INICIADO | `_shared/idempotency.ts` existe e só é usado em webhooks; `rapi` (coleta, cotação) e `lalamove-api:144-151` sem chave | Clique duplo cria duas coletas |
| RTE-030 | Timeouts e retentativas | P:369 | PARCIAL | Timeout por gateway (`rapi:39-48`); circuit breaker (`rapi:120-123`); sem backoff nem latência por chamada | — |
| RTE-031 | Credenciais só no servidor | P:377 | PARCIAL | Os secrets `RODONAVES_*` e `MELHOR_ENVIO_TOKEN` estão em env, mas a tela lê e grava `transportadoras.credentials` (`Transportadoras.tsx:106,170,242,281`; `ConfiguracoesFrete.tsx:183,486-549`) | Credencial pode chegar ao navegador (ver banco) |
| RTE-032 | `carrier_api_calls` | P:385 | NÃO INICIADO | Tabela ausente em `types.ts` | Não dá para dizer por que uma cotação falhou |
| RTE-033 | Fila pgmq | P:393 | NÃO INICIADO | grep `pgmq` vazio | — |
| RTE-034 | Flags por transportadora | P:401 | NÃO INICIADO | `_shared/featureFlags.ts` só é usado por `predict-delays-scheduled` e `db-regression-monitor`; as escritas RTE e Lalamove não têm flag | Não dá para desligar automação sem deploy |
| RTE-035 | Tela de integrações e teste de conexão | P:409 | ERRADO | Não há tela unificada (rotas separadas em `App.tsx:165,176,180`). O "teste" Rodonaves manda `cnpjRemetente:'test'` (`useIntegrationValidation.tsx:78`), que a edge recusa por ter menos de 11 caracteres (`rapi:1400-1408`) | Configurações sempre mostra Rodonaves "com erro" |
| RTE-036 | Suíte comum de adaptadores | P:417 | NÃO INICIADO | — | — |

### Fase 4 — Cotação Rodonaves

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-037 | Simulação no padrão e registro | P:427 | ERRADO | Mesma causa da 001; sem `Packs/TotalPackages`; `registrarCotacaoExterna` só grava em caso de sucesso (`CotacaoMultiCanal.tsx:242-250`), o que nunca acontece | Nenhuma simulação é registrada |
| RTE-038 | Cache de simulação | P:435 | PARCIAL | Redis de 10 min por CEP/peso/volumes/valor (`rapi:1628-1650`); sem cubagem nem `ExpirationDay`; o HIT também sai sem `success` | — |
| RTE-039 | Dimensões e cubagem | P:443 | PARCIAL | Uma caixa × quantidade com peso cubado local (`RodonavesQuotation.tsx:62-84,259-265`); as dimensões não vão para a API; sem alerta `Cubed` | — |
| RTE-040 | Biblioteca de embalagens `[DDL]` | P:451 | NÃO INICIADO | Sem tabela de caixas em `types.ts` | — |
| RTE-041 | Cotação com protocolo no fechamento | P:459 | PARCIAL | Só uma aba manual "Gerar Cotação TMS" (`RTEAdvancedQuotation.tsx:174-189`), com `Weight/Volumes/MerchandiseValue`, sem `OriginCityId`, sem flag. Payload NÃO VERIFICADO (spec quotation 1.19.10 fora do repo) | Escrita real sem trava |
| RTE-042 | `OriginCityId` resolvido | P:467 | NÃO INICIADO | Nenhuma resolução de CityId | Risco de "cidade 99999" |
| RTE-043 | Origem configurável | P:475 | NÃO INICIADO | Um único `RODONAVES_CNPJ_REMETENTE` (`rapi:1396`) | — |
| RTE-044 | Atualizar contato e NF-e | P:483 | PARCIAL | Abas manuais (`RTEAdvancedQuotation.tsx:397-500`); nada é automático | — |
| RTE-045 | Prazo PF/PJ e validade | P:491 | NÃO INICIADO | — | — |
| RTE-046 | Fator de cubagem `[RTE]` | P:499 | BLOQUEADO | 403 na RTE; fallback de 300 já pronto (`rapi:912-932`), com aviso na tela (`RodonavesQuotation.tsx:265`) | Usa o fator de mercado até a RTE liberar |
| RTE-047 | Distância e custo por km | P:507 | NÃO INICIADO | — | — |
| RTE-048 | Cobertura antes de cotar | P:515 | NÃO INICIADO | `check-coverage` sem chamador no front (só aparece em `capabilities.ts:280`) | — |
| RTE-049 | Transportadora Digital `[AVALIAR]` | P:523 | BLOQUEADO | Decisão pendente, mas a aba já está exposta (`RTEAdvancedQuotation.tsx:81,382`) | Escrita real exposta antes da decisão |
| RTE-050 | Cotação em lote | P:531 | NÃO INICIADO | — | — |

### Fase 5 — Rastreio automatizado

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-051 | Cron de sincronização | P:541 | NÃO INICIADO | Só há crons de health, purge e rollup (`20260901000000_cron_jobs_canonical.sql:46-47,99`); o sync é manual (`GestaoRodonaves.tsx:67`) | Rastreio parado sem clique |
| RTE-052 | Janelas e paginação seguras | P:549 | NÃO INICIADO | — | — |
| RTE-053 | Busca pela chave NF-e | P:557 | PARCIAL | A ação `track` aceita `invoiceKey/protocolNumber` (`rapi:1416-1423`); o sync usa só a NF (`rapi:1942-1945`) | — |
| RTE-054 | Fretes não cadastrados | P:565 | NÃO INICIADO | — | — |
| RTE-055 | Varredura por data de ocorrência | P:573 | PARCIAL | Ação e botão manual (`RTETrackingPanel.tsx:81`); sem rotina diária | — |
| RTE-056 | Carga histórica | P:581 | NÃO INICIADO | — | — |
| RTE-057 | Etapas detalhadas | P:589 | PARCIAL | `tracking-steps` exibido (`RTETrackingPanel.tsx:56,270-273`); nada é gravado | — |
| RTE-058 | Fim do rastreio | P:597 | NÃO INICIADO | O sync só exclui `entregue/finalizado` (`rapi:1930`) | — |
| RTE-059 | `IsCustomerPortal=false` | P:605 | NÃO INICIADO | O parâmetro é repassado só se vier do front (`rapi:550,1421`); nenhum chamador envia | Extravio total pode ficar oculto |
| RTE-060 | Atraso em dias úteis | P:613 | PARCIAL | `businessDaysBetween` com feriados nacionais fixos (`freightHealth.ts:60-104`), calculado sob demanda na tela de anomalias; sem feriado do destino, sem gravação, sem `predict-delays` | — |
| RTE-061 | Reagendamento de entrega | P:621 | NÃO INICIADO | grep `NewDateSchedule` vazio fora do spec | Nova data não aparece no pedido |
| RTE-062 | NF recusada | P:629 | NÃO INICIADO | grep `RefusedInvoice` vazio; código desconhecido vira `em_transito` (`rapi:184`) | Recusa passa despercebida |
| RTE-063 | Detector de exceções | P:637 | PARCIAL | `RTEFreightAnomalies.tsx:73-91` usa `freightHealth` e `eventCodes` sobre o lote, sob demanda; nada é gravado nem roda sozinho | — |
| RTE-064 | Central de rastreamento RTE | P:645 | PARCIAL | `CentralRastreamento.tsx:137,309-368` lista as transportadoras com previsão; sem fase, exceção nem linha do tempo RTE | — |

### Fase 6 — Comprovante e ocorrências

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-065 | Baixar comprovante na entrega | P:655 | NÃO INICIADO | Nada no código RTE grava `comprovante_entrega_url`. A tela lê `ImageBase64` (`RTEDeliveryReceipts.tsx:37-41`), mas o spec traz `image` (`DeliveryReceiptResponse`): imagem provavelmente não exibida (NÃO VERIFICADO) | Comprovante só por consulta manual |
| RTE-066 | Comprovante bloqueado | P:663 | NÃO INICIADO | grep `IsDeliveryReceiptBlocked` vazio | — |
| RTE-067 | Validação do comprovante | P:671 | NÃO INICIADO | `ocr-receipt-processor` e `delivery_receipt_audit` existem, mas não estão ligados à RTE | — |
| RTE-068 | Comprovante para o cliente | P:679 | PARCIAL | A página pública mostra o link se existir (`RastreamentoPublico.tsx:404-426`); sem URL assinada nem expiração; a RTE nunca preenche o campo | — |
| RTE-069 | Comprovante HQ `[RTE]` | P:687 | BLOQUEADO | Fallback para o comprimido já pronto (`rapi:636-656`) | — |
| RTE-070 | Comprovantes em lote `[RTE]` | P:695 | BLOQUEADO | Fallback um a um com limite de 5 (`rapi:715-765`). A tela manda `body.protocolNumber` (`RTEDeliveryReceipts.tsx:137`), mas a edge lê `protocols` no topo (`rapi:691`): o lote cai em "local" | — |
| RTE-071 | Comprovante de ocorrência `[RTE]` | P:703 | BLOQUEADO | Ações com fallback "local" (`rapi:767-813`); sem anexo nem flag | — |
| RTE-072 | Informação do destino `[RTE]` | P:711 | BLOQUEADO | Fallback para os steps (`rapi:658-688`) | — |
| RTE-073 | Ocorrência automática | P:719 | PARCIAL | O sync insere em `ocorrencias` (`rapi:1970-1976`) sem deduplicar, sem responsável e sem fechar sozinho | Ocorrência repetida a cada sync |
| RTE-074 | Ações sugeridas | P:727 | NÃO INICIADO | `Ocorrencias.tsx` sem ação sugerida (grep vazio) | — |

### Fase 7 — Coleta

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-075 | Datas antes de agendar | P:737 | PARCIAL | Por protocolo funciona (`RTEPickupActions.tsx:38-41`); por endereço manda campos errados (`RTEAdvancedPickup.tsx:71-77` contra `rapi:1115-1140`); sem `hasScheduledPickup` | — |
| RTE-076 | Coleta por protocolo | P:745 | PARCIAL | Aba manual (`RTEAdvancedQuotation.tsx:516`); nada é gravado em `coletas`; sem flag | Escrita real sem trava |
| RTE-077 | Coleta pós-faturamento | P:753 | NÃO INICIADO | — | — |
| RTE-078 | Coleta manual completa | P:761 | PARCIAL | `RTEAdvancedPickup.tsx:34-48`, sem validação local e sem flag; payload NÃO VERIFICADO contra o spec pickup | — |
| RTE-079 | Consultar coleta | P:769 | PARCIAL | Consulta manual por protocolo e id (`RTEPickupActions.tsx:44-47`; `RTEAdvancedPickup.tsx:66-69`); sem cron; não atualiza `coletas` | — |
| RTE-080 | Reagendar `[RTE]` | P:777 | BLOQUEADO | 403 na RTE; botão ativo sem consultar a matriz (`RTEPickupActions.tsx:31-34,73`) | — |
| RTE-081 | Cancelar coleta | P:785 | ERRADO | 1 clique, sem confirmação, sem motivo e sem flag (`RTEPickupActions.tsx:25-29,76`); a etapa também depende de liberação da RTE (hoje 401) | Cancelamento real por engano |
| RTE-082 | Ocorrência e finalização | P:793 | ERRADO | Payload diferente do esperado (`RTEAdvancedPickup.tsx:79-84` contra `rapi:1187-1199`) | Ação sempre falha |
| RTE-083 | Reenvio Express `[AVALIAR]` | P:801 | BLOQUEADO | Decisão pendente; botão exposto (`RTEAdvancedPickup.tsx:61-64`) | — |
| RTE-084 | Coleta automática Intelipost `[AVALIAR]` | P:809 | BLOQUEADO | Decisão pendente; aba "Automática" exposta (`RTEAdvancedPickup.tsx:51-58,102`) | Escrita real antes da decisão |
| RTE-085 | Alerta de coleta não realizada | P:817 | NÃO INICIADO | — | — |
| RTE-086 | Agenda de coletas | P:825 | PARCIAL | `CalendarioLogistico.tsx:36,204` mostra entregas e coletas; sem arrastar e sem capacidade | — |

### Fase 8 — Clientes e malha

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-087 | Destinatário cadastrado na RTE | P:835 | PARCIAL | Busca manual por CNPJ (`RTECustomerSync.tsx:39-46`, em `Clientes.tsx`); não roda antes da cotação; não guarda o id | — |
| RTE-088 | Cadastro automático | P:843 | BLOQUEADO | `savecustomer` responde 403 (`rapi:945-959`) | — |
| RTE-089 | Dados da própria conta | P:851 | NÃO INICIADO | — | — |
| RTE-090 | Endereços e pessoa `[RTE]` | P:859 | BLOQUEADO | 403; UI travada pela matriz (`RTECustomerManager.tsx:393-516`) | — |
| RTE-091–094 | Malha completa, cobertura no cliente, UFs atendidas, rota interna | P:867–891 | NÃO INICIADO | Dependem de 004 e 021 (ambas não feitas) | — |
| RTE-095 | Autoatendimento `[RTE]` | P:899 | BLOQUEADO | 403; telas expostas (`RTESelfAttendance.tsx:137-407`) sem flag | — |
| RTE-096 | Unidade para retirada | P:907 | NÃO INICIADO | — | — |

### Fase 9 — Financeiro

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-097 | Pedidos com frete cobrado `[RTE]` | P:917 | BLOQUEADO | 403; fallback para `track-batch` (`rapi:815-853`; `RTEOrdersPanel.tsx:19`) | Sem valor cobrado pela API |
| RTE-098 | Reserva pelo portal `[AVALIAR]` | P:925 | BLOQUEADO | Decisão do dono (premissa 9) | — |
| RTE-099 | Faturas e boletos | P:933 | PARCIAL | Conciliação genérica por importação (`useConciliacao.tsx:12,73-94`); sem boleto e sem alerta de vencimento | — |
| RTE-100 | Frete × valor da NF | P:941 | NÃO INICIADO | `RTEFreightAnomalies` trata atraso, não proporção frete/NF | — |
| RTE-101 | Cotado × cobrado | P:949 | ERRADO | Casa por valor de qualquer entrega (`useConciliacao.tsx:255-262`) | Aprova divergência ou duplicata |
| RTE-102 | Conferência de peso | P:957 | PARCIAL | Só o cálculo local de peso cubado na cotação (`RodonavesQuotation.tsx:75-84`) | — |
| RTE-103, 104 | Contestação; exportar ao financeiro | P:965, 973 | NÃO INICIADO | — | — |
| RTE-105 | Custo por pedido e cliente | P:981 | PARCIAL | `entregas.valor_frete` lido nos custos; nunca alimentado pela RTE | — |
| RTE-106 | Painel financeiro de frete | P:989 | PARCIAL | `CustosDashboard.tsx:113,281,402` por transportadora; sem custo/kg/km | — |
| RTE-107 | Relatório para renegociação | P:997 | PARCIAL | PDF "Performance de Transportadoras" (`RelatorioPDF.tsx:53,224`); sem rota nem comparação | — |
| RTE-108 | PREFAT/DOCCOB `[RTE][AVALIAR]` | P:1005 | BLOQUEADO | Contrato EDI com a RTE + decisão | — |

### Fase 10 — Relação com a Rodonaves

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-109 | Pedido formal de escopo | P:1015 | BLOQUEADO | Ação do dono junto à RTE; nenhum protocolo registrado | Destrava 22 etapas |
| RTE-110 | Matriz de escopo viva | P:1023 | PARCIAL | Matriz estática (`capabilities.ts`); o cron de health testa só a base dos 8 gateways (`rapi:438-451`), não os endpoints 403 | — |
| RTE-111 | Contatos técnico e comercial | P:1031 | BLOQUEADO | `docs/agentes/integracoes.md:44` sem contatos; precisa do dono | — |
| RTE-112 | Descoberta semanal de endpoints | P:1039 | NÃO INICIADO | — | — |
| RTE-113 | Monitor do DNE | P:1047 | PARCIAL | Health do DNE a cada 15 min, gravado (`rapi:450,457-491`); a volta do DNE não troca a rota | — |
| RTE-114 | Relato de bugs à RTE | P:1055 | BLOQUEADO | Ação externa/dono | — |
| RTE-115, 116 | DataStudio; PIX `[RTE][AVALIAR]` | P:1063, 1071 | BLOQUEADO | 403 + decisão | — |

### Fase 11 — Lalamove

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-117 | Registro de pedidos `[DDL]` | P:1081 | NÃO INICIADO | `lalamove_orders` ausente em `types.ts`; pedidos só em `rastreamento_historico` (`useLalamoveOrders.tsx:68`) | — |
| RTE-118 | Adaptador Lalamove | P:1089 | NÃO INICIADO | — | — |
| RTE-119 | Cotação com coordenada confirmada | P:1097 | ERRADO | Cota com `lat:0,lng:0` (`CotacaoMultiCanal.tsx:297-298`), erro engolido (`:311`) | Preço Lalamove falso ou ausente |
| RTE-120 | Escolha de veículo | P:1105 | NÃO INICIADO | A edge aceita `vehicleType` (`lalamove-api/index.ts:115`); nenhuma sugestão | — |
| RTE-121 | Pedido a partir da cotação | P:1113 | INICIADO-ABANDONADO | `createOrder` (`useLalamoveOrders.tsx:50`) sem nenhum componente que o chame; sem idempotência (`lalamove-api/index.ts:144-151`) | — |
| RTE-122, 123 | Pedido agendado; várias paradas | P:1121, 1129 | NÃO INICIADO | — | — |
| RTE-124 | Webhook com todos os status | P:1137 | PARCIAL | HMAC + idempotência; trata status, motorista, posição, cancelado e expirado (`lalamove-webhook/index.ts:181-252`); sem mudança de preço | — |
| RTE-125 | Motorista e posição | P:1145 | PARCIAL | `RastreamentoMotorista.tsx:39,89,108` (cai em 0,0 sem dado) | — |
| RTE-126 | Comprovante Lalamove | P:1153 | NÃO INICIADO | — | — |
| RTE-127 | Cancelamento e reatribuição | P:1161 | INICIADO-ABANDONADO | `cancelOrder` (`useLalamoveOrders.tsx:106`) sem consumidor na UI | — |
| RTE-128 | Gorjeta e acréscimos | P:1169 | NÃO INICIADO | — | — |
| RTE-129 | Conciliação Lalamove | P:1177 | PARCIAL | Só a conciliação genérica (ver 101) | — |
| RTE-130 | Regra de uso Lalamove | P:1185 | NÃO INICIADO | — | — |

### Fase 12 — Melhor Envio

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-131 | Produção ou sandbox | P:1195 | IMPLEMENTADO | O ambiente é decidido no servidor e forçado para produção no projeto oficial (`melhor-envio-api/ambiente.ts:21-27`); a tela mostra o ambiente (`GestaoMelhorEnvio.tsx:21-42`); teste via `infoUsuario` (`useIntegrationValidation.tsx:88-92`). O valor do secret fica NÃO VERIFICADO | — |
| RTE-132 | Adaptador ME | P:1203 | PARCIAL | Cada serviço vira opção no multicanal (`CotacaoMultiCanal.tsx:271-284`); sem contrato comum | — |
| RTE-133 | Dimensões reais | P:1211 | ERRADO | Caixa fixa de 20×20×20 (`CotacaoMultiCanal.tsx:261`); seguro fixo de 100 (`MECotacaoPanel.tsx:57,79`) | Preço errado |
| RTE-134 | Carrinho, compra e etiqueta automáticos | P:1219 | PARCIAL | Passos manuais (`MECarrinhoPanel.tsx`, `MEEtiquetasPanel.tsx`); sem automação nem flag | — |
| RTE-135 | Etiqueta na expedição | P:1227 | PARCIAL | Impressão em lote por seleção manual (`MEEtiquetasPanel.tsx`); sem ZPL | — |
| RTE-136 | Rastreio ME | P:1235 | ERRADO | O "webhook" ME é salvo só no `localStorage` com aviso "Webhook configurado!" (`MEWebhookPanel.tsx:33-36,70`); rastreio só manual (`MERastreamentoPanel.tsx`) | Sucesso falso: nada é recebido |
| RTE-137 | Saldo | P:1243 | PARCIAL | Saldo exibido (`MEUsuarioPanel.tsx`); a compra não consulta o saldo antes | — |
| RTE-138 | Cancelamento de etiqueta | P:1251 | PARCIAL | Cancela com confirmação; não grava estorno | — |
| RTE-139 | Logística reversa ME | P:1259 | PARCIAL | `inserirLogisticaReversa` só pelo carrinho (`MECarrinhoPanel.tsx`); sem ligação com a tabela `logistica_reversa` | — |
| RTE-140 | Agências | P:1267 | PARCIAL | `listarAgencias` por UF e cidade (`METransportadorasPanel.tsx`); sem agência padrão | — |
| RTE-141 | NF-e na etiqueta | P:1275 | NÃO INICIADO | `MECartValidation.ts:26-32` sem chave NF-e | Correios pode recusar PJ |
| RTE-142 | Conciliação ME | P:1283 | NÃO INICIADO | — | — |

### Fase 13 — Total Express

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-143–152 | Credenciais, adaptador, CEP, cotação, coleta, rastreio, link, ocorrências, comprovante, conciliação | P:1293–1365 | BLOQUEADO | Contrato e credencial Total Express (143). grep `totalexpress` vazio em `src/` e `supabase/functions`; só `seed.sql` e um comentário de migration | Zero integração |

### Fase 14 — Motor multicanal

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-153 | Cotação real em paralelo | P:1375 | NÃO INICIADO | `smart-carrier-selection/index.ts:73-90` só lê `tabelas_frete` | — |
| RTE-154 | Simulação na venda, protocolo no fechamento | P:1383 | NÃO INICIADO | — | — |
| RTE-155 | Pontuação custo × prazo × desempenho | P:1391 | ERRADO | `valor_total` inexistente (`smart-carrier-selection/index.ts:176-181,197,219`) faz o preço virar NaN ou 100 para todos | Recomenda sem preço |
| RTE-156 | Restrições duras | P:1399 | PARCIAL | Só peso, homologação e SLA (`:101-106,210-212`) | — |
| RTE-157 | Regra por cliente e produto | P:1407 | NÃO INICIADO | — | — |
| RTE-158 | Registro da decisão | P:1415 | PARCIAL | Grava `freight_decisions` (`:114,234`); `selected_carrier_id` nunca é escrito pelo app (grep) | — |
| RTE-159 | Tela multicanal | P:1423 | ERRADO | Rodonaves sempre falha (001), Lalamove em 0,0, ME 20³, todos os `catch` vazios (`CotacaoMultiCanal.tsx:252,289,311`) | Operador acha que a transportadora não atende |
| RTE-160–162 | Várias origens; frota própria; aprendizado | P:1431–1447 | NÃO INICIADO | — | — |
| RTE-163 | Ranking de transportadoras | P:1455 | PARCIAL | `carrier_rankings` só é lido (`useCarrierRankings.ts:31`); nenhum produtor no repo | Ranking pode estar vazio ou parado |
| RTE-164 | Simulador de cenários | P:1463 | NÃO INICIADO | — | — |

### Fase 15 — Automações e comunicação

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-165 | WhatsApp por marco | P:1473 | PARCIAL | Trigger em `entregas.status` via `notify-client-status` (`20261203230000_notificacao_status_cliente.sql`); sem marcos "coletado/chegou na cidade", sem template por transportadora e sem `notificacoes_envio` | — |
| RTE-166 | Aviso de atraso | P:1481 | PARCIAL | `predict-delays/index.ts:328-346` avisa a equipe, não o cliente | — |
| RTE-167, 168 | Confirmação de endereço; bot | P:1489, 1497 | NÃO INICIADO | — | — |
| RTE-169–171 | Status, comprovante e pedido no Bitrix24 | P:1505–1521 | DESCOMISSIONAR | Bitrix24 sai do ecossistema (decisão de 2026-11-28) | — |
| RTE-172 | Resumo diário | P:1529 | PARCIAL | `scheduled-reports` gera sob demanda; nenhum `cron.schedule` o chama | — |
| RTE-173, 174 | Devolução automática; indenização | P:1537, 1545 | NÃO INICIADO | grep `indeniza` vazio | — |
| RTE-175 | Regras configuráveis | P:1553 | PARCIAL | Só o gatilho `on_status_change` (`useBusinessRules.tsx:114-116`) | — |
| RTE-176 | Webhook para clientes | P:1561 | PARCIAL | Trigger em `entregas`/`coletas` chama `webhook-status` com HMAC (`20261203190000_webhook_saida_status.sql`); depende do status canônico (028) | — |

### Fase 16 — Etiquetas, EDI e documentos

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-177, 178 | Etiqueta CODE-128C; setor e filial | P:1571, 1579 | NÃO INICIADO | grep `code128\|jsbarcode` vazio (o scanner só lê) | — |
| RTE-179 | Homologação da etiqueta `[RTE]` | P:1587 | BLOQUEADO | Depende da RTE | — |
| RTE-180, 181 | NOTFIS; OCOREN `[RTE]` | P:1595, 1603 | BLOQUEADO | Contrato EDI | — |
| RTE-182 | XML da NF-e | P:1611 | NÃO INICIADO | Só OCR de imagem (`entregas.ocr_data_extraida`); sem parser XML | — |
| RTE-183, 184 | CONEMB; DOCCOB/PREFAT `[RTE]` | P:1619, 1627 | BLOQUEADO | Contrato EDI | — |
| RTE-185, 186 | XML do CT-e; pacote de documentos | P:1635, 1643 | NÃO INICIADO | — | — |

### Fase 17 — Qualidade e produção

| ID | Item planejado | Fonte | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| RTE-187 | Trocar credenciais expostas | P:1653 | BLOQUEADO | Ação do dono (senha RTE, portal, token Cloudflare, Evolution) | Risco ativo até a troca |
| RTE-188 | Documentação sem segredos | P:1661 | PARCIAL | Só 1 de 5 specs versionada (`docs/rodonaves_tracking_openapi_v1.27.3.json`); `docs/integracoes/rodonaves/` não existe | — |
| RTE-189 | Pipeline verde | P:1669 | PARCIAL | 10 checks obrigatórios em `scripts/ci/github-settings-baseline.json`; estado atual do CI NÃO VERIFICADO (sem consulta ao GitHub) | — |
| RTE-190 | Testes unitários | P:1677 | PARCIAL | `src/lib/rodonaves/*.test.ts` (eventCodes, freightHealth, taxableWeight…); sem adaptadores | — |
| RTE-191 | Testes de contrato | P:1685 | PARCIAL | `tests/contracts/rodonaves-*.spec.ts` (erro, fallback, auth); não validam os specs | — |
| RTE-192 | Teste controlado em produção | P:1693 | BLOQUEADO | Combinar com a RTE e o dono (não há homologação) | — |
| RTE-193 | Testes ponta a ponta | P:1701 | PARCIAL | `tests/e2e/business-journeys.spec.ts:17-23` cobre só `/cotacao-frete` | — |
| RTE-194 | Observabilidade por transportadora | P:1709 | PARCIAL | SLO e alertas só da RTE (`RTEGatewaySLOPanel`, `sloAlerts.ts`), só visualização | — |
| RTE-195–197 | Cobertura de dados; RLS/LGPD das tabelas novas; desempenho | P:1717–1733 | NÃO INICIADO | Dependem das tabelas 013–023; `lgpd-erase-user` só toca `user_roles/profiles/audit_logs` (`:40,67,103`) | — |
| RTE-198 | Guia de incidente | P:1741 | PARCIAL | `INCIDENT_PLAYBOOK.md:16-21` é genérico e diverge do código: diz 3 falhas e 30 s, o código usa 10 falhas e 60 s (`rapi:120-123`) | Operador espera o tempo errado |
| RTE-199, 200 | Entrada por etapas; revisão de 30 dias | P:1749, 1757 | NÃO INICIADO | Sem flags (034) | — |

## Divergências com o relatório de 2026-12-05

1. **Cotação Rodonaves (o relatório, item 7, cita RTE-001): diagnóstico incompleto.** O relatório atribui a falha só ao formato antigo. Há uma segunda causa independente: a ação `quotation` responde com `corsResponse(result)`, sem `{success, data}` (`rapi:1635,1655`), e o hook lança erro quando falta `success` (`hook:101`). Corrigir só o payload deixa a tela quebrada.
2. **Itens que o relatório não pegou:**
   - O webhook genérico marca `saiu_entrega` (e "não entregue") como **entregue** (`carrier-webhook-receiver/index.ts:20-24`).
   - O "datas por endereço" da coleta manda campos errados (`RTEAdvancedPickup.tsx:71-77`).
   - O lote de comprovantes manda `body.protocolNumber`, mas a edge lê `protocols` (`RTEDeliveryReceipts.tsx:137` contra `rapi:691`).
   - O "testar conexão" da Rodonaves sempre dá erro (`useIntegrationValidation.tsx:78`).
   - O webhook ME só existe no `localStorage`, com sucesso falso (`MEWebhookPanel.tsx:33-36,70`).
   - O health conta 404 como online (`rapi:506-509`).
   - A edge lê campos de evento fora do spec (`rapi:1433-1439`).
   - O playbook diz 3 falhas e 30 s; o código usa 10 e 60 s.
   - Escritas reais expostas antes da decisão `[AVALIAR]` (049, 083, 084).
3. **Rótulo trocado:** o item 30 do relatório chama de RTE-117 o "ponto 0,0 da Lalamove infla Analytics". No plano, 117 é "recriar o registro de pedidos"; o 0,0 é a RTE-119 (o próprio relatório usa 119 no item 6).
4. **Item 20 (CEP bloqueado pela CSP), que cita `RTECepAutoFill.tsx:32,48`:** esse componente não é usado em lugar nenhum. Só `components/rodonaves/index.ts` o exporta, e o próprio relatório o lista como código morto. Para a RTE o impacto é nulo; vale só o `MECepAutoFill`.
5. **Contagem "199/200 pendentes":** confere em ordem de grandeza. Só 1 etapa está IMPLEMENTADA (131). Mas 37 não são "pendência de engenharia": são BLOQUEADO (RTE, Total Express, dono). E 3 são DESCOMISSIONAR (Bitrix 169–171), que o relatório conta como pendentes.
6. **"Exigir login nas edge functions abertas" (próximo passo 2): confere.** `rodonaves-api` e `lalamove-api` não conferem papel. O próprio cron chama `rodonaves-api` só com a `anon_key` (`20260902120000_hardening_pos_auditoria.sql:108-118`). Ao fechar, é preciso manter um caminho para o cron (segredo interno), senão o health para.

Divergências com a auditoria de 2026-11-29:

- **RTE-176:** a auditoria diz que nada chamava `webhook-status`. Desde a migration `20261203190000_webhook_saida_status.sql` há trigger. Agora é PARCIAL "com disparo" (aplicação ao vivo: checar).
- **RTE-165:** idem, com `20261203230000_notificacao_status_cliente.sql`.
- **RTE-024:** a auditoria deu PARCIAL; eu dou NÃO INICIADO, porque as tabelas 013–023 não existem.
- **RTE-035:** a auditoria deu PARCIAL; eu dou ERRADO, porque o teste de conexão dá falso erro.
- **RTE-121 e 127:** a auditoria deu PARCIAL; eu dou INICIADO-ABANDONADO (há hook, nenhum consumidor).
- **RTE-101:** a auditoria deu PARCIAL; eu dou ERRADO (casa por valor).
- **RTE-131:** a auditoria deu PARCIAL; eu dou IMPLEMENTADO (ambiente fixado no servidor e exibido).
- **Etapas 001–020, 041–080, 091–100 e 141–170 não têm arquivo de auditoria de 11-29.** A cobertura daquela auditoria era parcial.

## Checar no banco

Projeto `jvfhclubfpxrtrrazrgr`, somente leitura.

1. `public.entregas`: `count(*)`. Em 12-02 havia 0 linhas (`20261202190000_codigo_externo_freight_gateway.sql:7`). Com 0 entregas, o sync RTE, o WhatsApp e o webhook de saída não fazem nada.
2. `public.transportadoras`: `nome_fantasia`, `cnpj`, `api_disponivel`. A RTE tem CNPJ 44914992000138? Ainda há CNPJ falso? E o nome casa com `ilike '%rodonaves%'`?
3. `public.transportadoras.credentials`: há linhas não nulas? Policies de SELECT e GRANT de coluna para `authenticated` (a tela faz `select("*")`).
4. `cron.job` e `cron.job_run_details`: `rte-gateway-health-check` ativo e com sucesso. Confirmar que **não** existe job de sync de rastreio RTE nem de `scheduled-reports`.
5. `public.rte_gateway_health`: últimas linhas por gateway. Quotation e customer com `http_status=404` e `online=true`? Isso confirma o falso "online".
6. Triggers em `entregas` e `coletas`: existem `notify_client_delivery_status` e o de `fn_webhook_status_alterado` (migrations `20261203230000` e `20261203190000` aplicadas)?
7. `public.feature_flags`: há flag para escrita de transportadora (coleta, cotação com protocolo)? O valor de `whatsapp_notifications_enabled`.
8. `public.carrier_rankings`: `count(*)` e `max(last_updated)`. Existe função ou cron que alimente?
9. `public.tabelas_frete` e `public.freight_selection_rules`: há linhas? Confirmar que não há coluna `valor_total`.
10. `public.cotacoes_frete`: há linhas com `observacoes = 'Cotação automática API Rodonaves'`? Espera-se 0.
11. `public.ocorrencias`: linhas `tipo_ocorrencia LIKE 'RTE-%'` repetidas por `entrega_id`, efeito do sync sem deduplicação.
12. `public.freight_integration_mappings`: linhas com `mapping_config->>'codigo_externo'`.
13. `public.rastreamento_historico.lalamove_order_id`: continua `NOT NULL`? Isso impede eventos de outras transportadoras.
14. Enum `entrega_status`: valores atuais, para a etapa 028.
15. Fora do banco, NÃO VERIFICADO: secrets `RODONAVES_CNPJ_REMETENTE`, `MELHOR_ENVIO_SANDBOX` e `RODONAVES_WEBHOOK_SECRET`, e a lista de edge functions publicadas.
