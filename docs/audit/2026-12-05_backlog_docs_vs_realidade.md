# Backlog do Loggi Flow V2: o que falta fazer (docs × código × banco × regras)

## Resultado

**Faltam 468 itens únicos**, depois de juntar os problemas que apareciam em vários documentos. Outros 6 itens ficaram obsoletos.

- **80 itens foram implementados de forma errada.** É a prioridade máxima, porque o sistema diz que faz algo e não faz, ou faz errado.
- **70 itens têm documento afirmando algo falso**, como "RESOLVIDO", "10/10" ou "tempo real". Muitos deles também estão na lista dos 80.
- **Dentro dos planos especulativos há cerca de 911 etapas pendentes.** São o plano Google Maps, o de UX, o de Transportadoras, o da Braspress e o de Frontend/Contratos. São melhorias planejadas, não bugs; foram contadas à parte.

| Indicador | Número |
|---|---|
| Total catalogado nos docs (soma das 11 fatias, com sobreposição) | 2.135 |
| Concluído e verificado no código ou no banco (soma das fatias) | 625 |
| Entradas pendentes antes de juntar duplicados | 563 |
| **Pendentes únicos depois de juntar duplicados** | **474** (468 + 6 obsoletos) |
| Implementado errado | **80** |
| Parcial | 157 (51 do backlog + 106 dos planos/QA) |
| Planejado e não iniciado | 163 (32 do backlog + 131 dos planos) |
| Paralisado ou bloqueado | 60 |
| Iniciado e abandonado | 8 |
| Obsoleto | 6 |
| Documento que mente (entre os únicos) | ~70 |
| Etapas de plano pendentes (contadas à parte) | ~911 |

**Por que 2.135 − 625 não dá 474:** cada etapa dos planos conta como um item catalogado, mas no pendente as etapas foram agrupadas por tema. Por exemplo, "RTE-013-023" é 1 item pendente que reúne 11 etapas. As ~911 etapas pendentes dos planos ficam dentro de cerca de 290 desses itens.

**Etapas pendentes por plano:**

| Plano | Etapas pendentes / total |
|---|---|
| Google Maps (150) | 148 / 150, mais 2 achados do diagnóstico |
| UX/Navegação (200) | 193 / 200 |
| Transportadoras RTE (200) | 199 / 200 |
| Braspress e multitransportadoras (200) | 200 / 200 |
| Frontend/Contratos (190) | ~162 / 190 |
| QA (300 etapas) | ~7 / 300 (QA-288, 292, 294, 280, 142, 286, 297) |

**Pendentes únicos por bloqueio (todas as categorias):** a maior parte é só engenharia, que eu executo sem você. No grupo "Paralisado" (60 itens), a divisão é: 28 dependem de decisão sua, 20 de acesso ou credencial externa, 9 de custo ou contrato e 3 de DDL em produção. Fora dos paralisados há mais cerca de 30 itens que, para serem corrigidos, exigem migration em produção (marcados [DDL] abaixo).

---

## 1. Implementado errado ou documento que mente (prioridade máxima)

### 1a. Segurança, dinheiro e operação (impacto alto)

