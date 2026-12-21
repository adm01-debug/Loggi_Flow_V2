# A — Seção 1 ("implementado errado / doc que mente"), seção 2 ("iniciado e abandonado") e código morto, reconferidos no código atual

Base: `main` em `ac9d6bb` (2026-12-05 08:58). O relatório `docs/audit/2026-12-05_backlog_docs_vs_realidade.md` (aqui "rel.") entrou em `f60dcd5`; depois dele só entrou `#622` (`ac9d6bb`), que **só mexe em documento** (`docs/pendencias/10-11-schema-migrations-sincronia.md`) e mudou dados de controle no banco. Portanto **nenhum dos 80 itens foi corrigido no código desde o relatório**; as divergências abaixo são erros ou exageros do próprio relatório, mais o que ele não pegou.

Somente leitura: nenhum arquivo do repo foi alterado. Banco não consultado (é do coordenador): itens de banco estão na seção final.

## Resumo

Contagem: 80 itens numerados + 30 "Outros doc mente" (O-) + 8 da seção 2 (S2-) + 13 de código morto (M-) + 30 achados extras (A-) = 161 linhas.

| Status | #1–#80 | O- | S2- | M- | A- | Total |
|---|---|---|---|---|---|---|
| ERRADO | 70 | 16 | 0 | 0 | 24 | 110 |
| PARCIAL | 3 | 6 | 0 | 0 | 2 | 11 |
| INICIADO-ABANDONADO | 0 | 1 | 7 | 13 | 3 | 24 |
| BLOQUEADO | 0 | 1 (contrato RTE) | 0 | 0 | 0 | 1 |
| DESCOMISSIONAR (Bitrix) | 0 | 3 | 0 | 0 | 1 | 4 |
| NÃO VERIFICADO | 7 | 3 | 1 | 0 | 0 | 11 |
| IMPLEMENTADO / OBSOLETO / NÃO INICIADO | 0 | 0 | 0 | 0 | 0 | 0 |

Vários A-xx repetem um O-xx ou um #, porque são o mesmo problema visto por outro ângulo (A-16=O-03, A-17=O-04, A-19=O-07, A-25=O-08, A-28=O-06). Os A- genuinamente novos são A-01..A-15, A-18, A-20..A-22, A-24, A-26, A-27, A-29 e A-30.

