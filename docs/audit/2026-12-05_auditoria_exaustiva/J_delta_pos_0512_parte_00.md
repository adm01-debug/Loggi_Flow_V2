# Delta da auditoria — fatia 00 (96 commits, de `031ae24` a `c783e74`)

Base da auditoria: `ac9d6bb` (2026-12-05). Código conferido em `origin/main` = `b71d7af`. Só leitura; banco não consultado.
"Situação em origin/main" é o estado de hoje. Quando o item foi fechado por um commit **fora desta fatia**, está escrito "(fechado depois, #NNN)".
Siglas: RESOLVIDO = o defeito auditado não existe mais no código; MELHOROU = parte resolvida, parte não; NÃO RESOLVEU = o commit mexe no assunto, mas o defeito auditado continua.

## 1. Tabela por commit

| Commit | O que muda (curto) | Itens da auditoria | Situação em origin/main | Evidência | Banco? |
|---|---|---|---|---|---|
| 031ae24 | Libera para a CLI a leitura do histórico de migrations; diagnóstico do Supabase Preview (ficha 10-12) | B 10-11; seção 5 "histórico vai quebrar" | MELHOROU nesta fatia; o workflow que gravava ".sql" foi corrigido depois (fora da fatia) → RESOLVIDO hoje | `supabase/migrations/20261205100000_grant_leitura_historico_migrations.sql`; `.github/workflows/aplicar-migration.yml:69` (`basename … .sql`) | checar |
| 7d43269 | Publica a própria auditoria de 2026-12-05 | — | — | `docs/audit/2026-12-05_*` | não |
| aba9176 | Ficha 10-13: 13 secrets das edges estão com valor de reserva (mesmo digest) | Seção 8 (secrets "NÃO VERIFICADO"); B 03-24, 03-25, 05-05, 05-09 | Informação nova: confirma que Rodonaves, Melhor Envio, Lalamove, OpenAI, OpenWeather e A-Ticket rodam sem credencial real | `docs/pendencias/10-13-secrets-placeholder.md:1-25` | não |
| 3664c57 | Sincroniza tipos e catálogo com o banco (automático) | — | — | `supabase/schema-manifest.json` | não |
| 47e0b6a | Bump `codeql-action/init` | — | — | `.github/workflows/codeql.yml` | não |
| 710be9e | Bump `codeql-action/analyze` | — | — | `.github/workflows/codeql.yml` | não |
| 012dfae | Fecha status das fichas 10-12 e 10-13 | — | — | `docs/pendencias/10-1{2,3}-*.md` | não |
| 054a88f | Normaliza o campo Status das fichas 10-12/10-13 | — | — | idem | não |
| 9531bd3 | Botão "Testar" dos cartões n8n e Supabase para de estourar "Unknown integration" | UI-Configuracoes-03; RTE-035 / 4.3 "Testar conexão Rodonaves sempre dá erro" | NÃO RESOLVEU: Supabase segue "connected" fixo; teste Rodonaves segue com `cnpjRemetente:"test"` | `src/pages/Configuracoes.tsx:99-102`; `src/hooks/security/useIntegrationValidation.tsx:104-105` | não |
| 7b999bc | Liga 4 botões mortos (Argumentos, Aceitar Oferta, PDF Detalhado, Suporte) | B 04-05, 03-10 (ANA-11), 03-18 (DSH-11 parte PDF), 03-21 (botão) | 03-18 RESOLVIDO (PDF real). 04-05 e 03-10 MELHOROU: "Aceitar Oferta" só mostra aviso, nada é gravado; "Suporte" copia um protocolo inventado que não é registrado | `src/pages/InteligenciaFrete.tsx:116,763`; `src/pages/CotacaoMultiCanal.tsx:1646-1650`; `src/pages/RastreamentoRealTime.tsx:745-757` | não |
| 7e286dd | Bitrix `sync_deals` passa a criar coletas | Seção 6; B 05-12, 05-01; D F04 | NÃO RESOLVEU — **contra a decisão de descomissionar**: o código do Bitrix cresceu | `supabase/functions/bitrix24-integration/index.ts`; rota em `src/lib/routes.ts:84` | não |
| 6fc78d1 | Remove i18n sem uso e o cartão do n8n (chunk principal −28%) | B 01-08; B 01-06 / UI-Configuracoes-04; OLD-1128-11 (JS pesado) | 01-08 RESOLVIDO; 01-06 RESOLVIDO (cartão removido — a ficha pedia decisão do dono); OLD-1128-11 MELHOROU | `package.json` e `src/main.tsx` sem i18n; `src/pages/Configuracoes.tsx` sem n8n | não |
| bffb760 | Override do `minimatch`; numeração de coleta/entrega deixa de ser gerada no navegador; checagem de domínio do PWA por igualdade | — (numeração não estava na auditoria) | Novidade | `src/main.tsx`; `src/components/coletas/PickupDialog.tsx` | não |
| f24a1eb | Fecha 12 alertas CodeQL: 4 edges deixam de devolver texto de erro cru; sanitização de URL/regex em scripts | EDGE-accuracy-meta-monitor-01 (parte erro), EDGE-predict-delays-scheduled-01, EDGE-sync-risk-zones-01, EDGE-notify-client-status-02; seção 7 "8 edges vazando erro" | accuracy (erro), predict-delays-scheduled e sync-risk-zones RESOLVIDO; notify-client-status MELHOROU (o 502 de envio ainda devolve `detail`) | `accuracy-meta-monitor/index.ts:324-327`; `predict-delays-scheduled/index.ts:189-195`; `sync-risk-zones/index.ts:169-174`; `notify-client-status/index.ts:253` | não |
| 01a07fb | Fecha os 2 alertas CodeQL restantes (`_shared/httpError`, script de limites) | Seção 7 (vazamento de erro) | MELHOROU | `supabase/functions/_shared/httpError.ts` | não |
| 4a06edd | `unit-to-city` (malha RTE) não devolve mais texto do erro | EDGE-rodonaves-api-02 | MELHOROU: cobertura devolve código fixo; `health-all` ainda devolve `error.message` | `rodonaves-api/index.ts:949` (`COVERAGE_INDISPONIVEL`); `:1207` | não |
| 33eca1f | `numero_coleta`/`numero_entrega` ganham DEFAULT da sequência oficial | — | Novidade | `supabase/migrations/20261206…_default_sequencia_numero_coleta_entrega.sql` | checar |
| 142129a | Criação de coleta voltava a não submeter; tipos voltam a exigir número | — | Novidade (correção de regressão do bffb760) | `src/components/coletas/PickupDialog.tsx` | não |
| 0f9468f | Ficha 05-12 registra o desbloqueio da numeração | B 05-12 (Bitrix) | Doc | `docs/pendencias/05-12-*.md` | não |
| 0d895bf | Inserts mandam `null` explícito para o banco numerar (inclui importação em massa) | — | Novidade | `src/pages/ImportacaoMassa.tsx` | não |
| b0a7770 | Sincronização automática com o banco | — | — | `supabase/schema-manifest.json` | não |
| 062f2f3 | Trilha volta a nomear "Leitura de Dados Pessoais" e `lgpd_erase` | (vizinho de B 01-20 / SEG-08) | Novidade (regressão de rótulo) | `src/hooks/security/useAuditLogs.tsx` | não |
| 6858898 | Health da Rodonaves para de sondar o gateway DNE, que não existe | G "monitor de integrações: 1 de 8 sempre offline" / OBS-17; RTE-007 | RESOLVIDO no código (a sonda sempre-offline saiu) | `rodonaves-api/index.ts:1135` | checar (próxima rodada do monitor deve dar 7/7) |
| 2e0af81 | Tela `/lixeira` (admin) para ver e restaurar excluídos de 6 tabelas | A #32; B 01-03; A-21; catálogo "Restaurar entrega/coleta excluída" | RESOLVIDO (só para admin) | `src/pages/Lixeira.tsx:136-143`; `src/hooks/data/useDeletedRecords.ts:14-20`; `src/lib/routes.ts:109` | não |
| ed75840 | Personalizar widgets do painel volta a ter efeito | — | Novidade (defeito não auditado) | `src/pages/Index.tsx`; `src/components/dashboard/widgetOrder.ts` | não |
| e530593 | Editar e pausar agendamento de relatório | Catálogo "Agendar relatório" (PARCIAL); DSH-15 | MELHOROU (editar/pausar). O filtro de excluídos no envio veio depois (fora da fatia) | `src/components/reports/ScheduledReportsManager.tsx:161,330`; `scheduled-reports/index.ts:440` | não |
| 46fbf5c | Testes para a cobertura voltar ao piso | — | — | testes | não |
| b40cc0c | Botão "Avisar cliente por WhatsApp" na tela de envios | NOT-09; UI-Morto-01 (hook `useWhatsAppNotification` sem uso); S11 | NOT-09 MELHOROU (envio com modelo pronto); hook agora usado; S11 NÃO RESOLVEU (`send_custom` com texto livre continua) | `src/components/envios/AvisarClienteWhatsApp.tsx:45-69`; `whatsapp-notification/index.ts:652-667` | não |
| 0385978 | Eventos do webhook de cliente passam a casar com o disparador | Catálogo "Webhook de status para o sistema do cliente" (PARCIAL); D F45 (dava IMPLEMENTADO) | MELHOROU — a auditoria não viu que nenhum dos 7 eventos da tela disparava | `src/components/integrations/webhookEvents.ts:1-10` | não |
| ae764e5 | Painel para ver e dar baixa nas notificações de custo + policy de UPDATE (admin) | A #34; DSH-10 | RESOLVIDO para admin (baixa grava e confere efeito) | `supabase/migrations/20261206064000_notificacoes_custo_update_admin.sql`; `src/hooks/logistics/useCostAlerts.tsx:300-302` | checar |
| ee9a097 | Conferência grava e mostra quem recebeu a coleta | Catálogo "Coletas · Conferir volumes" (PARCIAL) | MELHOROU (operador ainda bloqueado pelo RLS, PAP-04) | `src/components/coletas/PickupConference.tsx:119` | não |
| 92d0881 | Botão para recalcular coordenadas da entrega no mapa | MAP-02 / A #46 / UI-MapaRotas-04 | MELHOROU: tela marca "aproximado" e permite recalcular; o pino ainda é desenhado no centro do estado | `src/pages/MapaRotas.tsx:218-223,443-472`; `src/hooks/logistics/useDeliveryRoutes.tsx:194-203` | não |
| 1327576 | Remover foto do formulário de ocorrência apaga o arquivo do bucket | (vizinho de S9 / SEG-11) | Novidade; S9 NÃO RESOLVEU (é policy do bucket) | `src/components/common/ImageUploader.tsx`; `src/lib/storagePath.ts` | checar S9 |
| c8ffc66 | Lalamove respeita a flag `lalamove_enabled` | RTE-034 (flag por transportadora); A #6 / RTE-119 (0,0) | RTE-034 MELHOROU (só na tela). #6 NÃO RESOLVEU neste commit (manteve 0,0); fechado depois fora da fatia | `src/hooks/logistics/useLalamoveOrders.tsx:29-38`; `src/pages/CotacaoMultiCanal.tsx:420-446` (hoje) | checar flag |
| 5c277a8 | Tela do Bitrix respeita `bitrix_sync_enabled` | Seção 6; UI-IntegracaoBitrix-01 | NÃO RESOLVEU (contra a decisão: hardening do Bitrix) | `src/pages/IntegracaoBitrix.tsx` | não |
| d475c17 | WhatsApp manual respeita `whatsapp_notifications_enabled` | NOT-09 | MELHOROU | `src/components/envios/AvisarClienteWhatsApp.tsx:45,65` | checar flag |
| 71c3fbb | Comprovante de entrega sobe na pasta que o bucket libera (`entregas/`) | Catálogo "Entregas · Anexar NF e comprovante" (dava IMPLEMENTADO) | RESOLVIDO — a auditoria errou: todo upload falhava por RLS | `src/components/shipping/DeliveryReceiptUpload.tsx:90-94`; `ocr-receipt-processor/parse.ts` | checar |
| b329462 | `Button asChild` parava de derrubar a tela (comprovante e `/rastrear`) | — | Novidade (crash na página pública do cliente) | `src/components/ui/button.tsx` | não |
| d674077 | Conferência grava e mostra a NF do fornecedor | Catálogo "Conferir volumes" | MELHOROU | `src/components/coletas/PickupConference.tsx:120` | não |
| 9597249 | Data de homologação passa a ser gravada quando a homologação é ligada | Catálogo "Marcar homologada com verdade" / BRP-144; 4.3 "Total Express e Correios homologadas" | NÃO RESOLVEU (o dado errado está no banco; agora há data real daqui em diante) | `src/pages/Transportadoras.tsx:318` | checar |
| 79ce8f3 | Anexar arquivo da NF do fornecedor na conferência | Catálogo "Conferir volumes" | MELHOROU | `src/components/coletas/PickupConference.tsx:51`; `NfAnexoUpload.tsx` | não |
| f3daedb | Upload de comprovante respeita `ocr_comprovante_enabled` | ANA-12 / B 03-11 (OCR) | NÃO RESOLVEU (OCR continua inexistente) | `src/components/shipping/DeliveryReceiptUpload.tsx` | checar flag |
| eb8b4e2 | Melhor Envio respeita `melhor_envio_enabled` na cotação | RTE-034 | MELHOROU (só na tela) | `src/hooks/logistics/useMelhorEnvio.tsx:30-37` | checar flag |
| 9344fe5 | Rodonaves respeita `rodonaves_enabled` | RTE-034 | MELHOROU (só na tela; a edge não lê a flag) | `src/hooks/logistics/useRodonavesTracking.tsx:173-180` | checar flag |
| 150423d | Premiações respeitam `gamification_enabled` | GAM-02 / S4 / A #1 | NÃO RESOLVEU: a tela ainda manda `p_user_id` livre | `src/hooks/gamification/useGamification.ts:84-92,210-211` | checar `add_user_xp` |
| e3130b5 | Sequência de dias congela com a gamificação desligada | GAM-08 | Novidade | `src/services/api/authService.ts` | não |
| 1dc7b3d | Painel de previsão respeita `ai_predictions_enabled` | ANA-02 | MELHOROU (dá para parar o gasto de IA) | `src/hooks/logistics/useDelayPrediction.tsx` | checar flag |
| a1bd58c | Cron de previsão também respeita a flag | ANA-01 / 4.3 "previsão nunca rodou (401)" | MELHOROU no custo; o 401 do job 99 não é tratado aqui | `supabase/functions/predict-delays/index.ts:62-71` | checar job 99 |
| fb8c356 | Não chama a IA quando nada está em trânsito | ANA-01; EDGE-predict-delays-02 (custo) | MELHOROU | `supabase/functions/predict-delays/index.ts` (`skipped: "sem_itens_em_aberto"`) | não |
| e442789 | Assinaturas em tempo real respeitam `realtime_tracking_enabled` | — | Novidade (flag) | `src/hooks/logistics/useUnifiedTracking.tsx` | checar flag |
| 0cd4053 | Produtor de zonas de risco respeita `weather_risk_enabled` | ANA-13 | NÃO RESOLVEU (bloqueio é a chave OpenWeather; ver 10-13) | `supabase/functions/sync-risk-zones/index.ts:53` | checar |
| c46a368 | Conciliação respeita `financial_reconciliation_enabled` | A #14 / UI-ConciliacaoFinanceira-01 | NÃO RESOLVEU: ainda casa por número **ou** valor, sem transportadora | `src/hooks/logistics/useConciliacao.tsx:66-75,309-317` | não |
| 0811810 | Assistente de IA respeita `ai-assistant-v2` (tela e servidor) | ANA-04 | Novidade (flag) | `supabase/functions/ai-logistics-assistant/index.ts:102-114` | checar flag |
| 98b248c | Rastreio Lalamove respeita `realtime-tracking-lalamove` (tela e servidor) | RTE-034; MAP-14; A-13 / EDGE-lalamove-tracking-01 | RTE-034 MELHOROU (aqui também no servidor). A-13 NÃO RESOLVEU: a edge ainda devolve a mensagem do parceiro | `lalamove-tracking/index.ts:138-148,172,219-226` | não |
| 7d26bc3 | Nota, prazo médio e "API própria" editáveis no cadastro | BRP-144; 4.3 "API homologada nas 5" | MELHOROU: agora dá para corrigir pela tela; os valores no banco não mudaram sozinhos | `src/pages/TransportadorasForm.tsx:117-132` | checar |
| cb8dc25 | Tela do Bitrix envia ao CRM a fila de alertas críticos | Seção 6 | NÃO RESOLVEU (contra a decisão) | `src/pages/IntegracaoBitrix.tsx` | não |
| ffba51f | Cotação enviada pelo WhatsApp da empresa (Evolution) | B 03-19 / UI-CotacaoMultiCanal-01/02; D F11 / EDGE-evolution-whatsapp-01; UI-Morto-01/07 | MELHOROU: o canal WhatsApp passa a enviar de verdade; o hook `useEvolutionWhatsApp` ganhou uso | `src/pages/CotacaoMultiCanal.tsx:183,745`; `evolution-whatsapp/index.ts:56,151,220` | não |
| 4757719 | Trigger de biometria gravava em colunas inexistentes de `nexus_tactical_logs` | ANA-19 (BIOSYNC); ANA-15 / A #22 / A-04 (log tático) | ANA-19 MELHOROU. ANA-15 NÃO RESOLVEU: o monitor de regressão ainda grava `module`/`level` | `supabase/migrations/20261206131903_fix_log_biometric_anomaly_colunas.sql`; `db-regression-monitor/index.ts:83-86` | checar |
| 3558d83 | Ficha da coleta permite lançar o custo real | Catálogo "Coletas · Registrar custo real" (dava IMPLEMENTADO, B 03-12) | RESOLVIDO — a auditoria errou: ninguém gravava `custo_real` | `src/components/coletas/PickupDetailsDialog.tsx:100-116` | não |
| 56189fa | Anexar comprovante da coleta + 4 policies do bucket para `coletas/` | — | Novidade | `src/components/coletas/PickupReceiptUpload.tsx:58`; `supabase/migrations/20261206134943_storage_comprovante_coleta.sql` | checar |
| 0d49bf0 | Grava o link de rastreio da transportadora e mostra na página pública | BRP-172; catálogo "Link de rastreio da transportadora para o cliente" | RESOLVIDO | `src/pages/RastreamentoPublico.tsx:405-413`; `supabase/migrations/20261206140807_get_public_tracking_link.sql` | checar |
| 7653ff6 | Editar etiquetas operacionais (frágil, urgente…) da entrega | — | Novidade | `src/components/shipping/ExpeditionDetailsDialog.tsx:43` | não |
| bffac86 | Página de saúde mostra banco/auth/storage pela edge `health` | D F16; OLD-QA-A09 ("health sem chamador") | MELHOROU (`health` ganhou leitor; `ingest-biosync` segue sem) | `src/pages/admin/DbHealth.tsx`; `src/features/db-observability/components/ServicesHealthCard.tsx` | não |
| 116f7a5 | Consulta pública respeita `public_tracking_enabled` (RPC + tela) | UI-RastreamentoPublico-01 | NÃO RESOLVEU a parte auditada (falha da RPC ainda vira "não encontrado"); novidade: aviso de "consulta desativada" | `src/pages/RastreamentoPublico.tsx:150-170`; `supabase/migrations/20261206145222_flag_rastreio_publico.sql` | checar |
| 8607830 | Importação em massa respeita `bulk_import_enabled` | — | Novidade (flag) | `src/lib/importacaoMassa.ts` | checar flag |
| 5a900fb | Editar e excluir rota de transportadora | Catálogo "Rotas/faixas de CEP" (PARCIAL); UI-RotasTransportadoras-01 | Catálogo MELHOROU (edita/exclui). UI-RotasTransportadoras-01 NÃO RESOLVEU: "Selecionar" ainda só mostra aviso; exclusão segue física | `src/pages/RotasTransportadoras.tsx:33,65-67,184`; `useTransportadoraRotas.tsx:250` | não |
| c5f0e00 | Editar tabela de frete na tela | Catálogo "Tabelas de frete · Cadastrar e editar" (dava IMPLEMENTADO) | RESOLVIDO — a auditoria errou: só dava para excluir e recadastrar. Exclusão física continua | `src/components/freight/FreightTableManager.tsx:175,410`; `useFreightQuotation.tsx:281` | não |
| be67bb9 | Painel de SLA avisa entrega crítica no sino | NOT-10; UI-Morto-01 (`useSLAAlerts` sem uso); A #37 / A-30 | NOT-10 MELHOROU (aviso só com a tela aberta); hook agora usado. #37 NÃO RESOLVEU (`cancelada` inexistente) | `src/pages/PainelSLA.tsx:20`; `useSLAAlerts.tsx:104`; `useSLANotifications.tsx:213,247` | não |
| 9b225a6 | Sincronização automática com o banco | — | — | `supabase/schema-manifest.json` | não |
| 13ad015 | Provider único de navegação; fim do remount por rota | UX-008-012 / A #18 / UI-Rotas-07; UX-013/014 / A #48 / UI-Rotas-09 / SEG-04; UX-022 | UX-012 e #18 RESOLVIDO; UX-022 RESOLVIDO; #48 MELHOROU aqui (1 `page_view` por navegação) e RESOLVIDO depois (#836) | `src/App.tsx:93,134`; `src/hooks/common/useNavigationHistory.tsx:143-144,164` | não |
| 6e79f35 | Esconde "Segurança" de quem não é admin no celular; tira `/audit-trail` duplicado | UX-018 / UI-Rotas-04; UX-020; UI-Rotas-03 / PAP-02 | UX-018 (celular) e UX-020 RESOLVIDO. PAP-02 MELHOROU: "Bitrix24 CRM" segue visível para não-admin | `src/components/layout/MobileBottomNav.tsx:35,76-78`; `menuSections.ts:171` | não |
| c3a4b8f | Um só Alt+←, login sem voltar para a tela de login, gesto de borda pela pilha | UX-023 / A #49; UX-024; UX-028 | RESOLVIDO os três | `src/components/layout/Header.tsx:48-50`; `src/pages/Auth.tsx:74,139,185`; `src/hooks/ui/useTouchGestures.ts` | não |
| 21be97f | Título da aba por tela; sidebar lembra se estava recolhida | UX-015/016 | RESOLVIDO | `useNavigationHistory.tsx:270`; `AppSidebar.tsx:61-63` | não |
| 6a72a69 | Explica acesso negado; 404 com saída | UX-019 / PAP-03; UX-029 | RESOLVIDO | `src/components/auth/ProtectedRoute.tsx:116`; `src/pages/NotFound.tsx:115-141` | não |
| 371dc21 | Doc: sincronização entre sistemas (Singu, Promo Gifts, DP) | — | Doc | `docs/FONTE-DE-DADOS-CADASTROS.md` | não |
| 5925bd8 | Um Voltar por tela; ADR 0016; "voltar ao topo" e posição da rolagem funcionam; breadcrumb fiel; skip link da busca | UX-021, 025-027, 030-032, 037, 040-043, 045-051, 054, 058; UX-052 / A #50; UX-053 / A #51; UX-059 | RESOLVIDO: #50, #51, UX-021, UX-059 (alvo `#search` existe). Demais etapas citadas: MELHOROU/feitas conforme o commit | `docs/adr/0016-navegacao-voltar.md`; `ScrollToTop.tsx:9-28`; `ScrollRestoration.tsx:11`; `GlobalSearch.tsx:113` | não |
| bd59b3d | Skip links reais, mapa do site `/mapa`, tela vazia com próximo passo; monta o `ConfirmProvider`; exclusão confirma em alertas e notificações | UX-060/061; UX-062; UX-071; UX-072; A #52 / NOT-02; catálogo "Excluir alerta com confirmação" | UX-060/061 e UX-071 RESOLVIDO. UX-062 MELHOROU (5 listas). #52 e alerta de custo MELHOROU: pedem confirmação, mas a exclusão ainda é física | `SkipLinks.tsx:38`; `src/lib/routes.ts:120`; `src/App.tsx:125`; `Notificacoes.tsx:156-159`; `AlertasCusto.tsx:581` | não |
| f023430 | Doc: papel de cada sistema do ecossistema Promo | — | Doc | `docs/ARQUITETURA-ECOSSISTEMA-PROMO.md` | não |
| 3d36314 | Tela das ações automáticas das transportadoras (`automation_audit_logs`) | (vizinho de 4.2 "webhook saiu = entregue"; F checar SELECT de `automation_audit_logs`) | Novidade (dá visibilidade; não corrige o mapeamento) | `src/components/integrations/AutomationAuditLogsPanel.tsx` | checar policy |
| 053f78c | Tela e baixa dos alertas de rastreamento (pedido Lalamove cancelado etc.) | — | Novidade | `src/components/logistics/TrackingAlertsPanel.tsx` | não |
| cc0a5fb | Histórico do que a auto-cura alterou | ANA-14 / EDGE-nexus-auto-healing-02 | MELHOROU (agora dá para ver o que foi mexido). A data passou a vir da trilha só depois (fora da fatia) | `SystemIntegrityLogsCard.tsx`; `nexus-auto-healing/index.ts:46-98` | não |
| 38a995d | Escritas que não afetam linha passam a dar erro (box, conciliação, alertas, frete) | A #15 / PAP-04; A #34; catálogo "Excluir entrega sem count" | MELHOROU: a tela para de mentir sucesso; a causa (#15, policy) segue no banco | `src/lib/conflitoVersao.ts`; `useConciliacao.tsx:434,493,511` | checar #15 |
| dd95e9b | Aviso ao cliente que não foi enviado vai para a trilha | NOT-07 / EDGE-notify-client-status-01 | NÃO RESOLVEU: a função ainda não está no `config.toml` e o gatilho chama sem `Authorization` (provável 401 antes de chegar) | `supabase/config.toml` (sem `notify-client-status`); `supabase/migrations/20261203230000_notificacao_status_cliente.sql` | checar `net._http_response` |
| a2aecdb | (título diz "typecheck") Na prática: modais na URL, fichas `/envios/:id`, `/coletas/:id`, `/ocorrencias/:id`; exclusões confirmam (regras, ADR, webhooks, relatórios); guarda de saída por link; Esc/clique fora protegidos; um só sistema de aviso; `DetailDialog`; `FormErrorAlert` | UX-063-067; UX-068/069/070; UX-072; UX-074; UX-075 / A #16 / UI-Rotas-08 / A-09; UX-076/077; UX-079/080; UX-082/083; A #54 / UX-107; UI-AdminADR-01; DSH-15 | RESOLVIDO: UX-068/069/070, UX-072, #16 (por link/menu, usado em 3 telas), #54, UI-AdminADR-01 (confirma; exclusão ainda física), DSH-15. MELHOROU: UX-074, 076 (19 arquivos), 083 (4 telas) | `src/hooks/common/useConfirmExit.ts:55-78`; `src/App.tsx:127-128`; `src/components/ui/dialog.tsx:48,177`; `AdminADR.tsx:288`; `ScheduledReportsManager.tsx:337` | não |
| e293956 | Mesmo conteúdo do a2aecdb (commit sem diff) | — | — | — | não |
| 8c4bcb0 | Só atualiza o andamento no plano de UX | — | Doc | `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md` | não |
| b35c132 | Painel de eventos de webhook já processados | (front_reconf FRONT-040/042: dedupe) | Novidade | `WebhookEventosProcessadosPanel.tsx` | checar UNIQUE |
| f2b5b16 | Recupera 4 branches órfãs: auditoria de comprovante, renovar link de documento, baixa de prêmio, mapeamento Bitrix | GAM-10; seção 6 (Bitrix); seção 5 (histórico de migrations) | GAM-10 MELHOROU (baixa do resgate existe; cadastro de prêmios não). Bitrix NÃO RESOLVEU (contra a decisão). **Regressão:** duas migrations com a mesma versão `20261207023000` | `src/hooks/gamification/useRewardDeliveries.ts`; `supabase/migrations/20261207023000_bitrix_sync_config_linha_unica.sql` e `…_reward_purchases_entrega.sql` | checar |
| 5befb7f | Reversa: vincular cliente/entrega e gravar valor de estorno | Catálogo "Reversa · Registrar estorno com alçada"; PAP-07 / A #3 / S6 | Estorno MELHOROU (grava o valor; sem alçada). #3/S6 NÃO RESOLVEU: "Aprovar" sem checar papel | `src/pages/LogisticaReversa.tsx:441` | checar S6 |
| e562458 | Edição completa de alerta de custo | UI-AlertasCusto-01 / DSH-08 | MELHOROU: editar grava os campos certos; **criar** ainda transforma tudo em "global" e o valor em limite mensal | `src/hooks/logistics/useEditarAlertaCusto.ts:20-26`; `src/pages/AlertasCusto.tsx:184-192` | não |
| 0b68ea0 | Comprovantes, regras e cotações recusam gravação filtrada pelo RLS | A #15 / PAP-04 | MELHOROU (mensagem honesta) | `PickupReceiptUpload.tsx:58`; `useBusinessRules.tsx` | não |
| 2cddce3 | Admin lê todos os papéis; Ranking e Top 5 enxergam a equipe | GAM-06; A #24 / UI-GerenciamentoUsuarios-01; A #39 / GAM-07 | GAM-06 MELHOROU. #24 NÃO RESOLVEU (`onConflict:"user_id"`). #39 NÃO RESOLVEU (período) | `supabase/migrations/20261207015000_leitura_user_roles_user_levels.sql`; `src/pages/GerenciamentoUsuarios.tsx:127` | checar |
| d419f51 | Botão "Recalcular dia" do SLO; `compute_db_slo_for` só para admin | OBS-09 | MELHOROU | `supabase/migrations/20261207021000_compute_db_slo_for_gate_admin.sql`; `SloTrendCard.tsx` | checar |
| e61553e | Painel de saúde dos contratos de integração (2 migrations) | FRONT-015 (`contract_test_logs`) | Novidade (leitura e resumo); o sanitizar do payload antigo segue em "checar" | `supabase/migrations/20261207013000_*.sql`, `20261207013500_contract_health_summary.sql` | checar |
| 7f18c70 | Upload OK deixa de aparecer como falha por causa do OCR | ANA-12 (OCR) | Novidade (rótulo "OCR não executado"); OCR segue inexistente | `src/hooks/security/useReceiptAudit.ts` | não |
| c783e74 | URL do comprovante/NF gravada com checagem de efeito | A #15 / PAP-04 | MELHOROU (mensagem honesta) | `src/components/common/DocumentUploadField.tsx`; `src/pages/Envios.tsx` | não |