| # | Problema | Fontes | Evidência | Efeito no negócio |
|---|---|---|---|---|
| 1 | Qualquer usuário logado pode dar XP e moedas a qualquer conta, sem limite, e trocar por prêmios. A ficha diz RESOLVIDO. [DDL] | 02-13, auditoria 11-28 #16/20/25, 11-20 §8.3, RN-GAMI-01 | `add_user_xp` é SECURITY DEFINER e não confere `auth.uid()` (snapshot `add_user_xp__6545237add1d179a.sql`, functions.md:29); o front envia `p_user_id` livre (`src/hooks/gamification/useGamification.ts:188-192`); a policy de INSERT em `user_levels` aceita qualquer user_id (policies.md:281) | Prêmios da loja saem de graça e o ranking perde valor |
| 2 | XSS no balão do mapa de rastreamento. Plano e QA dão como corrigido. | GMAPS-145/D18, H-15/QA-292 | `src/pages/RastreamentoRealTime.tsx:139,142,179` interpolam destino e status sem escape; `src/components/map/mapboxMarkers.ts:104-105` usa setHTML e `:87` usa cor crua | Um texto malicioso no destino executa código no navegador do operador |
| 3 | A regra de logística reversa diz "só admin aprova", mas libera qualquer usuário. [DDL] | RN-RLS-02 | policies.md:150 com USING `auth.uid() IS NOT NULL`; `src/pages/LogisticaReversa.tsx:434-460` não confere o papel | Qualquer funcionário aprova devolução e altera o valor de estorno |
| 4 | Cancelar uma coleta na Rodonaves leva 1 clique, sem confirmação | RTE-081 (a ficha 05-03 diz RESOLVIDO) | `src/components/rodonaves/RTEPickupActions.tsx:25-29,76` | Um clique errado cancela uma coleta real na transportadora |
| 5 | "Cotar via API" e "E-mail automático enviado" não enviam nada | 03-19 | `src/pages/CotacaoMultiCanal.tsx:365-370,415-441` | A transportadora nunca recebe a cotação e a tela diz que recebeu |
| 6 | Cotação Lalamove vai com coordenadas 0,0 e o erro é engolido. Doc diz RESOLVIDO. | 05-02, RTE-119 | `CotacaoMultiCanal.tsx:297-299,305,310` | A cotação Lalamove falha ou sai errada sem aviso |
| 7 | Cotação Rodonaves usa um formato antigo e a API responde 400 | RTE-001 | `supabase/functions/rodonaves-api/index.ts:856-865`; `CotacaoMultiCanal.tsx:234-248` | Sem preço da Rodonaves na tela multicanal |
| 8 | Cobertura da Rodonaves sempre aparece "indeterminada" | RTE-004 | `rodonaves-api/index.ts:399,419` | Não dá para saber se a RTE atende o CEP |
| 9 | NF recusada aparece como "em trânsito" | RTE-062 | `rodonaves-api/index.ts:177-185` | Recusa e devolução passam despercebidas |
| 10 | Melhor Envio é cotado sempre com caixa de 20×20×20 | RTE-133 | `CotacaoMultiCanal.tsx:261` | Preço errado para qualquer volume real |
| 11 | Widget de IA mostra recomendações inventadas ("economia de 12%", "Nordeste 45%", "Box 12"). Doc diz RESOLVIDO. | 03-23 | `src/hooks/logistics/useLogisticsIntelligence.tsx:47,58,68` | Decisões tomadas com números falsos |
| 12 | Painel mostra "92% no prazo" e "36 h de coleta" quando não há dado | Auditoria 11-28 #15 | `src/hooks/analytics/useDashboardMetrics.tsx:105-112` | Indicador principal falso |
| 13 | A "melhor custo-benefício" ignora o preço do frete | 11-28 #61 | `smart-carrier-selection/index.ts:176-181,197,219` usa a coluna inexistente `valor_total` (vira NaN); `useFreightQuotation.tsx:135-140` | Recomenda transportadora sem olhar o preço |
| 14 | Conciliação aprova fatura duplicada ou de outra transportadora | 11-28 #17/38 | `src/hooks/logistics/useConciliacao.tsx:255-263,282-308` | Pagamento em duplicidade |
| 15 | Operador comum abre Kanban, Despachos e Coletas, não consegue mudar status e recebe um falso "conflito de versão" | RN-PAPEIS-01 | policies.md:72,90,105 (UPDATE só para admin); `src/lib/conflitoVersao.ts:7-17` | A operação para, ou só o admin consegue trabalhar |
| 16 | Clicar no menu descarta o formulário sem aviso | UX-075 | `useConfirmExit.ts:21-23` (o comentário cita a v6; o projeto usa react-router 7, que tem useBlocker) | Perda de dados digitados |
| 17 | Na cotação, "Selecionar" não leva ao despacho | UX-085-089 | `src/pages/CotacaoFrete.tsx:195,246`; `useQuotationFlow.tsx:238` | O fluxo de cotação termina num beco |
| 18 | Menu e cabeçalho somem e remontam a cada tela | UX-008-012, FRONT-137-138 | `src/App.tsx:139` (`key={location.pathname}`) | Lentidão; também é a causa de UX-053 e UX-118 |
| 19 | Mapa de rotas mostra telemetria fictícia ("BIOSYNC", anomalia a cada 5º ponto) | GMAPS-070 | `src/pages/MapaRotas.tsx:181,290,447,451` | Alarmes falsos para o operador |
| 20 | Autopreenchimento de CEP bloqueado pela CSP. O bloqueio no navegador não foi testado. | GMAPS-038/D15 | `MECepAutoFill.tsx:27`, `RTECepAutoFill.tsx:32,48`; viacep fora do connect-src | Cadastro de endereço manual |

### 1b. Banco, monitoramento e cálculos

