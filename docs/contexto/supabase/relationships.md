# Relacionamentos (chaves estrangeiras)


| de | colunas | para | colunas | on delete | on update |
|---|---|---|---|---|---|
| public.alertas_custo | created_by | auth.users | id | SET NULL | NO ACTION |
| public.alertas_custo | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.autorizacoes_gasto | autorizado_por | auth.users | id | NO ACTION | NO ACTION |
| public.business_rules | created_by | auth.users | id | SET NULL | NO ACTION |
| public.business_rules_config | updated_by | auth.users | id | SET NULL | NO ACTION |
| public.carrier_rankings | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.clientes | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.coleta_itens | coleta_id | public.coletas | id | RESTRICT | NO ACTION |
| public.coletas | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.coletas | fornecedor_id | public.fornecedores | id | SET NULL | NO ACTION |
| public.coletas | transportadora_id | public.transportadoras | id | SET NULL | NO ACTION |
| public.coletas_eventos | coleta_id | public.coletas | id | CASCADE | NO ACTION |
| public.coletas_eventos | registrado_por | auth.users | id | NO ACTION | NO ACTION |
| public.comments | user_id | auth.users | id | CASCADE | NO ACTION |
| public.conciliacao_itens_importados | conciliacao_id | public.conciliacoes | id | CASCADE | NO ACTION |
| public.conciliacao_itens_importados | conciliado_por | auth.users | id | SET NULL | NO ACTION |
| public.conciliacoes | created_by | auth.users | id | SET NULL | NO ACTION |
| public.cotacoes_frete | entrega_id | public.entregas | id | NO ACTION | NO ACTION |
| public.cotacoes_frete | transportadora_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.cotacoes_multicanal | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.delivery_receipt_audit | delivery_id | public.entregas | id | CASCADE | NO ACTION |
| public.delivery_receipt_audit | user_id | auth.users | id | CASCADE | NO ACTION |
| public.entrega_itens | entrega_id | public.entregas | id | RESTRICT | NO ACTION |
| public.entregas | cliente_id | public.clientes | id | NO ACTION | NO ACTION |
| public.entregas | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.entregas | transportadora_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.envio_parcial_autorizacoes | evento_id | public.evento_inbox | evento_id | RESTRICT | NO ACTION |
| public.envios_transportadora | entrega_id | public.entregas | id | CASCADE | NO ACTION |
| public.envios_transportadora | transportadora_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.error_events | user_id | auth.users | id | SET NULL | NO ACTION |
| public.evento_inbox_erros | evento_id | public.evento_inbox | evento_id | CASCADE | NO ACTION |
| public.eventos_rastreio | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202611 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202612 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202701 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202702 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202703 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202704 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202705 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202706 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202707 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202708 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202709 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202710 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202711 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.eventos_rastreio_y202712 | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.faturas_transportadora | conciliacao_id | public.conciliacoes | id | SET NULL | NO ACTION |
| public.faturas_transportadora | transportadora_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.fornecedores | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.freight_decisions | selected_carrier_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.freight_decisions | user_id | auth.users | id | CASCADE | NO ACTION |
| public.freight_integration_mappings | transportadora_id | public.transportadoras | id | NO ACTION | NO ACTION |
| public.freight_webhooks | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.fretes_internos | organization_id | public.organizations | id | NO ACTION | NO ACTION |
| public.fretes_sem_pedido | entrega_id | public.entregas | id | SET NULL | NO ACTION |
| public.fretes_sem_pedido | resolvido_por | auth.users | id | NO ACTION | NO ACTION |
| public.fretes_sem_pedido | sugestao_entrega_id | public.entregas | id | SET NULL | NO ACTION |
| public.fretes_sem_pedido | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.geo_access_rules | created_by | auth.users | id | SET NULL | NO ACTION |
| public.geo_blocking_rules | created_by | auth.users | id | SET NULL | NO ACTION |
| public.geo_blocking_settings | updated_by | auth.users | id | SET NULL | NO ACTION |
| public.index_proposals | applied_by | auth.users | id | SET NULL | NO ACTION |
| public.index_proposals | proposed_by | auth.users | id | SET NULL | NO ACTION |
| public.itens_fatura | cotacao_id | public.cotacoes_frete | id | SET NULL | NO ACTION |
| public.itens_fatura | entrega_id | public.entregas | id | SET NULL | NO ACTION |
| public.itens_fatura | envio_id | public.envios_transportadora | id | SET NULL | NO ACTION |
| public.itens_fatura | fatura_id | public.faturas_transportadora | id | CASCADE | NO ACTION |
| public.kanban_history | action_by | auth.users | id | SET NULL | NO ACTION |
| public.kanban_history | delivery_id | public.entregas | id | CASCADE | NO ACTION |
| public.logistica_reversa | cliente_id | public.clientes | id | NO ACTION | NO ACTION |
| public.logistica_reversa | created_by | auth.users | id | SET NULL | NO ACTION |
| public.logistica_reversa | entrega_id | public.entregas | id | NO ACTION | NO ACTION |
| public.malha_cep | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.malha_cep | unidade_id | public.unidades_transportadora | id | SET NULL | NO ACTION |
| public.metas_empresa | updated_by | auth.users | id | SET NULL | NO ACTION |
| public.mitigation_actions | user_id | auth.users | id | CASCADE | NO ACTION |
| public.notificacoes_custo | alerta_id | public.alertas_custo | id | CASCADE | NO ACTION |
| public.notificacoes_envio | coleta_id | public.coletas | id | CASCADE | NO ACTION |
| public.notificacoes_envio | entrega_id | public.entregas | id | CASCADE | NO ACTION |
| public.notificacoes_envio | envio_id | public.envios_transportadora | id | CASCADE | NO ACTION |
| public.notifications | user_id | auth.users | id | CASCADE | NO ACTION |
| public.ocorrencias | aberta_por | auth.users | id | SET NULL | NO ACTION |
| public.ocorrencias | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.ocorrencias | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.ocorrencias | encerrada_por | auth.users | id | SET NULL | NO ACTION |
| public.ocorrencias | entrega_id | public.entregas | id | NO ACTION | NO ACTION |
| public.ocorrencias | responsavel_id | public.profiles | id | SET NULL | NO ACTION |
| public.outbox_entregas | destino | public.evento_destinos | nome | NO ACTION | NO ACTION |
| public.outbox_entregas | evento_id | public.outbox | evento_id | NO ACTION | NO ACTION |
| public.password_reset_requests | user_id | auth.users | id | CASCADE | NO ACTION |
| public.prediction_accuracy_settings | user_id | auth.users | id | CASCADE | NO ACTION |
| public.profiles | id | auth.users | id | CASCADE | NO ACTION |
| public.profiles | organization_id | public.organizations | id | NO ACTION | NO ACTION |
| public.push_subscriptions | user_id | auth.users | id | CASCADE | NO ACTION |
| public.rastreamento_alertas | coleta_id | public.coletas | id | SET NULL | NO ACTION |
| public.rastreamento_historico | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m01 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m02 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m03 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m04 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m05 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m06 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m07 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m08 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m09 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m10 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m11 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2026m12 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m01 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m02 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m03 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m04 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m05 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rastreamento_historico_y2027m06 | coleta_id | public.coletas | id | NO ACTION | NO ACTION |
| public.rate_limit_logs | user_id | auth.users | id | SET NULL | NO ACTION |
| public.remediation_actions | applied_by | auth.users | id | SET NULL | NO ACTION |
| public.reward_purchases | delivered_by | auth.users | id | SET NULL | NO ACTION |
| public.reward_purchases | reward_item_id | public.reward_items | id | CASCADE | NO ACTION |
| public.role_permissions | permission_id | public.permissions | id | CASCADE | NO ACTION |
| public.rule_execution_logs | rule_id | public.business_rules | id | CASCADE | NO ACTION |
| public.scheduled_reports | user_id | auth.users | id | CASCADE | NO ACTION |
| public.security_events | user_id | auth.users | id | SET NULL | NO ACTION |
| public.tabelas_frete | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.tarefas_logistica | cancelada_por | auth.users | id | SET NULL | NO ACTION |
| public.tarefas_logistica | concluida_por | auth.users | id | SET NULL | NO ACTION |
| public.tarefas_logistica | entrega_id | public.entregas | id | SET NULL | NO ACTION |
| public.tarefas_logistica | responsavel_id | auth.users | id | SET NULL | NO ACTION |
| public.telemetry_logs | user_id | auth.users | id | SET NULL | NO ACTION |
| public.transportadora_rotas | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.transportadoras | deleted_by | auth.users | id | SET NULL | NO ACTION |
| public.unidades_transportadora | transportadora_id | public.transportadoras | id | CASCADE | NO ACTION |
| public.user_achievements | achievement_id | public.achievements | id | CASCADE | NO ACTION |
| public.user_achievements | user_id | auth.users | id | CASCADE | NO ACTION |
| public.user_levels | rank_id | public.user_ranks | id | NO ACTION | NO ACTION |
| public.user_levels | user_id | auth.users | id | CASCADE | NO ACTION |
| public.user_panel_preferences | user_id | auth.users | id | CASCADE | NO ACTION |
| public.user_roles | user_id | auth.users | id | CASCADE | NO ACTION |
| public.user_sessions | user_id | auth.users | id | CASCADE | NO ACTION |
| public.webauthn_challenges | user_id | auth.users | id | CASCADE | NO ACTION |
| public.webauthn_credentials | user_id | auth.users | id | CASCADE | NO ACTION |
| public.webhook_deliveries | webhook_id | public.client_webhooks | id | CASCADE | NO ACTION |


_Diagrama omitido: mais de 120 tabelas._