## 2. Itens RESOLVIDOS nesta fatia

- **01-08** — i18n sem uso removido (6fc78d1).
- **01-06 / UI-Configuracoes-04** — cartão n8n removido (6fc78d1). A ficha pedia decisão do dono; o agente decidiu remover.
- **03-18** — "PDF Detalhado" da Inteligência de Frete gera PDF real (7b999bc).
- **A #32 / 01-03 / A-21** — existe `/lixeira` com restaurar, só para admin (2e0af81).
- **A #34 / DSH-10** — admin consegue dar baixa na notificação de custo, com checagem de efeito (ae764e5; depende da policy aplicada).
- **EDGE-predict-delays-scheduled-01, EDGE-sync-risk-zones-01, EDGE-accuracy-meta-monitor-01 (parte do erro)** — não devolvem mais texto interno (f24a1eb).
- **OBS-17 / G "1 de 8 integrações sempre offline"** — a sonda do gateway DNE, que não existe, saiu (6858898).
- **BRP-172** — link de rastreio da transportadora aparece na página pública (0d49bf0).
- **Catálogo · Coletas · custo real** — catálogo dava IMPLEMENTADO sem ninguém gravar; agora grava (3558d83).
- **Catálogo · Tabelas de frete · editar** — catálogo dava IMPLEMENTADO; só agora dá para editar (c5f0e00).
- **Catálogo · Entregas · anexar comprovante** — catálogo dava IMPLEMENTADO; todo upload falhava por RLS; corrigido (71c3fbb).
- **UX-012 / A #18 / UI-Rotas-07** — menu e cabeçalho não remontam mais a cada tela (13ad015).
- **UX-022** — "Voltar" usa a pilha do app, não `history.length` (13ad015, 5925bd8).
- **UX-015/016** — título da aba por tela; sidebar lembra o estado (21be97f).
- **UX-018 (celular) e UX-020** — "Segurança" some para quem não é admin no celular; `/audit-trail` duplicado saiu (6e79f35).
- **UX-019 / PAP-03 e UX-029** — acesso negado explicado; 404 com saída (6a72a69).
- **UX-023 / A #49, UX-024, UX-028** — Alt+← volta uma tela; login não deixa voltar para o login; gesto de borda pela pilha (c3a4b8f).
- **UX-021, UX-052 / A #50, UX-053 / A #51, UX-059** — ADR do Voltar; "voltar ao topo" aparece; rolagem lembrada; skip link da busca acha o alvo (5925bd8).
- **UX-060/061, UX-071** — skip links reais, `/mapa`, `ConfirmProvider` montado (bd59b3d).
- **UX-068/069/070, UX-072, A #16 / UX-075 / UI-Rotas-08, A #54, UI-AdminADR-01, DSH-15** — fichas com rota própria, exclusões confirmam, aviso ao sair pelo menu, um só sistema de aviso (a2aecdb).

