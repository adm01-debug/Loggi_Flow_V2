# 11 · GLOSSÁRIO, DADOS DE REFERÊNCIA E LACUNAS

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `0b77efd955` · branch `main` · 2027-01-01 14:18 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Glossário do domínio (entidades do sistema)

| Termo | Significado / valores | Tamanho | Origem |
|---|---|---|---|
| `account_lockouts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `achievements` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `ai_chat_messages` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `ai_delay_predictions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `alertas_custo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `allowed_ips` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `app_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | types.ts |
| `architecture_decisions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `audit_logs_y2026m07` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2026m08` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2026m09` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2026m10` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2026m11` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2026m12` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m01` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m02` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m03` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m04` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m05` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m06` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `audit_logs_y2027m07` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `auth.users` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `automation_audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `bio_sync_alert_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `bio_sync_telemetry` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `bitrix_sync_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `bitrix_sync_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `business_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `business_rules_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `carrier_api_calls` | Uma linha por chamada do carrier-gateway (etapa 032). Retencao de 30 dias por cleanup_carrier_api_calls(). | 11 colunas | migration |
| `carrier_rankings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `client_webhooks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `clientes` | Customer records with delivery preferences | 20 colunas | migration |
| `codigos_rastreio` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `coleta_itens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | types.ts |
| `coletas` | Pickup orders from suppliers | 42 colunas | migration |
| `coletas_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `comments` | Comentários em entidades (ocorrências, coletas, entregas, etc) | 7 colunas | migration |
| `conciliacao_itens_importados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `conciliacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `contract_test_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `contratos_produzidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `corridas_loggi` | _(sem COMMENT ON TABLE — significado não documentado)_ | 34 colunas | types.ts |
| `corridas_loggi_aviso_aprovacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `corridas_loggi_aviso_orfao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `cotacoes_frete` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `cotacoes_multicanal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `cron.job_run_details` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `db_health_score_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `db_health_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `db_slo_daily` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `delay_predictions_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `delivery_receipt_audit` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `driver_badges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `e382_tratador_chamadas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `email_verification_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `entrega_itens` | Itens do pedido do Champions nesta remessa (uma entrega = uma remessa). Fonte de pedido.despachado/pedido.entregue (contratos exigem champions_item_id e quantidade). | 6 colunas | migration |
| `entregas` | Delivery orders to customers | 52 colunas | migration |
| `envios_transportadora` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | types.ts |
| `error_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `evento_destinos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `evento_fila_motivos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | types.ts |
| `evento_fila_saude` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `evento_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `evento_inbox_erros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `evento_inbox_sem_tratador` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | types.ts |
| `evento_publicacao_falha` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `evento_rota_entrada` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | types.ts |
| `evento_rota_saude` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `eventos_rastreio` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202611` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202612` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202701` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202702` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202703` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202704` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202705` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202706` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202707` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202708` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202709` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202710` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202711` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `eventos_rastreio_y202712` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `faturas_transportadora` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | types.ts |
| `feature_flags` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `fornecedores` | Supplier records for pickups | 14 colunas | migration |
| `freight_decisions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `freight_integration_mappings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `freight_selection_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `freight_webhooks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `freight_webhooks_sem_segredo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `fretes_internos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `fretes_sem_pedido` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | types.ts |
| `geo_access_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `geo_blocked_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `geo_blocking_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `geo_blocking_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | types.ts |
| `idempotency_keys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `index_proposals` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `internal.query_baseline` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `ip_access_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `itens_fatura` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | types.ts |
| `kanban_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `known_devices` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `login_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `logistica_reversa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `malha_cep` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | types.ts |
| `mitigation_actions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `nexus_tactical_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `notificacoes_custo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `notificacoes_envio` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | types.ts |
| `notification_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `notifications` | User notifications with realtime support | 10 colunas | migration |
| `ocorrencias` | Incident reports for pickups and deliveries | 10 colunas | migration |
| `organizations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `outbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `outbox_entregas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `password_reset_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `performance_metrics` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `prediction_accuracy_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `profiles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `push_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `query_telemetry` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `rastreamento_alertas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `rastreamento_historico` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `rastreamento_historico_y2026m01` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m02` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m03` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m04` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m05` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m06` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m07` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m08` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m09` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m10` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m11` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2026m12` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m01` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m02` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m03` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m04` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m05` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rastreamento_historico_y2027m06` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `rate_limit_logs` | Log de janela do rate limit das edge functions. Sem expurgo agendado: a tabela cresce sem limite. | 8 colunas | migration |
| `remediation_actions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `reward_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `reward_purchases` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `reward_redemptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `rewards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `risk_zones` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `role_permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `rte_city_ids` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | types.ts |
| `rte_gateway_health` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `rte_slo_daily_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `rte_slo_targets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `rule_execution_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `scheduled_reports` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | types.ts |
| `security_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `sla_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `system_adr` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `system_contract_schemas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `system_heartbeat` | Heartbeat de serviços. Atualizado por public.record_heartbeat() via pg_cron (job system-heartbeat-1m), que só renova last_check. | 6 colunas | migration |
| `system_integrity_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tabelas_frete` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `telemetry_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `transportadora_credenciais_trilha` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `transportadora_rotas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `transportadoras` | E107: credencial fora do alcance da API. Leitura pelo app somente por transportadoras_publicas. | 33 colunas | migration |
| `transportadoras_publicas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 31 colunas | types.ts |
| `unidades_transportadora` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | types.ts |
| `user_achievements` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_gamification` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `user_levels` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `user_notification_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `user_onboarding` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `user_panel_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `user_ranks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `user_roles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `v_prediction_accuracy` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | types.ts |
| `v_prediction_accuracy_by_carrier` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `v_prediction_accuracy_daily` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | types.ts |
| `v_prediction_accuracy_daily_carrier` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | types.ts |
| `webauthn_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `webauthn_credentials` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `webhook_contract_violations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `webhook_deliveries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `webhook_events_processed` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `webhook_inbound_failures` | Etapa 288 - falha de webhook de entrada por receptor. Sem payload (LGPD). | 7 colunas | migration |
| `coleta_tipo` (enum) | lalamove, transportadora |  | banco |
| `coleta_status` (enum) | aguardando_liberacao, solicitada, em_transito, chegou_expedicao, conferencia_ok, divergencia, finalizada, cancelada |  | banco |
| `entrega_status` (enum) | aguardando_producao, pronto_despacho, cotacao_frete, nf_emitida, despachado, em_transito, saiu_entrega, entregue, ocorrencia, finalizado |  | banco |
| `frete_tipo` (enum) | cif, fob, cortesia |  | banco |
| `app_role` (enum) | admin, user, visitante |  | banco |
| `frete_interno_status` (enum) | pendente, em_transito, entregue, atrasado, cancelado |  | banco |
| `notification_type` (enum) | info, success, warning, error, achievement |  | banco |
| `cotacao_status` (enum) | simulada, gerada, convertida_coleta, expirada, cancelada |  | banco |
| `cotacao_origem` (enum) | manual, automatica, multicanal, cron |  | banco |
| `fatura_status` (enum) | recebida, em_conferencia, conciliada, contestada, paga, cancelada |  | banco |
| `notificacao_canal` (enum) | whatsapp, email, sms, push, interna |  | banco |
| `notificacao_status` (enum) | pendente, enviado, entregue, lido, falhou, bloqueado |  | banco |
| `ColetaStatus` (TS) | aguardando_liberacao \| solicitada \| em_transito \| chegou_expedicao \| conferencia_ok \| divergencia \| finalizada \| cancelada |  | `src/components/coletas/types.ts` |
| `ColetaTipo` (TS) | lalamove \| transportadora |  | `src/components/coletas/types.ts` |
| `ConfirmType` (TS) | danger \| warning \| info \| success \| critical |  | `src/components/common/ConfirmDialog.tsx` |
| `EmptyStateVariant` (TS) | search \| data \| delivery \| notifications \| users \| error \| inbox \| calendar \| default \| location |  | `src/components/common/EmptyState.tsx` |
| `TipoFalha` (TS) | rede \| timeout \| servidor \| desconhecido |  | `src/components/common/ErrorState.tsx` |
| `StatusType` (TS) | pending \| in_progress \| completed \| cancelled \| error \| warning \| aguardando_producao \| pronto_despacho \| despachado \| em_transito \| saiu_entrega \| entregue \| finalizado \| finalizada \| ocorrencia \| divergencia \| atrasado \| solicitada \| chegou_expedicao \| conferencia_ok \| pendente \| ativo \| inativo \| aguardando_liberacao \| cotacao_frete \| nf_emitida \| cancelado |  | `src/components/common/statusHelpers.ts` |
| `WidgetSize` (TS) | small \| medium \| large \| full |  | `src/components/dashboard/DraggableDashboard.tsx` |
| `SituacaoCron` (TS) | falha \| atrasado \| sem_historico \| parado \| ok |  | `src/features/db-observability/cron-status.ts` |
| `EstadoServico` (TS) | healthy \| unhealthy \| desconhecido |  | `src/features/db-observability/services-health.ts` |
| `FiltroReparo` (TS) | todos \| falhas |  | `src/features/db-observability/hooks/useSystemIntegrityLogs.ts` |
| `RegressionSeverity` (TS) | critical \| warning \| ok |  | `src/features/db-observability/types/index.ts` |
| `CircuitState` (TS) | CLOSED \| OPEN \| HALF_OPEN |  | `src/features/incidents/types/index.ts` |
| `Density` (TS) | compact \| standard \| comfortable |  | `src/features/preferences/densityTokens.ts` |
| `UIDensity` (TS) | compact \| standard \| comfortable |  | `src/features/preferences/types/index.ts` |
| `ThemeMode` (TS) | light \| dark \| system |  | `src/features/preferences/types/index.ts` |
| `TipoDispositivo` (TS) | celular \| computador |  | `src/features/telemetria/calcularIndicadores.ts` |
| `IdIndicador` (TS) | voltar_por_tela \| abandono_por_etapa \| tempo_primeira_acao \| repeticao_de_clique \| erro_por_campo \| conclusao_por_fluxo |  | `src/features/telemetria/indicadores.ts` |
| `TIPOS_CORRIDA` (TS) | "coleta", "entrega", "devolucao", "transferencia" |  | `src/hooks/usePedirCorrida.ts` |
| `VEICULOS_CORRIDA` (TS) | "moto", "carro", "utilitario", "van", "caminhao" |  | `src/hooks/usePedirCorrida.ts` |
| `INDICADORES_META` (TS) | { id: "otif", rotulo: "OTIF mínimo (%)", padrao: 95, maximo: 100 }, { id: "incidentes", rotulo: "Incidentes máximos (%)", padrao: 1, maximo: 100, }, { id: "divergencia", rotulo: "Divergência máxima nas coletas (%)", padrao: 5, maximo: 100, }, { id: "tempo_coleta", rotulo: "Tempo máximo de coleta (ho … |  | `src/hooks/analytics/useMetasEmpresa.ts` |
| `NavigationDirection` (TS) | forward \| back \| none |  | `src/hooks/common/navigationContext.ts` |
| `ImportStatus` (TS) | idle \| parsing \| validating \| importing \| complete \| error |  | `src/hooks/common/useImportData.ts` |
| `NavigationDirection` (TS) | forward \| back \| none |  | `src/hooks/common/useNavigationHistory.tsx` |
| `SortDirection` (TS) | asc \| desc |  | `src/hooks/common/useSorting.ts` |
| `TABELAS_LIXEIRA` (TS) | "clientes", "coletas", "entregas", "fornecedores", "fretes_internos", "transportadoras", |  | `src/hooks/data/useDeletedRecords.ts` |
| `TIPOS_NOTIFICACAO` (TS) | "info", "success", "warning", "error", "achievement", |  | `src/hooks/data/useNotificacoesPage.ts` |
| `BadgeTier` (TS) | bronze \| silver \| gold \| platinum \| diamond |  | `src/hooks/gamification/useGamification.ts` |
| `BadgeRarity` (TS) | common \| rare \| epic \| legendary |  | `src/hooks/gamification/useGamification.ts` |
| `STATUS_PENDENTES_ENTREGA` (TS) | "purchased", "pending" |  | `src/hooks/gamification/useRewardDeliveries.ts` |
| `REWARD_DELIVERIES_KEY` (TS) | "reward-deliveries" |  | `src/hooks/gamification/useRewardDeliveries.ts` |
| `FiltroAcao` (TS) | todas \| falhas |  | `src/hooks/integrations/useAutomationAuditLogs.ts` |
| `OperadorBancoExterno` (TS) | eq \| neq \| gt \| gte \| lt \| lte \| like \| ilike \| in \| is |  | `src/hooks/integrations/useExternalDbBridge.tsx` |
| `PrioridadeReversa` (TS) | alta \| media \| baixa |  | `src/hooks/logistics/logisticaReversaForm.ts` |
| `NotificationPermissionState` (TS) | default \| granted \| denied |  | `src/hooks/logistics/slaTipos.ts` |
| `EntityType` (TS) | coleta \| entrega \| ocorrencia \| frete |  | `src/hooks/logistics/useBusinessRules.tsx` |
| `TriggerEvent` (TS) | on_create \| on_update \| on_status_change \| low_performance \| high_cost |  | `src/hooks/logistics/useBusinessRules.tsx` |
| `ConditionOperator` (TS) | equals \| not_equals \| contains \| greater_than \| less_than \| is_empty \| is_not_empty \| below_threshold |  | `src/hooks/logistics/useBusinessRules.tsx` |
| `ActionType` (TS) | send_notification \| change_status \| send_email \| add_tag \| assign_user \| create_alert \| block_carrier |  | `src/hooks/logistics/useBusinessRules.tsx` |
| `TabelaDeCadastro` (TS) | origens_despacho \| caixas_padrao |  | `src/hooks/logistics/useCadastrosCotacao.ts` |
| `SituacaoCadastro` (TS) | carregando \| pronto \| ausente \| erro |  | `src/hooks/logistics/useCadastrosCotacao.ts` |
| `RankTier` (TS) | bronze \| silver \| gold \| platinum \| diamond |  | `src/hooks/logistics/useCarrierRankings.ts` |
| `TabelaDeItens` (TS) | coleta_itens \| entrega_itens |  | `src/hooks/logistics/useItensDoRegistro.ts` |
| `FlowStep` (TS) | dados \| resultados \| comparar \| despachar |  | `src/hooks/logistics/useQuotationFlow.tsx` |
| `ResultadoExecucao` (TS) | sucesso \| parcial \| falha |  | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| `FiltroResultado` (TS) | todos \| falhas |  | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| `FiltroAlerta` (TS) | abertos \| todos |  | `src/hooks/logistics/useTrackingAlerts.ts` |
| `TrackingFilter` (TS) | all \| atrasados \| em_transito \| entregue \| pendentes |  | `src/hooks/logistics/useUnifiedTracking.tsx` |
| `MitigationStatus` (TS) | planejada \| em_execucao \| concluida \| cancelada |  | `src/hooks/predictions/useMitigationActions.ts` |
| `CHAVE_REGRAS_ACESSO` (TS) | "geo-access-rules" |  | `src/hooks/security/useGeoBlocking.ts` |
| `GeoRuleType` (TS) | allow \| block |  | `src/hooks/security/useGeoBlockingRules.ts` |
| `GEO_BLOCKING_RULES_KEY` (TS) | "geo-blocking-rules" |  | `src/hooks/security/useGeoBlockingRules.ts` |
| `IP_ACCESS_RULES_KEY` (TS) | "ip-access-rules" |  | `src/hooks/security/useIPAccessRules.ts` |
| `FiltroComprovante` (TS) | todos \| falhas |  | `src/hooks/security/useReceiptAudit.ts` |
| `STATUS_TRAVADOS` (TS) | "pendente", "enviando", "erro", "morto", |  | `src/hooks/system/useBarramentoEventos.ts` |
| `OnboardingView` (TS) | welcome \| steps \| complete |  | `src/hooks/ui/useOnboarding.tsx` |
| `ESTADOS_ALERTA_CUSTO` (TS) | "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO", |  | `src/lib/alertaCustoValidacao.ts` |
| `STATUS_OCUPA_ENTREGA` (TS) | "conciliado", "divergencia" |  | `src/lib/conciliacaoSemDuplicar.ts` |
| `EstadoDeTela` (TS) | carregando \| erro \| vazio \| cheio |  | `src/lib/estadosDeTela.ts` |
| `TipoFrete` (TS) | cif \| fob \| cortesia |  | `src/lib/freteSobreNf.ts` |
| `SeveridadeFreteSobreNf` (TS) | ok \| atencao \| critico |  | `src/lib/freteSobreNf.ts` |
| `NivelAal` (TS) | aal1 \| aal2 |  | `src/lib/gateMfa.ts` |
| `AcaoFalha` (TS) | conectar \| repetir \| aguardar \| suporte |  | `src/lib/mensagensErro.ts` |
| `StatusOcr` (TS) | pending \| processed \| failed \| not_implemented |  | `src/lib/ocrComprovante.ts` |
| `SituacaoPrazo` (TS) | sem_prazo \| pendente \| confirmado \| vencido |  | `src/lib/prazoDespacho.ts` |
| `MOTIVOS_AJUSTE_DESPACHO` (TS) | { codigo: "capacidade_operacional", label: "Capacidade operacional" }, { codigo: "falta_estoque", label: "Falta de estoque" }, { codigo: "atraso_fornecedor", label: "Atraso do fornecedor" }, { codigo: "ajuste_transportadora", label: "Ajuste da transportadora" }, { codigo: "solicitacao_cliente", labe … |  | `src/lib/prazoDespacho.ts` |
| `TipoDeRota` (TS) | publica \| privada \| admin \| redireciona \| antigo |  | `src/lib/rotasComElemento.ts` |
| `SecaoDoMenu` (TS) | Visão Geral \| Financeiro \| Operações \| Rede Logística \| Cadastros \| Gamificação \| Administração |  | `src/lib/routes.ts` |
| `SituacaoIntegracao` (TS) | integrada \| nao_homologada \| api_indisponivel \| cadastro_ausente \| sem_integracao |  | `src/lib/saudeTransportadoras.ts` |
| `EstadoDoTeste` (TS) | conectado \| credencial_recusada \| respondeu_com_erro \| tempo_esgotado \| instavel \| indisponivel |  | `src/lib/saudeTransportadoras.ts` |
| `OPERACOES_TRANSPORTADORA` (TS) | "quote", "book", "pickup", "track", "proof", "cancel", "coverage", "invoices", |  | `src/lib/saudeTransportadoras.ts` |
| `TipoTransicao` (TS) | entrega \| coleta |  | `src/lib/statusTransitions.ts` |
| `ServiceState` (TS) | operational \| degraded \| down \| stale \| unknown |  | `src/lib/systemHealth.ts` |
| `TAGS_ENTREGA` (TS) | "frágil", "urgente", "agendado", "refrigerado", "volume grande", "reentrega", |  | `src/lib/tagsEntrega.ts` |
| `TelemetrySeverity` (TS) | info \| warning \| error \| critical |  | `src/lib/telemetria.ts` |
| `OrigemVoltar` (TS) | cabecalho \| pagina \| barra \| gesto \| atalho |  | `src/lib/telemetriaNavegacao.ts` |
| `WebVitalMetric` (TS) | LCP \| INP \| CLS |  | `src/lib/webVitalsMonitor.ts` |
| `Classificacao` (TS) | bom \| atencao \| ruim \| sem-dados |  | `src/lib/webVitalsResumo.ts` |
| `ModalBraspress` (TS) | R \| A |  | `src/lib/braspress/cotacaoBraspress.ts` |
| `StatusFatura` (TS) | recebida \| em_conferencia \| conciliada \| contestada \| paga \| cancelada |  | `src/lib/faturas/fatura.ts` |
| `StatusItem` (TS) | pendente \| conciliado \| divergente \| contestado \| aceito |  | `src/lib/faturas/fatura.ts` |
| `NivelVencimento` (TS) | encerrada \| sem_vencimento \| vencida \| vence_hoje \| proxima \| futura |  | `src/lib/faturas/fatura.ts` |
| `COLUNAS_PLANILHA_ITENS` (TS) | "CT-e", "Chave CT-e", "Chave NF-e", "Valor cobrado", "Valor cotado", "Peso cobrado (kg)", |  | `src/lib/faturas/planilhaImport.ts` |
| `ProvedorDeMapa` (TS) | google \| mapbox \| openstreetmap |  | `src/lib/maps/contrato.ts` |
| `MitigationPriority` (TS) | alta \| media \| baixa |  | `src/lib/predictions/mitigationPriority.ts` |
| `RootCauseCategory` (TS) | clima \| transportadora \| distancia \| feriado \| demanda \| endereco \| documentacao \| outros |  | `src/lib/predictions/rootCauseAnalyzer.ts` |
| `AcaoOcorrencia` (TS) | confirmar-endereco \| reagendar \| devolucao \| indenizacao \| contato-cliente \| acompanhar \| nenhuma |  | `src/lib/rodonaves/acoesDaOcorrencia.ts` |
| `RTEGateway` (TS) | quotation \| tracking \| pickup \| customer \| selfattendance \| dne \| payments \| unittocity |  | `src/lib/rodonaves/capabilities.ts` |
| `RTECapabilityStatus` (TS) | liberado \| bloqueado \| offline \| instavel \| nao_testado |  | `src/lib/rodonaves/capabilities.ts` |
| `RTEEscopoTipo` (TS) | leitura \| escrita |  | `src/lib/rodonaves/capabilities.ts` |
| `IndicadorCobertura` (TS) | protocolo \| chaveNfe \| comprovante \| frete |  | `src/lib/rodonaves/coberturaDados.ts` |
| `MotivoComprovanteHq` (TS) | rotina \| disputa \| auditoria |  | `src/lib/rodonaves/comprovanteHq.ts` |
| `FreightAnomaly` (TS) | atrasado \| parado \| excecao |  | `src/lib/rodonaves/freightHealth.ts` |
| `FreightSituation` (TS) | entregue \| em_andamento \| parado \| atrasado \| ocorrencia \| extravio |  | `src/lib/rodonaves/freightHealth.ts` |
| `SLOStatus` (TS) | ok \| atencao \| violado |  | `src/lib/rodonaves/gatewaySLO.ts` |
| `TipoIdentificadorRastreio` (TS) | invoiceKey \| protocolNumber \| cTeNumber \| nfNumero |  | `src/lib/rodonaves/identificadorRastreio.ts` |
| `AlertSeverity` (TS) | info \| warning \| critical |  | `src/lib/rodonaves/sloAlerts.ts` |
| … +77 linhas — lista completa em `context.json` | | | |

## Dados de referência (seed — planos, categorias, perfis fixos)

| Tabela | Colunas | Valores | Origem |
|---|---|---|---|
| `profiles` | `id, email, full_name, avatar_url, cargo` | `('00000000-0000-0000-0000-000000000001', 'admin@logiflow.com', 'Admin Master', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Admin', 'Diretor de Logística'), ('00000000-0000-0000-0000-000000000002', 'operador1@logiflow.com', 'Carlos Operador', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Carlos', 'Analista de Expedição'), ('00000000-0000-0000-0000-000000000003', 'financeiro@logiflow.com', ' …` | `supabase/seed.sql` |
| `user_roles` | `user_id, role` | `('00000000-0000-0000-0000-000000000001', 'admin'), ('00000000-0000-0000-0000-000000000002', 'user'), ('00000000-0000-0000-0000-000000000003', 'user'), ('00000000-0000-0000-0000-000000000004', 'user') ON CONFLICT (user_id, role) DO NOTHING` | `supabase/seed.sql` |
| `transportadoras` | `id, razao_social, nome_fantasia, cnpj, codigo_integracao, filial, rank, homologada, api_disponivel, score_performance` | `(gen_random_uuid(), 'Lalamove Brasil LTDA', 'Lalamove', '12345678000276', 'lalamove', NULL, 'gold', true, true, 95), (gen_random_uuid(), 'Rodonaves Transportes e Encomendas', 'Rodonaves', '44914992000138', 'rodonaves', '207', 'diamond', true, true, 92), (gen_random_uuid(), 'Correios - Empresa Brasileira de Correios e Telégrafos', 'Correios', '34028316000103', 'correios', NULL, 'silver', true, true …` | `supabase/seed.sql` |
| `entregas` | `id, numero_entrega, endereco_entrega, cliente_id, transportadora_id, status, valor_frete, previsao_entrega, data_despacho, codigo_rastreamento` | `( gen_random_uuid(), 'ENT-' \|\| lpad(i::text, 6, '0'), 'Rua Demo ' \|\| i \|\| ', 100 - Sao Paulo/SP', '00000000-0000-0000-0000-000000000005', (SELECT id FROM public.transportadoras OFFSET (i % 10) LIMIT 1), CASE WHEN i % 5 = 0 THEN 'cotacao_frete' WHEN i % 5 = 1 THEN 'em_transito' WHEN i % 5 = 2 THEN 'entregue' WHEN i % 5 = 3 THEN 'ocorrencia' ELSE 'despachado' END::public.entrega_status, (random() * …` | `supabase/seed.sql` |
| `business_rules` | `name, description, is_active, rule_type` | `('Bloqueio Frete Caro', 'Bloquear cotações acima de R$ 500 sem aprovação gerente', true, 'validation'), ('Prioridade Rodonaves', 'Sugerir Rodonaves para cargas acima de 100kg', true, 'optimization'), ('Alerta Atraso', 'Notificar se entrega não for atualizada em 48h', true, 'notification') ON CONFLICT (name) DO NOTHING` | `supabase/seed.sql` |
| `ip_access_rules` | `ip_address, rule_type, note` | `('127.0.0.1', 'allow', 'Localhost access'), ('192.168.1.1', 'allow', 'Office network') ON CONFLICT (ip_address) DO NOTHING` | `supabase/seed.sql` |

## Auditoria de consistência (código × schema) — trate como NÃO VERIFICADO

> `status`: inclui estados só de UI/realtime (ex.: `uploading`, `SUBSCRIBED`) que nunca vão ao banco — confira o arquivo antes de concluir que falta valor no enum.

| Tipo | Problema | Onde |
|---|---|---|
| status | valor `elite` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/admin/DORAMetrics.tsx` |
| status | valor `JOINING` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/common/RealtimeBadge.tsx`<br>`compara:src/components/common/RealtimeStatus.tsx` |
| status | valor `SUBSCRIBED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/common/RealtimeBadge.tsx`<br>`compara:src/components/common/RealtimeStatus.tsx`<br>`compara:src/hooks/common/useRealtimeHealth.ts`<br>`compara:src/hooks/data/useRealtime.tsx` |
| status | valor `current` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/common/Timeline.tsx` |
| status | valor `neutral` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/dashboard/KPICard.tsx` |
| status | valor `indeterminado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/layout/SystemPulse.tsx` |
| status | valor `online` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/layout/SystemPulse.tsx`<br>`compara:src/components/ui/badge.tsx`<br>`escreve:src/components/ui/badge.tsx` |
| status | valor `released` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| status | valor `posted` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| status | valor `delivered` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/melhorenvio/meeEtiquetasColunas.tsx`<br>`compara:src/components/rewards/RewardPurchaseHistory.tsx` |
| status | valor `canceled` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| status | valor `read` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| status | valor `unread` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| status | valor `verified` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/security/SecurityOverviewPanel.tsx`<br>`compara:src/components/security/TwoFactorSetup.tsx`<br>`compara:src/hooks/auth/useMFA.ts`<br>`compara:src/hooks/auth/useMfaGate.tsx` |
| status | valor `critical_failure` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/db-observability/services-health.ts`<br>`escreve:supabase/functions/health/index.ts` |
| status | valor `measured` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/db-observability/hooks/useIndexProposals.ts` |
| status | valor `investigating` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/features/incidents/types/index.ts` |
| status | valor `Status` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/common/useExport.tsx`<br>`escreve:src/hooks/security/useAuditLogs.tsx`<br>`escreve:src/hooks/security/useEntityHistory.tsx` |
| status | valor `CHANNEL_ERROR` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/data/useRealtime.tsx` |
| status | valor `TIMED_OUT` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/data/useRealtime.tsx` |
| status | valor `connected` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/security/useIntegrationValidation.tsx`<br>`compara:src/pages/Configuracoes.tsx`<br>`escreve:src/hooks/security/useIntegrationValidation.tsx`<br>`escreve:src/pages/Configuracoes.tsx` |
| status | valor `not_configured` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/security/useIntegrationValidation.tsx`<br>`escreve:src/hooks/security/useIntegrationValidation.tsx` |
| status | valor `configured` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/security/useIntegrationValidation.tsx` |
| status | valor `exceeded` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/textoAlertaCusto.ts` |
| status | valor `above` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/Analytics.tsx` |
| status | valor `below` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/Analytics.tsx` |
| status | valor `sem_match` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/ConciliacaoAutomatica.tsx`<br>`escreve:src/pages/ConciliacaoAutomatica.tsx` |
| status | valor `aprovado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/LogisticaReversa.tsx` |
| status | valor `recebido` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/LogisticaReversa.tsx`<br>`escreve:src/pages/LogisticaReversa.tsx` |
| status | valor `ERROR` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/utils/systemTester.ts` |
| status | valor `PASS` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/utils/systemTester.ts` |
| status | valor `processing` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/idempotencyState.ts` |
| status | valor `COMPLETED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/lalamove-webhook/index.ts`<br>`escreve:supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`escreve:supabase/functions/lalamove-webhook/index_test.ts` |
| status | valor `sent` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/accuracy-weekly-digest/index.ts`<br>`escreve:supabase/functions/accuracy-weekly-digest/index.ts` |
| status | valor `empty` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/accuracy-weekly-digest/index.ts`<br>`escreve:supabase/functions/accuracy-weekly-digest/index.ts` |
| status | valor `very_slow` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/external-db-bridge/index.ts` |
| status | valor `slow` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/external-db-bridge/index.ts` |
| status | valor `coletada` para `status` usado no código não existe em nenhum enum do banco/TS | `filtra:supabase/functions/nexus-auto-healing/index.ts` |
| status | valor `no_options` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/smart-carrier-selection/index.ts` |
| status | valor `falhando` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/eventos/SaudeDasRotasPanel.tsx` |
| status | valor `alerta` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/integrations/ContractHealthPanel.tsx` |
| status | valor `aguardando_aprovacao` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/usePedirCorrida.ts`<br>`filtra:src/hooks/useCorridasAprovacao.ts` |
| status | valor `publicada` para `situacao` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/usePedirCorrida.ts` |
| status | valor `aguardando` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/system/useBarramentoEventos.ts` |
| status | valor `scan` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/coletas/PickupConference.tsx` |
| status | valor `installed` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/pwa/UpdatePrompt.tsx` |
| status | valor `suspended` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/utils/celebrationSounds.ts` |
| status | valor `succeeded` para `last_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/db-observability/components/CronJobsCard.tsx` |
| status | valor `UF` para `estado` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/common/useExport.tsx`<br>`escreve:src/lib/validations.ts` |
| status | valor `desativado` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/ocrComprovante.ts` |
| status | valor `TOTAL` para `estado` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/InteligenciaFrete.tsx` |
| status | valor `salvo` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/rodonaves-api/index.ts`<br>`escreve:supabase/functions/_shared/comprovanteNoStorage.ts` |
| status | valor `sem_conteudo` para `estado` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/comprovanteNoStorage.ts`<br>`escreve:supabase/functions/rodonaves-api/index.ts` |
| status | valor `motorista_alocado` para `order_status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/lalamove-webhook/index.ts` |
| coluna | coluna `nome` usada no código não existe no schema de `entregas` |  |
| coluna | coluna `contato_whatsapp` usada no código não existe no schema de `transportadoras` |  |
| tabela | tabela `metas_empresa` usada no código não existe nas migrations/types do repo | `src/hooks/analytics/useMetasEmpresa.ts` |
| rls | `carrier_api_calls`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useSaudeDoSync.ts` |
| rls | `codigos_rastreio`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| rls | `coletas_eventos`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useColetaEventos.ts` |
| rls | `corridas_loggi`: acessada do front (2 arquivo(s)) sem RLS (não encontrado) | `src/hooks/useCorridasAprovacao.ts`<br>`src/hooks/usePedirCorrida.ts` |
| rls | `envios_transportadora`: acessada do front (4 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTECoberturaDadosPanel.tsx`<br>`src/components/shipping/ImportarXmlCte.tsx`<br>`src/hooks/logistics/useUnifiedTracking.tsx`<br>`src/pages/FaturasTransportadora.tsx` |
| rls | `eventos_rastreio`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useUnifiedTracking.tsx` |
| rls | `faturas_transportadora`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/pages/FaturasTransportadora.tsx` |
| rls | `freight_webhooks_sem_segredo`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/transportadoras/FreightWebhooks.tsx` |
| rls | `fretes_sem_pedido`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useRodonavesTracking.tsx` |
| rls | `geo_blocking_rules`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/security/useGeoBlockingRules.ts` |
| rls | `geo_blocking_settings`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/security/useGeoBlocking.ts` |
| rls | `itens_fatura`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/pages/FaturasTransportadora.tsx` |
| rls | `malha_cep`: acessada do front (2 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTEMalhaPanel.tsx`<br>`src/components/rodonaves/RTERetiradaUnidade.tsx` |
| rls | `notificacoes_custo`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/hooks/logistics/useCostAlerts.tsx` |
| rls | `notificacoes_envio`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/notifications/AvisosEnviadosPanel.tsx` |
| rls | `transportadoras_publicas`: acessada do front (19 arquivo(s)) sem RLS (não encontrado) | `src/components/coletas/PickupDialog.tsx`<br>`src/components/rodonaves/RTEPrazoRealPanel.tsx`<br>`src/components/rodonaves/RTEUnidadesPanel.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| rls | `unidades_transportadora`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTEUnidadesPanel.tsx` |
| rls | `webhook_contract_violations`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/integrations/useVersoesDeContrato.ts` |
| dinheiro | `internal.query_baseline.total_exec_time` guarda dinheiro em `double precision NOT NULL` (ponto flutuante) — arredondamento imprevisível; padrão é numeric |  |
| rpc | RPC `ocorrencia_abrir_tarefa` chamada mas não definida nas migrations/types | `src/hooks/logistics/useTarefaOcorrencia.ts` |
| rpc | RPC `ocorrencia_encerrar` chamada mas não definida nas migrations/types | `src/hooks/logistics/useTarefaOcorrencia.ts` |
| rpc | RPC `ocorrencias_prazo_vencido` chamada mas não definida nas migrations/types | `src/hooks/logistics/useTarefaOcorrencia.ts` |
| rpc | RPC `purchase_reward` chamada mas não definida nas migrations/types | `src/pages/LojaRecompensas.tsx` |
| rpc | RPC `tarefas_api_atualizar` chamada mas não definida nas migrations/types | `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts` |
| rpc | RPC `tarefas_api_listar` chamada mas não definida nas migrations/types | `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts` |
| rpc | RPC `tem_alcada_financeira` chamada mas não definida nas migrations/types | `supabase/functions/_shared/alcadaFinanceira.ts` |
| rpc | RPC `transportadora_credencial_para_servidor` chamada mas não definida nas migrations/types | `supabase/functions/_shared/carrierCredentialStore.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/components/audit/AuditTrailViewer.tsx` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/common/useBulkActions.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/data/useDeletedRecords.ts` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/data/useDocumentUpload.ts` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/data/useImageUpload.tsx` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/data/useSoftDelete.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/logistics/useItensDoRegistro.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/lib/drenarFila.ts` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/pages/ImportacaoMassa.tsx` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/carrierApiCalls.ts` |
| dinâmico | 5 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/idempotencyState.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/eventos-admin/index.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/external-db-bridge/index.ts` |
| segurança | função `add_user_xp` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/rollbacks/20261215180000_rollback_gamificacao_xp_so_do_proprio_usuario.sql` |
| segurança | função `delta_load` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/rollbacks/20261217060000_rollback_fecha_tres_lints_alta_do_banco.sql` |
| segurança | função `delta_pull` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/rollbacks/20261217060000_rollback_fecha_tres_lints_alta_do_banco.sql` |
| segurança | função `reconcile_pending_freights` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/rollbacks/20261125154100_rollback_drop_reconcile_pending_freights.sql` |

## Lacunas — o que este contexto NÃO consegue responder (perguntas para o dono do negócio)

- Nenhuma regra manual em `manual/`: prazos, limites, exceções comerciais, quem aprova o quê — só o negócio sabe.
- `coletas.status` tem valores ['aguardando_liberacao', 'solicitada', 'em_transito', 'chegou_expedicao', 'conferencia_ok', 'divergencia', 'finalizada', 'cancelada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `entregas.status` tem valores ['aguardando_producao', 'pronto_despacho', 'cotacao_frete', 'nf_emitida', 'despachado', 'em_transito', 'saiu_entrega', 'entregue', 'ocorrencia', 'finalizado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `cotacoes_frete.status` tem valores ['simulada', 'gerada', 'convertida_coleta', 'expirada', 'cancelada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `fretes_internos.status` tem valores ['pendente', 'em_transito', 'entregue', 'atrasado', 'cancelado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `reward_purchases.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `conciliacoes.status` tem valores ['arquivada', 'concluida', 'em_andamento', 'rascunho'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `conciliacao_itens_importados.status` tem valores ['conciliado', 'divergencia', 'ignorado', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `user_onboarding.current_step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `password_reset_requests.status` tem valores ['approved', 'pending', 'rejected'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `reward_redemptions.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cotacoes_multicanal.status` tem valores ['expirado', 'pendente', 'respondido', 'selecionado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `webhook_deliveries.response_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `logistica_reversa.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `architecture_decisions.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `rastreamento_historico.order_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `idempotency_keys.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `freight_decisions.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `automation_audit_logs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `kanban_history.from_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `kanban_history.to_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `delivery_receipt_audit.upload_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `delivery_receipt_audit.ocr_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `system_heartbeat.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `remediation_actions.status` tem valores ['ignored', 'in_progress', 'pending', 'resolved'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `index_proposals.status` tem valores ['applied', 'approved', 'failed', 'proposed', 'rejected', 'reverted'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `mitigation_actions.status` tem valores ['cancelada', 'concluida', 'em_execucao', 'planejada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `rte_gateway_health.http_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `rte_slo_daily_snapshots.status` tem valores ['atencao', 'ok', 'violado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `webhook_inbound_failures.response_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `system_adr.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `bitrix_sync_logs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `outbox_entregas.status` tem valores ['entregue', 'enviando', 'erro', 'morto', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `cron.job_run_details.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `codigos_rastreio.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `coletas_eventos.status_anterior` tem valores ['aguardando_liberacao', 'solicitada', 'em_transito', 'chegou_expedicao', 'conferencia_ok', 'divergencia', 'finalizada', 'cancelada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `coletas_eventos.status_novo` tem valores ['aguardando_liberacao', 'solicitada', 'em_transito', 'chegou_expedicao', 'conferencia_ok', 'divergencia', 'finalizada', 'cancelada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `corridas_loggi.situacao` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `corridas_loggi_aviso_aprovacao.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `corridas_loggi_aviso_orfao.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `envios_transportadora.status_normalizado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202611.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202612.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202701.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202702.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202703.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202704.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202705.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202706.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202707.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202708.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202709.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202710.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202711.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_rastreio_y202712.fase` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `faturas_transportadora.status` tem valores ['recebida', 'em_conferencia', 'conciliada', 'contestada', 'paga', 'cancelada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `fretes_sem_pedido.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `itens_fatura.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `notificacoes_envio.status` tem valores ['pendente', 'enviado', 'entregue', 'lido', 'falhou', 'bloqueado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `evento_rota_saude.situacao` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `evento_rota_saude.ultimo_teste_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- 179/192 tabelas sem `COMMENT ON TABLE` — o significado de negócio não está no schema: `cotacoes_frete`, `profiles`, `user_roles`, `user_levels`, `achievements`, `user_achievements`, `tabelas_frete`, `alertas_custo`, `notificacoes_custo`, `rastreamento_alertas`, `fretes_internos`, `reward_items` …
- Há tabelas usadas no código sem migration no repo — o schema real pode ter sido alterado pelo painel.

## Regras manuais presentes

_nenhuma — copie `manual/TEMPLATE-regras-de-negocio.md`_