| # | Problema | Fontes | Evidência | Efeito |
|---|---|---|---|---|
| 21 | Workflow de migration grava a versão com ".sql" no histórico do banco | 11-28 #10/35 | `.github/workflows/aplicar-migration.yml:55,64` | Histórico do banco bagunçado |
| 22 | Alerta de lentidão do banco repete a cada 15 min e o log tático não grava | 11-28 #13/53 | `db-regression-monitor/index.ts:83-111` | Spam de notificação para o admin |
| 23 | OTIF do painel soma entregas excluídas e mostra 100% sem base [DDL] | 11-28 #58 | snapshot `get_dashboard_metrics`, linha 61 | KPI de prazo errado |
| 24 | Trocar o papel de um usuário pela tela sempre dá erro | 11-28 #36 | `src/pages/GerenciamentoUsuarios.tsx:129` | Admin não consegue promover nem rebaixar usuário |
| 25 | Taxa de rollback inflada na tela de saúde do banco [DDL] | DEBITO-stats_reset (_ordem.md:122-124) | snapshot `get_transaction_health`, linhas 20 e 25 | Alarme falso de banco |
| 26 | Doc diz que os crons de rollback e de métricas semanais estão versionados. Não estão. [DDL] | 09-08-R, 10-04:29 | `20261202140000:127` e `20261202150000:111` estão comentados | Se o banco for recriado, os jobs somem |
| 27 | Auto-cura grava "banco operacional" fixo no painel de saúde | 07-13-R | `nexus-auto-healing/index.ts:76-80` | Mascara uma queda real |
| 28 | Duas rotinas apagam o mesmo log com prazos diferentes (90 e 7 dias) [DDL] | OPS-CRON-RATE-LIMIT | cron.md, jobs 46 e 106 | A retenção real é 7 dias |
| 29 | Circuit breaker conta falhas espaçadas como seguidas e o estado é por instância | ADR-0005, 07-10 | `_shared/circuitBreaker.ts:23-28,57-60` | Desliga a integração sem necessidade |
| 30 | O ponto 0,0 da Lalamove infla a distância no Analytics | RTE-117 | `useLalamoveOrders.tsx:68-74`; `useTrackingAnalytics.tsx:71-83` | Milhares de km falsos no painel |
| 31 | O payload da tela de ocorrência de coleta RTE não bate com o da edge | RTE-082 | `rodonaves-api/index.ts:1187-1199` contra `RTEAdvancedPickup.tsx:33,79-84` | Ação sempre falha |

### 1c. Telas que dizem que fizeram e não fizeram

| # | Problema | Fonte | Evidência |
|---|---|---|---|
| 32 | Mensagem "movido para a lixeira", mas não existe lixeira nem restaurar | 01-03, CRUD-LIXEIRA, SOFT_DELETE_POLICY.md:66 | `Clientes.tsx:289,305`; `Fornecedores.tsx:274,291`; `Coletas.tsx:190,1010` |
| 33 | Frete interno: usuário comum vê "Status atualizado!" e "Excluído!", mas nada é gravado | RN-PAPEIS-02 | `FretesInternos.tsx:243-290`; policies.md:124 |
| 34 | "Marcar alerta de custo como lido" mostra sucesso e não grava [DDL] | RN-RLS-01 | policies.md:156-157; `useCostAlerts.tsx:293-320` |
| 35 | Conciliação automática diz "concluída" e não salva nada | RN-CONC-01 | `ConciliacaoAutomatica.tsx:105-190` |
| 36 | Frete interno entregue anuncia "+XP" para todos, e ninguém recebe [DDL] | RN-GAMI-02 | snapshot `notify_frete_interno_concluido` |
| 37 | Alerta de SLA acusa atraso em entrega já finalizada | RN-SLA-01 | `useSLANotifications.tsx:213,247` |
| 38 | WhatsApp de transportadora busca uma coluna que não existe | RN-WPP-01 | `nexus-webhook-receiver/index.ts:289-294` |
| 39 | Ranking semanal/mensal ordena por XP total [DDL] | 02-08 | `Ranking.tsx:69-71,136-141`; `get_leaderboard` ignora `period_filter` |
| 40 | "Biometria para autorizar otimizações" só muda um estado local | 01-16 | `IntelligentLogisticsWidget.tsx:274-299` |
| 41 | Card "Frequência de Deploy" mostra % de entregas | 03-01 | `DORAMetrics.tsx:124,192-196` |
| 42 | "Forçar retentativa" só soma um contador | 03-20 | `DashboardCotacoes.tsx:636-656` |
| 43 | "Último sync" do mapa e do HUD é a hora em que a tela abriu | 03-22, 03-13 | `MapaRotas.tsx:76,367,452` |
| 44 | O "Motor de IA" mostra a latência do banco | 03-03 | `SystemPulse.tsx:56-59` |
| 45 | "Confiança" do endereço é a popularidade do lugar no OSM | GMAPS-D5 | `geocode-address/index.ts:62,115` |
| 46 | Entrega sem endereço vira um pino falso no centro do estado | GMAPS-040 | `useDeliveryRoutes.tsx:41,201` |
| 47 | Botão de trânsito do mapa não mostra trânsito | GMAPS-045 | `MapboxMap.tsx:251` |
| 48 | Navegação polui a tabela de eventos de segurança | UX-014+196 | `useNavigationHistory.tsx:113-118` |
| 49 | Alt+← volta duas telas | UX-023 | `Header.tsx:47-48` e `useKeyboardShortcuts.ts:205-212` |
| 50 | Botão "voltar ao topo" nunca aparece | UX-052 | `ScrollToTop.tsx:11,23` |
| 51 | O Voltar abre a lista sempre no topo | UX-053+122 | `ScrollRestoration.tsx:8,16` |
| 52 | Notificações e ADRs são apagados de vez em 1 clique | UX-072-073 | `Notificacoes.tsx:117,143`; `AdminADR.tsx:103` |
| 53 | Onboarding aparece concluído para usuário novo | UX-101-102 | `useOnboarding.tsx:231,244-246` |
| 54 | Dois sistemas de aviso montados juntos | UX-107 | `App.tsx:222-223` |
| 55 | O "ID do erro" mostrado não existe no Sentry | UX-111 | `ErrorBoundary.tsx:34,152` |
| 56 | A preferência "reduzir movimento" não faz nada | UX-118-119 | `ReducedMotion.tsx` sem consumidor |
| 57 | Duas barras de progresso movidas por temporizador | UX-120 | `App.tsx:225` e `MainLayout` |
| 58 | Versão nova recarrega a tela sozinha e derruba o formulário. Não testado no navegador. | UX-125 | `vite.config.ts:71`; `UpdatePrompt.tsx:16-20` |
| 59 | Ctrl+K abre duas buscas | UX-131 | `Header.tsx:172` e `MainLayout.tsx:123` |
| 60 | Alt+N troca de tela no meio da digitação | UX-132 | `useKeyboardShortcuts.ts:105-130` |
| 61 | A busca acha o registro mas abre a lista inteira | UX-135 | `?highlight=` sem leitor |
| 62 | Sessão expira e derruba o formulário aberto | UX-178 | `useSessionTimeout.ts:44-46,75` |

