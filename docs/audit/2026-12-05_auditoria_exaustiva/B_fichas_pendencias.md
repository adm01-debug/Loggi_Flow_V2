# B — Fichas de `docs/pendencias/` × código atual (HEAD ac9d6bb, 2026-12-05)

Somente leitura. Cada status abaixo foi conferido no código de hoje, com arquivo:linha. O que só se prova no
banco está em "Checar no banco". Nas fichas com várias linhas de Status, vale a última. Itens de Bitrix24 =
DESCOMISSIONAR (decisão do dono, 2026-11-28).

## Resumo

169 fichas lidas: 165 numeradas, mais `_ordem`, `_linha-de-base`, `_regras-de-negocio` e `12-SEcoes-12a16-contexto`.
160 delas se declaram RESOLVIDO ou CONCLUÍDO. As outras 9 são:
- 01-06, 01-08, 05-09 e 05-12, que se dizem PARCIAL;
- 10-07, que se diz DEPENDE_DONO;
- os 4 arquivos de apoio, que não declaram status.

| Status real | Qtde |
|---|---|
| IMPLEMENTADO | 89 |
| PARCIAL | 35 |
| ERRADO | 24 |
| BLOQUEADO | 16 |
| DESCOMISSIONAR | 4 |
| OBSOLETO | 1 |
| INICIADO-ABANDONADO | 0 |
| NÃO INICIADO | 0 |
| **Total** | **169** |

Das 160 que se dizem RESOLVIDO ou CONCLUÍDO, **71 (44%) têm resíduo real**: 21 estão ERRADO, 35 PARCIAL,
12 BLOQUEADO e 3 DESCOMISSIONAR.

**10 itens de maior impacto no negócio**

1. **02-13 — XP e moedas grátis.** `useGamification.ts:188-192` manda `p_user_id` livre para `add_user_xp`. Segundo o
   relatório de 2026-12-05, a função não confere quem chama, então qualquer logado credita qualquer conta e troca por
   prêmio. A ficha diz RESOLVIDO. [banco]
2. **06-06 / 10-08 / 02-06 — a "auto-cura" agora roda sozinha e inventa data de entrega.** A migration
   `20261203200000_cron_nexus_auto_healing.sql:31` agenda execução diária. A função
   `nexus-auto-healing/index.ts:37-43` grava `data_entrega_efetiva = updated_at` em lote. Em `:76-82` grava
   "operational" fixo no painel de saúde. Não tem checagem de quem chama. Efeito: o OTIF e o SLA passam a se basear
   em datas fabricadas. O doc `docs/agentes/integracoes.md:69` ainda diz "sob demanda, sem cron".
3. **10-11 / 09-15 — o histórico de migrations vai se corromper de novo.** `.github/workflows/aplicar-migration.yml:55`
   faz `VERSION=$(basename "$ARQUIVO")`, ou seja, grava o nome com ".sql" (`:64`). Esse é exatamente o defeito que a
   10-11 corrigiu à mão em 27 linhas. A próxima migration aplicada pelo workflow volta a quebrar o check.
4. **07-06 — 10 edge functions aceitam qualquer um com a chave pública.** Entre elas, `lalamove-api` cria e cancela
   pedido pago, e `predict-delays` aceita `force:true`, que gasta IA. Lista completa na linha 07-06.
5. **03-19 / 05-02 — a cotação diz que enviou e não enviou.**
   - `CotacaoMultiCanal.tsx:366-370,391-393,414-441` registra "Email Automático Enviado" e "aguardando resposta" sem
     enviar nada.
   - Na Lalamove, a cotação vai com coordenadas `lat:0,lng:0` e o erro é engolido (`:294-313`).
6. **03-21 — XSS no balão do mapa.** `RastreamentoRealTime.tsx:136-145` monta HTML com destino e status sem escape.
7. **07-01 — o 2FA só é cobrado no navegador.** `exigir_aal2()` existe apenas em
   `20261205000000_exigir_aal2_helper.sql`, e nenhuma policy a usa. A ficha diz "mecanismo RESOLVIDO". [banco]
8. **03-23 / 03-01 / 03-13 / 03-22 — painéis com número inventado.**
   - `useLogisticsIntelligence.tsx:47,58,68` mostra "Box 12", "12% Curitiba" e "45% Nordeste".
   - O card de deploy mostra % de entregas (`DORAMetrics.tsx:124,192`).
   - "Último sync" é a hora em que a tela abriu (`MapaRotas.tsx:76`).
   - Anomalia a cada 5º ponto (`MapaRotas.tsx:290,292`).
9. **05-05 / 05-09 — `notify-client-status` e `sync-risk-zones` não estão no `supabase/config.toml`.** As fichas dizem
   que estão, com `verify_jwt=false`. O deploy (`deploy-functions.yml:43-45`) usa o config.toml, então essas
   funções ficam com `verify_jwt=true`. O gatilho de status do cliente manda só `apikey` + `x-internal-secret`, sem
   Authorization (`20261203230000:45-46`), e pode levar 401 sem ninguém ver. [banco: `net._http_response`]
10. **03-28 — metas de SLA.** `PainelSLA.tsx:242-244` mostra "salvo" sempre, mesmo quando a gravação falha
    (`useSLAMetas.ts:85-110` não trata erro). O gestor acha que mudou a meta e não mudou.

