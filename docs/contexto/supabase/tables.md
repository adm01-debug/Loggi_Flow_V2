# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [audit_tmp.cfg](tables/audit_tmp/cfg.md) | table | não | 0 | 2 | não |  |
| [audit_tmp.desativado](tables/audit_tmp/desativado.md) | table | não | 0 | 3 | não |  |
| [audit_tmp.job_test](tables/audit_tmp/job_test.md) | table | não | 0 | 5 | não |  |
| [audit_tmp.load_log](tables/audit_tmp/load_log.md) | table | não | 0 | 5 | não |  |
| [audit_tmp.manifest](tables/audit_tmp/manifest.md) | table | não | 0 | 4 | não |  |
| [audit_tmp.req](tables/audit_tmp/req.md) | table | não | 0 | 3 | não |  |
| [audit_tmp.seed_backup](tables/audit_tmp/seed_backup.md) | table | não | 0 | 4 | não |  |
| [audit_tmp.sql](tables/audit_tmp/sql.md) | table | não | 0 | 2 | não |  |
| [internal.query_baseline](tables/internal/query_baseline.md) | table | não | 0 | 8 | não |  |
| [public.achievements](tables/public/achievements.md) | table | sim | 2 | 12 | não |  |
| [public.ai_chat_messages](tables/public/ai_chat_messages.md) | table | sim | 3 | 6 | não |  |
| [public.ai_delay_predictions](tables/public/ai_delay_predictions.md) | table | sim | 2 | 8 | não |  |
| [public.alertas_custo](tables/public/alertas_custo.md) | table | sim | 4 | 11 | não |  |
| [public.app_config](tables/public/app_config.md) | table | sim | 0 | 3 | não |  |
| [public.architecture_decisions](tables/public/architecture_decisions.md) | table | sim | 1 | 8 | não |  |
| [public.audit_logs](tables/public/audit_logs.md) | partitioned | sim | 4 | 13 | não |  |
| [public.audit_logs_y2026m07](tables/public/audit_logs_y2026m07.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2026m08](tables/public/audit_logs_y2026m08.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2026m09](tables/public/audit_logs_y2026m09.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2026m10](tables/public/audit_logs_y2026m10.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2026m11](tables/public/audit_logs_y2026m11.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2026m12](tables/public/audit_logs_y2026m12.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m01](tables/public/audit_logs_y2027m01.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m02](tables/public/audit_logs_y2027m02.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m03](tables/public/audit_logs_y2027m03.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m04](tables/public/audit_logs_y2027m04.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m05](tables/public/audit_logs_y2027m05.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m06](tables/public/audit_logs_y2027m06.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.audit_logs_y2027m07](tables/public/audit_logs_y2027m07.md) | table (partição) | sim | 2 | 13 | não |  |
| [public.automation_audit_logs](tables/public/automation_audit_logs.md) | table | sim | 2 | 10 | não |  |
| [public.autorizacoes_gasto](tables/public/autorizacoes_gasto.md) | table | sim | 1 | 8 | não | E106: cada gasto autorizado, com autor, valor e motivo. Escrita so por quem tem alcada (policy) ou pelo servidor. |
| [public.bio_sync_alert_rules](tables/public/bio_sync_alert_rules.md) | table | sim | 2 | 9 | não |  |
| [public.bio_sync_telemetry](tables/public/bio_sync_telemetry.md) | table | sim | 2 | 10 | não |  |
| [public.business_rules](tables/public/business_rules.md) | table | sim | 2 | 12 | não |  |
| [public.business_rules_config](tables/public/business_rules_config.md) | table | sim | 2 | 5 | não |  |
| [public.caixas_padrao](tables/public/caixas_padrao.md) | table | sim | 3 | 10 | não | Caixas padrao que preenchem as medidas na cotacao de frete. E138. |
| [public.carrier_api_calls](tables/public/carrier_api_calls.md) | table | sim | 1 | 11 | não | Uma linha por chamada do carrier-gateway (etapa 032). Retencao de 30 dias por cleanup_carrier_api_calls(). |
| [public.carrier_rankings](tables/public/carrier_rankings.md) | table | sim | 1 | 9 | não |  |
| [public.client_webhooks](tables/public/client_webhooks.md) | table | sim | 4 | 9 | não |  |
| [public.clientes](tables/public/clientes.md) | table | sim | 4 | 22 | não | Customer records with delivery preferences |
| [public.codigos_rastreio](tables/public/codigos_rastreio.md) | table | sim | 2 | 13 | não | Dicionario de codigos de rastreio por transportadora e sistema de origem. Etapa 016. |
| [public.coleta_itens](tables/public/coleta_itens.md) | table | sim | 1 | 6 | não | Itens coletados por coleta (contrato coleta.realizada exige champions_item_id, quantidade e peso_kg por item). |
| [public.coletas](tables/public/coletas.md) | table | sim | 5 | 44 | não | Pickup orders from suppliers |
| [public.coletas_eventos](tables/public/coletas_eventos.md) | table | sim | 2 | 12 | não | Trilha de reagendamento, cancelamento e ocorrencia das coletas. Etapa 018. |
| [public.comments](tables/public/comments.md) | table | sim | 4 | 7 | não | Comentários em entidades (ocorrências, coletas, entregas, etc) |
| [public.conciliacao_itens_importados](tables/public/conciliacao_itens_importados.md) | table | sim | 4 | 16 | não |  |
| [public.conciliacoes](tables/public/conciliacoes.md) | table | sim | 4 | 16 | não |  |
| [public.contract_test_logs](tables/public/contract_test_logs.md) | table | sim | 2 | 8 | não |  |
| [public.contratos_produzidos](tables/public/contratos_produzidos.md) | table | sim | 0 | 8 | não |  |
| [public.corridas_loggi](tables/public/corridas_loggi.md) | table | sim | 1 | 34 | não |  |
| [public.cotacoes_frete](tables/public/cotacoes_frete.md) | table | sim | 4 | 23 | não |  |
| [public.cotacoes_multicanal](tables/public/cotacoes_multicanal.md) | table | sim | 5 | 23 | sim |  |
| [public.db_health_score_history](tables/public/db_health_score_history.md) | table | sim | 1 | 10 | não |  |
| [public.db_health_snapshots](tables/public/db_health_snapshots.md) | table | sim | 1 | 9 | não |  |
| [public.db_slo_daily](tables/public/db_slo_daily.md) | table | sim | 1 | 8 | não |  |
| [public.delay_predictions_history](tables/public/delay_predictions_history.md) | table | sim | 3 | 16 | não |  |
| [public.delivery_receipt_audit](tables/public/delivery_receipt_audit.md) | table | sim | 2 | 11 | não |  |
| [public.entrega_itens](tables/public/entrega_itens.md) | table | sim | 1 | 6 | não | Itens do pedido do Champions nesta remessa (uma entrega = uma remessa). Fonte de pedido.despachado/pedido.entregue (contratos exigem champions_item_id e quantidade). |
| [public.entregas](tables/public/entregas.md) | table | sim | 6 | 55 | sim | Delivery orders to customers |
| [public.envio_parcial_autorizacoes](tables/public/envio_parcial_autorizacoes.md) | table | sim | 1 | 11 | não | Quanto o Coordenador Comercial (Champions) autorizou despachar por item de pedido. Fonte: pedido.decisao_tomada@1 assunto=envio_parcial decisao=aprovada. A chave unica (champions_decisao_id, champions_item_id) impede somar o mesmo aviso duas vezes. pedido.cancelado marca cancelada_em. |
| [public.envios_transportadora](tables/public/envios_transportadora.md) | table | sim | 2 | 19 | não | Cada despacho de uma entrega por uma transportadora (permite reentrega e redespacho). Etapa 014. |
| [public.error_events](tables/public/error_events.md) | table | sim | 2 | 7 | não |  |
| [public.evento_destinos](tables/public/evento_destinos.md) | table | sim | 0 | 10 | não |  |
| [public.evento_inbox](tables/public/evento_inbox.md) | table | sim | 0 | 11 | não |  |
| [public.evento_inbox_erros](tables/public/evento_inbox_erros.md) | table | sim | 0 | 7 | não |  |
| [public.evento_publicacao_falha](tables/public/evento_publicacao_falha.md) | table | sim | 0 | 13 | não |  |
| [public.eventos_rastreio](tables/public/eventos_rastreio.md) | partitioned | sim | 2 | 12 | não | Trilha de eventos de rastreio de qualquer transportadora, particionada por mes. Etapa 015. |
| [public.eventos_rastreio_y202611](tables/public/eventos_rastreio_y202611.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202612](tables/public/eventos_rastreio_y202612.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202701](tables/public/eventos_rastreio_y202701.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202702](tables/public/eventos_rastreio_y202702.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202703](tables/public/eventos_rastreio_y202703.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202704](tables/public/eventos_rastreio_y202704.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202705](tables/public/eventos_rastreio_y202705.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202706](tables/public/eventos_rastreio_y202706.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202707](tables/public/eventos_rastreio_y202707.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202708](tables/public/eventos_rastreio_y202708.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202709](tables/public/eventos_rastreio_y202709.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202710](tables/public/eventos_rastreio_y202710.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202711](tables/public/eventos_rastreio_y202711.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.eventos_rastreio_y202712](tables/public/eventos_rastreio_y202712.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.faturas_transportadora](tables/public/faturas_transportadora.md) | table | sim | 5 | 17 | não | Fatura da transportadora com CT-es cobrados, para conciliacao de frete. Etapa 019. |
| [public.feature_flags](tables/public/feature_flags.md) | table | sim | 2 | 7 | não |  |
| [public.fornecedores](tables/public/fornecedores.md) | table | sim | 4 | 16 | não | Supplier records for pickups |
| [public.freight_decisions](tables/public/freight_decisions.md) | table | sim | 2 | 10 | não |  |
| [public.freight_integration_mappings](tables/public/freight_integration_mappings.md) | table | sim | 2 | 6 | não |  |
| [public.freight_selection_rules](tables/public/freight_selection_rules.md) | table | sim | 2 | 10 | não |  |
| [public.freight_webhooks](tables/public/freight_webhooks.md) | table | sim | 3 | 10 | não |  |
| [public.fretes_internos](tables/public/fretes_internos.md) | table | sim | 7 | 14 | não |  |
| [public.fretes_sem_pedido](tables/public/fretes_sem_pedido.md) | table | sim | 1 | 22 | não | Fretes vistos no rastreio das transportadoras sem entrega vinculada (etapa 054). |
| [public.geo_access_rules](tables/public/geo_access_rules.md) | table | sim | 1 | 6 | não |  |
| [public.geo_blocked_attempts](tables/public/geo_blocked_attempts.md) | table | sim | 3 | 7 | não |  |
| [public.geo_blocking_rules](tables/public/geo_blocking_rules.md) | table | sim | 2 | 9 | não |  |
| [public.geo_blocking_settings](tables/public/geo_blocking_settings.md) | table | sim | 2 | 5 | não |  |
| [public.idempotency_keys](tables/public/idempotency_keys.md) | table | sim | 1 | 5 | não |  |
| [public.index_proposals](tables/public/index_proposals.md) | table | sim | 3 | 20 | não |  |
| [public.indicadores_360_chaves](tables/public/indicadores_360_chaves.md) | table | sim | 1 | 7 | não | Chaves de acesso a porta indicadores-360. Guarda apenas o sha256; a chave em si so aparece na emissao. |
| [public.ip_access_rules](tables/public/ip_access_rules.md) | table | sim | 2 | 8 | não |  |
| [public.itens_fatura](tables/public/itens_fatura.md) | table | sim | 5 | 17 | não | Cada CT-e cobrado numa fatura, com valor cotado ao lado para conferencia. Etapa 019. |
| [public.kanban_history](tables/public/kanban_history.md) | table | sim | 2 | 7 | não |  |
| [public.known_devices](tables/public/known_devices.md) | table | sim | 5 | 12 | não |  |
| [public.login_attempts](tables/public/login_attempts.md) | table | sim | 3 | 7 | não |  |
| [public.logistica_reversa](tables/public/logistica_reversa.md) | table | sim | 4 | 13 | não |  |
| [public.malha_cep](tables/public/malha_cep.md) | table | sim | 2 | 14 | não | Faixas de CEP atendidas por unidade da transportadora, com cache da consulta. Etapa 021. |
| [public.metas_empresa](tables/public/metas_empresa.md) | table | sim | 3 | 7 | não | Metas da empresa usadas no Dashboard Executivo. Leitura: autenticados; escrita: admin. |
| [public.mitigation_actions](tables/public/mitigation_actions.md) | table | sim | 1 | 17 | não |  |
| [public.nexus_tactical_logs](tables/public/nexus_tactical_logs.md) | table | sim | 3 | 10 | sim |  |
| [public.notificacoes_custo](tables/public/notificacoes_custo.md) | table | sim | 3 | 9 | não |  |
| [public.notificacoes_envio](tables/public/notificacoes_envio.md) | table | sim | 2 | 19 | não | Registro de cada aviso enviado por envio/coleta: canal, gatilho, destinatario e erro. Etapa 023. |
| [public.notifications](tables/public/notifications.md) | table | sim | 6 | 10 | sim | User notifications with realtime support |
| [public.ocorrencias](tables/public/ocorrencias.md) | table | sim | 8 | 20 | não | Incident reports for pickups and deliveries |
| [public.organizations](tables/public/organizations.md) | table | sim | 2 | 5 | não |  |
| [public.origens_despacho](tables/public/origens_despacho.md) | table | sim | 3 | 8 | não | Locais de onde a empresa despacha (CEP e CNPJ remetente) para a cotacao de frete. E137. |
| [public.outbox](tables/public/outbox.md) | table | sim | 0 | 9 | não |  |
| [public.outbox_entregas](tables/public/outbox_entregas.md) | table | sim | 0 | 8 | não |  |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 2 | 9 | não |  |
| [public.pedido_itens](tables/public/pedido_itens.md) | table | sim | 1 | 8 | não | Total de itens do pedido do Champions (pedido.formalizado v2). Fonte de "total" em loggi_conferir_envio_parcial: completo ou resto nao exige autorizacao; parcial exige. |
| [public.performance_metrics](tables/public/performance_metrics.md) | table | sim | 2 | 13 | não |  |
| [public.permissions](tables/public/permissions.md) | table | sim | 2 | 6 | não |  |
| [public.prediction_accuracy_settings](tables/public/prediction_accuracy_settings.md) | table | sim | 1 | 11 | não |  |
| [public.profiles](tables/public/profiles.md) | table | sim | 4 | 8 | não |  |
| [public.push_subscriptions](tables/public/push_subscriptions.md) | table | sim | 1 | 9 | não |  |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 3 | 13 | não |  |
| [public.rastreamento_alertas](tables/public/rastreamento_alertas.md) | table | sim | 5 | 11 | não |  |
| [public.rastreamento_historico](tables/public/rastreamento_historico.md) | partitioned | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m01](tables/public/rastreamento_historico_y2026m01.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m02](tables/public/rastreamento_historico_y2026m02.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m03](tables/public/rastreamento_historico_y2026m03.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m04](tables/public/rastreamento_historico_y2026m04.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m05](tables/public/rastreamento_historico_y2026m05.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m06](tables/public/rastreamento_historico_y2026m06.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m07](tables/public/rastreamento_historico_y2026m07.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m08](tables/public/rastreamento_historico_y2026m08.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m09](tables/public/rastreamento_historico_y2026m09.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m10](tables/public/rastreamento_historico_y2026m10.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m11](tables/public/rastreamento_historico_y2026m11.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2026m12](tables/public/rastreamento_historico_y2026m12.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m01](tables/public/rastreamento_historico_y2027m01.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m02](tables/public/rastreamento_historico_y2027m02.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m03](tables/public/rastreamento_historico_y2027m03.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m04](tables/public/rastreamento_historico_y2027m04.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m05](tables/public/rastreamento_historico_y2027m05.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rastreamento_historico_y2027m06](tables/public/rastreamento_historico_y2027m06.md) | table (partição) | sim | 2 | 12 | não |  |
| [public.rate_limit_logs](tables/public/rate_limit_logs.md) | table | sim | 4 | 8 | não | Log de janela do rate limit das edge functions. Retencao de 7 dias pelo job de pg_cron `cleanup-rate-limit-logs-daily` (public.cleanup_old_rate_limit_logs). A coluna window_start guarda o instante da requisicao: e com ela que a contagem da janela compara. |
| [public.remediation_actions](tables/public/remediation_actions.md) | table | sim | 4 | 15 | não |  |
| [public.reward_items](tables/public/reward_items.md) | table | sim | 2 | 10 | não |  |
| [public.reward_purchases](tables/public/reward_purchases.md) | table | sim | 3 | 9 | não |  |
| [public.risk_zones](tables/public/risk_zones.md) | table | sim | 2 | 9 | sim |  |
| [public.role_permissions](tables/public/role_permissions.md) | table | sim | 2 | 4 | não |  |
| [public.rte_city_ids](tables/public/rte_city_ids.md) | table | sim | 2 | 10 | não | Mapa CEP/cidade -> CityId da Rodonaves; evita cotacao com CityId 99999. Etapa 022. |
| [public.rte_gateway_health](tables/public/rte_gateway_health.md) | table | sim | 2 | 8 | não |  |
| [public.rte_slo_daily_snapshots](tables/public/rte_slo_daily_snapshots.md) | table | sim | 4 | 14 | não |  |
| [public.rte_slo_targets](tables/public/rte_slo_targets.md) | table | sim | 4 | 7 | não |  |
| [public.rule_execution_logs](tables/public/rule_execution_logs.md) | table | sim | 2 | 10 | não |  |
| [public.scheduled_reports](tables/public/scheduled_reports.md) | table | sim | 4 | 15 | não | Relatórios agendados. O disparo é do job de pg_cron `scheduled-reports-run-due` (a cada 10 min), que chama a ação `run_due` da edge function scheduled-reports; ela gera, envia por Resend e reagenda por `next_send_at`. Ficha docs/pendencias/06-03. |
| [public.security_events](tables/public/security_events.md) | table | sim | 2 | 9 | não |  |
| [public.sla_alerts](tables/public/sla_alerts.md) | table | sim | 2 | 7 | não |  |
| [public.system_heartbeat](tables/public/system_heartbeat.md) | table | sim | 1 | 6 | não | Saúde por serviço, medida pela edge function health-probe (job de pg_cron `system-heartbeat-probe-5m`, a cada 5 min): status + latency_ms de chamada real a banco, storage e auth. Linha com last_check velho = sonda parada, não serviço de pé — é assim que src/lib/systemHealth.ts marca "sem medição". Ficha docs/pendencias/07-13. |
| [public.system_integrity_logs](tables/public/system_integrity_logs.md) | table | sim | 1 | 9 | não |  |
| [public.tabelas_frete](tables/public/tabelas_frete.md) | table | sim | 4 | 12 | não |  |
| [public.tarefas_logistica](tables/public/tarefas_logistica.md) | table | sim | 2 | 22 | não | E710: a Logistica planeja o frete. Uma tarefa por pedido/remessa/motivo, aberta pelo pedido.aprovado (planejar_frete) e reavisada quando a entrega fica pronta para expedir (pronto_para_expedir). |
| [public.telemetry_logs](tables/public/telemetry_logs.md) | table | sim | 2 | 10 | não |  |
| [public.transportadora_credenciais_trilha](tables/public/transportadora_credenciais_trilha.md) | table | sim | 1 | 7 | não |  |
| [public.transportadora_rotas](tables/public/transportadora_rotas.md) | table | sim | 4 | 17 | não |  |
| [public.transportadoras](tables/public/transportadoras.md) | table | sim | 4 | 35 | não | E107: authenticated le todas as colunas MENOS credentials e credentials_cifradas. O valor da credencial so sai para as edges por transportadora_credencial_para_servidor (service_role). |
| [public.unidades_transportadora](tables/public/unidades_transportadora.md) | table | sim | 2 | 20 | não | Unidades (filiais, CDs, agencias) por transportadora. Etapa 021. |
| [public.user_achievements](tables/public/user_achievements.md) | table | sim | 2 | 4 | não |  |
| [public.user_levels](tables/public/user_levels.md) | table | sim | 3 | 12 | não |  |
| [public.user_notification_preferences](tables/public/user_notification_preferences.md) | table | sim | 3 | 13 | não |  |
| [public.user_onboarding](tables/public/user_onboarding.md) | table | sim | 3 | 8 | não |  |
| [public.user_panel_preferences](tables/public/user_panel_preferences.md) | table | sim | 3 | 9 | não |  |
| [public.user_ranks](tables/public/user_ranks.md) | table | sim | 1 | 7 | não |  |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 5 | 4 | não |  |
| [public.user_sessions](tables/public/user_sessions.md) | table | sim | 5 | 12 | não |  |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 2 | 6 | não |  |
| [public.webauthn_credentials](tables/public/webauthn_credentials.md) | table | sim | 4 | 10 | não |  |
| [public.webhook_contract_violations](tables/public/webhook_contract_violations.md) | table | sim | 1 | 8 | não | Campos recusados na validacao dos webhooks de terceiro, por parceiro e versao (etapa 123). |
| [public.webhook_deliveries](tables/public/webhook_deliveries.md) | table | sim | 3 | 8 | não |  |
| [public.webhook_events_processed](tables/public/webhook_events_processed.md) | table | sim | 1 | 5 | não |  |
| [public.webhook_inbound_failures](tables/public/webhook_inbound_failures.md) | table | sim | 2 | 7 | não | Etapa 288 - falha de webhook de entrada por receptor. Sem payload (LGPD). |