### 1d. Documentos que afirmam o falso (sem bug de código por trás)

| # | Documento | Fonte | Evidência |
|---|---|---|---|
| 63 | Relatório de segurança: "10/10, sem falhas críticas" | SEC-REPORT | `docs/SECURITY_AUDIT_REPORT.md:13-16`, contradito pelos itens 1, 2, 3 e pelas edge functions sem autenticação |
| 64 | Manuais dos agentes: "deploy de edge é manual" (é automático), "nexus sem cron", 11 rollbacks (são 35), 44 edges, ref morto no código | DOCS-AGENTES, 07-19-AGENTS | `docs/agentes/integracoes.md:69,74`; `INCIDENT_PLAYBOOK.md:9`; `AGENTS.md:102` |
| 65 | `regras-dominio.md` errado em 5 pontos (hook "Real", versão, máquinas de estado, streak, "espelha o banco") | RN-DOC-01, 01-01 | `regras-dominio.md:17,19,36-38,52-53`; `statusTransitions.ts:30` |
| 66 | Contexto gerado para agentes aponta riscos falsos e esconde regras reais | RN-CTX-01 | `11-GLOSSARIO:318-319` contra triggers.md:24,45 |
| 67 | Arquivo de dados de exemplo do banco quebrado (colunas e status inexistentes) | RN-SEED-01, ADR-0007 | `supabase/seed.sql:53-88` |
| 68 | Flags VITE_ENABLE_* documentadas não desligam nada | RN-FLAGS-01 | grep em `src/` = 0 |
| 69 | Validação "compartilhada" entre tela e servidor não existe, e o Zod está em versões diferentes | 09-11, ADR-0003/0004 | `src/lib/schemas/common.ts:20`; `import_map.json:6` (v3) contra `package.json:130` (v4) |
| 70 | Playbook diz que `error_events` exige usuário (falso), e falhas de integração não são registradas | 10-03, INC-ERROR-EVENTS | `INCIDENT_PLAYBOOK.md:20`; `error_events.md` (user_id aceita nulo) |
| 71 | `_regras-de-negocio.md` desatualizado | REGRAS-NEGOCIO | `:14` e `:44` |
| 72 | ESTADO_ATUAL diz que o Mapbox funciona | GMAPS-009/D3 | `ESTADO_ATUAL.md:341,374` |
| 73 | "Rolagem virtual ✅", mas só existe numa tela | MELH-4.1 | `useVirtualTable` só em `AuditTrailViewer` |
| 74 | "Auditoria em todas as tabelas", mas cobre 57 de 126 | MELH-7.3 | triggers.md contra tables.md |
| 75 | "10 índices BRIN", mas o banco tem 3 | PERF-24 | indexes.md |
| 76 | Doc diz timeout do service_role de 60 s; no banco é 120 s | PERF-32 | `PERFEICAO_10_10.md:48`; roles.md:14 |
| 77 | Marcadores de estado dos 65 achados de QA trocados (abertos marcados resolvidos e vice-versa) | QA-297 | `docs/qa/03-ACHADOS.md:88..1999,1382,2077` |
| 78 | Relatório de prontidão para produção com números e bloqueios caducos | PROD-READINESS | `docs/prod-readiness.md:22-90` |
| 79 | Webhooks de transportadora: cadastro na tela que nunca dispara (ficha diz fechado) | 06-02 | `freight_webhooks` sem leitor |
| 80 | O código do motor de regras afirma que on_create/on_update "nunca disparam", e eles disparam | 06-01 | `useBusinessRules.tsx:105-116` contra triggers.md:28,51 |

**Outros "doc mente" fora da categoria implementado errado** (o código está parcial ou bloqueado e o doc diz pronto):