## Tabela

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| 01-01 | Doc parar de prometer hooks "Real" inexistentes | pendencias/01-01:6 | IMPLEMENTADO | `docs/agentes/regras-dominio.md:53`; `MIGRATION-GUIDE.md:22-27` já diz "não existe" | Nenhum |
| 01-02 | Doc parar de prometer hooks CRUD | pendencias/01-02:6 | IMPLEMENTADO | `docs/README-CRUD.md` com tabela ❌ | Nenhum |
| 01-03 | Doc parar de prometer 7 componentes (TrashBin etc.) | pendencias/01-03:6 | PARCIAL | Doc corrigido, mas a tela diz "movido para lixeira" e não existe lixeira (`Clientes.tsx:289,305`) | Usuário procura uma lixeira que não existe |
| 01-04 | Doc parar de citar tabelas inexistentes | pendencias/01-04:6 | PARCIAL | `docs/ARCHITECTURE.md:159` ainda lista `activity_logs` | Doc engana o próximo dev ou agente |
| 01-05 | Trava de edição concorrente (version) | pendencias/01-05:6 | IMPLEMENTADO | `PickupDialog.tsx:178-186`; `Transportadoras.tsx:288-294`; `lib/conflitoVersao.ts` | Evita sobrescrever a edição de outro |
| 01-06 | n8n: integrar ou tirar o cartão | pendencias/01-06:6 | BLOQUEADO | Decisão do dono. Cartão em `Configuracoes.tsx:105-113`; `VITE_N8N_WEBHOOK_URL` (`.env.example:19`) sem leitor | Cartão sem função |
| 01-07 | API pública | pendencias/01-07:6 | BLOQUEADO | Decisão do dono. Doc corrigido (`PLANO_MELHORIAS_2026.md:84`); não existe a function `public-api` | Nenhum hoje |
| 01-08 | i18n (EN/ES) ou remover | pendencias/01-08:6 | BLOQUEADO | Decisão do dono. `package.json:101-102,118` e `src/main.tsx:6` carregam i18n; nenhum `useTranslation` | Peso morto no app |
| 01-09 | Tabela responsiva no celular | pendencias/01-09:6 | ERRADO | `PLANO_MELHORIAS_2026.md:64` marca ✅, mas `ResponsiveTable` só é exportado em `components/common/index.ts`, sem uso | Listas ruins no celular; doc mente |
| 01-10 | Testes de src | pendencias/01-10:6 | IMPLEMENTADO | `queryConfig.test.ts`, `useDocumentUpload.test.ts`; `validations.test.ts` (CNPJ) | Nenhum |
| 01-11 | Testes de hooks | pendencias/01-11:6 | PARCIAL | Hooks com teste (`usePagination`, `useFilters`…); `Pagination`/`FilterBar` sem teste de tela | Baixo |
| 01-12 | Service worker | pendencias/01-12:6 | IMPLEMENTADO | Fix do push-sw conforme a ficha; build NÃO VERIFICADO | Nenhum |
| 01-13 | Componentes de analytics (doc) | pendencias/01-13:6 | IMPLEMENTADO | Doc corrigido | Nenhum |
| 01-14 | Hooks de IA e Rodonaves (doc) | pendencias/01-14:6 | IMPLEMENTADO | Doc corrigido | Nenhum |
| 01-15 | Atalhos de teclado | pendencias/01-15:6 | IMPLEMENTADO | `useKeyboardShortcuts.ts:71,79,143,224`. Bugs vizinhos: Alt+← volta 2 telas (`Header.tsx:47-48` + `:205-212`); Alt+N troca de tela durante a digitação (`:105-130`) | Atalhos ok; 2 bugs de navegação |
| 01-16 | Roteirização Mapbox | pendencias/01-16:6 | BLOQUEADO | Custo. Além disso, a "biometria para autorizar" só muda um estado local (`IntelligentLogisticsWidget.tsx:296-300`) | Autorização de fachada |
| 01-17 | Prazo Rodonaves no calendário | pendencias/01-17:6 | BLOQUEADO | Decisão do dono; `PLANO:26` com ⚠️ | — |
| 01-18 | Purge de soft delete | pendencias/01-18:6 | BLOQUEADO | Decisão do dono; `SOFT_DELETE_POLICY.md:60-74` está honesto | — |
| 01-19 | Logout geral (admin) e playbook | pendencias/01-19:6 | PARCIAL | `INCIDENT_PLAYBOOK.md:9` diz "11 rollbacks" e existem 35 (`ls supabase/rollbacks`); o RPC `force_logout_all` não existe | Playbook de incidente com dado errado |
| 01-20 | Log de leitura de dado pessoal (LGPD) | pendencias/01-20:6 | PARCIAL | Código ok (`AuditTrailViewer.tsx:100,162,225`), mas `LGPD_COMPLIANCE.md:40-41` diz que não existe; relatório: só 1 tela registra | Doc de compliance contradiz o sistema |
| 01-21 | Monitor de uptime | pendencias/01-21:6 | BLOQUEADO | Custo (monitor externo). `SLO.md:11` cita o "cron 55", que foi removido | Ninguém é avisado se o app cair |
| 01-22 | Contexto Supabase | pendencias/01-22:6 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 01-23 | Secrets Mapbox/Lalamove (doc) | pendencias/01-23:6 | IMPLEMENTADO | `INTEGRACAO_CONFIG` corrigido | Nenhum |
| 01-24 | Diagramas ER/C4 | pendencias/01-24:6 | PARCIAL | `ARCHITECTURE_C4.md:56-57` ainda tem `useEntregas`/"Entregas Service" fictícios | Diagrama engana |
| 01-25 | Caminhos em HOOKS_COMPONENTS_API | pendencias/01-25:6 | IMPLEMENTADO | `HOOKS_COMPONENTS_API.md:250` | Nenhum |
| 01-26 | Onboarding sem bun | pendencias/01-26:6 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 01-27 | Contagem de workflows | pendencias/01-27:6 | IMPLEMENTADO | 17 + automation-local = 18, igual ao disco | Nenhum |
| 02-05 | predict-delays lê preferências e WhatsApp | pendencias/02-05:6 | IMPLEMENTADO | `predict-delays/index.ts:337,365` | Nenhum |
| 02-06 | nexus-auto-healing: coluna certa | pendencias/02-06:6 | ERRADO | Coluna corrigida (`:58,64`), mas grava `data_entrega_efetiva = updated_at` em lote (`:37-43`), grava heartbeat "operational" fixo (`:76-82`), não tem auth e agora roda por cron diário (`20261203200000:31`) | Datas de entrega inventadas; painel mascara queda |
| 02-07 | fretes_internos com deleted_at | pendencias/02-07:5 | IMPLEMENTADO | Migration `20261124130000`; `FretesInternos.tsx:157,230,247` | Nenhum |
| 02-08 | Ranking semanal/mensal | pendencias/02-08:6 | ERRADO | `Ranking.tsx:57-157` filtra por data mas ordena por XP total; `:142` inclui quem não tem atividade; `get_leaderboard` ignora o período [banco] | Ranking da semana é o de sempre |
| 02-09 | ai-assistant: colunas certas | pendencias/02-09:6 | IMPLEMENTADO | `ai-logistics-assistant/index.ts:133` (`ocorrencias`) | Nenhum |
| 02-10 | Kanban: embed do histórico | pendencias/02-10:5 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 02-11 | Rodonaves: ações de cliente | pendencias/02-11:12 | BLOQUEADO | Acesso à RTE. Ações corretas (`RTECustomerManager:245-318`), mas `capabilities.ts:212-225` marca "bloqueado" | Sem cadastro de cliente na RTE |
| 02-12 | Bitrix test-connection | pendencias/02-12:7 | DESCOMISSIONAR | `bitrix24-integration/index.ts:129` | Remover junto com o Bitrix |
| 02-13 | add_user_xp liberado ao usuário | pendencias/02-13:8 | ERRADO | `useGamification.ts:188-192` envia `p_user_id` livre; a função não confere `auth.uid()` (relatório) [banco] | XP e moedas grátis para qualquer conta |
| 02-14 | webhook sem coluna metadata | pendencias/02-14:6 | IMPLEMENTADO | `webhook-status` sem `metadata` | Nenhum |
| 02-15 | CNPJ remetente padrão | pendencias/02-15:8 | IMPLEMENTADO | `resolveCnpj` com 7 usos | Nenhum |
| 02-16 | MissionDetail sem Bitrix | pendencias/02-16:5 | IMPLEMENTADO | Sem `integracoes_bitrix` em `MissionDetail.tsx` | Nenhum |
| 03-01 | DORA sem número fixo | pendencias/03-01:8 | ERRADO | O card "Frequência de Deploy" mostra "% de entregas concluídas" (`DORAMetrics.tsx:124,192`) | KPI com nome falso |
| 03-02 | Postmortem sem literal | pendencias/03-02:8 | IMPLEMENTADO | Sem `INC-2026` fixo | Nenhum |
| 03-03 | SystemPulse sem valor fixo | pendencias/03-03:28 | ERRADO | "Motor de IA" mostra a latência do banco (`SystemPulse.tsx:57-59`) | Saúde da IA falsa |
| 03-04 | LiveStatusBar ping real | pendencias/03-04:8 | IMPLEMENTADO | Sem passeio aleatório | Nenhum |
| 03-05 | KPIs do mapa reais | pendencias/03-05:8 | IMPLEMENTADO | Sem literais | Nenhum |
| 03-06 | Timeline do MissionDetail | pendencias/03-06:8 | PARCIAL | Snapshot honesto, mas `useUnifiedTracking.tsx:254,306` devolve sempre `events: []` | Linha do tempo nunca tem evento |
| 03-07 | Scan biométrico real | pendencias/03-07:8 | PARCIAL | `BiometricConsentModal.tsx:55-72` usa passkey; a "autorização" não tem efeito (`IntelligentLogisticsWidget.tsx:296-300`) | Biometria de fachada |
| 03-08 | Latência real no AlertsPanel | pendencias/03-08:8 | IMPLEMENTADO | `AlertsPanel.tsx:63` | Nenhum |
| 03-09 | Cobertura sem valor fixo | pendencias/03-09:8 | IMPLEMENTADO | `NexusCoverageMap.tsx:81` | Nenhum |
| 03-10 | Assistente de negociação real | pendencias/03-10:8 | PARCIAL | O cálculo é real (`NegotiationAssistant.tsx:14-17`); os botões "Argumentos" (`:66`) e "Aceitar Oferta" (`:69`) não têm ação | Botões mortos |
| 03-11 | OCR na conferência de coleta | pendencias/03-11:8 | IMPLEMENTADO | Honesto (`onScanUnavailable` `:158,181`); o OCR em si não existe (`ocr-receipt-processor/index.ts:50-68`) | OCR não existe (dito claramente) |
| 03-12 | Custo real na coleta | pendencias/03-12:7 | IMPLEMENTADO | `custo_real` `:278` | Nenhum |
| 03-13 | HUD com sync real | pendencias/03-13:7 | ERRADO | `MapaRotas.tsx:76` `useState(new Date())` vai para o HUD (`:367`) | "Último sync" falso |
| 03-14 | QR na etiqueta | pendencias/03-14:7 | IMPLEMENTADO | `addImage` `:184-208` | Nenhum |
| 03-15 | Dashboard executivo sem literal | pendencias/03-15:7 | IMPLEMENTADO | Sem BR-116/92.4 | Nenhum |
| 03-16 | Economia na cotação real | pendencias/03-16:7 | ERRADO | `CotacaoFrete.tsx:266-270` diz "Nossa IA compara… histórico do Bitrix24… até 50%" | Promessa falsa ao cliente interno |
| 03-17 | OTIF de coletas real | pendencias/03-17:14 | IMPLEMENTADO | Sem 12%/-5% | Nenhum |
| 03-18 | Ações da Inteligência de Frete | pendencias/03-18:7 | PARCIAL | Números corrigidos; o botão "PDF Detalhado" não tem ação (`InteligenciaFrete.tsx:721`) | Botão morto |
| 03-19 | Cotação por API real | pendencias/03-19:15 | ERRADO | `CotacaoMultiCanal.tsx:414-441` calcula localmente e diz "aguardando resposta"; o canal e-mail diz "Enviado" sem enviar (`:366-370`); conta como sucesso (`:391-393`) | Transportadora nunca recebe a cotação |
| 03-20 | Retentativa real | pendencias/03-20:14 | ERRADO | "Forçar Retentativa" só soma `retry_count` (`DashboardCotacoes.tsx:643-656`) | Nada é reenviado |
| 03-21 | Rastreamento sem interpolação | pendencias/03-21:7 | PARCIAL | XSS: `RastreamentoRealTime.tsx:136-145` sem escape; botão sem ação `:739` | Risco de segurança |
| 03-22 | Time-travel do mapa real | pendencias/03-22:7 | ERRADO | `isAnomaly: p.order % 5 === 0` (`MapaRotas.tsx:290,292`); sync falso `:76` | Alarme falso para o operador |
| 03-23 | Recomendações de IA reais | pendencias/03-23:14 | ERRADO | `useLogisticsIntelligence.tsx:47,58,68` com textos inventados | Decisão tomada com número falso |
| 03-24 | Clima no assistente | pendencias/03-24:7 | BLOQUEADO | Código ok (`getWeatherForRoutes`); a chave OpenWeather é de exemplo | Clima não chega |
| 03-25 | Clima no predict-delays | pendencias/03-25:7 | BLOQUEADO | Idem 03-24 | Previsão sem clima |
| 03-26 | Estatísticas sem literal | pendencias/03-26:7 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 03-27 | Hero do login honesto | pendencias/03-27:8 | ERRADO | `AuthHeroSection.tsx:52` "correção automática", `:61` "OCR de comprovantes integrados" | Vende o que não existe |
| 03-28 | Metas de SLA persistidas | pendencias/03-28:8 | ERRADO | `PainelSLA.tsx:242-244` mostra sucesso sem esperar a gravação; `useSLAMetas.ts:85-110` sem `onError` | Gestor acha que salvou |
| 03-29 | Quality gate vivo | pendencias/03-29:25 | PARCIAL | `public/quality-gate-report.json` (2026-12-04); a checagem de frescor só existe em `scripts/automation.config.json:147-148`, fora da CI | Relatório envelhece sem aviso |
| 03-30 | Gráficos sem fallback fake | pendencias/03-30:8 | IMPLEMENTADO | `AnalyticsCharts.tsx` com estado vazio | Nenhum |
| 04-01 | Config. de frete honesta | pendencias/04-01:6 | IMPLEMENTADO | "Indisponível" `ConfiguracoesFrete.tsx:1260,1278` | Nenhum |
| 04-02 | Botão Salvar de Configurações | pendencias/04-02:5 | IMPLEMENTADO | `Configuracoes.tsx:64-70` (autosave) | Nenhum |
| 04-03 | Perfil grava os campos | pendencias/04-03:5 | ERRADO | O telefone é editável e nunca salvo (`Profile.tsx:43,227-229`) | Dado digitado se perde |
| 04-04 | Doc da API | pendencias/04-04:5 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 04-05 | Botões sem handler | pendencias/04-05:8 | ERRADO | 4 botões sem ação: `NegotiationAssistant.tsx:66,69`, `InteligenciaFrete.tsx:721`, `RastreamentoRealTime.tsx:739` | Clique sem efeito |
| 04-06 | Rotas 404 | pendencias/04-06:7 | IMPLEMENTADO | Varredura de links internos × `App.tsx`: 0 órfão | Nenhum |
| 04-07 | Marcadores no mapa | pendencias/04-07:7 | IMPLEMENTADO | `onMarkerClick` `MapaRotas:365`, `RastreamentoRealTime:501` | Nenhum |
| 04-08 | Deep link | pendencias/04-08:7 | IMPLEMENTADO | `CentralRastreamento.tsx:95`; `predict-delays-scheduled:153` | Nenhum |
| 04-09 | Estados de erro | pendencias/04-09:5 | IMPLEMENTADO | Conforme a ficha (sem nova varredura: NÃO VERIFICADO tela a tela) | — |
| 04-SECAO4-geral | Seção 4 inteira resolvida | pendencias/04-SECAO4-geral:6 | PARCIAL | Os resíduos de 04-03 e 04-05 desmentem "todos os 9 blocos" | Ver 04-03/04-05 |
| 05-01 | Bitrix24 | pendencias/05-01:5 | DESCOMISSIONAR | Credencial é placeholder (ficha 05-12 §Bloqueio) | Remover |
| 05-02 | Lalamove | pendencias/05-02:5 | ERRADO | Cotação com `lat:0,lng:0` e erro engolido (`CotacaoMultiCanal.tsx:294-313`); pedido gravado com lat 0 (`useLalamoveOrders.tsx:71-72`); `lalamove-api` sem auth (`index.ts:78+`) | Cotação errada; pedido pago exposto |
| 05-03 | Rodonaves | pendencias/05-03:5 | PARCIAL | Cancelar coleta em 1 clique (`RTEPickupActions.tsx:27`); `capabilities.ts`: 27 bloqueadas, 10 não testadas, 2 instáveis; `RTECepAutoFill` morto | Cancelamento acidental de coleta real |
| 05-04 | Melhor Envio | pendencias/05-04:5 | IMPLEMENTADO | `montarUserAgent` `index.ts:106`; token real NÃO VERIFICADO. Fora da ficha: caixa fixa 20×20×20 (`CotacaoMultiCanal.tsx:261`) | Preço errado por volume |
| 05-05 | WhatsApp (Evolution) | pendencias/05-05:5 | BLOQUEADO | Credencial. `notify-client-status` fora do `config.toml` (a ficha diz que está); o gatilho manda sem Authorization (`20261203230000:45-46`); `useWhatsAppNotification` morto (`hooks/index.ts:94`) | Cliente não é avisado; possível 401 |
| 05-06 | Push | pendencias/05-06:5 | PARCIAL | `push-send:112` existe; `sendPushNotification` sem chamador fora de `usePushNotifications.tsx` | Push nunca sai |
| 05-07 | E-mail Resend | pendencias/05-07:5 | IMPLEMENTADO | Conforme a ficha; chave NÃO VERIFICADA | — |
| 05-08 | Mapbox | pendencias/05-08:5 | IMPLEMENTADO | Function órfã removida | Nenhum |
| 05-09 | OpenWeather | pendencias/05-09:11 | BLOQUEADO | Chave de exemplo. `sync-risk-zones` fora do `config.toml` (a ficha diz que está); cron `20261203220000:40-55` | Zonas de risco sem clima |
| 05-10 | external-db-bridge seguro | pendencias/05-10:20 | IMPLEMENTADO | `requireRole admin` `index.ts:144`; vazio = nega `:187,202`; `set_missing_secrets.sh:60-61` ok. Hook sem tela (`hooks/index.ts:138`) | Ponte segura, sem uso |
| 05-11 | carrier-webhook atualiza entrega | pendencias/05-11:15 | IMPLEMENTADO | `mapCarrierStatus` `:20`; HMAC `:315` | Nenhum |
| 05-12 | Ingestão de entregas/coletas | pendencias/05-12:132 | DESCOMISSIONAR | Hoje a ingestão é só pelo Bitrix (`bitrix24-integration/index.ts:471` endereço "Importado do Bitrix24"); sem o Bitrix volta a ser só cadastro manual (`Envios.tsx:436`, `PickupDialog.tsx:172`) | Sem fonte automática de pedidos — decidir a nova |
| 05-13 | Doc de secrets (Upstash) | pendencias/05-13:15 | IMPLEMENTADO | `set_missing_secrets.sh:63` "cache de cotação" | Nenhum |
| 05-14 | VITE_BITRIX24_WEBHOOK | pendencias/05-14:5 | DESCOMISSIONAR | Var apagada (doc `deploy.md:66-71`); token antigo não rotacionado | Revogar o token ao remover o Bitrix |
| 06-01 | Motor de regras "se X então Y" | pendencias/06-01:6 | PARCIAL | Gatilhos de servidor existem (`20261203180000:282-315`), mas a UI só oferece `on_status_change` e o comentário diz que os outros "nunca disparam" (`useBusinessRules.tsx:105-116`) | Usuário não consegue criar regra de criação |
| 06-02 | Webhooks de saída | pendencias/06-02:6 | PARCIAL | Status de entrega/coleta ok (`20261203190000`); o cadastro `freight_webhooks` tem tela (`FreightWebhooks.tsx:72-131`) e nenhum disparador em `supabase/functions` | Cadastro que nunca dispara |
| 06-03 | Relatório agendado | pendencias/06-03:6 | IMPLEMENTADO | `run_due` `scheduled-reports/index.ts:245`; cron `20261202160000:61` | Nenhum |
| 06-04 | Feature flags | pendencias/06-04:6 | IMPLEMENTADO | `FeatureFlagsManager` em `Configuracoes.tsx:36,384` | Nenhum |
| 06-05 | Alerta de regressão global | pendencias/06-05:6 | IMPLEMENTADO | `LazyProviders.tsx:8,26` | Nenhum |
| 06-06 | Auto-cura por cron | pendencias/06-06:6 | ERRADO | Doc "sem cron" (`integracoes.md:69`) contradito por `20261203200000:31`; a função inventa datas (ver 02-06) | Dado de entrega alterado sozinho |
| 06-07 | Preferências de notificação | pendencias/06-07:6 | PARCIAL | Filtro só na exibição (`UserNotificationCenter.tsx:49-59`); os gatilhos `notify_*` ignoram as preferências [banco] | E-mail/registro gerado mesmo com opção desligada |
| 06-08 | Cron 30 min × cache 6 h | pendencias/06-08:6 | IMPLEMENTADO | `force` `predict-delays/index.ts:41,55`; flag `predict-delays-scheduled:11`. Risco: `force:true` aceito de quem tem só a chave pública (07-06) | Custo de IA exposto |
| 06-09 | Contexto IA (doc) | pendencias/06-09:6 | IMPLEMENTADO | `contexto-ia.md:32` | Nenhum |
| 07-01 | 2FA no servidor | pendencias/07-01:185 | PARCIAL | `exigir_aal2` só em `20261205000000`; 0 policies usam [banco] | Senha vazada basta para acessar dados |
| 07-02 | Passkey sem bypass | pendencias/07-02:6 | IMPLEMENTADO | `confirmPasskeyPresence` `useWebAuthn.tsx:246` | Login por passkey segue inexistente |
| 07-03 | Matriz de permissões | pendencias/07-03:6 | BLOQUEADO | Decisão do dono; aviso em `PermissionMatrix.tsx:187-197`; 0 usos de `PermissionGate` | Matriz sem efeito (avisada) |
| 07-05 | Gestão de sessões | pendencias/07-05:6 | PARCIAL | `scope:"others"` `useDeviceSessions.ts:221-226`; encerrar 1 aparelho não corta acesso | Aparelho roubado continua logado |
| 07-06 | Functions sem auth | pendencias/07-06:6 | PARCIAL | As 10 da ficha têm guarda; seguem sem guarda: accuracy-meta-monitor, geocode-address, get-weather-data, lalamove-api, lalamove-tracking, nexus-auto-healing, normalize-freight-response, ocr-receipt-processor, predict-delays, rodonaves-api | Qualquer um com a chave pública usa |
| 07-07 | HMAC obrigatório | pendencias/07-07:6 | IMPLEMENTADO | `nexus-webhook-receiver:175`, `carrier:315`, `lalamove-webhook:72`, `rodonaves-webhook:70` | Nenhum |
| 07-08 | CORS restritivo | pendencias/07-08:6 | PARCIAL | Sem `ALLOWED_ORIGINS` volta a `*` (`_shared/cors.ts:22,31,52`) | Endurecimento incompleto |
| 07-09 | Rate limit | pendencias/07-09:6 | PARCIAL | IP lido de `x-forwarded-for` (`_shared/rateLimiter.ts:37`) — burlável | Limite contornável |
| 07-10 | Circuit breaker | pendencias/07-10:6 | PARCIAL | Estado em memória por instância (`circuitBreaker.ts:23-28`); mensagem de circuito no front ok (`lib/circuitoAberto.ts`) | Desliga integração sem necessidade |
| 07-11 | check-password-breach honesto | pendencias/07-11:5 | IMPLEMENTADO | 503 `index.ts:87-91`; `PasswordStrengthIndicator.tsx:40,253` | Nenhum |
| 07-12 | health sonda auth real | pendencias/07-12:5 | IMPLEMENTADO | `health/index.ts:44` | Nenhum |
| 07-13 | Heartbeat real | pendencias/07-13:137 | PARCIAL | `health-probe` existe; mas `nexus-auto-healing:76-82` sobrescreve com "operational" fixo e agora roda diário | Painel pode mostrar "ok" falso |
| 07-14 | mcp_exec versionado | pendencias/07-14:5 | IMPLEMENTADO | `20261202190500_versiona_mcp_exec.sql` | Nenhum |
| 07-15 | SECURITY DEFINER com gate | pendencias/07-15:6 | IMPLEMENTADO | `scripts/ci/check-definer.mjs` em `ci-nexus.yml` | Histórico sem justificativa (backlog) |
| 07-16 | user_ranks sem anon | pendencias/07-16:5 | IMPLEMENTADO | `20261124175600:13-15` | Nenhum |
| 07-17 | validate_payload_schema removido | pendencias/07-17:6 | IMPLEMENTADO | `20261126130000:24` | Nenhum |
| 07-18 | .env fora do git | pendencias/07-18:5 | IMPLEMENTADO | `git ls-files .env` vazio; `ci.yml:30` | Nenhum |
| 07-19 | CSP sem unsafe | pendencias/07-19:82 | PARCIAL | `script-src` sem unsafe ✔, mas ainda libera `cdn.gpteng.co` e `*.lovable.app` (`index.html`, sem uso em `src`) | Porta aberta para script de terceiros |
| 07-20 | Login social | pendencias/07-20:6 | IMPLEMENTADO | Dependência removida (`package.json` sem `cloud-auth-js`); provider NÃO VERIFICADO | — |
| 08-01 | Streak real | pendencias/08-01:6 | IMPLEMENTADO | `authService.ts:49` RPC sem parâmetro; migrations `20261202120000`, `20261203140000`. Comentário velho em `useGamification.ts:19-25` | Nenhum |
| 08-02 | Conquistas no ranking | pendencias/08-02:5 | IMPLEMENTADO | `Ranking.tsx` usa `achievements_count` | Nenhum (ver 02-08) |
| 08-04 | Loja de recompensas | pendencias/08-04:5 | IMPLEMENTADO | `LojaRecompensas.tsx:177`; `20261202200000` | Nenhum |
| 08-05 | Hook duplicado | pendencias/08-05:6 | IMPLEMENTADO | `src/hooks/gamification/` com 3 arquivos | Nenhum |
| 08-06 | Componentes mortos | pendencias/08-06:5 | IMPLEMENTADO | `components/achievements/` só tem `AchievementNotification.tsx` e `index.ts` | Nenhum |
| 08-07 | Notificação de conquista única | pendencias/08-07:5 | IMPLEMENTADO | Montada só em `LazyProviders.tsx:22` | Nenhum |
| 09-01 | RPCs sem consumidor | pendencias/09-01:6 | IMPLEMENTADO | `adr/0009:42-43` "SUPERADO" | Nenhum |
| 09-02 | Tabelas sem referência | pendencias/09-02:5 | PARCIAL | `carrier_rankings` lida (`SLADashboard.tsx:18,47`); `freight_webhooks` só tem cadastro, nada dispara (ver 06-02) | Configuração sem efeito |
| 09-03 | performance_metrics e sla_alerts | pendencias/09-03:66 | PARCIAL | Produtor só de `performance_metrics`; `sla_alerts` é lida (`useSLAMetrics.tsx:18`, `useDashboardMetrics.tsx:155`) e ninguém grava; o cron está comentado na migration (`20261202150000:111`) [banco] | Alertas de SLA nunca aparecem |
| 09-04 | Realtime sem publication | pendencias/09-04:5 | IMPLEMENTADO | Polling de 60 s (`useRealtime.ts:79-92`); publicação = decisão do dono | Atualização até 60 s atrasada |
| 09-05 | Máquina de estados | pendencias/09-05:5 | IMPLEMENTADO | Migrations `20261124090000/090100/090200` [banco] | Nenhum |
| 09-06 | Soft delete | pendencias/09-06:5 | IMPLEMENTADO | `useBulkActions.ts:34` (sem delete físico); gate em `ci-nexus.yml:48` | Nenhum |
| 09-07 | Rollback obrigatório | pendencias/09-07:5 | IMPLEMENTADO | `check-rollbacks.mjs`; `ci-nexus.yml:54-56` | Nenhum |
| 09-08 | Crons duplicados | pendencias/09-08:50 | PARCIAL | Jobs criados à mão sem migration: `performance-metrics-weekly` (comentado `20261202150000:111`) e `db-rollback-wal-alert-hourly` (comentado `20261202140000:127`) [banco] | Recriar o banco perde os jobs |
| 09-09 | get_carrier_performance_stats | pendencias/09-09:5 | IMPLEMENTADO | `20261202130000`; `Transportadoras.tsx:174` | Nenhum |
| 09-10 | Interruptor de gateway | pendencias/09-10:17 | IMPLEMENTADO | `carrier-webhook-receiver/index.ts:150-190,354`; `nexus-webhook-receiver:18-28`. Índice único `20261202180000` "NÃO aplicado" na ficha [banco] | Sem gateway cadastrado, ainda sem efeito |
| 09-11 | Zod compartilhado | pendencias/09-11:21 | PARCIAL | Enum alinhado + teste de deriva; Deno usa zod v3 (`import_map.json:6`) e o front v4 (`package.json:130`) | Validação diverge entre tela e servidor |
| 09-12 | QUERY_KEYS | pendencias/09-12:14 | IMPLEMENTADO | Decisão registrada em `lib/queryKeys.ts:8` | Nenhum |
| 09-13 | Seed válido | pendencias/09-13:13 | ERRADO | Papéis corrigidos (`seed.sql:20-28`), mas `:53-79` insere `entregas` com colunas inexistentes (`codigo_rastreio`, `prazo_estimado`, `data_postagem`), status fora do enum (`pendente`, `cancelado`, `devolvido`) e sem `numero_entrega` | Seed quebra; ambiente de teste não sobe |
| 09-14 | Dicionário de dados | pendencias/09-14:5 | IMPLEMENTADO | `docs/data/dicionario.md:1-5` "SUBSTITUÍDO" | Nenhum |
| 09-15 | Aplicação de migration | pendencias/09-15:5 | ERRADO | `aplicar-migration.yml:55,64` grava a versão com ".sql" | Repete o defeito da 10-11 |
| 10-01 | SLOs | pendencias/10-01:6 | BLOQUEADO | Custo (monitor externo); `SLO.md` honesto exceto `:11` (cron 55) | Sem alerta de queda |
| 10-02 | Sentry/Web Vitals/request-id | pendencias/10-02:6 | IMPLEMENTADO | `main.tsx:21`; `_shared/logger.ts:1,40`; `requestId.ts`. DSN NÃO VERIFICADO | — |
| 10-03 | error_events | pendencias/10-03:6 | PARCIAL | `INCIDENT_PLAYBOOK.md:20` diz `user_id` NOT NULL (o relatório diz que aceita nulo) [banco]; nenhuma edge grava | Falha de integração sem registro |
| 10-04 | Alerta de rollback/WAL | pendencias/10-04:6 | PARCIAL | A ficha cita `20261202220000_alerta_rollback_wal_cron.sql` "aplicada" — **o arquivo não existe no repo**; o cron está só comentado (`20261202140000:127`) [banco job 108] | Job some se recriar o banco |
| 10-05 | Runbooks na infra real | pendencias/10-05:6 | IMPLEMENTADO | Conforme a ficha (conteúdo NÃO VERIFICADO linha a linha) | — |
| 10-06 | Drill de restore | pendencias/10-06:6 | BLOQUEADO | Custo/decisão do dono | Backup nunca testado |
| 10-07 | Staging | pendencias/10-07:6 | BLOQUEADO | Decisão do dono (custo) | Teste bate em produção |
| 10-08 | Functions de observabilidade no cron | pendencias/10-08:6 | ERRADO | O único job novo foi o da `nexus-auto-healing` (`20261203200000:31`), que inventa datas (ver 02-06) | Piorou o dado de entrega |
| 10-09 | Log estruturado | pendencias/10-09:6 | IMPLEMENTADO | `db-health-snapshot:74`, `db-regression-monitor:123`, `health:86` | Nenhum |
| 10-10 | Densidade compacta | pendencias/10-10:6 | IMPLEMENTADO | `densityTokens.ts`; `ui/table.tsx:40,147,179`; `useUserPreferences.ts:72` | Nenhum |
| 10-11 | Sincronia do schema_migrations | pendencias/10-11:4 | PARCIAL | Corrigido no banco, mas a causa continua no workflow (`aplicar-migration.yml:55,64`) [banco] | Check "Supabase Preview" volta a falhar |
| 11-01 | Testes-espelho | pendencias/11-01:5 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 11-02 | test:rls reprova offline | pendencias/11-02:5 | IMPLEMENTADO | Conforme a ficha | Nenhum |
| 11-03 | Smoke Deno sem `|| true` | pendencias/11-03:5 | IMPLEMENTADO | `ci-nexus.yml:102` | Nenhum |
| 11-04 | size-limit | pendencias/11-04:5 | IMPLEMENTADO | `.size-limit.json` apagado (decisão) | Sem gate de tamanho |
| 11-05 | Ciclos (madge) | pendencias/11-05:6 | PARCIAL | Script ok (`package.json:41`); fora da CI (grep nos workflows = 0) | Ciclo novo passa |
| 11-06 | max-lines | pendencias/11-06:6 | IMPLEMENTADO | ADR 0006 reescrito (decisão b) | Nenhum |
| 11-07 | Warning budget | pendencias/11-07:5 | IMPLEMENTADO | `.warning-budget.json` 0/0/0 | Nenhum |
| 11-08 | E2E | pendencias/11-08:6 | IMPLEMENTADO | `tests/e2e/business-journeys.spec.ts` etc.; required check = dono | Não bloqueia merge |
| 11-09 | CODEOWNERS | pendencias/11-09:5 | IMPLEMENTADO | `.github/CODEOWNERS` (não exigido na proteção) | Não bloqueia |
| 11-10 | Config morta | pendencias/11-10:6 | IMPLEMENTADO | `vite.config.ts` sem `test:` | Nenhum |
| 11-11 | Functions sem teste | pendencias/11-11:5 | IMPLEMENTADO | `index_test.ts` em db-health-snapshot, db-regression-monitor, push-send; `deno test supabase/functions/` pega `index.test.ts` | Nenhum |
| 11-12 | Magic bytes nos importers | pendencias/11-12:5 | PARCIAL | Ok em `CSVImporter`, `csvImporter`, `excelImporter`; `conciliacaoImport.ts` e `useImportData.ts` chamam `XLSX.read` sem checar assinatura | Conciliação aceita arquivo renomeado |
| 12-SEcoes-12a16-contexto | Registro das seções 12-16 (sem item) | pendencias/12-SEcoes:1 | OBSOLETO | Não planeja ação (`:11`) | Nenhum |
| _linha-de-base | Piso de regressão | pendencias/_linha-de-base:13-14 | ERRADO | Lista "OCR de comprovante" e "Bitrix24" como funcionando; o OCR não existe (`ocr-receipt-processor/index.ts:50-68`) e o Bitrix usa credencial de exemplo | Piso falso |
| _regras-de-negocio | Regras extraídas | pendencias/_regras-de-negocio:14,44 | ERRADO | `:14` "fretes_internos sem deleted_at" (falso, 02-07); `:44` "user_ranks legível por anon" (falso, 07-16); `:42` "MFA obrigatório" (só no cliente); evidência `useGamification.ts:159` defasada | Regra de negócio errada orienta agente |
| _ordem | Ordem/placar do backlog | pendencias/_ordem:11,156 | ERRADO | Placar de 2026-12-02/03; `:156` "03-28 PR #248 ABERTA"; não reflete os resíduos acima | Placar otimista |