Os 7 "NÃO VERIFICADO" dos 80 (#23, #25, #28, #36, #74, #75, #77) dependem só do banco ou de conferência linha a linha que não cabe em amostra. Estão na seção "Checar no banco". O #77 foi conferido por amostra e já tem 1 erro confirmado (A-13).

**Os 10 de maior impacto no negócio (todos confirmados no código de hoje):**
1. **#1 XP e moedas livres**: `src/hooks/gamification/useGamification.ts:188-192` manda `p_user_id` livre. A função (`add_user_xp`, snapshot) não confere `auth.uid()`. Qualquer logado gera prêmio da loja para qualquer conta.
2. **O-07 / A-19 Edge functions abertas**: `lalamove-api` (cria pedido `:146` e cancela `:163`), `rodonaves-api`, `nexus-auto-healing` (reescreve datas `:31-60`), `accuracy-meta-monitor`, `ocr-receipt-processor`, `predict-delays`, `normalize-freight-response`, `geocode-address` e `get-weather-data` não conferem usuário no código. Basta a chave pública do app para chamar.
3. **#14 Conciliação aprova duplicado**: `src/hooks/logistics/useConciliacao.tsx:255-263` casa só pelo valor, sem filtrar a transportadora e sem impedir que a mesma entrega case duas vezes. O `upsert` de `:283-286` não confere erro.
4. **#5 Cotação "via API" e "e-mail automático enviado" não enviam nada**: `src/pages/CotacaoMultiCanal.tsx:365-370,415-441`. Agravante (A-01): o aviso final conta registros como "responderam" (`:66-70`), e o `mutate` sem `await` (`:336`) conta falha como sucesso.
5. **#13 "Melhor custo-benefício" ignora o preço**: `supabase/functions/smart-carrier-selection/index.ts:176-181,197,219` lê `valor_total`, coluna que não existe em `tabelas_frete` (`src/integrations/supabase/types.ts`). A nota de preço vira NaN.
6. **#12 + A-02 Painel inventa números**: `src/hooks/analytics/useDashboardMetrics.tsx:105-106` põe 92% de prazo e 36 h de coleta. As linhas `:109-112` inventam "coletas atrasadas" como 10% das pendentes, número que alimenta o widget de IA.
7. **#3 Logística reversa: qualquer um aprova**: `src/pages/LogisticaReversa.tsx:433-460` não confere o papel (a policy fica para o banco).
8. **#24 Trocar papel de usuário falha sempre**: `src/pages/GerenciamentoUsuarios.tsx:127-129` usa `onConflict: "user_id"`, mas a única UNIQUE criada é `(user_id, role)` (`supabase/migrations/20251215125853_…sql:24`). Admin não promove ninguém (confirmar a constraint no banco).
9. **#21 + A-07 O histórico de migrations volta a quebrar**:
   - `.github/workflows/aplicar-migration.yml:55,64` ainda grava a versão com ".sql".
   - O #622 acabou de limpar 27 linhas, e o doc 10-11 (`docs/pendencias/10-11-schema-migrations-sincronia.md:52-54`) **recomenda usar esse mesmo workflow**.
10. **#4 Cancelar coleta na Rodonaves em 1 clique**: `src/components/rodonaves/RTEPickupActions.tsx:25-29,76`. Hoje a ação está montada numa tela real (`src/components/coletas/PickupDetailsDialog.tsx:685`), e `onActionComplete` dispara antes da resposta.

## Tabela — itens #1 a #80

"rel." = `docs/audit/2026-12-05_backlog_docs_vs_realidade.md`. Plano RTE = `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`; GMAPS = `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`; UX = `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`; fichas em `docs/pendencias/`.

### 1a. Segurança, dinheiro e operação

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| #1 | Só o próprio usuário ganha XP/moedas (ficha diz RESOLVIDO) | `02-13-add-user-xp-grant.md:8`; rel.:49 | ERRADO | `src/hooks/gamification/useGamification.ts:188-192` envia `p_user_id`. Snapshot `origin/contexto:…/functions/public/add_user_xp__6545237add1d179a.sql`: SECURITY DEFINER, sem `auth.uid()`. `GRANT … TO authenticated` em `supabase/migrations/20261120120000_restore_grant_execute_add_user_xp.sql:9`. Correção exige DDL | Prêmios de graça; ranking sem valor |
| #2 | Balão do mapa de rastreio sem XSS (plano diz feito) | GMAPS:1283; rel.:50 | ERRADO | `src/pages/RastreamentoRealTime.tsx:139,142,172,179` (destino, status e **numero**, que o rel. não citou) entram crus em `popupHTML`. `src/components/map/mapboxMarkers.ts:105` faz `setHTML(mk.popupHTML…)` sem escape. `:87` usa `color` cru em `cssText` (efeito só em CSS). **Atenuante não citado:** a CSP de `index.html:6` não tem `'unsafe-inline'` em `script-src`, o que barra `<script>` e `onerror=`. O risco real é injeção de HTML (link falso, layout), não execução de código | Texto malicioso no destino deforma o balão ou cria link falso |
| #3 | Só admin aprova devolução | RN-RLS-02; rel.:51 | ERRADO | `src/pages/LogisticaReversa.tsx:433-460` (Aprovar/Em trânsito/Recebido) sem checar papel. Policy no banco | Qualquer funcionário aprova devolução |
| #4 | Cancelar coleta RTE com confirmação (ficha 05-03 diz RESOLVIDO) | RTE:785; `05-03-rodonaves.md:5`; rel.:52 | ERRADO | `src/components/rodonaves/RTEPickupActions.tsx:25-29` sem diálogo; botão `:76`. Montado em `src/components/coletas/PickupDetailsDialog.tsx:685`. **Extra:** `onActionComplete` roda antes do resultado (`:28`, e `:34` no reagendar) | Clique errado cancela coleta real |
| #5 | "Cotar via API"/e-mail enviam de verdade | `03-19-cotacao-api-simulada.md:15`; rel.:53 | ERRADO | `src/pages/CotacaoMultiCanal.tsx:365-370` grava "Email Automático Enviado" sem enviar. `:415-441` calcula `taxa_fixa+preco_por_kg` localmente e grava pendente, sem API | Transportadora não recebe; tela diz que recebeu |
| #6 | Lalamove cotada com coordenada real (doc RESOLVIDO) | `05-02-lalamove.md:5`; RTE:1097; rel.:54 | ERRADO | `CotacaoMultiCanal.tsx:293-298` (lat/lng 0); `.catch` vazio `:310-312` | Cotação Lalamove falha calada |
| #7 | Cotação Rodonaves no formato v3 | RTE:133; rel.:55 | ERRADO | `supabase/functions/rodonaves-api/index.ts:856-865` (`CepOrigem/Peso/…` para `/api/v1/simula-cotacao`). Chamada em `CotacaoMultiCanal.tsx:234-254`, com `.catch` vazio. A resposta 400 da RTE não foi medida aqui | Sem preço RTE na multicanal |
| #8 | Cobertura RTE confiável | RTE:157; rel.:56 | ERRADO | `rodonaves-api/index.ts:398-403` (só `ZipCode/CityId`); `:406-431`: qualquer erro vira `covered:null`. O "sempre" depende da resposta real da RTE (NÃO VERIFICADO na API) | Não se sabe se a RTE atende o CEP |
| #9 | NF recusada vira ocorrência | RTE:629; rel.:57 | ERRADO | `rodonaves-api/index.ts:177-185`: código 3 cai em `em_transito` (`:180`), e o padrão `:184` também é `em_transito` | Recusa passa despercebida |
| #10 | Melhor Envio com medidas reais | RTE:1211; rel.:58 | ERRADO | `CotacaoMultiCanal.tsx:261` (20×20×20 fixo) | Preço errado |
| #11 | Widget de IA sem números inventados (doc RESOLVIDO) | `03-23-uselogisticsintelligence.md:7`; rel.:59 | ERRADO | `src/hooks/logistics/useLogisticsIntelligence.tsx:47` ("Box 12"), `:58` ("12% Curitiba"), `:68` ("45% Nordeste"). Montado em `src/pages/Index.tsx:273` | Decisão com número falso |
| #12 | Painel sem dado não inventa | auditoria 11-28 #15; rel.:60 | ERRADO | `src/hooks/analytics/useDashboardMetrics.tsx:105` (`|| 92`, que também troca um 0% real por 92%) e `:106` (`|| 36`). Ver A-02 (`:109-112`) | KPI principal falso |
| #13 | Melhor custo-benefício considera preço | 11-28 #61; rel.:61 | ERRADO | `smart-carrier-selection/index.ts:176-181,197,219` (`valor_total`); colunas reais em `src/integrations/supabase/types.ts` (`tabelas_frete`: `preco_por_kg`, `taxa_fixa`…). `useFreightQuotation.tsx` calcula certo no front (`:154-158`), então o erro é só da edge | Recomenda transportadora sem preço |
| #14 | Conciliação não aprova duplicado | 11-28 #17/38; rel.:62 | ERRADO | `src/hooks/logistics/useConciliacao.tsx:255-263` (casa por valor; sem transportadora; sem marcar entrega usada). Consulta `:105-130` sem filtro de transportadora. `:283-286` sem checar erro | Pagamento em duplicidade |
| #15 | Operador comum muda status de Kanban/Despachos/Coletas | RN-PAPEIS-01; rel.:63 | ERRADO (banco) | O front está certo: `src/lib/conflitoVersao.ts:15-17` lança "conflito de versão" quando `count===0`. A causa é a policy UPDATE só para admin (policies.md:72,90,105, NÃO VERIFICADO ao vivo). A mensagem mente: o problema é permissão, não versão | Operação para; mensagem enganosa |
| #16 | Aviso ao sair de formulário pelo menu | UX:275; rel.:64 | ERRADO | `src/hooks/common/useConfirmExit.ts:21-26` (bloco vazio). **Causa adicional:** o app usa `<BrowserRouter>` (`src/App.tsx:224`) e `useBlocker` exige roteador de dados. O plano UX:275 já sabe disso; o rel. não diz | Perda de dados digitados |
| #17 | "Selecionar" leva ao despacho | UX:291; rel.:65 | ERRADO | `src/pages/CotacaoFrete.tsx:195,246` chamam `selectAndAdvance`. `src/hooks/logistics/useQuotationFlow.tsx:236-239` só faz `setStep("despachar")`, e `CotacaoFrete.tsx` não lê `step` nem `selectedResult` (grep vazio) | Fluxo termina em beco |
| #18 | Menu/cabeçalho não remontam | UX:191; rel.:66 | ERRADO | `src/App.tsx:139` `key={location.pathname}` | Lentidão; causa #51 |
| #19 | Mapa de rotas sem telemetria fictícia | GMAPS:667; rel.:67 | ERRADO | `src/pages/MapaRotas.tsx:290,292` (anomalia a cada 5º ponto). **Correção:** o BIOSYNC (`:165-189`) lê a tabela real `bio_sync_telemetry`, que tem produtor (`supabase/functions/ingest-biosync/index.ts:109`). Se há dado é questão de banco | Alarme falso |
| #20 | CEP automático funciona | GMAPS:405; rel.:68 | ERRADO | `connect-src` de `index.html:6` não tem `viacep.com.br`. Chamadas em `src/components/melhorenvio/MECepAutoFill.tsx:27` (usado em 4 painéis ME) e em `RTECepAutoFill.tsx:32,48` (sem consumidor). Bloqueio no navegador NÃO VERIFICADO | Endereço digitado à mão |

### 1b. Banco, monitoramento e cálculos

| ID | Item planejado | Fonte | Status | Evidência | Efeito |
|---|---|---|---|---|---|
| #21 | Workflow grava versão certa | 11-28 #10/35; rel.:74 | ERRADO | `.github/workflows/aplicar-migration.yml:55` (`basename` com .sql) e `:64` (INSERT). Ver A-07 | Histórico do banco volta a quebrar |
| #22 | Alerta de lentidão sem spam; log tático grava | 11-28 #13/53; rel.:75 | ERRADO | `supabase/functions/db-regression-monitor/index.ts:91-112`: notifica todo admin a cada execução, sem deduplicar. **Causa raiz do log não citada:** `:83-89` insere `module`/`level` em `nexus_tactical_logs`, mas a tabela tem `type`/`message` (`src/integrations/supabase/types.ts`, bloco `nexus_tactical_logs`). O erro não é conferido | Spam de notificação; log nunca grava |
| #23 | OTIF correto | 11-28 #58; rel.:76 | NÃO VERIFICADO | Só no banco (`get_dashboard_metrics`). A última definição no repo é `supabase/migrations/20260712110919_…sql:31` (`ELSE 100`), que bate com o rel. | KPI de prazo errado |
| #24 | Trocar papel pela tela | 11-28 #36; rel.:77 | ERRADO | `src/pages/GerenciamentoUsuarios.tsx:127-129` (`onConflict:"user_id"`) contra `UNIQUE (user_id, role)` em `supabase/migrations/20251215125853_8293a0b4-…sql:24`. Confirmar a constraint no banco | Admin não promove/rebaixa |
| #25 | Taxa de rollback real | `docs/pendencias/_ordem.md:122-124`; rel.:78 | NÃO VERIFICADO | Só banco (`get_transaction_health`) | Alarme falso |
| #26 | Crons de rollback e métricas versionados | `09-08-crons-duplicados.md:49`; `10-04-alerta-rollback.md:6`; rel.:79 | ERRADO | `supabase/migrations/20261202140000_alerta_rollback_e_wal.sql:127` e `20261202150000_produtor_performance_metrics.sql:111`: `cron.schedule` comentado. Nenhuma outra migration agenda `db-rollback-wal-alert-hourly`/`performance-metrics-weekly` (grep) | Banco recriado perde os jobs |
| #27 | Heartbeat honesto | `07-13-heartbeat.md:6`; rel.:80 | ERRADO | `supabase/functions/nexus-auto-healing/index.ts:76-82` grava `status:"operational"` fixo | Mascara queda |
| #28 | Uma retenção para rate_limit_logs | OPS-CRON-RATE-LIMIT; rel.:81 | NÃO VERIFICADO | Só banco (cron jobs 46 e 106) | Retenção real 7 dias |
| #29 | Circuit breaker correto | ADR-0005; rel.:82 | ERRADO | `supabase/functions/_shared/circuitBreaker.ts:56-59`: sucesso em CLOSED não zera `failures`, então falhas espaçadas somam. `:23-28` guarda o estado em memória por instância. O `INCIDENT_PLAYBOOK.md:19` promete "3 falhas seguidas" | Desliga integração à toa |
| #30 | Distância real no Analytics | RTE:1081; rel.:83 | ERRADO | `src/hooks/logistics/useLalamoveOrders.tsx:72-73` grava lat/lng 0. `src/hooks/logistics/useTrackingAnalytics.tsx:57-83` não filtra 0,0 | Milhares de km falsos |
| #31 | Ocorrência de coleta RTE funciona | RTE:793; rel.:84 | ERRADO | Edge `rodonaves-api/index.ts:1187-1199` espera `pickupId/writeoffId/…`; a tela `src/components/rodonaves/RTEAdvancedPickup.tsx:33,79-85` envia `{protocol, action, newDate}` (montada em `src/pages/GestaoRodonaves.tsx:10`) | Ação sempre falha |

### 1c. Telas que dizem que fizeram e não fizeram

| ID | Item planejado | Fonte | Status | Evidência | Efeito |
|---|---|---|---|---|---|
| #32 | Lixeira/restaurar | `01-03-componentes-ausentes.md:6`; `docs/SOFT_DELETE_POLICY.md:66`; rel.:90 | ERRADO | Mensagens em `src/pages/Clientes.tsx:289,305`, `Fornecedores.tsx:274,291`, `Coletas.tsx:190,1010`; sem rota de lixeira em `App.tsx`. **Nuance:** existe "Restaurar" em `src/components/audit/AuditTrailViewer.tsx:294-345`, mas só para log `DELETE`, e a exclusão lógica gera `UPDATE`. Logo não restaura o que foi para a "lixeira". `bulkRestore` existe e não tem tela (A-21) | Usuário acha que pode desfazer |
| #33 | Frete interno não finge sucesso | RN-PAPEIS-02; rel.:91 | ERRADO | `src/pages/FretesInternos.tsx:243-276,278-290`: update sem `count`, então 0 linha (RLS) aparece como "Status atualizado!"/"Frete excluído!". `deleteMut` nem tem `onError`. Policy no banco | Ação some sem aviso |
| #34 | Marcar alerta de custo como lido | RN-RLS-01; rel.:92 | ERRADO (banco) | `src/hooks/logistics/useCostAlerts.tsx:293-320` sem `count`. Policy `notificacoes_custo` no banco | Alerta volta como não lido |
| #35 | Conciliação automática salva | RN-CONC-01; rel.:93 | ERRADO | `src/pages/ConciliacaoAutomatica.tsx` só lê (`:68,94`) e mostra "Conciliação concluída" (`:184-186`). Não há insert/update no arquivo (grep) | Resultado perdido |
| #36 | +XP do frete interno chega | RN-GAMI-02; rel.:94 | NÃO VERIFICADO | Só banco (`notify_frete_interno_concluido`) | Promessa de XP falsa |
| #37 | SLA não acusa entrega finalizada | RN-SLA-01; rel.:95 | ERRADO (só entregas) | `src/hooks/logistics/useSLANotifications.tsx:213` exclui `entregue`/`cancelada`, mas o enum tem `finalizado`, não `cancelada` (`src/lib/statusTransitions.ts:23-25`). **Correção ao rel.:** coletas (`:247`) excluem `finalizada` e estão certas | Alerta falso em entrega encerrada |
| #38 | WhatsApp acha transportadora | RN-WPP-01; rel.:96 | ERRADO | `supabase/functions/nexus-webhook-receiver/index.ts:288-293` usa `contato_whatsapp`, que não existe (`types.ts` tem `whatsapp_operacional`) | Mensagem de transportadora ignorada |
| #39 | Ranking semanal/mensal | `02-08-ranking.md:6`; rel.:97 | ERRADO | `src/pages/Ranking.tsx:69-71` não passa período. `:136-141` só filtra por última atividade e ordena por XP total | Ranking do período falso |
| #40 | Biometria autoriza otimização | `01-16-roteirizacao-mapbox.md:6`; rel.:98 | ERRADO | `src/components/dashboard/IntelligentLogisticsWidget.tsx:274,279-289,296-300`: só faz `setIsBiometricAuthorized(true)` | Teatro de segurança |
| #41 | Card "Frequência de Deploy" | `03-01-dora-metrics-literal.md:8`; rel.:99 | ERRADO | `src/components/admin/DORAMetrics.tsx:122-127,190-196` | Métrica com rótulo falso |
| #42 | "Forçar retentativa" reenvia | `03-20-dashboard-cotacoes-simula.md:14`; rel.:100 | ERRADO | `src/pages/DashboardCotacoes.tsx:635-657` só soma `retry_count`; nenhuma edge lê `retry_count` (grep em `supabase/functions`) | Nada é reenviado |
| #43 | "Último sync" real | `03-22…md:7`, `03-13…md:7`; rel.:101 | ERRADO | `src/pages/MapaRotas.tsx:76` (`useState(new Date())`), `:367`, `:452` | Hora falsa |
| #44 | "Motor de IA" com métrica própria | `03-03-systempulse-fixo.md:8`; rel.:102 | ERRADO | `src/components/layout/SystemPulse.tsx:56-59`. Ver A-14: a mesma latência aparece nas 4 linhas (`:41,47,53,59`) | Indicador enganoso |
| #45 | Confiança do geocode | GMAPS-D5; rel.:103 | ERRADO | `supabase/functions/geocode-address/index.ts:62` (`importance`) e `:115` (0.4 fixo) | Confiança sem sentido |
| #46 | Sem pino falso | GMAPS:421; rel.:104 | ERRADO | `src/hooks/logistics/useDeliveryRoutes.tsx:195-204` desloca em volta da capital do estado. A marca `geocoded:false` não é lida por nenhuma tela (grep) | Pino em lugar errado |
| #47 | Botão de trânsito | GMAPS:463; rel.:105 | ERRADO | `src/components/map/MapboxMap.tsx:245-262` procura camadas "traffic". Os estilos CARTO/ArcGIS de `src/lib/mapStyles.ts:14,18,27` não têm essa camada | Botão sem efeito |
| #48 | Navegação fora de `security_events` | UX:197; rel.:106 | ERRADO | `src/hooks/common/useNavigationHistory.tsx:113-120` | Tabela de segurança poluída |
| #49 | Alt+← volta uma tela | UX:213; rel.:107 | ERRADO | `src/components/layout/Header.tsx:44-52` e `src/hooks/common/useKeyboardShortcuts.ts:207-215` | Volta 2 telas |
| #50 | Botão "voltar ao topo" | UX:246; rel.:108 | ERRADO | `src/components/common/ScrollToTop.tsx:11,18` olha `window.scrollY`; quem rola é `#main-content` (`src/components/layout/MainLayout.tsx:84`) | Botão nunca aparece |
| #51 | Voltar mantém a rolagem | UX:247; rel.:109 | ERRADO | `src/components/common/ScrollRestoration.tsx:8,16` + remontagem em `App.tsx:139`: o `prevPathRef` nasce igual à rota nova e nunca salva | Lista volta ao topo |
| #52 | Notificação/ADR com confirmação | UX:272-273; rel.:110 | ERRADO | `src/pages/Notificacoes.tsx:117,143,316` e `src/pages/AdminADR.tsx:103,290`: `.delete()` físico em 1 clique | Perda definitiva |
| #53 | Onboarding correto para novo usuário | UX:307; rel.:111 | ERRADO | `src/hooks/ui/useOnboarding.tsx:231`: `progress?.completed_at !== null` dá `true` com `progress` indefinido | Novo usuário não vê onboarding |
| #54 | Um sistema de aviso | UX:319; rel.:112 | ERRADO | `src/App.tsx:222-223` (Toaster + Sonner) | Avisos duplicados/inconsistentes |
| #55 | ID de erro rastreável | UX:323; rel.:113 | ERRADO | `src/components/common/ErrorBoundary.tsx:152` (UUID aleatório a cada render). `:34` descarta o `eventId` do Sentry | Suporte não acha o erro |
| #56 | "Reduzir movimento" funciona | UX:330; rel.:114 | PARCIAL | **Correção ao rel. ("não faz nada"):** `src/features/preferences/hooks/useUserPreferences.ts:85-89` põe a classe `reduced-motion`, e `src/index.css:135-140` zera animações e transições CSS. Não afeta framer-motion (sem `MotionConfig`; `useReducedMotion`/`useMotionVariants` sem consumidor) e só vale dentro do `MainLayout` (`MainLayout.tsx:61`) | Animações JS continuam |
| #57 | Uma barra de progresso real | UX:332; rel.:115 | ERRADO | `src/App.tsx:225` (`NavigationProgressBar.tsx:21`, `setTimeout` 150 ms) + `MainLayout.tsx:67` (`GlobalLoadingBar.tsx:26,36`, timers) | Progresso falso e duplicado |
| #58 | PWA não recarrega sozinho | UX:337; rel.:116 | ERRADO | `vite.config.ts:71` (`autoUpdate`) + `src/components/pwa/UpdatePrompt.tsx:16-20` (`controllerchange` dá `reload`). Navegador NÃO VERIFICADO | Formulário perdido em deploy |
| #59 | Ctrl+K abre uma busca | UX:349; rel.:117 | ERRADO | `src/components/search/GlobalSearch.tsx:43` (em `Header.tsx:172`) e `src/components/common/SearchCommand.tsx:36` (em `MainLayout.tsx:123`) | Duas buscas |
| #60 | Atalho não age durante digitação | UX:350; rel.:118 | ERRADO | `useKeyboardShortcuts.ts:219` (Alt+N). `useKeyboardShortcut` `:105-131` não usa o filtro de campo editável que existe em `:88-93` | Troca de tela ao digitar |
| #61 | Busca abre o registro | UX:353; rel.:119 | ERRADO | `GlobalSearch.tsx:88` manda `?highlight=`; nenhum leitor (grep `get("highlight")` vazio) | Usuário procura de novo |
| #62 | Sessão não derruba formulário | UX:408; rel.:120 | ERRADO | `src/hooks/auth/useSessionTimeout.ts:44-50,75-77` (`signOut` ao expirar). Ver A-15 (aviso de hora em hora com `autoRefreshToken`, `src/integrations/supabase/client.ts:31`). Navegador NÃO VERIFICADO | Formulário perdido |

### 1d. Documentos que afirmam o falso

| ID | Item planejado | Fonte | Status | Evidência | Efeito |
|---|---|---|---|---|---|
| #63 | Relatório de segurança honesto | rel.:126 | ERRADO | `docs/SECURITY_AUDIT_REPORT.md:13-15` ("10/10… não apresenta falhas críticas") contra #1, #3 e O-07 | Falsa sensação de segurança |
| #64 | Manuais dos agentes corretos | rel.:127 | ERRADO | `docs/agentes/integracoes.md:69` (nexus "sem cron", a confirmar no banco) e `:74` ("deploy manual") contra `.github/workflows/deploy-functions.yml:8-13` (push em main). `docs/INCIDENT_PLAYBOOK.md:9` diz 11 rollbacks; `ls supabase/rollbacks` = 35. `AGENTS.md:121` diz 44 edges; o real é 46 (`ls -d supabase/functions/*/` = 47 com `_shared`). **Ref morto ao contrário (A-06):** `AGENTS.md:102-103` diz que `uwbpzfcysppwikfpnzok` está em `index.html` e `send-password-reset`, e não está mais (grep só acha `scripts/db-audit/database-identity.unit.mjs`) | Agente age com fato falso |
| #65 | `regras-dominio.md` correto | RN-DOC-01; rel.:128 | ERRADO | Linhas mudaram desde o rel. `docs/agentes/regras-dominio.md:29` cita `useSoftDelete` (sem consumidor). `:36-38` diz que só `entregas` usa versão, mas coletas usam (`src/components/coletas/PickupDialog.tsx:182`, `PickupConference.tsx:102`, `PickupDetailsDialog.tsx:145`) e transportadoras também (`src/pages/Transportadoras.tsx:291`). `:48` diz que as flags "existem no Vercel", mas foram apagadas em 2026-12-05 (`docs/agentes/deploy.md:71-72`). `:53` diz "não existe hook Real", mas existe `src/hooks/logistics/useLogisticaReversaReal.tsx`. `src/lib/statusTransitions.ts:30` diz "espelha o banco", mas `:10-13` admite que o banco é mais permissivo | Agente erra regra |
| #66 | Contexto gerado correto | RN-CTX-01; rel.:129 | ERRADO | `origin/contexto:docs/contexto/regras/11-GLOSSARIO-E-LACUNAS.md:318-320` diz "nenhum mapa de transições". Existem `src/lib/statusTransitions.ts:15-39` e os triggers `a_valida_transicao_coletas`/`a_valida_transicao_entregas` (`origin/contexto:…/supabase/triggers.md`). O defeito está no gerador | Agente ignora regra real |
| #67 | Seed válido | RN-SEED-01; rel.:130 | ERRADO | `supabase/seed.sql:53-88`: status `pendente/cancelado/devolvido` fora do enum. Colunas `prazo_estimado`, `data_postagem`, `codigo_rastreio` (entregas) e `rule_type` (business_rules) não existem em `types.ts` | Ambiente novo não sobe |
| #68 | Flags VITE_ENABLE_* desligam feature | RN-FLAGS-01; rel.:131 | ERRADO | `grep VITE_ENABLE src` = 0. Ainda em `.env.example:37-38` e `regras-dominio.md:48`. No Vercel foram apagadas (`deploy.md:72`) | Flag não desliga nada |
| #69 | Validação compartilhada tela↔servidor | `09-11-zod-compartilhado.md:21`; rel.:132 | ERRADO | `src/lib/schemas/common.ts` sem consumidor. `supabase/functions/_shared/schemas/common.ts` sem consumidor (grep). Zod v3 (`supabase/functions/import_map.json:6`) contra v4 (`package.json:130`). **Extra:** `src/lib/schemas/common.ts:22` usa status fora do enum | Validação diverge |
| #70 | Playbook sobre `error_events` | `10-03-error-events.md:6`; rel.:133 | ERRADO | `docs/INCIDENT_PLAYBOOK.md:21` diz `user_id` NOT NULL, mas `types.ts` (`error_events.user_id: string | null`) e a migration `20261203210000_lgpd_fks_e_leitura_pii.sql:20,43` (SET NULL) dizem o contrário. Nenhuma edge grava em `error_events` (grep) | Falha de integração invisível |
| #71 | `_regras-de-negocio.md` atual | rel.:134 | ERRADO | `docs/pendencias/_regras-de-negocio.md:14` ("fretes_internos sem deleted_at") contra `src/pages/FretesInternos.tsx:247`. `:43` ("MFA obrigatório") contra O-08 | Regra errada |
| #72 | ESTADO_ATUAL sobre Mapbox | GMAPS:166; rel.:135 | ERRADO | `ESTADO_ATUAL.md:341,374` (raiz do repo, não `docs/`). `get-mapbox-token` foi removida (`docs/agentes/integracoes.md:64`) e `VITE_MAPBOX_TOKEN` apagado do Vercel (`deploy.md:71`) | Doc diz que funciona |
| #73 | Rolagem virtual nas listas | MELH-4.1 (`docs/PLANO_MELHORIAS_2026.md:55`); rel.:136 | PARCIAL | **Correção ao rel. ("só numa tela"):** são 2, `AuditTrailViewer` (`useVirtualTable`) e `src/pages/Coletas.tsx:804` (`VirtualizedList`) | Listas grandes lentas |
| #74 | Auditoria em todas as tabelas | MELH-7.3 (`PLANO_MELHORIAS_2026.md:98`); rel.:137 | NÃO VERIFICADO | Contagem de triggers é do banco | Tabelas sem trilha |
| #75 | 10 índices BRIN | `docs/audit/historico/PERFEICAO_10_10.md:22`; rel.:138 | NÃO VERIFICADO | Só banco | Doc infla |
| #76 | Timeout service_role 60 s | `docs/audit/historico/PERFEICAO_10_10.md:48`; rel.:139 | ERRADO (doc) | O doc diz 60 s; o valor real (120 s pelo rel.) é do banco | Doc errado |
| #77 | Marcadores dos achados de QA | `docs/qa/03-ACHADOS.md`; rel.:140 | NÃO VERIFICADO (amostra com erro) | Hoje há 36 RESOLVIDO, 14 PARCIAL, 9 ABERTO, 3 FECHADO e 2 vazios (64, não 65). Amostra: B-06 está "RESOLVIDO" (`docs/qa/03-ACHADOS.md:1343` seção) e é falso (A-13); B-07 está "RESOLVIDO" (`:1386`), mas `supabase/functions/_shared/cors.ts:22,31` cai em `*` sem secret | Status de QA não confiável |
| #78 | Prontidão para produção | rel.:141 | ERRADO | `docs/prod-readiness.md:24-30` ("43 deployadas", "44 funções"), contra 46 hoje | Decisão com número velho |
| #79 | Webhooks de transportadora disparam | `06-02-webhooks-saida.md:6`; rel.:142 | PARCIAL | Cadastro existe em `src/components/transportadoras/FreightWebhooks.tsx:72-131` (aba em `src/pages/TransportadorasForm.tsx:17`). Nenhuma edge ou migration lê `freight_webhooks` para disparar ou validar `secret_key` (grep) | Cliente cadastra e nada acontece |
| #80 | Motor de regras dispara on_create/on_update | `06-01-motor-regras.md:6`; rel.:143 | ERRADO | `src/hooks/logistics/useBusinessRules.tsx:105-116` diz que "nunca disparam" e tira essas opções do seletor. Mas `supabase/migrations/20261203180000_motor_regras_servidor.sql:6-20,170` implementa os dois no servidor (aplicação ao vivo: banco) | Usuário não consegue criar regra que o servidor já suporta |

## Tabela — "Outros doc mente" (rel.:147-149)

| ID | Item planejado | Fonte | Status | Evidência | Efeito |
|---|---|---|---|---|---|
| O-01 | Push dispara (05-06 RESOLVIDO) | `05-06-push-notifications.md:5` | PARCIAL | Assinatura existe. `sendPushNotification` (`src/hooks/notifications/usePushNotifications.tsx:232`) não tem consumidor, e nenhuma migration chama `push-send` (grep) | Push nunca chega |
| O-02 | 4 botões sem ação (04-05/03-10 CONCLUÍDO) | `04-05…md:8`, `03-10…md:8` | NÃO VERIFICADO | O rel. não diz quais 4. A amostra de `03-10` está sem valor fixo (`docs/audit/2026-11-29_regressao_backlog_45.json`) | — |
| O-03 | Meta de SLA salva (03-28 RESOLVIDO) | `03-28…md:8` | ERRADO | Grava no banco (`src/hooks/sla/useSLAMetas.ts:85-98`), mas `src/pages/PainelSLA.tsx:241-245` mostra sucesso antes do resultado e o update não tem `count` | Sucesso mesmo se falhar |
| O-04 | Telefone do perfil salvo (04-03 RESOLVIDO) | `04-03…md:5` | ERRADO | `src/pages/Profile.tsx:225-229` edita; `:76-79` só grava `full_name` | Telefone some |
| O-05 | Login sem promessa falsa (03-27 CONCLUÍDO) | `03-27…md:8` | PARCIAL | `src/pages/auth/AuthHeroSection.tsx:52` ("correção automática", que não existe). `:61` (OCR) existe (`src/components/shipping/DeliveryReceiptUpload.tsx:112`) | Promessa parcialmente falsa |
| O-06 | "Economia Garantida" sem IA/Bitrix falsos (03-16) | `03-16…md:7` | DESCOMISSIONAR | `src/pages/CotacaoFrete.tsx:266-270` ("Nossa IA … histórico do Bitrix24 … até 50%"). Texto a remover com a saída do Bitrix | Texto falso |
| O-07 | Edge functions com autenticação (07-06 RESOLVIDO) | `07-06-functions-sem-auth.md:6` | ERRADO | Sem `requireUser/requireRole/segredo interno/HMAC de entrada`: `lalamove-api`, `rodonaves-api`, `nexus-auto-healing`, `accuracy-meta-monitor`, `ocr-receipt-processor`, `predict-delays`, `normalize-freight-response`, `geocode-address`, `get-weather-data` (`index.ts` de cada; grep). Com `verify_jwt` padrão, a chave anon basta. São públicas por desenho: `health`, `validate-login`, `log-login-attempt`, `check-password-breach` | Terceiro cria/cancela pedido pago |
| O-08 | 2FA no servidor (07-01 RESOLVIDO) | `07-01-mfa-2fa.md:6` | PARCIAL | `supabase/migrations/20261205000000_exigir_aal2_helper.sql:37` existe e foi aplicada (#622). Mas `docs/pendencias/10-11…md:58-61` diz "nenhuma policy o usa" | 2FA contornável pela API |
| O-09 | `sla_alerts` com produtor (09-03) | `09-03-performance-metrics.md:5` | INICIADO-ABANDONADO | Só leitores (`src/hooks/logistics/useSLAMetrics.tsx:18`, `useDashboardMetrics.tsx:155`); nenhum INSERT no repo. Trigger/cron no banco | Painel vazio |
| O-10 | Alerta de rollback (10-04 RESOLVIDO) | `10-04-alerta-rollback.md:6` | ERRADO | Cron comentado (#26). `20261203170000_alerta_db_colunas_reais.sql:114` chama `get_transaction_health()` (falha "forbidden" sob cron, pelo rel. §6; banco) | Alerta não roda em banco recriado |
| O-11 | LGPD doc atual (01-20) | `01-20-lgpd-logs.md:6` | ERRADO | `docs/LGPD_COMPLIANCE.md:40-44` nega o registro de leitura de PII, que existe (`20261203210000…sql:59-71` `fn_registrar_leitura_pii`, chamada em `AuditTrailViewer.tsx:100`) | Doc subestima controle |
| O-12 | SLO sem cron fantasma (01-21) | `01-21-monitor-uptime.md:6` | ERRADO (banco) | `docs/SLO.md:11` cita "cron 55" (existência no banco) | — |
| O-13 | Views v_active (01-18) | `01-18…md:6` | PARCIAL | Decisão de doc; `types.ts` sem `v_active_` (0). `docs/SOFT_DELETE_POLICY.md:66` ainda cita "tela de lixeira" inexistente | Doc promete tela |
| O-14 | C4 nível 3 (01-24) | `01-24…md:5` | NÃO VERIFICADO | Não reaberto nesta rodada | — |
| O-15 | ARCHITECTURE sem activity_logs (01-04) | `docs/ARCHITECTURE.md:159` | ERRADO | `activity_logs` não existe em `types.ts` (0) | Doc cita tabela morta |
| O-16 | Selos "10/10" (1120-S12/ESTADO-R7/INV-WCAG) | `docs/audit/historico/PERFEICAO_10_10.md`, `docs/INCIDENT_PLAYBOOK.md:3` | ERRADO | Contraditos pelos itens #1–#62 | Falsa maturidade |
| O-17 | IDs de SPA Bitrix (SWEEP-INTEGRACAO) | `docs/INTEGRACAO_CONFIG.md:160-161` | DESCOMISSIONAR | IDs 1502/1690 | Sai com o Bitrix |
| O-18 | Encarregado LGPD real (LGPD-DPO) | `docs/LGPD_COMPLIANCE.md:31-34` | ERRADO | "DPO: Claude (Virtual SRE)", e-mail `example.com` | Risco regulatório |
| O-19 | RPO coerente (DR) | `docs/DISASTER_RECOVERY.md:5`; `docs/SLO.md:27` | ERRADO | 24 h contra "< 2 horas" | Expectativa errada de recuperação |
| O-20 | ADR-0001 atual | `docs/adr/0001-stack-choice.md:14,20` | ERRADO | "Lovable Cloud" como backend | Doc velho |
| O-21 | Coletas "tempo real" (INV-COLETAS) | — | PARCIAL | `src/pages/Coletas.tsx:246` assina, mas `coletas` está fora da publicação (`src/hooks/data/useRealtime.tsx:72-84`), então funciona por polling | Atualiza com atraso |
| O-22 | Login por passkey (INV-PASSKEYS) | — | PARCIAL | Cadastro em `src/hooks/auth/useWebAuthn.tsx:159`; nenhuma tela de login usa (grep em `src/pages/Auth*`) | Passkey sem uso no login |
| O-23 | Validação de entrada nas edges (MELH-7.2) | `PLANO_MELHORIAS_2026.md` | ERRADO | `supabase/functions/_shared/schemas/common.ts` sem consumidor | Entrada não validada |
| O-24 | CORS restritivo (MELH-7.4/B-07) | `docs/qa/03-ACHADOS.md:1386` | ERRADO (depende de secret) | `supabase/functions/_shared/cors.ts:22,31` cai em `*` sem `ALLOWED_ORIGINS` (valor NÃO VERIFICADO) | Qualquer site chama |
| O-25 | Erro interno não vaza (B-06) | `docs/qa/03-ACHADOS.md:1343` | ERRADO | `supabase/functions/lalamove-tracking/index.ts:185` e `melhor-envio-api/index.ts:428` devolvem `message` cru | Vaza detalhe interno |
| O-26 | Cobertura 78% real (1128-22) | `vitest.config.ts:30-41` | ERRADO | `coverage` sem `all:true`/`include` (`vitest.config.ts:20-29`): só conta arquivo testado | Cobertura inflada |
| O-27 | Cliente Rodonaves (02-11) | `02-11…md:12` | BLOQUEADO (contrato RTE) | `rodonaves-api/index.ts:956-1070`: 9 ações de cliente/endereço respondem 403 "gestão interna da RTE" | Depende de liberação comercial da RTE |
| O-28 | Alerta Bitrix (RN-BITRIX-01) | — | DESCOMISSIONAR | Bitrix sai do ecossistema | — |
| O-29 | Trava de versão na conciliação (RN-CONC-02) | — | ERRADO | `useConciliacao.tsx:302-309` atualiza `conciliacoes` sem `version` | Última gravação vence |
| O-30 | QA-288/294/280 com [x] incompleto | — | NÃO VERIFICADO | Não reaberto nesta rodada | — |

(O-02, O-14 e O-30 são os 3 NÃO VERIFICADO.)

## Tabela — Seção 2 (iniciado e abandonado) e código morto

| ID | Item | Fonte | Status | Evidência | Efeito |
|---|---|---|---|---|---|
| S2-01 | Cópia do banco Lovable a cada 6 h; `audit_tmp` exposto | rel.:157 | NÃO VERIFICADO (banco) | Funções `audit_tmp.*` no snapshot `origin/contexto:docs/contexto/supabase/functions/audit_tmp/`; cron/vault/grants só no banco | Dado velho sobrescrevendo; schema exposto |
| S2-02 | Checagem do quality report na CI | rel.:158 | INICIADO-ABANDONADO | `scripts/check-quality-report-fresh.mjs` existe; `scripts/automation.config.json:145-150` "manual"; nenhum workflow chama (grep `.github`) | Relatório pode envelhecer |
| S2-03 | Multiempresa `organization_id` | rel.:159 | INICIADO-ABANDONADO | 11 menções em `types.ts`, 0 em `src` fora dele; policies no banco | Sem isolamento |
| S2-04 | Mapa de calor | rel.:160 | INICIADO-ABANDONADO | `src/components/dashboard/LogisticsMapWidget.tsx:81` (`useState(false)` sem setter), camada `:766-815` | Camada inalcançável |
| S2-05 | Confirmação central | rel.:161 | INICIADO-ABANDONADO | `src/components/common/ConfirmProvider.tsx` nunca montado (`<ConfirmProvider` grep = 0); `useConfirm` (`:186`) sem chamador | Cada tela sem padrão de confirmação |
| S2-06 | Anúncio de troca de tela | rel.:162 | INICIADO-ABANDONADO | `src/components/accessibility/LiveRegion.tsx:62,72` (`useLiveRegion`/`useRouteAnnouncer`) sem consumidor; o provider está montado (`LazyProviders.tsx`) | Leitor de tela sem aviso |
| S2-07 | Tabela responsiva | rel.:163 | INICIADO-ABANDONADO | `src/components/common/ResponsiveTable.tsx` só aparece em `index.ts` | Tabela ruim no celular |
| S2-08 | "no-swipe" | rel.:164 | INICIADO-ABANDONADO | `src/hooks/ui/useTouchGestures.ts:13` lê `[data-no-swipe]`/`.no-swipe`, e nenhum elemento tem (grep). Atenuante: só dispara se o toque começa a <40 px da borda (`:33`) | Arrastar mapa na borda volta a tela |
| M-01..M-06 | Hooks sem consumidor | rel.:174 | INICIADO-ABANDONADO | 0 consumidores (grep): `useWhatsAppNotification` (`src/hooks/notifications/`), `useEvolutionWhatsApp`, `useExternalDbBridge`, `useBitrixEntregaSync` (este é DESCOMISSIONAR), `useSoftDelete` (`src/hooks/data/useSoftDelete.ts`), `useImportData` (`src/hooks/common/useImportData.ts`) | Código morto |
| M-07 | `RTECepAutoFill` | rel.:175 | INICIADO-ABANDONADO | `src/components/rodonaves/RTECepAutoFill.tsx`, 0 consumidores | — |
| M-08 | `cancelOrder` Lalamove | rel.:175 | INICIADO-ABANDONADO | `src/hooks/logistics/useLalamoveOrders.tsx:106,126`, sem chamador | Pedido Lalamove só se cancela no portal |
| M-09 | `sendPushNotification` | rel.:175 | INICIADO-ABANDONADO | ver O-01 | — |
| M-10 | `src/lib/schemas` | rel.:175 | INICIADO-ABANDONADO | ver #69 | — |
| M-11 | `VITE_N8N_WEBHOOK_URL` | rel.:175 | INICIADO-ABANDONADO | Lido por ninguém; ainda em `.env.example:19`; apagado do Vercel (`deploy.md:71`) | — |
| M-12 | i18n carregado à toa | rel.:175 | INICIADO-ABANDONADO | `src/main.tsx:6` importa `./i18n`; `useTranslation` = 0 usos em `src` | Bundle maior |
| M-13 | `useBulkActions` (`bulkSoftDelete`/`bulkRestore`) | (não citado) | INICIADO-ABANDONADO | `src/hooks/common/useBulkActions.ts:90-143`, consumido só por `src/hooks/index.ts` | O "restaurar" existe e não tem tela |

## Achados extras (A-xx) que o relatório não pegou ou subestimou

| ID | Item | Status | Evidência | Efeito |
|---|---|---|---|---|
| A-01 | Fim do "Nexus Blast" conta registro como resposta | ERRADO | `src/pages/CotacaoMultiCanal.tsx:66-70` ("responderam"); `registrarCotacaoPendente` usa `mutate` sem await (`:336`), então falha conta como sucesso (`:393-394`) | Operador acha que tem cotação |
| A-02 | "Coletas atrasadas" inventadas | ERRADO | `src/hooks/analytics/useDashboardMetrics.tsx:109-112` (10% das pendentes) → `useLogisticsIntelligence.tsx:36` | Alerta falso no painel |
| A-03 | Conciliação ignora erro de gravação | ERRADO | `useConciliacao.tsx:283-286` (`upsert` sem checar `error`) | Diz "conciliado" sem salvar |
| A-04 | Log tático do monitor usa colunas inexistentes | ERRADO | `db-regression-monitor/index.ts:84-87` (`module`, `level`) contra `types.ts` (`nexus_tactical_logs`: `type`, `message`, …) | Causa raiz do #22 |
| A-05 | Playbook manda olhar `nexus_tactical_logs` para regressão | ERRADO | `docs/INCIDENT_PLAYBOOK.md:21` + A-04 | Operador procura log que não existe |
| A-06 | AGENTS.md diz que o ref morto ainda está no código | ERRADO | `AGENTS.md:102-103` contra o grep (só `scripts/db-audit/database-identity.unit.mjs`) | Regra do dono desatualizada |
| A-07 | Doc do #622 recomenda o workflow que corrompe o histórico | ERRADO | `docs/pendencias/10-11-schema-migrations-sincronia.md:52-54` + `aplicar-migration.yml:55,64` | A próxima migration refaz o estrago |
| A-08 | Impacto do XSS (#2) superestimado | ERRADO (no rel.) | CSP `index.html:6` sem `'unsafe-inline'` em `script-src` | Prioridade do #2 cai; ainda é injeção de HTML |
| A-09 | Aviso de saída exige trocar o roteador | ERRADO | `src/App.tsx:224` `<BrowserRouter>` (não é roteador de dados) | Custo maior do #16 |
| A-10 | Flags "existem no Vercel" | ERRADO | `regras-dominio.md:48` contra `deploy.md:71-72` | Doc contradiz doc |
| A-11 | ESTADO_ATUAL diz `VITE_MAPBOX_TOKEN` presente | ERRADO | `ESTADO_ATUAL.md:374` contra `deploy.md:71` | Doc falso |
| A-12 | Schema de entrega com status inexistentes | ERRADO | `src/lib/schemas/common.ts:22` | Validação rejeitaria dado real |
| A-13 | B-06 "RESOLVIDO" ainda vaza erro | ERRADO | `lalamove-tracking/index.ts:185`; `melhor-envio-api/index.ts:428` | Vazamento de detalhe interno |
| A-14 | SystemPulse repete a latência do banco nos 4 serviços | ERRADO | `src/components/layout/SystemPulse.tsx:41,47,53,59` | Indicador falso |
| A-15 | Aviso de sessão de hora em hora | ERRADO (NÃO VERIFICADO em navegador) | `useSessionTimeout.ts:7,60-72` (5 min antes do access token de 1 h) com `autoRefreshToken:true` (`client.ts:31`) | Ruído para o operador |
| A-16 | Meta de SLA: sucesso antes de gravar | ERRADO | `PainelSLA.tsx:241-245` | = O-03 |
| A-17 | Telefone do perfil | ERRADO | `Profile.tsx:43,76-79,225-229` | = O-04 |
| A-18 | Restore da auditoria não cobre exclusão lógica | PARCIAL | `AuditTrailViewer.tsx:299-304` (só `action === "DELETE"`) | Lixeira sem volta |
| A-19 | 9 edges sem autenticação no código | ERRADO | ver O-07 | Fraude/custo |
| A-20 | `onActionComplete` antes da resposta RTE | ERRADO | `RTEPickupActions.tsx:28,34` | Tela atualiza antes da RTE responder |
| A-21 | `bulkRestore` pronto e sem tela | INICIADO-ABANDONADO | `useBulkActions.ts:112-143` | Restaurar seria barato |
| A-22 | `freight_webhooks.secret_key` gravado e nunca conferido | INICIADO-ABANDONADO | `FreightWebhooks.tsx:84`; nenhuma edge lê a tabela | Segredo inútil |
| A-23 | `regras-dominio.md` sobre versão em coletas | ERRADO | ver #65 | Doc subestima o feito |
| A-24 | Migrations fora do histórico (rel. §2) | ERRADO (no rel.) | `docs/pendencias/10-11…md` "296 linhas = 296 arquivos" após #622 (banco) | Item do rel. já resolvido |
| A-25 | `exigir_aal2` aplicada e sem uso | PARCIAL | ver O-08 | — |
| A-26 | `ConfiguracoesFrete` admite que OCR não é automático | ERRADO | `src/pages/ConfiguracoesFrete.tsx:115` contra `AuthHeroSection.tsx:61` ("OCR integrado") | Promessa no login |
| A-27 | `RTECepAutoFill` também bloqueado pela CSP | INICIADO-ABANDONADO | `RTECepAutoFill.tsx:32,48` | — |
| A-28 | `CotacaoFrete` cita Bitrix | DESCOMISSIONAR | `CotacaoFrete.tsx:269-270` | = O-06 |
| A-29 | O `.catch` vazio esconde o resultado da Rodonaves | ERRADO | `CotacaoMultiCanal.tsx:252-254` | Falha da RTE invisível |
| A-30 | `useSLANotifications` usa status inexistente `cancelada` | ERRADO | `useSLANotifications.tsx:213,247` contra o enum (`statusTransitions.ts:15-39`) | Ver #37 |

## Divergências com o relatório de 2026-12-05

1. **Nada foi corrigido desde o relatório.** O único commit posterior (#622) é de documento. Todos os 80 continuam no código; mudaram só números de linha (ex.: #64 `AGENTS.md:102` agora é `:121` para "44 edges"; #65 as linhas de `regras-dominio.md` são `:29,36-38,48,53`; #62 `:44-50,75-77`).
2. **#2 superestimado:** a CSP de `index.html:6` barra execução de script inline, então o efeito é injeção de HTML, não "executa código". O rel. também esqueceu `shipment.numero` (`RastreamentoRealTime.tsx:172`).
3. **#19 parcialmente errado:** o BIOSYNC lê tabela real com produtor (`ingest-biosync`). Fictícia é só a anomalia a cada 5º ponto.
4. **#32 incompleto:** existe "Restaurar" (`AuditTrailViewer.tsx:294`) e `bulkRestore` (`useBulkActions.ts:112`). Nenhum dos dois cobre a exclusão lógica pela tela.
5. **#37 exagerado:** só entregas estão erradas (falta `finalizado`); coletas estão certas.
6. **#56 errado:** a preferência tem efeito em CSS (`index.css:135-140` + `useUserPreferences.ts:85-89`). É PARCIAL, não "não faz nada".
7. **#73 errado na contagem:** a virtualização está em 2 telas (`Coletas.tsx:804` também).
8. **#64 ao contrário no "ref morto":** o código já não tem o ref; o falso é o `AGENTS.md:102-103`.
9. **#22 sem a causa raiz:** o log não grava porque as colunas `module`/`level` não existem (A-04).
10. **#24 com causa provável no repo:** `UNIQUE (user_id, role)` (`20251215125853…sql:24`) contra `onConflict:"user_id"`.
11. **#15 mal atribuído ao front:** `conflitoVersao.ts` está certo; o erro é a policy, e a mensagem "conflito de versão" engana.
12. **#16 sem custo real:** exige sair do `BrowserRouter`.
13. **#80:** o servidor já implementa `on_create`/`on_update` (`20261203180000_motor_regras_servidor.sql`). A UI esconde as opções.
14. **Seção 2, "Migrations da main fora do histórico" e "#617 não aplicada":** pelo #622 (`docs/pendencias/10-11…md`) estão resolvidos (296 = 296; `exigir_aal2` aplicada). Confirmar no banco. Ficou o risco A-07.
15. **#77:** a contagem de marcadores hoje é 64, não 65.
16. **O-07 (10 edges sem autenticação):** confirmado com 9 sem conferência no código, além de `lalamove-api`, cujo HMAC é de saída e não autentica quem chama. O rel. citou só 4 no "Próximos passos 2".

## Checar no banco

Projeto `jvfhclubfpxrtrrazrgr`, só leitura.

| Item | Objeto | O que conferir |
|---|---|---|
| #1 | `public.add_user_xp(uuid,int,int)`; policies de `public.user_levels` | Corpo sem `auth.uid()`/`has_role`; `GRANT EXECUTE` para `authenticated`; INSERT/UPDATE de `user_levels` com `WITH CHECK` livre |
| #3 | policies de `public.logistica_reversa` | UPDATE com `USING auth.uid() IS NOT NULL` (sem papel) |
| #15, #33 | policies UPDATE de `entregas`, `coletas`, `despachos`/kanban, `fretes_internos` | UPDATE só para admin? |
| #23 | `public.get_dashboard_metrics()` | OTIF conta entregas com `deleted_at`? `ELSE 100` sem base? |
| #24 | constraints de `public.user_roles` | Existe UNIQUE só em `user_id`? (o repo só cria `(user_id, role)`) |
| #25 | `public.get_transaction_health()` | Fórmula da taxa de rollback (linhas 20 e 25 do snapshot); `has_role` que dá "forbidden" sob cron (O-10) |
| #26, O-10 | `cron.job` | Existem `db-rollback-wal-alert-hourly` e `performance-metrics-weekly`? Última execução ok? |
| #28 | `cron.job` 46 e 106 | Duas limpezas de `rate_limit_logs` (90 e 7 dias) |
| #34 | policies UPDATE de `public.notificacoes_custo` | Usuário comum consegue `lida=true`? |
| #36 | `public.notify_frete_interno_concluido()` | Promete XP e não chama `add_user_xp`? |
| #39 | `public.get_leaderboard(...)` | Assinatura aceita `period_filter`? Ignora? |
| #64 | `cron.job` | Algum job chama `nexus-auto-healing`? (doc diz "sem cron") |
| #74 | `information_schema.triggers` / `pg_trigger` | Tabelas com `audit_log_trigger` contra o total de tabelas |
| #75 | `pg_indexes` | Quantos índices BRIN |
| #76 | `pg_roles.rolconfig` de `service_role` | `statement_timeout` (60 s ou 120 s) |
| #80 | `public.fn_tr_regras_coletas` e triggers `tr_regras_*` | Avaliam `on_create`/`on_update`? Migration 20261203180000 aplicada? |
| #19 | `public.bio_sync_telemetry` | Tem linhas recentes? Alguém chama `ingest-biosync`? |
| #22, A-04 | colunas de `public.nexus_tactical_logs` | Existem `module`/`level`? (o repo diz que não) |
| #38 | colunas de `public.transportadoras` | `contato_whatsapp` existe? Formato de `non_api_config->>'phone'` |
| O-09 | `public.sla_alerts` | Algum trigger/cron insere? Quantas linhas? |
| O-08 | `pg_policies` | Alguma policy usa `exigir_aal2()`? (o doc diz 0) |
| O-12 | `cron.job` 55 | Existe e o que faz em `system_heartbeat` |
| S2-01 | `cron.job` 44/45; `vault.secrets`; schema `audit_tmp` | Cópia do Lovable ainda ativa? Chave da origem no vault? `audit_tmp` sem RLS e com EXECUTE para anon? |
| S2-03 | policies com `organization_id` | Permissivas somadas (sem isolamento) |
| A-24 | `supabase_migrations.schema_migrations` | 296 linhas, sem `.sql` na versão, `20261205000000` presente |
| #13 | colunas de `public.tabelas_frete` | Confirmar ausência de `valor_total` |
| #67 | enum `entrega_status`; colunas de `entregas`/`business_rules` | Confirma seed quebrado |