- **Fichas marcadas RESOLVIDO ou CONCLUÍDO com resíduo:** 05-06 (push nunca disparado), 04-05/03-10 (4 botões sem ação), 03-28 (meta de SLA "salva" sem gravar), 04-03 (telefone do perfil não é salvo), 03-27 (login promete OCR e correção automática), 03-16 ("Economia Garantida" com IA e Bitrix inexistentes), 02-11 (cliente Rodonaves: 9 de 10 ações bloqueadas), 07-06 (10 edge functions sem autenticação), 07-01 (2FA só no cliente), 09-03 (`sla_alerts` sem produtor), 10-04 (alerta de rollback).
- **Docs desatualizados:** 01-20/LGPD (`LGPD_COMPLIANCE.md:40-43` nega o registro de leitura que existe), 01-21/SLO (`SLO.md:11` cita o "cron 55"), 01-18 (view inexistente), 01-24 (C4 nível 3), 01-04 (`ARCHITECTURE.md:159` com activity_logs), 1120-S12/ESTADO-R7/INV-WCAG (selos "10/10"), SWEEP-INTEGRACAO (IDs de SPA do Bitrix 1502/1690), LGPD-DPO (encarregado fictício, `LGPD_COMPLIANCE.md:31-34`), DR (RPO contraditório), INC-COMUNICACAO (contatos inexistentes), ADR-0001 (backend "Lovable Cloud").
- **Funcionalidades anunciadas que não existem:** INV-COLETAS ("tempo real" em coletas), INV-PASSKEYS (login por passkey), MELH-7.2 (validação de entrada nas edges), MELH-7.4/B-07 ("CORS restritivo"), QA-288/QA-294/QA-280 (etapas [x] incompletas), B-06 (vazamento de mensagem interna), 1128-22 (cobertura de 78% só conta arquivos testados), RN-CONC-02 (trava de versão), RN-BITRIX-01 (alerta Bitrix nunca enviado).

---

## 2. Iniciado e abandonado (8 únicos)