## Divergências com o relatório de 2026-12-05

1. **05-12, 05-01, 05-14 (Bitrix24)**: o relatório classifica como "acesso ou credencial" (§3). Pela decisão do dono de
   2026-11-28 são **DESCOMISSIONAR**. Consequência que o relatório não registra: a única ingestão automática de entregas
   é o Bitrix (`bitrix24-integration/index.ts:439-478`). Sem ele, `entregas` volta a ser só cadastro manual.
2. **06-06 / 10-08 / 02-06**: o relatório cita só o heartbeat fixo (#27). Ele não registra que a
   `nexus-auto-healing` **ganhou cron diário** em `20261203200000:31`, nem que ela grava `data_entrega_efetiva = updated_at`
   em lote (`nexus-auto-healing/index.ts:37-43`) sem checar quem chama. O manual `integracoes.md:69` ainda diz "sem cron".
3. **10-11**: o relatório trata a corrupção do histórico como fato passado (#21 aponta o workflow, e a 10-11 aparece como
   resolvida). A causa está ativa: `aplicar-migration.yml:55` grava o nome com `.sql`, então a próxima aplicação
   repete o defeito.
4. **10-04**: a ficha cita `20261202220000_alerta_rollback_wal_cron.sql` como aplicada. **O arquivo não existe** em
   `supabase/migrations/`. O relatório (#26) fala só do cron comentado.
5. **05-05 / 05-09**: as fichas afirmam `verify_jwt=false` no `config.toml` para `notify-client-status` e `sync-risk-zones`.
   Não há entrada para elas em `supabase/config.toml`, e o relatório não aponta isso.
6. **06-08**: o relatório trata como "custo de IA". Há também um risco de segurança: `predict-delays` não confere quem
   chama e aceita `force:true` (`index.ts:41,55`). Quem tem só a chave pública pode forçar chamadas de IA.
7. **09-13**: o relatório (#67) diz que o seed está "quebrado". Detalhe correto: os papéis já foram corrigidos (`seed.sql:20-28`);
   a quebra está só no bloco de `entregas` (`:53-79`).
8. **01-03**: o relatório liga a "lixeira" (#32) ao item; a ficha 01-03 se diz RESOLVIDO só porque o doc foi corrigido.
   A tela continua prometendo lixeira (`Clientes.tsx:289,305`).
9. **10-02**: o relatório diz "duas funções sem x-request-id". O `request-id` é aplicado de forma central
   (`_shared/logger.ts:1,40`), e nenhuma função o cita direto. Quais seriam as duas: NÃO VERIFICADO.
10. **Achados de doc que o relatório não tem**:
    - `LGPD_COMPLIANCE.md:40-41` nega o log de leitura de dado pessoal que existe (01-20).
    - `SLO.md:11` cita o cron 55, que foi removido (01-21).
    - `ARCHITECTURE.md:159` ainda lista `activity_logs` (01-04).
    - `PLANO_MELHORIAS_2026.md:64` marca ✅ a `ResponsiveTable`, que não tem uso (01-09). O relatório tem a tabela sem uso, mas não o ✅ falso.
    - Comentário velho em `useGamification.ts:19-25` (streak).
11. **11-12**: o relatório cita só "conciliação". O `useImportData.ts` também lê planilha sem checar a assinatura.

## Checar no banco

Projeto `jvfhclubfpxrtrrazrgr`, somente leitura.

| Objeto | O que conferir | Ficha |
|---|---|---|
| `public.add_user_xp(p_user_id, …)` | O corpo compara `p_user_id` com `auth.uid()`? Tem EXECUTE para `authenticated`? | 02-13 |
| `public.get_leaderboard(period_filter)` | O parâmetro de período filtra e ordena pelo XP do período? | 02-08 |
| `public.exigir_aal2()` + `pg_policies` | A função existe? Alguma policy a usa? `schema_migrations` tem `20261205000000`? | 07-01 |
| `net._http_response` (últimos 7 dias) | Respostas 401 nas chamadas para `notify-client-status`, `sync-risk-zones` e `webhook-status` | 05-05, 05-09, 06-02 |
| `cron.job` / `cron.job_run_details` | `nexus-auto-healing-daily` existe e roda? Status dos jobs 105 (`scheduled-reports-run-due`), 108 (`db-rollback-wal-alert-hourly`), `performance-metrics-weekly`, health-probe e risk-zones | 06-06, 10-04, 09-03, 09-08, 07-13 |
| `entregas` | Quantas linhas têm `data_entrega_efetiva` igual a `updated_at` (sinal da auto-cura) | 02-06 |
| `system_heartbeat` | Linhas com `status='operational'` gravadas pela auto-cura × pela `health-probe` | 07-13 |
| `sla_alerts` | Contagem; existe função, trigger ou cron que faça INSERT? | 09-03 |
| `error_events.user_id` | É NOT NULL? (o playbook diz que sim, o relatório diz que aceita nulo) | 10-03, 01-19 |
| Gatilhos `notify_*` | Algum lê `user_notification_preferences`? | 06-07 |
| `supabase_migrations.schema_migrations` | Alguma `version` terminada em `.sql` ou só com o timestamp? Presença de `20261202180000`, `20261203170000`, `20261203190000`, `20261204190000`, `20261205000000` | 10-11, 09-15, 09-10 |
| Índice único em `freight_integration_mappings (transportadora_id, source_type)` | Existe? | 09-10 |
| `feature_flags` | Existe `predict_delays_force_refresh` / `db_regression_threshold_pct`? | 06-08, 06-04 |
| `bitrix_sync_config`, `bitrix_sync_logs` | Linhas (para descomissionar com segurança) | 05-01, 05-12 |
| `public.get_dashboard_metrics` | O OTIF exclui `deleted_at` e trata a base zero? | 03-17 (relatório #23) |
| Policies de `logistica_reversa`, `fretes_internos`, `user_levels`, `cost_alerts` | UPDATE/aprovação restrito a quem deveria? | relatório #3, #33, #34 |
| `risk_zones` | Há linhas recentes (produtor `20261203220000`)? | 05-09 |
| `public.fn_regras_executar` + triggers `tr_regras_coletas`/`tr_regras_entregas` | Existem e estão ativos? | 06-01 |