Contagem: **RESOLVIDO = 51 IDs (cerca de 33 defeitos distintos, porque vários IDs nomeiam o mesmo defeito)**; **MELHOROU = cerca de 38 defeitos**. Tocados e **NÃO RESOLVIDOS**, com evidência: #1/S4, #3/S6, #6 (nesta fatia), #14, #15 (causa), #22/A-04, #24, #37, #39, A-13, S11, UI-Configuracoes-03, RTE-035, UI-RotasTransportadoras-01, UI-RastreamentoPublico-01, NOT-07/EDGE-notify-client-status-01, ANA-12, ANA-13, seção 6 (Bitrix: 4 commits investiram no que a decisão manda remover).

## 3. Novidades fora da auditoria

- **Numeração oficial de coleta e entrega** (bffb760, 33eca1f, 142129a, 0d895bf, 0f9468f): o banco numera `COL-AAAA-NNNN`/`ENT-AAAA-NNNN`; o navegador deixou de inventar número (risco de colisão).
- **Crash de tela por `Button asChild`** (b329462): botões do comprovante e o link do comprovante na página pública `/rastrear` derrubavam a tela. A auditoria não pegou.
- **Personalizar widgets do painel** voltou a funcionar (ed75840).
- **Rótulo "Leitura de Dados Pessoais"** voltou à trilha (062f2f3).
- **Apagar a foto do bucket** ao removê-la da ocorrência (1327576).
- **Flags do banco passam a valer** (e442789, 0811810, 8607830, 116f7a5, f3daedb, e3130b5, 150423d, 1dc7b3d, a1bd58c, c46a368, 0cd4053, d475c17): cada flag existia e ninguém lia; agora desligar no painel para o recurso. Não corrigem os defeitos auditados dos mesmos recursos.
- **Coletas** (ee9a097, d674077, 79ce8f3, 56189fa): conferência grava quem recebeu, NF do fornecedor e arquivo da NF; ficha anexa comprovante da coleta.
- **Etiquetas operacionais da entrega** editáveis (7653ff6).
- **Telas novas de visibilidade** sobre tabelas que só o servidor escrevia: ações automáticas das transportadoras (3d36314), alertas de rastreamento com baixa (053f78c), eventos de webhook processados (b35c132), saúde dos contratos de integração (e61553e), auto-cura (cc0a5fb), saúde dos serviços (bffac86).
- **Renovar link vencido de documento** e **auditoria de comprovante** (f2b5b16, 7f18c70).
- **Docs**: ficha 10-12 (Supabase Preview), ficha 10-13 (13 secrets de reserva), ecossistema Promo e fonte de cadastros (031ae24, aba9176, 012dfae, 054a88f, 371dc21, f023430, 8c4bcb0, 7d43269).
- **Rotina**: sincronização automática com o banco (3664c57, b0a7770, 9b225a6), bumps do CodeQL (47e0b6a, 710be9e), testes de cobertura (46fbf5c), commit vazio (e293956).