| Item | Fonte | Evidência |
|---|---|---|
| Cópia automática do banco antigo (Lovable) ainda ligada a cada 6 h; a chave da origem continua no vault; schema `audit_tmp` sem RLS e com função executável por anon [DDL] | 11-28 #32/33/48, OPS-CUTOVER, QA-299 | cron.md jobs 44/45; vault.md:9; lints.md:7-8 |
| Checagem do relatório de qualidade escrita e nunca ligada na CI (PR #591 fechada sem merge) | PR-591, 03-29 | `scripts/automation.config.json:147-148` |
| Multiempresa (`organization_id`) começado sem isolar nada | RN-TENANT-01, 09-02-ORG | policies.md:125-128 (permissivas somadas) |
| Mapa de calor sem botão para ligar | GMAPS-123 | `LogisticsMapWidget.tsx:81,767` |
| Confirmação central pronta e nunca montada | UX-071 | `ConfirmProvider.tsx:186` sem chamador |
| Anúncio de troca de tela (acessibilidade) sem uso | UX-121 | `LiveRegion.tsx:75,82` |
| Tabela responsiva (cartão no celular) sem uso | UX-150-153 | só aparece no index |
| Proteção "no-swipe" sem nenhum elemento marcado: arrastar o mapa dispara o Voltar | UX-162 | `useTouchGestures.ts:13` |

**PRs fechadas sem merge com efeito:**
- #617 (2FA no servidor): a migration `20261205000000_exigir_aal2_helper.sql` chegou à main por #616, mas não foi aplicada.
- #591 (o código entrou por #602/#603; o gate ficou de fora).
- #558-#576 eram só documentos de auditoria.

**Migrations da main fora do histórico do banco:** 20261203170000, 20261203190000 (aplicada por fora) e 20261205000000. Também há uma linha duplicada e malformada da 20261125093000. Ver as divergências sobre a 20261204190000 na seção 7.

**Código morto citado:**
- Hooks sem consumidor: useWhatsAppNotification, useEvolutionWhatsApp, useExternalDbBridge, useBitrixEntregaSync, useSoftDelete, useImportData e outros (1120-S13).
- RTECepAutoFill, `cancelOrder` da Lalamove, `sendPushNotification`, `src/lib/schemas`, `VITE_N8N_WEBHOOK_URL` e o i18n carregado à toa (`src/main.tsx:6`).

---

## 3. Paralisado (60 únicos), por bloqueio

### DDL em produção (3)
- **07-01 / 1128-04 / PR-617:** 2FA não é exigido no servidor. A migration existe e não foi aplicada.
- **FRONT-049:** tabela de violações de contrato de webhook.
- **VAL-12-02-A:** dois gatilhos somando versão em `entregas` (triggers.md:49-50).

### Custo ou contrato (9)
- **01-21 / 10-01 / SLO-UPTIME:** sem monitor externo; ninguém é avisado se o sistema cair.
- **10-06 / DR:** restauração de backup nunca testada.
- **10-07 / OPS-STAGING / 0902:** não há homologação; os testes batem no banco de produção.
- **06-08:** cron de 30 min devolve o cache de 6 h por causa do custo de IA.
- **GMAPS-001-005:** conta Google Cloud.
- **GMAPS-051-060:** Mapbox.
- **RTE-143:** Total Express.
- **BRP-145:** Correios.
- **BRP-151:** Jadlog.

### Decisão do dono (28)
- **Produto:**
  - 01-06: n8n, construir ou remover o cartão.
  - 01-07: API pública.
  - 01-08: inglês e espanhol, ou remover o i18n.
  - 01-17: onde gravar o prazo da Rodonaves.
  - 01-18: retenção dos excluídos.
  - 01-19: botão de logout geral. A fatia de docs operacionais diz que é só engenharia, sem DDL; ver divergências.
  - 04-01: automação de frete e OCR.
  - 07-02: login por passkey.
  - 07-03: matriz de permissões sem efeito.
  - 09-04: realtime de coletas e auditoria.
  - BRP-009-010: conta Braspress.
  - BRP-140: deploy do MCP Braspress.
  - BRP-143: lista oficial de transportadoras.
  - FRONT-010: modo de teste dos webhooks.
  - FRONT-113-124: versionamento para parceiros.
  - VAL-12-02-B: trava de versão no banco.
  - 0831-D5: 6 ou 26 conquistas.
  - SWEEP-LGPD-DPO: nomear o encarregado LGPD.
  - SEG-CRM-LINKS: tabela do banco de produtos sem regra de acesso.
  - OPS-PROD-SEM-DADOS: **produção tem 0 entregas, coletas, clientes e fornecedores**.
  - OPS-ROTACAO: trocar o service_role e a senha do Postgres expostos na Vercel.
- **CI e governança (mexer em workflow exige você):**
  - 11-05: checagem de dependência circular.
  - 11-08: E2E como required check.
  - 11-09: revisão obrigatória dos donos de código.
  - Dependabot #588/#589: CodeQL com init e analyze em versões diferentes.
  - 1128-09/30: varredura de segredos e bloqueio no push num repo público.
  - 1128-49: CI usa credencial total do banco a cada hora.
  - UX-167: teste em aparelho real.

### Acesso ou credencial externa (20)
- **Bitrix:**
  - 05-01: sem webhook real.
  - 05-14: token vazado ainda não rotacionado.
- **WhatsApp:**
  - 05-05: sem credencial Evolution/A-Ticket.
- **Clima:**
  - 05-09: chave OpenWeather é placeholder.
- **Rodonaves:**
  - 05-03: 10 ações nunca testadas, 2 instáveis, 27 bloqueadas.
  - 02-11 / RTE-090: 9 das 10 ações de cliente bloqueadas.
  - RTE-109: pedido formal de liberação de escopo.
  - RTE-111: contatos técnico e comercial.
  - RTE-114: relato de bugs da API.
  - RTE-187: rotacionar as credenciais expostas.
- **Melhor Envio:**
  - 05-04: token real.
- **Outros segredos:**
  - 05-13-B: OpenAI, A-Ticket, Slack e Upstash com valor de exemplo.
- **Braspress:**
  - BRP-001: senha exposta.
  - BRP-005: credencial de homologação.
  - BRP-106-107: comprovante e coleta da filial.
  - BRP-115-116: API de coleta e etiqueta.
- **Sentry:**
  - H-14 / 1128-55 / FRONT-139: sem DSN, release ou source map.
- **Mapbox:**
  - S-08: token no histórico público.
- **Login Google:**
  - 07-20: provedor não confirmado.
- **Governança externa:**
  - 1128-40/42/45/47/54/73: Vercel, CodeQL, issues e functions publicadas, não consultados.

---

## 4. Parcial e planejado não iniciado

### 4a. Backlog real (fichas, auditorias, QA, operação e regras): 51 parciais e 32 planejados

**Segurança (as mais urgentes não dependem de DDL):**
- **07-06 / FRONT-018 / 1128-01:** 10 edge functions aceitam qualquer um com a chave pública.
  - lalamove-api cria e cancela pedido pago (`lalamove-api/index.ts:143-168`).
  - rodonaves-api, nexus-auto-healing (preenche `data_entrega_efetiva = updated_at` em massa) e accuracy-meta-monitor estão no mesmo caso.
  - O cron já manda o segredo; a função é que não confere.
- **07-09:** limite por IP burlável com `x-forwarded-for`.
- **B-07 / 07-08 / MELH-7.4 / ADR-0002:** CORS volta a `*` sem `ALLOWED_ORIGINS` (`_shared/cors.ts:22`).
- **07-19-R / FRONT-171-173:** CSP ainda libera `*.lovable.app`, `cdn.gpteng.co`, `api.ipify.org`, e `public/quality-gate-report.json` está publicado.
- **B-06 / FRONT-076:** 5 funções devolvem mensagem interna de erro ao cliente.
- **QA-294 / UX-040:** `window.open` sem noopener e o lint não barra.
- **S-03:** qualquer funcionário manda WhatsApp para qualquer número.
- **07-05:** encerrar um aparelho não corta o acesso.
- **BS-10:** proteção contra SSRF em menos da metade das funções.

**Dados e banco [DDL]:**
- 1128-05/23: rastreio público enumerável, com endereço e comprovante.
- 1128-07/26: logs, notificações e nível forjáveis.
- 1128-27/31/66: comprovantes apagáveis por qualquer um.
- 1128-29: credenciais de transportadora legíveis por todos.
- 1128-37: admin apaga de vez.
- 1128-64: entrega pode nascer "entregue".
- 06-07: preferências de notificação ignoradas pelo banco.
- 09-03: `sla_alerts` sem produtor.
- 1128-12: falha HTTP dos crons é invisível.
- OPS-ALERTA-ROLLBACK: já funciona no banco vivo, mas volta a quebrar se o banco for recriado.
- OPS-LEDGER, OPS-REBUILD: recriar o banco do repositório nunca foi testado.

**Webhooks e integrações:**
- QA-288: falhas da Lalamove e da Rodonaves sem registro.
- 1128-06 / FRONT-028: o evento se perde quando o processamento falha.
- 05-12: ingestão de coletas pelo Bitrix inexistente; entregas entram com endereço genérico.
- RN-BITRIX-01: alerta crítico parado na fila.
- RN-ESTADO-03: webhook Lalamove atualiza a coleta pela metade.
- 05-06: push nunca disparado.
- 09-10: interruptor de gateway sem códigos cadastrados.
- 1128-46/60: flags não desligam Lalamove nem Bitrix.

**Telas e fluxo:**
- 04-05 (4 botões sem ação), 04-03 (telefone), 03-28 (metas de SLA), 03-27 e 03-16 (textos), 05-10 (ponte de banco sem tela).
- 1128-39: importação duplica registros.
- 1128-59: prefetch abre listas incompletas.
- RN-CONC-02 / UX-181: logística reversa e cotação sobrescrevem a edição de outro usuário.
- RN-SOFT-01: excluídos aparecem no SLA, no mapa e no calendário.
- RN-MOTOR-01 / 06-01: motor de regras no navegador.
- LGPD-ERASE-UI: apagamento sem botão.
- 01-20: registro de leitura de dados pessoais só em 1 tela.

**Observabilidade e CI:**
- 10-02: duas funções sem x-request-id.
- 10-09: sucesso da LGPD sem log.
- 11-12: conciliação aceita arquivo renomeado.
- R-09: canais realtime com nome fixo.
- H-13: 4 testes de tela para 82 telas.
- 1128-22: cobertura medida só nos arquivos tocados.
- 1128-41/43: deploy de edge com CLI `latest`.
- 1128-14 / FRONT-110: backend sem lint.
- B-02: gate de dedupe fora da CI.
- PROD-EDGE / H-09: lista de functions publicadas indisponível.

**Planejados do backlog (32):**
- 01-16: roteirização (custo).
- 01-12: cache offline.
- RN-GAMI-03: XP por operação.
- RN-ESTADO-02: estado "cancelada" para coleta e entrega.
- RN-REGRAS-01/02: regras do dono (aprovação de frete acima de R$500 etc.).
- RN-OCR-01: OCR.
- RN-ESTADO-01/04/05/06: ordem de status.
- 1128-52: logs gravam erro vazio.
- 1128-57/75/78: desempenho e listas cortadas.
- 1128-62: previsão de entrega gravada às 21 h do dia anterior.
- 0902-D13: roteiro de rollback.
- SLO-ERROR-BUDGET, SLO-REALTIME-MFA.
- INC-FORCE-LOGOUT, INC-COMUNICACAO.
- 01-04 / CRUD-HOOKS: 30 funções anunciadas nunca feitas.
- LACUNA-UI-48: 48 telas nunca auditadas.
- LACUNA-NAVEGADOR: acessibilidade, celular e desempenho nunca medidos.
- OPS-DOMINIO: domínio próprio.
- 07-15-B: 119 SECURITY DEFINER sem justificativa.
- BS-12: teste de caos.

### 4b. Planos especulativos: 106 parciais e 131 planejados (~911 etapas)

| Plano | Itens parciais | Itens planejados | Etapas pendentes | Destaques |
|---|---|---|---|---|
| Transportadoras RTE + Braspress | 61 | 72 | ~399 | Camada única de transportadoras inexistente (o ADR 0003 diz "Accepted"); 11 tabelas novas [DDL]; Braspress inteiramente por fazer (sem edge, credencial ou cotação); rastreio RTE automático sem cron |
| UX/Navegação | 14 | 22 | 193 | Registro único de rotas, filtros na URL, modais com endereço, rascunho de cotação, teclado e celular |
| Google Maps | 6 | 16 | 148 + 2 | Depende de conta Google ou Mapbox (custo); modelo geográfico [DDL]; página do motorista |
| Frontend/Contratos | 15 | 19 | ~162 | Formato único de erro, schemas Zod nas edges (0 de 46 usam), formulários aceitam CNPJ/CEP inválidos (alto), acessibilidade (alto), headers de segurança na Vercel (alto), bundle pesado |
| QA (300 etapas) | 10 | 2 | ~7 | Resíduos de B-06, B-07, H-13, QA-288/294/280 |

---

## 5. Obsoleto (6)

- **FRONT-168:** queryKeys centralizado. Substituído pela ficha 09-12.
- **MELH-6.2:** "8 arquivos de teste" caducou.
- **PERF-21/23:** materialized views do dashboard removidas.
- **MELHORIAS-n8n:** `useN8n` nunca existiu. O cartão n8n na tela segue em 01-06.
- **ADR-0001:** cita "Lovable Cloud" como backend e um terraform nunca aplicado.
- **ADR-0009:** MVs e crons antigos, já marcados como SUPERADO.

---

## 6. Divergências entre fatias

1. **Alerta de rollback (10-04, BS-05/06, OPS-ALERTA):** o snapshot de 2026-12-04T19:44Z mostra o job 108 falhando com "forbidden". O snapshot mais novo (`origin/contexto`, 2026-12-05T02:23Z) mostra o job corrigido. O defeito que sobra está no repositório: `20261203170000:114` recria a falha se o banco for reconstruído.
2. **Migration 20261204190000:**
   - A fatia de auditorias (BS-01) diz que não foi aplicada.
   - A fatia de operação (snapshot mais novo e #618, 9b39449) diz que foi.
   - Prevalece a mais nova, mas fica NÃO VERIFICADO ao vivo.
3. **20261203170000:** a fatia 09-12 mostra o conteúdo dela já vivo no banco, mesmo fora do histórico. Ou seja, o histórico de migrations não prova se algo foi aplicado.
4. **2FA:** a fatia de front dá INV-MFA como feito ("portão + exigir_aal2"). As fatias 06-08 e de operação mostram que `exigir_aal2` não existe no banco. Vale a segunda.
5. **Logout geral (01-19):** fichas e auditoria dizem decisão do dono e DDL. A fatia de operação diz que uma edge admin resolve sem DDL nem custo.
6. **Contagens internas:** algumas fatias declaram mais entradas do que listam.
   - pend-01-02: declara 22, lista 21.
   - QA: declara 23, lista 22.
   - Operação: declara 39, lista 40.
   - Usei as listas.
7. **Número de edge functions** citado como 43, 44, 45 ou 46. A medição mais recente é 46 mais `_shared`.
8. **Data do snapshot:** a tarefa diz 2026-12-05. A maioria das fatias usou o de 2026-12-04T19:44Z; a de operação usou o de 2026-12-05T02:23Z.

## 7. Limites desta auditoria

- **O banco foi lido de snapshot, não ao vivo.** O MCP `SUPABASE - LOGGI FLOW V2 - MCP` não estava disponível. A Management API está desligada no gerador. Por isso estes pontos ficam NÃO VERIFICADO:
  - os valores dos secrets (ALLOWED_ORIGINS, VITE_SENTRY_DSN, chaves placeholder);
  - a lista de edge functions publicadas;
  - as linhas de `feature_flags` e `transportadoras.api_disponivel`;
  - o status HTTP real dos crons (`net._http_response`).
- **Nenhuma fatia falhou.** Ficaram de fora:
  - o repositório externo `braspress-mcp-server` (BRP-002-004, 129-142 baseados na auditoria de 11-29);
  - Vercel, GitHub (secret scanning, CodeQL) e o painel Auth/Mapbox/Bitrix;
  - o banco de produtos `doufsxqlfjyuvxuezpln`;
  - os ajustes finos de banco (reloptions, LZ4, estatísticas).
- **Não houve teste em navegador.** CEP bloqueado pela CSP, recarga automática do PWA, contraste e foco ficam NÃO VERIFICADO.
- **Itens marcados "do auditor"** e parte dos done_ids foram aceitos por amostragem, sem reconferir linha a linha.
- **A deduplicação é julgamento manual:** 89 entradas duplicadas foram fundidas, com margem de ±5. A soma de concluídos (625) e de catalogados (2.135) não foi deduplicada entre fatias.
- **Memória do usuário:** vazia; nada veio dela.

## Próximos passos
1. **Fechar a brecha de XP e moedas livres** — hoje qualquer usuário logado gera prêmios para qualquer conta. Exige migration em produção, então abro a PR e chamo você. · `supabase/migrations/` (nova) + `src/hooks/gamification/useGamification.ts:188`
2. **Exigir login nas edge functions abertas** — lalamove-api cria e cancela pedido pago com a chave pública, e nexus-auto-healing reescreve datas de entrega. Não exige DDL. · `supabase/functions/lalamove-api/index.ts`, `rodonaves-api/index.ts`, `nexus-auto-healing/index.ts`, `accuracy-meta-monitor/index.ts`
3. **Corrigir o XSS do balão do mapa de rastreamento** — destino e status entram no HTML sem escape. É a mudança mais barata da lista de alto impacto. · `src/pages/RastreamentoRealTime.tsx:139,142,179` + `src/components/map/mapboxMarkers.ts:87,104`
