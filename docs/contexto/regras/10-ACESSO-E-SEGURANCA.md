# 10 · ACESSO E SEGURANÇA — quem pode o quê

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `0b77efd955` · branch `main` · 2027-01-01 14:18 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Perfis / roles identificados

`admin`, `assistant`, `authenticated`, `default`, `denied`, `dev`, `gestor`, `granted`, `r`, `role`, `service_role`, `unsupported`, `user`, `visitante`

- Tabelas de perfil/permissão: `user_roles`, `permissions`, `role_permissions`
- Colunas de perfil: `user_roles.role` (app_role NOT NULL DEFAULT 'user'), `ai_chat_messages.role` (TEXT NOT NULL CHECK (role IN ('user', 'assistant'))), `role_permissions.role` (app_role NOT NULL)
- Claims do JWT usados em políticas/funções: nenhum
- Funções usadas dentro de políticas RLS (a regra real está no corpo delas — veja `docs/contexto/supabase/` (snapshot do banco real)): `get_current_organization_id`, `has_role`, `uid`

## Matriz tabela × operação → quem pode (derivada das políticas RLS)

| Tabela | RLS | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `account_lockouts` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `achievements` | enabled | public: has_role(auth.uid(), 'admin')<br>public: true | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `ai_chat_messages` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | — | public: auth.uid() = user_id |
| `ai_delay_predictions` | enabled | public: auth.uid() IS NOT NULL<br>public: EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' ) |
| `alertas_custo` | enabled | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `allowed_ips` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: (auth.uid() = user_id) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: ((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role)) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: ((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role)) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: ((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role)) |
| `app_config` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `architecture_decisions` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `audit_logs` | enabled | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' )<br>public: user_id IN (SELECT id FROM public.profiles WHERE organization_id = public.get_current_organization_id()) | authenticated: auth.uid() IS NOT NULL | — | — |
| `audit_logs_y2026m07` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2026m08` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2026m09` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2026m10` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2026m11` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2026m12` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m01` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m02` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m03` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m04` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m05` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m06` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `audit_logs_y2027m07` | não encontrado | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() IS NOT NULL | sem RLS | sem RLS |
| `auth.users` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `automation_audit_logs` | enabled | public: auth.role() = 'authenticated'<br>authenticated: true | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' |
| `bio_sync_alert_rules` | enabled | authenticated: public.has_role(auth.uid(),'admin')<br>public: true | authenticated: public.has_role(auth.uid(),'admin') | authenticated: public.has_role(auth.uid(),'admin') | authenticated: public.has_role(auth.uid(),'admin') |
| `bio_sync_telemetry` | enabled | authenticated: true | authenticated: public.has_role(auth.uid(), 'admin') | — | — |
| `bitrix_sync_config` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) |
| `bitrix_sync_logs` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) |
| `business_rules` | enabled | public: auth.uid() IS NOT NULL<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `business_rules_config` | enabled | public: auth.role() = 'authenticated'<br>public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' ) | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' ) |
| `carrier_api_calls` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `carrier_rankings` | enabled | authenticated: true | — | — | — |
| `client_webhooks` | enabled | authenticated: created_by = auth.uid() OR has_role(auth.uid(), 'admin') | authenticated: created_by = auth.uid() | authenticated: created_by = auth.uid() OR has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `clientes` | enabled | authenticated: true<br>authenticated: true | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') |
| `codigos_rastreio` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `coleta_itens` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `coletas` | enabled | authenticated: true<br>authenticated: (auth.uid() IS NOT NULL) | authenticated: true<br>authenticated: auth.uid() IS NOT NULL | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `coletas_eventos` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `comments` | enabled | public: true<br>authenticated: true | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id |
| `conciliacao_itens_importados` | enabled | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `conciliacoes` | enabled | authenticated: created_by = auth.uid() OR has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `contract_test_logs` | enabled | — | authenticated: public.has_role(auth.uid(),'admin') | — | — |
| `contratos_produzidos` | enabled | — | — | — | — |
| `corridas_loggi` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `corridas_loggi_aviso_aprovacao` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `corridas_loggi_aviso_orfao` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `cotacoes_frete` | enabled | authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `cotacoes_multicanal` | enabled | authenticated: user_id = auth.uid() OR has_role(auth.uid(), 'admin') | authenticated: user_id = auth.uid() | authenticated: user_id = auth.uid() OR has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `cron.job_run_details` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `db_health_score_history` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | — | — | — |
| `db_health_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | — | — | — |
| `db_slo_daily` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | — | — | — |
| `delay_predictions_history` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `delivery_receipt_audit` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() IS NOT NULL | — | — |
| `driver_badges` | enabled | authenticated: (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text))))<br>authenticated: (auth.uid() = driver_id) | authenticated: (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text)))) | authenticated: (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text)))) | authenticated: (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text)))) |
| `e382_tratador_chamadas` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `email_verification_tokens` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `entrega_itens` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `entregas` | enabled | authenticated: true<br>authenticated: (auth.uid() IS NOT NULL) | authenticated: true<br>authenticated: auth.uid() IS NOT NULL | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `envios_transportadora` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `error_events` | enabled | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') | public: auth.uid() = user_id | — | — |
| `evento_destinos` | enabled | — | — | — | — |
| `evento_fila_motivos` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `evento_fila_saude` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `evento_inbox` | enabled | — | — | — | — |
| `evento_inbox_erros` | enabled | — | — | — | — |
| `evento_inbox_sem_tratador` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `evento_publicacao_falha` | enabled | — | — | — | — |
| `evento_rota_entrada` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `evento_rota_saude` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202611` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202612` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202701` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202702` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202703` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202704` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202705` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202706` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202707` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202708` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202709` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202710` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202711` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `eventos_rastreio_y202712` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `faturas_transportadora` | não encontrado | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `feature_flags` | enabled | public: public.has_role(auth.uid(), 'admin')<br>public: auth.uid() IS NOT NULL | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') |
| `fornecedores` | enabled | authenticated: true<br>authenticated: true | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') |
| `freight_decisions` | enabled | public: auth.uid() = user_id OR auth.role() = 'service_role' | service_role: true | — | — |
| `freight_integration_mappings` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `freight_selection_rules` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `freight_webhooks` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `freight_webhooks_sem_segredo` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `fretes_internos` | enabled | authenticated: true<br>public: organization_id = public.get_current_organization_id()<br>authenticated: auth.uid() IS NOT NULL | authenticated: true<br>public: organization_id = public.get_current_organization_id()<br>authenticated: auth.uid() IS NOT NULL | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') |
| `fretes_sem_pedido` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `geo_access_rules` | enabled | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') |
| `geo_blocked_attempts` | enabled | public: public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() IS NOT NULL<br>authenticated: true | — | — |
| `geo_blocking_rules` | não encontrado | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `geo_blocking_settings` | não encontrado | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `idempotency_keys` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | — | — | — |
| `index_proposals` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | — |
| `internal.query_baseline` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `ip_access_rules` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `itens_fatura` | não encontrado | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `kanban_history` | enabled | authenticated: true | authenticated: auth.uid() IS NOT NULL | — | — |
| `known_devices` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `login_attempts` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() IS NOT NULL<br>authenticated: true | — | — |
| `logistica_reversa` | enabled | public: auth.uid() is not null | public: auth.uid() is not null | public: auth.uid() is not null | — |
| `malha_cep` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `mitigation_actions` | enabled | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') |
| `nexus_tactical_logs` | enabled | authenticated: true | authenticated: public.has_role(auth.uid(), 'admin') | — | — |
| `notificacoes_custo` | enabled | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | — | — |
| `notificacoes_envio` | não encontrado | authenticated: true | sem RLS | sem RLS | sem RLS |
| `notification_templates` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `notifications` | enabled | public: auth.uid() = user_id | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() IS NOT NULL | public: auth.uid() = user_id | public: (auth.uid() = user_id) |
| `ocorrencias` | enabled | authenticated: auth.uid() IS NOT NULL | authenticated: auth.uid() IS NOT NULL<br>authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin')<br>authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `organizations` | enabled | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `outbox` | enabled | — | — | — | — |
| `outbox_entregas` | enabled | — | — | — | — |
| `password_reset_requests` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>public: email IS NOT NULL AND length(email) > 0 AND status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `performance_metrics` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' |
| `permissions` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `prediction_accuracy_settings` | enabled | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id |
| `profiles` | enabled | public: auth.uid() = id<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated: true | — | authenticated: auth.uid() = id | — |
| `push_subscriptions` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `query_telemetry` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: user_id = auth.uid() OR user_id IS NULL | — | authenticated: public.has_role(auth.uid(), 'admin') |
| `rastreamento_alertas` | enabled | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL<br>authenticated: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL<br>authenticated: has_role(auth.uid(), 'admin') | — |
| `rastreamento_historico` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() IS NOT NULL | — | — |
| `rastreamento_historico_y2026m01` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m02` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m03` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m04` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m05` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m06` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: true | — | — |
| `rastreamento_historico_y2026m07` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2026m08` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2026m09` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2026m10` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2026m11` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2026m12` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m01` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m02` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m03` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m04` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m05` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rastreamento_historico_y2027m06` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rate_limit_logs` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() IS NOT NULL<br>authenticated: true | — | public: has_role(auth.uid(), 'admin'::app_role) |
| `remediation_actions` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `reward_items` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>public: auth.uid() IS NOT NULL | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `reward_purchases` | enabled | public: auth.uid() = user_id<br>public: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id | public: has_role(auth.uid(), 'admin'::app_role) | — |
| `reward_redemptions` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | — | — |
| `rewards` | enabled | public: true | — | — | — |
| `risk_zones` | enabled | public: auth.role() = 'authenticated' | — | — | — |
| `role_permissions` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: auth.uid() IS NOT NULL | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `rte_city_ids` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `rte_gateway_health` | enabled | authenticated: true | — | — | authenticated: public.has_role(auth.uid(), 'admin') |
| `rte_slo_daily_snapshots` | enabled | authenticated: true | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `rte_slo_targets` | enabled | authenticated: true | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `rule_execution_logs` | enabled | public: auth.uid() IS NOT NULL | authenticated: auth.uid() IS NOT NULL | — | — |
| `scheduled_reports` | não encontrado | public: (auth.uid() = user_id) | public: (auth.uid() = user_id) | public: (auth.uid() = user_id) | public: (auth.uid() = user_id) |
| `security_events` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())<br>authenticated: auth.uid() IS NOT NULL | — | — |
| `sla_alerts` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' |
| `system_adr` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) |
| `system_contract_schemas` | enabled | authenticated: true | — | — | — |
| `system_heartbeat` | enabled | public: true | — | — | — |
| `system_integrity_logs` | enabled | authenticated: auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor') | authenticated: auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor') | authenticated: auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor') | authenticated: auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor') |
| `tabelas_frete` | enabled | authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `telemetry_logs` | enabled | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin' ) | authenticated: auth.uid() IS NOT NULL | — | — |
| `transportadora_credenciais_trilha` | não encontrado | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) | sem RLS | sem RLS | sem RLS |
| `transportadora_rotas` | enabled | authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') | authenticated: has_role(auth.uid(), 'admin') |
| `transportadoras` | enabled | authenticated: true<br>authenticated: true | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin') |
| `transportadoras_publicas` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `unidades_transportadora` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `user_achievements` | enabled | public: auth.uid() = user_id | authenticated: true<br>authenticated: auth.uid() IS NOT NULL | — | — |
| `user_gamification` | enabled | public: auth.uid() = user_id | — | public: auth.uid() = user_id | — |
| `user_levels` | enabled | public: auth.uid() = user_id<br>authenticated: true | authenticated: true<br>authenticated: auth.uid() IS NOT NULL | — | — |
| `user_notification_preferences` | enabled | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | — |
| `user_onboarding` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | — |
| `user_panel_preferences` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | — |
| `user_ranks` | enabled | public: true | — | — | — |
| `user_roles` | enabled | public: auth.uid() = user_id | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `user_sessions` | enabled | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id |
| `v_prediction_accuracy` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `v_prediction_accuracy_by_carrier` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `v_prediction_accuracy_daily` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `v_prediction_accuracy_daily_carrier` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `webauthn_challenges` | enabled | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `webauthn_credentials` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `webhook_contract_violations` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `webhook_deliveries` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.client_webhooks w WHERE w.id = webhook_deliveries.webhook_id AND (w.created_by = auth.uid() OR  | authenticated: auth.uid() IS NOT NULL<br>authenticated: true | — | — |
| `webhook_events_processed` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin') | — | — | — |
| `webhook_inbound_failures` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | service_role: true | — | — |

> `—` com RLS ligado = ninguém além de service_role. `sem RLS` = qualquer chave anon lê/escreve tudo.

## Onde o RLS é IGNORADO (service_role) — 344 arquivo(s)

- `docs/contexto/supabase/functions/public/add_user_xp__6545237add1d179a.sql`
- `docs/contexto/supabase/migrations/20261206140807_get_public_tracking_link_20261206140807_get_public_tracking_link.sql`
- `docs/contexto/supabase/migrations/20261206145222_flag_rastreio_publico_20261206145222_flag_rastreio_publico.sql`
- `docs/seguranca/banco-produtos-doufsxqlfjyuvxuezpln/20261125-aplicado-revoke-anon-mv_product_compositions.sql`
- `scripts/ai-context/cenarios.mjs`
- `scripts/ai-context/gerar.unit.mjs`
- `scripts/audit/manifest-summary-content-hash.unit.mjs`
- `scripts/audit/manifest_full.sql`
- `scripts/audit/sql.unit.mjs`
- `scripts/ci/check-soft-delete.mjs`
- `scripts/db-audit/check-fresh.unit.mjs`
- `scripts/db-audit/check-grants-fresh.mjs`
- `scripts/db-audit/grants-baseline.sql`
- `scripts/db-audit/sql-banco-local.unit.mjs`
- `scripts/historico/origem_remediacao_2026-08-31.sql`
- `scripts/inventario/gerar-banco.mjs`
- `scripts/inventario/gerar-banco.unit.mjs`
- `scripts/ops/pos-deploy-functions.unit.mjs`
- `scripts/ops/pos_deploy_functions.sql`
- `scripts/ops/set-missing-secrets.unit.mjs`
- `scripts/regras_negocio/generate.py`
- `scripts/seed-database.ts`
- `scripts/seed/seed-database.unit.mjs`
- `scripts/supabase_snapshot/snapshot.py`
- `scripts/supabase_snapshot/test_snapshot_postgres.py`
- `src/components/eventos/EntregasTravadasPanel.tsx`
- `src/components/rodonaves/RTEGatewayHealthPanel.test.tsx`
- `src/hooks/auth/useAuth.tsx`
- `src/hooks/common/useBulkActions.ts`
- `src/hooks/gamification/useGamification.ts`
- `src/hooks/logistics/useApurarFreteFinal.test.ts`
- `src/hooks/logistics/useApurarFreteFinal.ts`
- `src/hooks/rodonaves/useGatewayHealth.ts`
- `src/hooks/system/useBarramentoEventos.test.ts`
- `src/hooks/system/useBarramentoEventos.ts`
- `supabase/functions/_shared/alcadaFinanceira.ts`
- `supabase/functions/_shared/auth.ts`
- `supabase/functions/_shared/carrierApiCalls.ts`
- `supabase/functions/_shared/e106_alcada_corrida_test.ts`
- `supabase/functions/_shared/edgeAuthContract.test.ts`
- `supabase/functions/_shared/eventosAdmin.ts`
- `supabase/functions/_shared/freteFinal.ts`
- `supabase/functions/_shared/harnessContrato/casosComuns.test.ts`
- `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`
- `supabase/functions/_shared/harnessContrato/envDeTeste.ts`
- `supabase/functions/_shared/harnessContrato/envelopeDeErro.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa071.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa073.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa074.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa100.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa101.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa102.test.ts`
- `supabase/functions/_shared/harnessContrato/etapa108.test.ts`
- `supabase/functions/_shared/idempotency.test.ts`
- `supabase/functions/_shared/idempotency.ts`
- `supabase/functions/_shared/idempotencyState.ts`
- `supabase/functions/_shared/invokeFunction.ts`
- `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts`
- `supabase/functions/_shared/promo-tarefas/eventos.ts`
- `supabase/functions/_shared/rateLimiter.ts`
- `supabase/functions/_shared/rateLimiter_test.ts`
- `supabase/functions/accuracy-meta-monitor/index.ts`
- `supabase/functions/accuracy-weekly-digest/index.ts`
- `supabase/functions/ai-logistics-assistant/index.test.ts`
- `supabase/functions/ai-logistics-assistant/index.ts`
- `supabase/functions/braspress-sync/index.ts`
- `supabase/functions/braspress-sync/index_test.ts`
- `supabase/functions/carrier-gateway/index.ts`
- `supabase/functions/carrier-webhook-receiver/index.ts`
- `supabase/functions/check-password-breach/contract.test.ts`
- `supabase/functions/check-password-breach/index.ts`
- `supabase/functions/check-password-breach/index_test.ts`
- `supabase/functions/check-rate-limit/handler_test.ts`
- `supabase/functions/check-rate-limit/index.ts`
- `supabase/functions/check-rate-limit/index_test.ts`
- `supabase/functions/db-health-snapshot/index.ts`
- `supabase/functions/db-health-snapshot/index_test.ts`
- `supabase/functions/db-health-weekly-report/index.ts`
- `supabase/functions/db-health-weekly-report/index_test.ts`
- `supabase/functions/db-regression-monitor/index.ts`
- `supabase/functions/db-regression-monitor/index_test.ts`
- `supabase/functions/eventos-admin/contract.test.ts`
- `supabase/functions/eventos-admin/index.ts`
- `supabase/functions/eventos-despachante/index.ts`
- `supabase/functions/eventos-inbox/index.ts`
- `supabase/functions/evolution-whatsapp/e106_disparo_admin_test.ts`
- `supabase/functions/evolution-whatsapp/index.ts`
- `supabase/functions/evolution-whatsapp/index_test.ts`
- `supabase/functions/execute-protocol/index.ts`
- `supabase/functions/execute-protocol/index_test.ts`
- `supabase/functions/external-db-bridge/index.ts`
- `supabase/functions/external-db-bridge/index_test.ts`
- `supabase/functions/freight-quote-for-gifts/contract.test.ts`
- `supabase/functions/freight-quote-for-gifts/index.ts`
- `supabase/functions/freight-webhook-dispatch/e106_alcada_test.ts`
- `supabase/functions/freight-webhook-dispatch/index.ts`
- `supabase/functions/frete-final-apurar/contract.test.ts`
- `supabase/functions/frete-final-apurar/index.ts`
- `supabase/functions/gerenciar-usuarios/index.ts`
- `supabase/functions/gerenciar-usuarios/index_test.ts`
- `supabase/functions/get-weather-data/index_test.ts`
- `supabase/functions/health-check/index.ts`
- `supabase/functions/health-check/index_test.ts`
- `supabase/functions/health-probe/index.ts`
- `supabase/functions/health-probe/index_test.ts`
- `supabase/functions/health/index.ts`
- `supabase/functions/health/index_test.ts`
- `supabase/functions/ingest-biosync/index.ts`
- `supabase/functions/ingest-biosync/index_test.ts`
- `supabase/functions/lalamove-api/e107_credencial_da_tela_test.ts`
- `supabase/functions/lalamove-api/index.ts`
- `supabase/functions/lalamove-api/index_test.ts`
- `supabase/functions/lalamove-tracking/index.ts`
- `supabase/functions/lalamove-tracking/index_test.ts`
- `supabase/functions/lalamove-webhook/index.ts`
- `supabase/functions/lgpd-erase-user/handler.test.ts`
- `supabase/functions/lgpd-erase-user/index.ts`
- `supabase/functions/lgpd-erase-user/index_test.ts`
- `supabase/functions/log-login-attempt/index.ts`
- `supabase/functions/log-login-attempt/index_test.ts`
- `supabase/functions/log-security-event/index.ts`
- `supabase/functions/log-security-event/index_test.ts`
- `supabase/functions/melhor-envio-api/e106_alcada_test.ts`
- `supabase/functions/melhor-envio-api/e106_teto_test.ts`
- `supabase/functions/melhor-envio-api/e107_credencial_da_tela_test.ts`
- `supabase/functions/melhor-envio-api/index.ts`
- `supabase/functions/melhor-envio-api/index_test.ts`
- `supabase/functions/melhor-envio-api/politicaFrete.ts`
- `supabase/functions/new-device-alert/contract.test.ts`
- `supabase/functions/new-device-alert/index.ts`
- `supabase/functions/new-device-alert/index_test.ts`
- `supabase/functions/nexus-auto-healing/index.ts`
- `supabase/functions/nexus-auto-healing/index_test.ts`
- `supabase/functions/nexus-webhook-receiver/index.ts`
- `supabase/functions/nexus-webhook-receiver/index_test.ts`
- `supabase/functions/normalize-freight-response/handler.test.ts`
- `supabase/functions/normalize-freight-response/index.ts`
- `supabase/functions/normalize-freight-response/index_test.ts`
- `supabase/functions/notify-client-status/contract.test.ts`
- `supabase/functions/notify-client-status/index.test.ts`
- `supabase/functions/notify-client-status/index.ts`
- `supabase/functions/ocr-receipt-processor/index.ts`
- `supabase/functions/ocr-receipt-processor/index_test.ts`
- `supabase/functions/predict-delays-scheduled/index.ts`
- `supabase/functions/predict-delays-scheduled/index_test.ts`
- `supabase/functions/predict-delays/index.ts`
- `supabase/functions/predict-delays/index_test.ts`
- `supabase/functions/push-send/contract.ts`
- `supabase/functions/push-send/index.ts`
- `supabase/functions/push-send/index_test.ts`
- … +194 (lista completa em `context.json`)

## Funções SQL `SECURITY DEFINER` (rodam com privilégio do dono, ignoram RLS)

- `add_user_xp`
- `alert_slow_queries`
- `apply_index_proposal`
- `audit_log_trigger`
- `auto_revert_ineffective_indexes`
- `cancel_long_running_query`
- `capture_index_proposal_baseline`
- `check_and_alert_health_regression`
- `check_and_alert_rollback_wal`
- `cleanup_old_contract_test_logs`
- `cleanup_old_delay_predictions`
- `cleanup_old_health_snapshots`
- `cleanup_old_notifications`
- `cleanup_old_telemetry_logs`
- `collect_db_health`
- `compute_db_slo_for`
- `corrida_loggi_aplicar_status`
- `corrida_loggi_publicar`
- `count_prediction_breach_days`
- `count_prediction_breach_days_bulk`
- `delta_load`
- `delta_pull`
- `detect_health_score_regression`
- `drop_old_partitions`
- `ensure_future_partitions`
- `ensure_monthly_partition`
- `evento_inbox_ao_receber`
- `evento_inbox_processar`
- `eventos_contrato_ativar`
- `eventos_cron_valido`
- `eventos_destino_aceitar_historico`
- `eventos_destino_ativar`
- `eventos_destino_salvar`
- `eventos_finalizar`
- `eventos_loggi_coleta`
- `eventos_loggi_entrega`
- `eventos_publicar_em`
- `eventos_receber`
- `eventos_receber_historico`
- `eventos_receber_identificado`
- `eventos_reenfileirar`
- `eventos_reenviar_janela`
- `eventos_reprocessar_entrada`
- `eventos_reprocessar_erros`
- `eventos_reprocessar_sem_tratador`
- `eventos_republicar`
- `eventos_republicar_como_atual`
- `eventos_republicar_sem_destino`
- `eventos_reservar_lote`
- `eventos_rota_testar`
- `eventos_segredo_destino`
- `execute_nexus_protocol`
- `generate_coleta_numero`
- `generate_entrega_numero`
- `get_active_sessions_summary`
- `get_autovacuum_health`
- `get_bloat_hotspots`
- `get_cache_hit_ratios`
- `get_capacity_forecast_fast`
- `get_carrier_performance_fast`
- `get_carrier_performance_stats`
- `get_cron_jobs_status`
- `get_current_organization_id`
- `get_dashboard_metrics`
- `get_dashboard_metrics_fast`
- `get_duplicate_indexes`
- `get_extensions_audit`
- `get_global_health_score_fast`
- `get_health_anomalies_fast`
- `get_health_score_history_fast`
- `get_index_roi_summary`
- `get_leaderboard`
- `get_load_heatmap`
- `get_lock_conflicts`
- `get_long_running_queries`
- `get_maintenance_windows`
- `get_monthly_analytics`
- `get_public_tracking`
- `get_query_detail_fast`
- `get_query_index_suggestion`
- `get_query_regressions_fast`
- `get_remediation_mttr_fast`
- `get_remediation_suggestions_fast`
- `get_replication_status`
- `get_rls_audit`
- `get_seq_scan_hotspots`
- `get_table_coaccess_graph`
- `get_temp_file_stats`
- `get_top_queries_fast`
- `get_top_tables_by_size`
- `get_transaction_health`
- `get_unindexed_foreign_keys`
- `get_unused_indexes`
- `get_user_permissions`
- `get_wal_health`
- `get_wraparound_status`
- `handle_new_user`
- `handle_new_user_levels`
- `has_permission`
- `log_biometric_anomaly`
- `loggi_processar_inbox`
- `loggi_reprocessar_inbox`
- `mark_predictions_accurate`
- `measure_index_proposal_impact`
- `notify_coleta_atrasada`
- `notify_conquista_desbloqueada`
- `notify_entrega_atrasada`
- `notify_entrega_concluida`
- `notify_frete_interno_concluido`
- `notify_ocorrencia_registrada`
- `persist_db_health_snapshot`
- `persist_global_health_score`
- `purge_rte_gateway_health`
- `purge_webhook_inbound_failures`
- `reconcile_pending_freights`
- `record_heartbeat`
- `refresh_dashboard_views`
- `reindex_hot_indexes`
- `reject_index_proposal`
- `rte_gateway_sustained_downtime`
- `rte_rollup_slo_daily`
- `snapshot_query_baseline`
- `system_health_check`
- `transportadora_credenciais_chaves`
- `transportadora_credenciais_gravar`
- `transportadora_credenciais_migrar_claro`
- `update_carrier_ranking`
- `update_device_last_seen`
- `update_user_rank`
- `update_user_streak`

## Edge functions públicas (sem JWT — qualquer um chama)

- `predict-delays-scheduled`
- `lalamove-webhook`
- `rodonaves-webhook`
- `carrier-webhook-receiver`
- `nexus-webhook-receiver`
- `evolution-whatsapp`
- `resend-email`
- `braspress-sync`
- `log-security-event`
- `webhook-status`
- `health`
- `health-check`
- `melhor-envio-api`
- `freight-quote-for-gifts`
- `health-probe`
- `sync-risk-zones`
- `notify-client-status`
- `eventos-inbox`
- `eventos-despachante`
- `get-client-ip`

## Rotas protegidas no front

| Rota | Guard | Roles | Arquivo |
|---|---|---|---|
| / | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| / | ProtectedRoute |  | `scripts/inventario/gerar-rotas.unit.mjs` |
| /admin | ProtectedRoute | admin | `scripts/inventario/gerar-rotas.unit.mjs` |
| /admin-x | ProtectedRoute | admin | `src/components/auth/ProtectedRoute.admin.test.tsx` |
| /app | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /area | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /entregas | ProtectedRoute |  | `src/components/auth/ProtectedRoute.test.tsx` |
| /rastreamento/:id | ProtectedRoute |  | `scripts/inventario/gerar-rotas.unit.mjs` |

Guards usados: Protected, ProtectedRoute, RequireAuth

Middleware matcher (Next.js): nenhum

## Grants / Revokes (agrupados por role e privilégio)

| Ação | Para/De | Privilégios | Objetos |
|---|---|---|---|
| grant | PUBLIC | execute | `fn_tr_regras_coletas`, `fn_tr_regras_entregas`, `fn_tr_webhook_coletas`, `fn_tr_webhook_entregas`, `notify_client_delivery_status`, `fn_regra_condicao_ok`, `fn_regra_condicoes_ok`, `loggi_processar_inbox`, `loggi_registrar_falha`, `loggi_reprocessar_inbox`, `loggi_vincular_nf_autorizada`, `loggi_vincular_romaneio`, `loggi_entrega_total`, `loggi_frete_estimado_da_cotacao` |
| grant | PUBLIC, anon, authenticated, service_role | execute | `fn_porteiro_segundo_fator` |
| grant | anon | execute | `get_public_tracking`, `is_public_tracking_enabled`, `get_public_tracking`, `is_public_tracking_enabled`, `get_public_tracking_events`, `get_public_tracking`, `loggi_entrega_total`, `loggi_frete_estimado_da_cotacao` |
| grant | anon | insert | `password_reset_requests` |
| grant | anon | select,maintain | `account_lockouts`, `allowed_ips`, `driver_badges`, `email_verification_tokens`, `notification_templates`, `system_adr`, `system_contract_schemas` |
| grant | anon, authenticated | execute | `get_public_tracking`, `get_public_tracking`, `get_public_tracking`, `loggi_planejar_coleta_autorizada`, `loggi_processar_inbox`, `loggi_registrar_falha`, `loggi_reprocessar_inbox`, `loggi_vincular_nf_autorizada`, `loggi_vincular_romaneio` |
| grant | anon, authenticated, service_role | execute | `get_public_tracking`, `xp_for_level`, `calculate_level`, `registrar_crash_ui`, `indicadores_360_loggi` |
| grant | authenticated | delete | `entregas`, `coletas`, `faturas_transportadora`, `itens_fatura` |
| grant | authenticated | execute | `get_public_tracking`, `is_public_tracking_enabled`, `add_user_xp`, `create_notification`, `broadcast_notification`, `get_leaderboard`, `add_user_xp`, `update_user_streak`, `add_user_xp`, `calculate_level`, `get_carrier_performance_stats`, `get_leaderboard`, `get_user_permissions`, `purchase_reward`, `update_user_streak` … +56 |
| grant | authenticated | insert | `reward_purchases` |
| grant | authenticated | insert, update | `transportadoras`, `transportadoras`, `faturas_transportadora`, `itens_fatura` |
| grant | authenticated | select | `mv_dashboard_metrics`, `mv_carrier_performance`, `db_health_snapshots`, `db_slo_daily`, `db_health_score_history`, `delay_predictions_history`, `v_prediction_accuracy`, `v_prediction_accuracy`, `rte_gateway_health`, `envios_transportadora`, `eventos_rastreio`, `codigos_rastreio`, `cotacoes_frete`, `coletas_eventos`, `faturas_transportadora` … +26 |
| grant | authenticated | select, insert | `tarefas_logistica` |
| grant | authenticated | select, insert, update | `index_proposals`, `origens_despacho`, `caixas_padrao`, `metas_empresa` |
| grant | authenticated | select, insert, update, delete | `remediation_actions`, `prediction_accuracy_settings`, `mitigation_actions`, `rte_slo_targets`, `rte_slo_daily_snapshots` |
| grant | authenticated | select,insert,delete,maintain,update | `account_lockouts`, `allowed_ips`, `driver_badges`, `email_verification_tokens`, `notification_templates`, `system_adr`, `system_contract_schemas` |
| grant | authenticated | update, insert, delete | `profiles` |
| grant | authenticated, service_role | execute | `has_role`, `has_permission`, `get_user_permissions`, `get_current_organization_id`, `get_leaderboard`, `get_dashboard_metrics`, `get_carrier_performance_stats`, `get_monthly_analytics`, `refresh_dashboard_views`, `get_dashboard_metrics_fast`, `get_carrier_performance_fast`, `get_transaction_health`, `get_wal_health`, `get_calibrated_tolerance`, `count_prediction_breach_days` … +55 |
| grant | authenticated, service_role | select | `v_prediction_accuracy_by_carrier`, `v_prediction_accuracy_daily`, `v_prediction_accuracy_daily_carrier`, `indicadores_360_chaves_publicas` |
| grant | service_role | all | `mv_dashboard_metrics`, `mv_carrier_performance`, `db_health_snapshots`, `db_slo_daily`, `remediation_actions`, `db_health_score_history`, `index_proposals`, `delay_predictions_history`, `prediction_accuracy_settings`, `mitigation_actions`, `rte_gateway_health`, `rte_slo_targets`, `rte_slo_daily_snapshots`, `entrega_itens`, `coleta_itens` … +16 |
| grant | service_role | execute | `get_public_tracking`, `is_public_tracking_enabled`, `update_carrier_ranking`, `drop_old_partitions`, `cleanup_old_notifications`, `record_heartbeat`, `alert_slow_queries`, `public`, `ensure_monthly_partition`, `ensure_future_partitions`, `ensure_monthly_partition`, `refresh_dashboard_views`, `cleanup_old_health_snapshots`, `persist_db_health_snapshot`, `compute_db_slo_for` … +127 |
| grant | service_role | select | `evento_fila_saude`, `evento_fila_saude`, `evento_fila_motivos`, `evento_rota_saude`, `evento_rota_entrada`, `evento_fila_saude`, `evento_fila_motivos`, `evento_inbox_sem_tratador`, `evento_rota_saude`, `evento_rota_entrada`, `evento_fila_saude`, `evento_fila_motivos`, `evento_inbox_sem_tratador`, `evento_rota_saude`, `evento_rota_entrada` … +6 |
| grant | service_role | select, insert, update | `contratos_produzidos`, `contratos_produzidos`, `contratos_produzidos`, `autorizacoes_gasto`, `contratos_produzidos` |
| grant | service_role | select, insert, update, delete | `envios_transportadora`, `eventos_rastreio`, `codigos_rastreio`, `cotacoes_frete`, `coletas_eventos`, `faturas_transportadora`, `itens_fatura`, `transportadoras`, `unidades_transportadora`, `malha_cep`, `rte_city_ids`, `notificacoes_envio`, `origens_despacho`, `caixas_padrao`, `transportadoras` |
| grant | service_role | usage | `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq` |
| revoke | PUBLIC | all | `get_public_tracking`, `is_public_tracking_enabled`, `get_public_tracking`, `add_user_xp`, `update_user_streak`, `system_health_check`, `refresh_dashboard_views`, `internal.collect_db_health`, `persist_db_health_snapshot`, `get_health_anomalies_fast`, `compute_db_slo_for`, `get_capacity_forecast_fast`, `get_remediation_suggestions_fast`, `get_long_running_queries`, `cancel_long_running_query` … +32 |
| revoke | PUBLIC | execute | `add_user_xp`, `audit_trigger_func`, `calculate_level`, `cleanup_old_telemetry_logs`, `fn_audit_trigger`, `generate_coleta_numero`, `generate_entrega_numero`, `get_carrier_performance_stats`, `get_leaderboard`, `get_user_permissions`, `handle_new_user`, `handle_new_user_levels`, `notify_coleta_atrasada`, `notify_conquista_desbloqueada`, `notify_entrega_atrasada` … +23 |
| revoke | PUBLIC, anon | all | `refresh_dashboard_views`, `get_dashboard_metrics_fast`, `get_carrier_performance_fast`, `get_query_regressions_fast`, `get_top_queries_fast`, `get_cron_jobs_status`, `get_table_coaccess_graph`, `get_seq_scan_hotspots`, `get_unused_indexes`, `get_bloat_hotspots`, `get_unindexed_foreign_keys`, `get_transaction_health`, `get_wal_health`, `update_user_streak`, `purchase_reward` … +18 |
| revoke | PUBLIC, anon | execute | `execute_nexus_protocol`, `system_health_check`, `count_prediction_breach_days`, `count_prediction_breach_days_bulk`, `loggi_entrega_total`, `loggi_frete_estimado_da_cotacao` |
| revoke | PUBLIC, anon, authenticated | all | `drop_old_partitions`, `cleanup_old_notifications`, `record_heartbeat`, `alert_slow_queries`, `update_user_rank`, `handle_new_user_levels`, `audit_log_trigger`, `tr_increment_version`, `handle_optimistic_locking`, `update_performance_metrics`, `fn_audit_trigger`, `update_device_last_seen`, `generate_entrega_numero`, `generate_coleta_numero`, `notify_coleta_atrasada` … +60 |
| revoke | PUBLIC, anon, authenticated | execute | `ensure_monthly_partition`, `ensure_future_partitions`, `ensure_monthly_partition`, `cleanup_old_telemetry_logs`, `cleanup_old_telemetry_logs`, `cleanup_old_notifications`, `drop_old_partitions`, `ensure_monthly_partition`, `ensure_future_partitions`, `reconcile_pending_freights`, `alert_slow_queries`, `record_heartbeat`, `validate_payload_schema`, `add_user_xp`, `update_user_streak` … +36 |
| revoke | anon | all | `bio_sync_telemetry`, `nexus_tactical_logs`, `carrier_rankings`, `kanban_history`, `transportadoras`, `organizations`, `purge_webhook_inbound_failures`, `mcp_exec`, `mcp_exec_many`, `entrega_itens`, `coleta_itens`, `loggi_vincular_coleta`, `loggi_apurar_frete_final`, `corridas_loggi`, `transportadoras_publicas` … +1 |
| revoke | anon | delete, truncate | `entregas`, `coletas` |
| revoke | anon | execute | `add_user_xp`, `calculate_level`, `cleanup_old_telemetry_logs`, `get_carrier_performance_stats`, `get_leaderboard`, `get_user_permissions`, `purchase_reward`, `update_user_streak`, `xp_for_level`, `update_carrier_ranking`, `get_autovacuum_health`, `get_wraparound_status`, `get_active_sessions_summary`, `get_top_tables_by_size`, `get_rls_audit` … +30 |
| revoke | anon | insert, update, delete, truncate, trigger, references | `public` |
| revoke | anon | select | `transportadoras` |
| revoke | anon, authenticated | all | `carrier_api_calls`, `carrier_api_calls_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `tarefas_logistica`, `indicadores_360_chaves`, `indicadores_360_chaves_publicas`, `indicadores_360_chave_emitir`, `indicadores_360_chave_revogar`, `indicadores_360_loggi_calcular`, `indicadores_360_loggi`, `envio_parcial_autorizacoes`, `envio_parcial_autorizacoes` … +2 |
| revoke | anon, authenticated | delete, truncate | `entregas`, `coletas` |
| revoke | anon, authenticated | execute | `cleanup_old_contract_test_logs`, `loggi_planejar_coleta_autorizada`, `loggi_processar_inbox`, `loggi_registrar_falha`, `loggi_reprocessar_inbox`, `loggi_vincular_nf_autorizada`, `loggi_vincular_romaneio`, `loggi_processar_inbox` |
| revoke | anon, authenticated | select | `transportadoras` |
| revoke | anon, public | execute | `audit_log_trigger`, `cleanup_old_telemetry_logs`, `execute_nexus_protocol`, `get_current_organization_id`, `get_monthly_analytics`, `log_biometric_anomaly`, `reconcile_pending_freights`, `update_user_rank`, `validate_payload_schema` |
| revoke | authenticated | all | `purge_webhook_inbound_failures`, `mcp_exec`, `mcp_exec_many`, `loggi_vincular_coleta`, `loggi_apurar_frete_final`, `reconcile_pending_freights` |
| revoke | authenticated | execute | `rte_rollup_slo_daily`, `apply_index_proposal`, `cancel_long_running_query` |
| revoke | authenticated | insert, update, truncate | `faturas_transportadora`, `itens_fatura` |
| revoke | authenticated | select | `transportadoras` |
| revoke | authenticated | truncate, trigger, references | `public` |
| revoke | authenticated | update, insert, delete | `profiles` |
| revoke | authenticated, anon | delete, truncate | `faturas_transportadora`, `itens_fatura` |
| revoke | authenticated, anon | insert | `reward_purchases`, `autorizacoes_gasto` |
| revoke | authenticated, anon | update, delete | `autorizacoes_gasto` |
| revoke | public | all | `registrar_crash_ui`, `loggi_vincular_coleta`, `loggi_apurar_frete_final` |
| revoke | public | execute | `get_dashboard_metrics`, `update_user_streak`, `get_dashboard_metrics`, `get_dashboard_metrics` |
| revoke | public, anon | all | `get_remediation_mttr_fast`, `loggi_confirmar_despacho`, `add_user_xp`, `pode_aprovar_corrida`, `corrida_loggi_aprovar`, `corrida_loggi_recusar`, `corrida_teto_automatico`, `corrida_politica_frete`, `corrida_politica_frete_definir`, `corrida_loggi_limite_frete`, `corrida_loggi_aprovar`, `corrida_loggi_publicar`, `corrida_loggi_publicar`, `tem_alcada_financeira`, `eu_tenho_alcada_financeira` … +20 |
| revoke | public, anon, authenticated | all | `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber`, `eventos_reenfileirar`, `eventos_reprocessar_entrada`, `eventos_reenviar_janela`, `evento_fila_saude`, `loggi_aplicar_prazo_iniciado`, `loggi_cliente_do_evento`, `loggi_fornecedor_do_evento`, `loggi_criar_entrega_do_pedido`, `loggi_criar_coleta_da_compra`, `loggi_criar_coleta_da_compra`, `loggi_planejar_coleta_autorizada` … +116 |
| revoke | public, anon, authenticated, service_role | all | `eventos_republicar` |
| revoke | service_role, authenticated, anon | delete, truncate | `autorizacoes_gasto` |

## Riscos de acesso detectados

| Tabela | Problema | Arquivos |
|---|---|---|
| `carrier_api_calls` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useSaudeDoSync.ts` |
| `codigos_rastreio` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| `coletas_eventos` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useColetaEventos.ts` |
| `corridas_loggi` | acessada do front (2 arquivo(s)) sem RLS (não encontrado) | `src/hooks/useCorridasAprovacao.ts`<br>`src/hooks/usePedirCorrida.ts` |
| `envios_transportadora` | acessada do front (4 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTECoberturaDadosPanel.tsx`<br>`src/components/shipping/ImportarXmlCte.tsx`<br>`src/hooks/logistics/useUnifiedTracking.tsx`<br>`src/pages/FaturasTransportadora.tsx` |
| `eventos_rastreio` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useUnifiedTracking.tsx` |
| `faturas_transportadora` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/pages/FaturasTransportadora.tsx` |
| `freight_webhooks_sem_segredo` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/transportadoras/FreightWebhooks.tsx` |
| `fretes_sem_pedido` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/logistics/useRodonavesTracking.tsx` |
| `geo_blocking_rules` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/security/useGeoBlockingRules.ts` |
| `geo_blocking_settings` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/security/useGeoBlocking.ts` |
| `itens_fatura` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/pages/FaturasTransportadora.tsx` |
| `malha_cep` | acessada do front (2 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTEMalhaPanel.tsx`<br>`src/components/rodonaves/RTERetiradaUnidade.tsx` |
| `notificacoes_custo` | front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/hooks/logistics/useCostAlerts.tsx` |
| `notificacoes_envio` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/notifications/AvisosEnviadosPanel.tsx` |
| `transportadoras_publicas` | acessada do front (19 arquivo(s)) sem RLS (não encontrado) | `src/components/coletas/PickupDialog.tsx`<br>`src/components/rodonaves/RTEPrazoRealPanel.tsx`<br>`src/components/rodonaves/RTEUnidadesPanel.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>… +15 |
| `unidades_transportadora` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/rodonaves/RTEUnidadesPanel.tsx` |
| `webhook_contract_violations` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/integrations/useVersoesDeContrato.ts` |

## Multi-tenancy

- Chave de tenant: **`organization_id`** presente em 2 tabela(s): `profiles`, `fretes_internos`
- Cobertura: 1% das tabelas. Abaixo de 60% — isolamento provavelmente por usuário (auth.uid()) ou misto; não flagado por tabela.

## Soft delete (registros 'apagados' continuam na tabela — filtre!)

| Tabela | Coluna |
|---|---|
| `transportadoras` | `deleted_at` |
| `fornecedores` | `deleted_at` |
| `coletas` | `deleted_at` |
| `clientes` | `deleted_at` |
| `entregas` | `deleted_at` |
| `cotacoes_frete` | `deleted_at` |
| `tabelas_frete` | `ativo` |
| `alertas_custo` | `ativo` |
| `fretes_internos` | `deleted_at` |
| `business_rules` | `is_active` |
| `transportadora_rotas` | `ativo` |
| `ip_access_rules` | `is_active` |
| `geo_access_rules` | `is_active` |
| `rewards` | `is_active` |
| `client_webhooks` | `active` |
| `freight_selection_rules` | `is_active` |
| `freight_integration_mappings` | `is_active` |
| `freight_webhooks` | `is_active` |
| `bio_sync_alert_rules` | `is_active` |
| `geo_blocking_rules` | `is_active` |
| `contratos_produzidos` | `ativo` |
| `allowed_ips` | `is_active` |
| `notification_templates` | `is_active` |
| `bitrix_sync_config` | `is_active` |
| `evento_destinos` | `ativo` |
| `envios_transportadora` | `deleted_at` |
| `faturas_transportadora` | `deleted_at` |
| `scheduled_reports` | `is_active` |
| `transportadoras_publicas` | `deleted_at` |
| `evento_fila_saude` | `ativo` |
| `evento_rota_saude` | `ativo` |
| `freight_webhooks_sem_segredo` | `is_active` |

## Auditoria (colunas de rastreio)

| Tabela | Colunas |
|---|---|
| `transportadoras` | `created_at`, `updated_at` |
| `fornecedores` | `created_at`, `updated_at` |
| `coletas` | `created_at`, `updated_at` |
| `clientes` | `created_at`, `updated_at` |
| `entregas` | `created_at`, `updated_at` |
| `ocorrencias` | `created_at` |
| `cotacoes_frete` | `created_at`, `updated_at` |
| `profiles` | `created_at`, `updated_at` |
| `user_roles` | `created_at` |
| `user_levels` | `created_at`, `updated_at` |
| `achievements` | `created_at` |
| `tabelas_frete` | `created_at`, `updated_at` |
| `alertas_custo` | `created_at`, `created_by`, `updated_at` |
| `notificacoes_custo` | `created_at` |
| `rastreamento_alertas` | `created_at` |
| `fretes_internos` | `created_at`, `updated_at` |
| `notifications` | `created_at` |
| `comments` | `created_at`, `updated_at` |
| `reward_items` | `created_at` |
| `reward_purchases` | `created_at` |
| `conciliacoes` | `created_at`, `created_by`, `updated_at` |
| `conciliacao_itens_importados` | `created_at` |
| `user_onboarding` | `created_at`, `updated_at` |
| `business_rules` | `created_at`, `created_by`, `updated_at` |
| `rule_execution_logs` | `created_at` |
| `transportadora_rotas` | `created_at`, `updated_at` |
| `ai_chat_messages` | `created_at` |
| `password_reset_requests` | `created_at` |
| `ip_access_rules` | `created_at`, `created_by`, `updated_at` |
| `login_attempts` | `created_at` |
| `rate_limit_logs` | `created_at` |
| `user_sessions` | `created_at` |
| `permissions` | `created_at` |
| `role_permissions` | `created_at` |
| `security_events` | `created_at` |
| `webauthn_credentials` | `created_at` |
| `webauthn_challenges` | `created_at` |
| `geo_access_rules` | `created_at`, `created_by` |
| `geo_blocked_attempts` | `created_at` |
| `user_gamification` | `created_at`, `updated_at` |
| `reward_redemptions` | `created_at` |
| `rewards` | `created_at` |
| `cotacoes_multicanal` | `created_at`, `updated_at` |
| `client_webhooks` | `created_at`, `created_by`, `updated_at` |
| `webhook_deliveries` | `created_at` |
| `query_telemetry` | `created_at` |
| `user_notification_preferences` | `created_at`, `updated_at` |
| `telemetry_logs` | `created_at` |
| `push_subscriptions` | `created_at`, `updated_at` |
| `logistica_reversa` | `created_at`, `created_by`, `updated_at` |
| `feature_flags` | `created_at`, `updated_at` |
| `error_events` | `created_at` |
| `audit_logs` | `created_at` |
| `business_rules_config` | `updated_at`, `updated_by` |
| `architecture_decisions` | `created_at`, `updated_at` |
| `rastreamento_historico` | `created_at` |
| `ai_delay_predictions` | `created_at` |
| `freight_selection_rules` | `created_at`, `updated_at` |
| `freight_integration_mappings` | `created_at` |
| `freight_decisions` | `created_at` |
| `freight_webhooks` | `created_at`, `updated_at` |
| `automation_audit_logs` | `created_at` |
| `user_ranks` | `created_at` |
| `performance_metrics` | `created_at`, `updated_at` |
| `sla_alerts` | `created_at` |
| `kanban_history` | `created_at` |
| `delivery_receipt_audit` | `created_at` |
| `system_integrity_logs` | `created_at` |
| `contract_test_logs` | `created_at` |
| `organizations` | `created_at`, `updated_at` |
| `nexus_tactical_logs` | `created_at` |
| `bio_sync_telemetry` | `created_at` |
| `risk_zones` | `created_at` |
| `bio_sync_alert_rules` | `created_at`, `updated_at` |
| `db_health_snapshots` | `created_at` |
| `remediation_actions` | `created_at`, `updated_at` |
| `db_health_score_history` | `created_at` |
| `index_proposals` | `created_at`, `updated_at` |
| `delay_predictions_history` | `created_at` |
| `prediction_accuracy_settings` | `created_at`, `updated_at` |
| `mitigation_actions` | `created_at`, `updated_at` |
| `rte_gateway_health` | `created_at` |
| `rte_slo_targets` | `created_at`, `updated_at`, `updated_by` |
| `rte_slo_daily_snapshots` | `created_at`, `updated_at` |
| `geo_blocking_rules` | `created_at`, `created_by`, `updated_at` |
| `user_panel_preferences` | `created_at`, `updated_at` |
| `webhook_inbound_failures` | `created_at` |
| `contratos_produzidos` | `criado_em` |
| `account_lockouts` | `created_at`, `updated_at` |
| `allowed_ips` | `created_at`, `created_by`, `updated_at` |
| `email_verification_tokens` | `created_at` |
| `notification_templates` | `created_at`, `updated_at` |
| `system_adr` | `created_at`, `updated_at` |
| `system_contract_schemas` | `created_at`, `updated_at` |
| `bitrix_sync_config` | `created_at`, `updated_at` |
| `bitrix_sync_logs` | `created_at` |
| `evento_destinos` | `criado_em` |
| `evento_publicacao_falha` | `criado_em` |
| `carrier_api_calls` | `created_at` |
| `entrega_itens` | `criado_em` |
| `app_config` | `created_at` |
| `audit_logs_y2026m07` | `created_at` |
| `audit_logs_y2026m08` | `created_at` |
| `audit_logs_y2026m09` | `created_at` |
| `audit_logs_y2026m10` | `created_at` |
| `audit_logs_y2026m11` | `created_at` |
| `audit_logs_y2026m12` | `created_at` |
| `audit_logs_y2027m01` | `created_at` |
| `audit_logs_y2027m02` | `created_at` |
| `audit_logs_y2027m03` | `created_at` |
| `audit_logs_y2027m04` | `created_at` |
| `audit_logs_y2027m05` | `created_at` |
| `audit_logs_y2027m06` | `created_at` |
| `audit_logs_y2027m07` | `created_at` |
| `codigos_rastreio` | `created_at`, `updated_at` |
| `coleta_itens` | `criado_em` |
| `coletas_eventos` | `created_at` |
| `corridas_loggi` | `atualizado_em`, `criado_em` |
| `corridas_loggi_aviso_aprovacao` | `atualizado_em`, `criado_em` |
| `corridas_loggi_aviso_orfao` | `criado_em` |
| `envios_transportadora` | `created_at`, `updated_at` |
| `eventos_rastreio` | `created_at` |
| `eventos_rastreio_y202611` | `created_at` |
| `eventos_rastreio_y202612` | `created_at` |
| `eventos_rastreio_y202701` | `created_at` |
| `eventos_rastreio_y202702` | `created_at` |
| `eventos_rastreio_y202703` | `created_at` |
| `eventos_rastreio_y202704` | `created_at` |
| `eventos_rastreio_y202705` | `created_at` |
| `eventos_rastreio_y202706` | `created_at` |
| `eventos_rastreio_y202707` | `created_at` |
| `eventos_rastreio_y202708` | `created_at` |
| `eventos_rastreio_y202709` | `created_at` |
| `eventos_rastreio_y202710` | `created_at` |
| `eventos_rastreio_y202711` | `created_at` |
| `eventos_rastreio_y202712` | `created_at` |
| `faturas_transportadora` | `created_at`, `updated_at` |
| `fretes_sem_pedido` | `created_at`, `updated_at` |
| `geo_blocking_settings` | `updated_at`, `updated_by` |
| `itens_fatura` | `created_at`, `updated_at` |
| `malha_cep` | `created_at`, `updated_at` |
| `notificacoes_envio` | `created_at`, `updated_at` |
| `rastreamento_historico_y2026m01` | `created_at` |
| `rastreamento_historico_y2026m02` | `created_at` |
| `rastreamento_historico_y2026m03` | `created_at` |
| `rastreamento_historico_y2026m04` | `created_at` |
| `rastreamento_historico_y2026m05` | `created_at` |
| `rastreamento_historico_y2026m06` | `created_at` |
| `rastreamento_historico_y2026m07` | `created_at` |
| `rastreamento_historico_y2026m08` | `created_at` |
| `rastreamento_historico_y2026m09` | `created_at` |
| `rastreamento_historico_y2026m10` | `created_at` |
| `rastreamento_historico_y2026m11` | `created_at` |
| `rastreamento_historico_y2026m12` | `created_at` |
| `rastreamento_historico_y2027m01` | `created_at` |
| `rastreamento_historico_y2027m02` | `created_at` |
| `rastreamento_historico_y2027m03` | `created_at` |
| `rastreamento_historico_y2027m04` | `created_at` |
| `rastreamento_historico_y2027m05` | `created_at` |
| `rastreamento_historico_y2027m06` | `created_at` |
| `rte_city_ids` | `created_at`, `updated_at` |
| `scheduled_reports` | `created_at`, `updated_at` |
| `transportadora_credenciais_trilha` | `criado_em` |
| `transportadoras_publicas` | `created_at`, `updated_at` |
| `unidades_transportadora` | `created_at`, `updated_at` |
| `webhook_contract_violations` | `criado_em` |
| `freight_webhooks_sem_segredo` | `created_at`, `updated_at` |

## Dados pessoais / sensíveis (LGPD — cuidado em logs, exports, prompts de IA)

| Tabela | Coluna |
|---|---|
| `transportadoras` | `cnpj` |
| `fornecedores` | `cnpj` |
| `fornecedores` | `cep` |
| `clientes` | `cnpj` |
| `clientes` | `cep` |
| `entregas` | `latitude` |
| `entregas` | `longitude` |
| `profiles` | `email` |
| `rastreamento_alertas` | `latitude` |
| `rastreamento_alertas` | `longitude` |
| `password_reset_requests` | `email` |
| `login_attempts` | `email` |
| `login_attempts` | `ip_address` |
| `rate_limit_logs` | `ip_address` |
| `user_sessions` | `ip_address` |
| `security_events` | `ip_address` |
| `known_devices` | `ip_address` |
| `geo_blocked_attempts` | `ip_address` |
| `geo_blocked_attempts` | `email` |
| `audit_logs` | `ip_address` |
| `rastreamento_historico` | `latitude` |
| `rastreamento_historico` | `longitude` |
| `prediction_accuracy_settings` | `email` |
| `account_lockouts` | `email` |
| `allowed_ips` | `ip_address` |
| `audit_logs_y2026m07` | `ip_address` |
| `audit_logs_y2026m08` | `ip_address` |
| `audit_logs_y2026m09` | `ip_address` |
| `audit_logs_y2026m10` | `ip_address` |
| `audit_logs_y2026m11` | `ip_address` |
| `audit_logs_y2026m12` | `ip_address` |
| `audit_logs_y2027m01` | `ip_address` |
| `audit_logs_y2027m02` | `ip_address` |
| `audit_logs_y2027m03` | `ip_address` |
| `audit_logs_y2027m04` | `ip_address` |
| `audit_logs_y2027m05` | `ip_address` |
| `audit_logs_y2027m06` | `ip_address` |
| `audit_logs_y2027m07` | `ip_address` |
| `rastreamento_historico_y2026m01` | `latitude` |
| `rastreamento_historico_y2026m01` | `longitude` |
| `rastreamento_historico_y2026m02` | `latitude` |
| `rastreamento_historico_y2026m02` | `longitude` |
| `rastreamento_historico_y2026m03` | `latitude` |
| `rastreamento_historico_y2026m03` | `longitude` |
| `rastreamento_historico_y2026m04` | `latitude` |
| `rastreamento_historico_y2026m04` | `longitude` |
| `rastreamento_historico_y2026m05` | `latitude` |
| `rastreamento_historico_y2026m05` | `longitude` |
| `rastreamento_historico_y2026m06` | `latitude` |
| `rastreamento_historico_y2026m06` | `longitude` |
| `rastreamento_historico_y2026m07` | `latitude` |
| `rastreamento_historico_y2026m07` | `longitude` |
| `rastreamento_historico_y2026m08` | `latitude` |
| `rastreamento_historico_y2026m08` | `longitude` |
| `rastreamento_historico_y2026m09` | `latitude` |
| `rastreamento_historico_y2026m09` | `longitude` |
| `rastreamento_historico_y2026m10` | `latitude` |
| `rastreamento_historico_y2026m10` | `longitude` |
| `rastreamento_historico_y2026m11` | `latitude` |
| `rastreamento_historico_y2026m11` | `longitude` |
| `rastreamento_historico_y2026m12` | `latitude` |
| `rastreamento_historico_y2026m12` | `longitude` |
| `rastreamento_historico_y2027m01` | `latitude` |
| `rastreamento_historico_y2027m01` | `longitude` |
| `rastreamento_historico_y2027m02` | `latitude` |
| `rastreamento_historico_y2027m02` | `longitude` |
| `rastreamento_historico_y2027m03` | `latitude` |
| `rastreamento_historico_y2027m03` | `longitude` |
| `rastreamento_historico_y2027m04` | `latitude` |
| `rastreamento_historico_y2027m04` | `longitude` |
| `rastreamento_historico_y2027m05` | `latitude` |
| `rastreamento_historico_y2027m05` | `longitude` |
| `rastreamento_historico_y2027m06` | `latitude` |
| `rastreamento_historico_y2027m06` | `longitude` |
| `rte_city_ids` | `cep` |
| `transportadoras_publicas` | `cnpj` |
| `unidades_transportadora` | `cep` |
| `unidades_transportadora` | `logradouro` |
| `unidades_transportadora` | `telefone` |

## Colunas de dinheiro (tipo importa: numeric ✅ / float ❌)

| Tabela | Coluna | Tipo |
|---|---|---|
| `coletas` | `custo_estimado` | `NUMERIC(10,2)` |
| `coletas` | `custo_real` | `NUMERIC(10,2)` |
| `entregas` | `valor_frete` | `DECIMAL(10,2)` |
| `entregas` | `frete_estimado` | `number` |
| `entregas` | `frete_final_apurado_em` | `string` |
| `entregas` | `valor_nf` | `number` |
| `cotacoes_frete` | `valor` | `DECIMAL(10,2)` |
| `user_levels` | `total_xp` | `INTEGER` |
| `tabelas_frete` | `preco_por_kg` | `NUMERIC` |
| `tabelas_frete` | `taxa_fixa` | `NUMERIC` |
| `notificacoes_custo` | `valor_atual` | `NUMERIC` |
| `conciliacoes` | `total_itens_importados` | `INTEGER` |
| `conciliacoes` | `total_itens_conciliados` | `INTEGER` |
| `conciliacoes` | `total_divergencias` | `INTEGER` |
| `conciliacoes` | `valor_total_importado` | `NUMERIC(12,2)` |
| `conciliacoes` | `valor_total_sistema` | `NUMERIC(12,2)` |
| `conciliacao_itens_importados` | `valor` | `NUMERIC(12,2)` |
| `transportadora_rotas` | `preco_por_kg` | `NUMERIC` |
| `transportadora_rotas` | `taxa_fixa` | `NUMERIC` |
| `user_gamification` | `total_deliveries` | `INT` |
| `user_gamification` | `total_collections` | `INT` |
| `rewards` | `cost_coins` | `INT` |
| `cotacoes_multicanal` | `valor_mercadoria` | `NUMERIC` |
| `cotacoes_multicanal` | `valor_cotado` | `NUMERIC` |
| `logistica_reversa` | `valor_estorno` | `DECIMAL(10,2)` |
| `freight_selection_rules` | `price_weight` | `NUMERIC` |
| `performance_metrics` | `total_freights` | `INTEGER` |
| `carrier_rankings` | `total_shipments` | `INTEGER` |
| `internal.query_baseline` | `total_exec_time` | `double` |
| `db_health_snapshots` | `total_connections` | `int` |
| `app_config` | `valor` | `string` |
| `corridas_loggi` | `valor_declarado` | `number` |
| `corridas_loggi` | `valor_maximo` | `number` |
| `corridas_loggi` | `custo` | `number` |
| `faturas_transportadora` | `valor_total` | `number` |
| `itens_fatura` | `valor_cobrado` | `number` |
| `itens_fatura` | `valor_cotado` | `number` |
| `v_prediction_accuracy` | `total_acertos` | `number` |
| `v_prediction_accuracy` | `total_confirmadas` | `number` |
| `v_prediction_accuracy` | `total_predicoes` | `number` |
| `v_prediction_accuracy_by_carrier` | `total_acertos` | `number` |
| `v_prediction_accuracy_by_carrier` | `total_confirmadas` | `number` |
| `v_prediction_accuracy_by_carrier` | `total_predicoes` | `number` |
| `v_prediction_accuracy_daily` | `total_confirmadas` | `number` |
| `v_prediction_accuracy_daily_carrier` | `total_confirmadas` | `number` |