## 4. Checar no banco

1. **Duas migrations com a mesma versão `20261207023000`** (f2b5b16): `bitrix_sync_config_linha_unica` e `reward_purchases_entrega`. Ver em `supabase_migrations.schema_migrations` se as duas entraram e se o check "Supabase Preview" voltou a falhar.
2. `notificacoes_custo`: policy "Admins can update notificacoes_custo" existe (ae764e5).
3. `coletas`/`entregas`: DEFAULT das sequências em `numero_coleta`/`numero_entrega` (33eca1f).
4. `storage.objects`: 4 policies do prefixo `coletas/` no bucket `documents` (56189fa); objetos novos em `documents/entregas/` (71c3fbb).
5. `get_public_tracking`: devolve `link_rastreamento` e checa `public_tracking_enabled`; `is_public_tracking_enabled` existe; grants (0d49bf0, 116f7a5).
6. `log_biometric_anomaly`: grava nas colunas certas de `nexus_tactical_logs` (4757719).
7. `user_roles` (leitura admin) e `user_levels` (`USING (true)`: qualquer logado vê XP de todos — com autocadastro aberto, S5) (2cddce3). E a constraint de `user_roles` para o #24.
8. `compute_db_slo_for` com checagem de admin (d419f51); `contract_test_logs` leitura admin e `contract_health_summary` (e61553e).
9. `feature_flags`: existem as chaves que o código passou a ler (`lalamove_enabled`, `melhor_envio_enabled`, `rodonaves_enabled`, `ai_predictions_enabled`, `ai-assistant-v2`, `realtime-tracking-lalamove`, `realtime_tracking_enabled`, `weather_risk_enabled`, `financial_reconciliation_enabled`, `public_tracking_enabled`, `bulk_import_enabled`, `ocr_comprovante_enabled`, `gamification_enabled`, `whatsapp_notifications_enabled`, `bitrix_sync_enabled`). Flag ausente = recurso ligado.
10. Cron do monitor de integrações: passou a responder 7/7 online (6858898).
11. Job 99 (previsão de atraso): segue com 401 "Conflicting API keys"? Nada nesta fatia mexe nisso.
12. `net._http_response` para `notify-client-status`: 401 no gateway (dd95e9b não corrige).
13. `add_user_xp` ainda aceita `p_user_id` de qualquer logado (S4; 150423d não corrige).
14. Policies de `logistica_reversa` (S6) e do bucket `ocorrencias-fotos` (S9): nada nesta fatia corrige.
15. `automation_audit_logs`: quem tem SELECT (3d36314 abriu tela para ela).
16. `transportadoras.api_disponivel`/`homologada`: continuam `true` nas 5? (7d26bc3 e 9597249 só permitem corrigir pela tela).
