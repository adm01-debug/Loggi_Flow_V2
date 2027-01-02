# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `0b77efd955` · branch `main` · 2027-01-01 14:18 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real em `docs/contexto/supabase/` (snapshot do banco real))

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `profiles` | Users can view their own profile | SELECT | public | permissive | `auth.uid() = id` |  |
| `profiles` | Admins can view all profiles | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_roles` | Users can view their own roles | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_levels` | Users can view their own level | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `achievements` | Admins can manage achievements | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `user_achievements` | Users can view their achievements | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `rastreamento_alertas` | Authenticated users can view tracking alerts | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `rastreamento_alertas` | Authenticated users can insert tracking alerts | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `rastreamento_alertas` | Authenticated users can update tracking alerts | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `fretes_internos` | Enable read for authenticated users | SELECT | authenticated | permissive | `true` |  |
| `fretes_internos` | Enable insert for authenticated users | INSERT | authenticated | permissive |  | `true` |
| `fretes_internos` | Enable update for authenticated users | UPDATE | authenticated | permissive | `true` |  |
| `fretes_internos` | Enable delete for authenticated users | DELETE | authenticated | permissive | `true` |  |
| `clientes` | Authenticated users can view clients | SELECT | authenticated | permissive | `true` |  |
| `clientes` | Authenticated users can insert clients | INSERT | authenticated | permissive |  | `true` |
| `clientes` | Authenticated users can update clients | UPDATE | authenticated | permissive | `true` |  |
| `clientes` | Authenticated users can delete clients | DELETE | authenticated | permissive | `true` |  |
| `fornecedores` | Authenticated users can manage fornecedores | ALL | authenticated | permissive | `true` | `true` |
| `coletas` | Authenticated users can manage coletas | ALL | authenticated | permissive | `true` | `true` |
| `entregas` | Authenticated users can manage entregas | ALL | authenticated | permissive | `true` | `true` |
| `transportadoras` | Authenticated users can manage transportadoras | ALL | authenticated | permissive | `true` | `true` |
| `user_levels` | Users can view all levels | SELECT | authenticated | permissive | `true` |  |
| `user_levels` | System can insert levels | INSERT | authenticated | permissive |  | `true` |
| `user_achievements` | System can insert achievements | INSERT | authenticated | permissive |  | `true` |
| `profiles` | Users can view all profiles | SELECT | authenticated | permissive | `true` |  |
| `comments` | Usuários podem ver comentários | SELECT | public | permissive | `true` |  |
| `storage.objects` | Acesso público para leitura de fotos | SELECT | public | permissive | `bucket_id = 'ocorrencias-fotos'` |  |
| `storage.objects` | Usuários autenticados podem fazer upload | INSERT | public | permissive |  | `bucket_id = 'ocorrencias-fotos' AND auth.role() = 'authenticated'` |
| `storage.objects` | Usuários podem excluir seus próprios uploads | DELETE | public | permissive | `bucket_id = 'ocorrencias-fotos' AND auth.uid()::text = (storage.foldername(name))[1]` |  |
| `storage.objects` | Acesso público para leitura de fotos entregas | SELECT | public | permissive | `bucket_id = 'entregas-fotos'` |  |
| `storage.objects` | Upload em entregas-fotos | INSERT | public | permissive |  | `bucket_id = 'entregas-fotos' AND auth.role() = 'authenticated'` |
| `storage.objects` | Usuários autenticados podem ver comprovantes | SELECT | public | permissive | `bucket_id = 'comprovantes' AND auth.role() = 'authenticated'` |  |
| `storage.objects` | Upload de comprovantes | INSERT | public | permissive |  | `bucket_id = 'comprovantes' AND auth.role() = 'authenticated'` |
| `reward_items` | Admins podem gerenciar itens | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `reward_purchases` | Usuários podem ver suas compras | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `reward_purchases` | Admins podem ver todas compras | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `reward_purchases` | Admins podem atualizar compras | UPDATE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `user_onboarding` | Users can view their own onboarding progress | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_onboarding` | Users can insert their own onboarding progress | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `user_onboarding` | Users can update their own onboarding progress | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `business_rules` | Authenticated users can view business rules | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `business_rules` | Admins can manage business rules | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rule_execution_logs` | Authenticated users can view rule logs | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `ai_chat_messages` | Users can view their own chat messages | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `ai_chat_messages` | Users can create their own chat messages | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `ai_chat_messages` | Users can delete their own chat messages | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `password_reset_requests` | Admins can manage password reset requests | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `ip_access_rules` | Admins can view IP rules | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `ip_access_rules` | Admins can manage IP rules | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `login_attempts` | Admins can view login attempts | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rate_limit_logs` | Admins can view rate limit logs | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rate_limit_logs` | Admins can delete rate limit logs | DELETE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `permissions` | Admins can manage permissions | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `role_permissions` | Admins can manage role permissions | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `security_events` | Admins can view security events | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `known_devices` | Users can view their own devices | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `known_devices` | Users can insert their own devices | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `known_devices` | Users can update their own devices | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `known_devices` | Users can delete their own devices | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can view their own credentials | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can insert their own credentials | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `webauthn_credentials` | Users can update their own credentials | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can delete their own credentials | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `geo_access_rules` | Admins can manage geo access rules | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `geo_blocked_attempts` | Admins can view geo blocked attempts | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_gamification` | Users can view own gamification | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_gamification` | Users can update own gamification | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `achievements` | Anyone can view achievements | SELECT | public | permissive | `true` |  |
| `reward_redemptions` | Users can view own redemptions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `reward_redemptions` | Users can create redemptions | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `rewards` | Anyone can view rewards | SELECT | public | permissive | `true` |  |
| `user_sessions` | Users can view their own sessions | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `user_sessions` | Admins can view all sessions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_sessions` | Users can insert their own sessions | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_sessions` | Users can update their own sessions | UPDATE | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_sessions` | Users can delete their own sessions | DELETE | authenticated | permissive | `auth.uid() = user_id` |  |
| `notifications` | Users can create their own notifications | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `security_events` | Users can insert their own security events | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())` |
| `clientes` | Admins can delete clientes | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `fornecedores` | Admins can delete fornecedores | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `transportadoras` | Admins can delete transportadoras | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `webauthn_challenges` | Users can manage their own challenges | ALL | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `conciliacoes` | Admin delete conciliacoes | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `fretes_internos` | Admin delete fretes_internos | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `ocorrencias` | View ocorrencias | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `ocorrencias` | Insert ocorrencias | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `ocorrencias` | Admin delete ocorrencias | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `client_webhooks` | Webhook owners can view | SELECT | authenticated | permissive | `created_by = auth.uid() OR has_role(auth.uid(), 'admin')` |  |
| `client_webhooks` | Webhook owners can insert | INSERT | authenticated | permissive |  | `created_by = auth.uid()` |
| `client_webhooks` | Webhook owners can update | UPDATE | authenticated | permissive | `created_by = auth.uid() OR has_role(auth.uid(), 'admin')` | `created_by = auth.uid() OR has_role(auth.uid(), 'admin')` |
| `client_webhooks` | Webhook admin can delete | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `coletas` | Auth users can insert coletas | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `entregas` | Auth users can insert entregas | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `tabelas_frete` | Auth users can view tabelas_frete | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `tabelas_frete` | Admins can delete tabelas_frete | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `transportadora_rotas` | Auth users can view transportadora_rotas | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `transportadora_rotas` | Admins can delete transportadora_rotas | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `cotacoes_frete` | Auth users can view cotacoes_frete | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `cotacoes_frete` | Admins can delete cotacoes_frete | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `alertas_custo` | Admins can delete alertas_custo | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `cotacoes_multicanal` | Users can view own cotacoes_multicanal | SELECT | authenticated | permissive | `user_id = auth.uid() OR has_role(auth.uid(), 'admin')` |  |
| `cotacoes_multicanal` | Users can insert own cotacoes_multicanal | INSERT | authenticated | permissive |  | `user_id = auth.uid()` |
| `cotacoes_multicanal` | Users can update own cotacoes_multicanal | UPDATE | authenticated | permissive | `user_id = auth.uid() OR has_role(auth.uid(), 'admin')` |  |
| `cotacoes_multicanal` | Admins can delete cotacoes_multicanal | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `webhook_deliveries` | Webhook owners can view deliveries | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.client_webhooks w WHERE w.id = webhook_deliveries.webhook_id AND (w.created_by = auth.uid() OR has_role(auth.uid(), 'admin')) )` |  |
| `clientes` | Admins can insert clientes | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `clientes` | Admins can update clientes | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `fornecedores` | Admins can insert fornecedores | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `fornecedores` | Admins can update fornecedores | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `transportadoras` | Admins can insert transportadoras | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `transportadoras` | Admins can update transportadoras | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `tabelas_frete` | Admins can insert tabelas_frete | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `tabelas_frete` | Admins can update tabelas_frete | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `transportadora_rotas` | Admins can insert transportadora_rotas | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `transportadora_rotas` | Admins can update transportadora_rotas | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `entregas` | Admins can update entregas | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `coletas` | Admins can update coletas | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `cotacoes_frete` | Admins can insert cotacoes_frete | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `cotacoes_frete` | Admins can update cotacoes_frete | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `notificacoes_custo` | Admins can view notificacoes_custo | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `notificacoes_custo` | Admins can insert notificacoes_custo | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `conciliacao_itens_importados` | Admins can view conciliacao_itens | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `conciliacao_itens_importados` | Admins can insert conciliacao_itens | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `conciliacao_itens_importados` | Admins can update conciliacao_itens | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `conciliacao_itens_importados` | Admins can delete conciliacao_itens | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `conciliacoes` | Admin or creator can view conciliacoes | SELECT | authenticated | permissive | `created_by = auth.uid() OR has_role(auth.uid(), 'admin')` |  |
| `conciliacoes` | Admins can insert conciliacoes | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `conciliacoes` | Admins can update conciliacoes | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `alertas_custo` | Admins can view alertas_custo | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `alertas_custo` | Admins can insert alertas_custo | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin')` |
| `alertas_custo` | Admins can update alertas_custo | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `fretes_internos` | Admins can update fretes_internos | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `ocorrencias` | Admins can update ocorrencias | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `role_permissions` | Auth users can view role permissions | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `password_reset_requests` | Public can create pending reset requests | INSERT | public | permissive |  | `email IS NOT NULL AND length(email) > 0 AND status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL` |
| `rastreamento_alertas` | Admins can update rastreamento_alertas | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `query_telemetry` | Admins can view telemetry | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `query_telemetry` | Admins can delete telemetry | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_notification_preferences` | Users can view own notification preferences | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `user_notification_preferences` | Users can insert own notification preferences | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_notification_preferences` | Users can update own notification preferences | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `storage.objects` | Documents: users can view own files | SELECT | authenticated | permissive | `bucket_id = 'documents' AND (auth.uid())::text = (storage.foldername(name))[1]` |  |
| `storage.objects` | Documents: users can upload own files | INSERT | authenticated | permissive |  | `bucket_id = 'documents' AND (auth.uid())::text = (storage.foldername(name))[1]` |
| `storage.objects` | Documents: users can update own files | UPDATE | authenticated | permissive | `bucket_id = 'documents' AND (auth.uid())::text = (storage.foldername(name))[1]` |  |
| `storage.objects` | Documents: users can delete own files | DELETE | authenticated | permissive | `bucket_id = 'documents' AND (auth.uid())::text = (storage.foldername(name))[1]` |  |
| `user_roles` | Only admins can insert roles | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `user_roles` | Only admins can update roles | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_roles` | Only admins can delete roles | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `query_telemetry` | Users can insert own telemetry | INSERT | authenticated | permissive |  | `user_id = auth.uid() OR user_id IS NULL` |
| `telemetry_logs` | Admins can view all telemetry logs | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin' )` |  |
| `push_subscriptions` | Users can manage their own push subscriptions | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `feature_flags` | Only admins can modify feature flags | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `error_events` | Users can insert their own errors | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `error_events` | Admins can view all error events | SELECT | public | permissive | `EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')` |  |
| `audit_logs` | Allow admins to view audit logs | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' )` |  |
| `business_rules_config` | Business rules are viewable by all authenticated users | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `business_rules_config` | Business rules can only be managed by admins | ALL | public | permissive | `EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' )` |  |
| `webauthn_challenges` | Admins manage registration challenges | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `webhook_events_processed` | Admins read webhook processing | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `storage.objects` | Avatars readable by authenticated | SELECT | authenticated | permissive | `bucket_id = 'avatars'` |  |
| `architecture_decisions` | Admins can manage ADRs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `rastreamento_historico` | Admins can view tracking history | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m01` | Admins can view tracking history y2026m01 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m01` | Authenticated can insert tracking data y2026m01 | INSERT | authenticated | permissive |  | `true` |
| `rastreamento_historico_y2026m02` | Admins can view tracking history y2026m02 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m02` | Authenticated can insert tracking data y2026m02 | INSERT | authenticated | permissive |  | `true` |
| `rastreamento_historico_y2026m03` | Admins can view tracking history y2026m03 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m03` | Authenticated can insert tracking data y2026m03 | INSERT | authenticated | permissive |  | `true` |
| `rastreamento_historico_y2026m04` | Admins can view tracking history y2026m04 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m04` | Authenticated can insert tracking data y2026m04 | INSERT | authenticated | permissive |  | `true` |
| `rastreamento_historico_y2026m05` | Admins can view tracking history y2026m05 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m05` | Authenticated can insert tracking data y2026m05 | INSERT | authenticated | permissive |  | `true` |
| `rastreamento_historico_y2026m06` | Admins can view tracking history y2026m06 | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `rastreamento_historico_y2026m06` | Authenticated can insert tracking data y2026m06 | INSERT | authenticated | permissive |  | `true` |
| `idempotency_keys` | Admins view idempotency logs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `audit_logs` | Strict insert audit logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `geo_blocked_attempts` | Strict log geo blocked attempts | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `login_attempts` | Strict log login attempts | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `notifications` | Strict insert notifications | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `rastreamento_alertas` | Strict insert rastreamento alertas | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `rastreamento_historico` | Strict insert tracking data | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `rate_limit_logs` | Strict insert rate limit logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `rule_execution_logs` | Strict insert rule logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `telemetry_logs` | Strict insert telemetry logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `webhook_deliveries` | Strict insert webhook deliveries | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `ai_delay_predictions` | Users can view AI delay predictions | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `ai_delay_predictions` | Admins can manage AI delay predictions | ALL | public | permissive | `EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' )` |  |
| `reward_items` | Authenticated users can view reward items | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `feature_flags` | Authenticated users can view feature flags | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `freight_decisions` | Users can view their own freight decisions | SELECT | public | permissive | `auth.uid() = user_id OR auth.role() = 'service_role'` |  |
| `automation_audit_logs` | Enable all for authenticated users on audit logs | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `performance_metrics` | Full access to performance_metrics for authenticated | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `sla_alerts` | Full access to sla_alerts for authenticated | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `fretes_internos` | Users can view their organization's fretes | SELECT | public | permissive | `organization_id = public.get_current_organization_id()` |  |
| `fretes_internos` | Users can insert their organization's fretes | INSERT | public | permissive |  | `organization_id = public.get_current_organization_id()` |
| `audit_logs` | Users can view their organization's audit logs | SELECT | public | permissive | `user_id IN (SELECT id FROM public.profiles WHERE organization_id = public.get_current_organization_id())` |  |
| `risk_zones` | Users can view risk zones | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `organizations` | Admins manage organizations | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `organizations` | Authenticated read organizations | SELECT | authenticated | permissive | `true` |  |
| `bio_sync_telemetry` | Authenticated read bio telemetry | SELECT | authenticated | permissive | `true` |  |
| `bio_sync_telemetry` | Admins insert bio telemetry | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `nexus_tactical_logs` | Authenticated read tactical logs | SELECT | authenticated | permissive | `true` |  |
| `nexus_tactical_logs` | Admins insert tactical logs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `carrier_rankings` | Authenticated view carrier rankings | SELECT | authenticated | permissive | `true` |  |
| `kanban_history` | Authenticated view kanban history | SELECT | authenticated | permissive | `true` |  |
| `kanban_history` | Authenticated insert kanban history | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `bio_sync_alert_rules` | Admins manage alert rules | ALL | authenticated | permissive | `public.has_role(auth.uid(),'admin')` | `public.has_role(auth.uid(),'admin')` |
| `contract_test_logs` | Admins insert test logs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(),'admin')` |
| `freight_decisions` | Service role inserts decisions | INSERT | service_role | permissive |  | `true` |
| `storage.objects` | Avatars publicly readable | SELECT | public | permissive | `bucket_id = 'avatars'` |  |
| `storage.objects` | Users upload own avatar | INSERT | authenticated | permissive |  | `bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]` |
| `storage.objects` | Users update own avatar | UPDATE | authenticated | permissive | `bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]` |  |
| `storage.objects` | Users delete own avatar | DELETE | authenticated | permissive | `bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]` |  |
| `delivery_receipt_audit` | Admins view delivery receipt audit | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `delivery_receipt_audit` | System inserts delivery receipt audit | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `db_health_snapshots` | Admins can view db health snapshots | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `db_slo_daily` | Admins can view db slo daily | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `remediation_actions` | Admins can view remediation actions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `remediation_actions` | Admins can insert remediation actions | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `remediation_actions` | Admins can update remediation actions | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `remediation_actions` | Admins can delete remediation actions | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `db_health_score_history` | Admins can view health score history | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `index_proposals` | Admins can view index proposals | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `index_proposals` | Admins can insert index proposals | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `index_proposals` | Admins can update index proposals | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `delay_predictions_history` | authenticated_read_all_predictions | SELECT | authenticated | permissive | `true` |  |
| `delay_predictions_history` | admin_full_access_predictions | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `delay_predictions_history` | service_role_all_predictions | ALL | service_role | permissive | `true` | `true` |
| `prediction_accuracy_settings` | Users manage own accuracy settings | ALL | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `mitigation_actions` | Users manage own mitigations | ALL | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |
| `rte_gateway_health` | Authenticated users can read gateway health | SELECT | authenticated | permissive | `true` |  |
| `rte_gateway_health` | Admins can delete gateway health history | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `rte_slo_targets` | Autenticados podem ver metas de SLO | SELECT | authenticated | permissive | `true` |  |
| `rte_slo_targets` | Admins podem inserir metas de SLO | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `rte_slo_targets` | Admins podem atualizar metas de SLO | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `rte_slo_targets` | Admins podem remover metas de SLO | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `rte_slo_daily_snapshots` | Authenticated can read slo snapshots | SELECT | authenticated | permissive | `true` |  |
| `rte_slo_daily_snapshots` | Admins can insert slo snapshots | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `rte_slo_daily_snapshots` | Admins can update slo snapshots | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `rte_slo_daily_snapshots` | Admins can delete slo snapshots | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `comments` | Users can create their own comments | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `comments` | Users can delete their own comments | DELETE | authenticated | permissive | `auth.uid() = user_id` |  |
| `comments` | Users can update their own comments | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `fretes_internos` | Authenticated users can view fretes_internos | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `notifications` | Users can update their own notifications | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `notifications` | Users can view their own notifications | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `coletas` | Authenticated users can view coletas | SELECT | authenticated | permissive | `(auth.uid() IS NOT NULL)` |  |
| `entregas` | Authenticated users can view entregas | SELECT | authenticated | permissive | `(auth.uid() IS NOT NULL)` |  |
| `transportadoras` | Authenticated users can view transportadoras | SELECT | authenticated | permissive | `true` |  |
| `comments` | Users can view all comments | SELECT | authenticated | permissive | `true` |  |
| `notifications` | Users can delete their own notifications | DELETE | public | permissive | `(auth.uid() = user_id)` |  |
| `geo_blocking_settings` | Admins can manage geo settings | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_blocking_settings` | Admins can view geo settings | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_blocking_rules` | Admins can manage geo blocking rules | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_blocking_rules` | Admins can view geo rules | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `scheduled_reports` | Users can create their own scheduled reports | INSERT | public | permissive |  | `(auth.uid() = user_id)` |
| `scheduled_reports` | Users can delete their own scheduled reports | DELETE | public | permissive | `(auth.uid() = user_id)` |  |
| `scheduled_reports` | Users can update their own scheduled reports | UPDATE | public | permissive | `(auth.uid() = user_id)` |  |
| `scheduled_reports` | Users can view their own scheduled reports | SELECT | public | permissive | `(auth.uid() = user_id)` |  |
| `audit_logs_y2027m07` | Admins view audit logs | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `audit_logs_y2027m07` | Authenticated insert audit logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `freight_selection_rules` | Allow read for rules | SELECT | authenticated | permissive | `true` |  |
| `freight_integration_mappings` | Allow read for mappings | SELECT | authenticated | permissive | `true` |  |
| `user_panel_preferences` | Users can view own panel preferences | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_panel_preferences` | Users can insert own panel preferences | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `user_panel_preferences` | Users can update own panel preferences | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `webhook_inbound_failures` | Admins can view webhook inbound failures | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `webhook_inbound_failures` | System can insert webhook inbound failures | INSERT | service_role | permissive |  | `true` |
| `storage.objects` | Ocorrencias fotos: leitura autenticada | SELECT | authenticated | permissive | `bucket_id = 'ocorrencias-fotos'` |  |
| `storage.objects` | Ocorrencias fotos: upload autenticado | INSERT | authenticated | permissive |  | `bucket_id = 'ocorrencias-fotos'` |
| `storage.objects` | Documents: entregas leitura | SELECT | authenticated | permissive | `bucket_id = 'documents' and (storage.foldername(name))[1] = 'entregas'` |  |
| `storage.objects` | Documents: entregas upload | INSERT | authenticated | permissive |  | `bucket_id = 'documents' and (storage.foldername(name))[1] = 'entregas'` |
| `freight_selection_rules` | Admins manage selection rules | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `freight_integration_mappings` | Admins manage integration mappings | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `bio_sync_alert_rules` | Rules are viewable by everyone | SELECT | public | permissive | `true` |  |
| `system_heartbeat` | All users can view heartbeat | SELECT | public | permissive | `true` |  |
| `user_ranks` | Ranks são visíveis por todos | SELECT | public | permissive | `true` |  |
| `allowed_ips` | Admins can manage all allowed IPs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `driver_badges` | Admins can manage driver badges | ALL | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text))))` |  |
| `account_lockouts` | Admins can manage lockouts | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `email_verification_tokens` | Admins can manage verification tokens | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `account_lockouts` | Admins can view lockouts | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `system_adr` | Admins manage ADRs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `notification_templates` | Admins manage notification_templates | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `system_contract_schemas` | Allow authenticated read for schemas | SELECT | authenticated | permissive | `true` |  |
| `notification_templates` | Authenticated read notification_templates | SELECT | authenticated | permissive | `true` |  |
| `allowed_ips` | Delete own IPs | DELETE | authenticated | permissive | `((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))` |  |
| `driver_badges` | Drivers can view their own badges | SELECT | authenticated | permissive | `(auth.uid() = driver_id)` |  |
| `allowed_ips` | Insert own IPs | INSERT | authenticated | permissive |  | `((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))` |
| `allowed_ips` | Update own IPs | UPDATE | authenticated | permissive | `((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))` | `((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))` |
| `allowed_ips` | Users can view their own allowed IPs | SELECT | authenticated | permissive | `(auth.uid() = user_id)` |  |
| `profiles` | Users can update their own profile | UPDATE | authenticated | permissive | `auth.uid() = id` |  |
| `system_integrity_logs` | Admins can manage system logs | ALL | authenticated | permissive | `auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin' OR cargo = 'gestor')` |  |
| `webhook_events_processed` | Admins can view webhook logs | SELECT | authenticated | permissive | `auth.uid() IN (SELECT id FROM public.profiles WHERE cargo = 'admin')` |  |
| `storage.objects` | Documents: coletas remocao | DELETE | authenticated | permissive | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'` |  |
| `storage.objects` | Documents: entregas remocao | DELETE | authenticated | permissive | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas'` |  |
| `storage.objects` | Ocorrencias fotos: remocao autenticada | DELETE | authenticated | permissive | `bucket_id = 'ocorrencias-fotos'` |  |
| `storage.objects` | Documents: coletas atualizacao | UPDATE | authenticated | permissive | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'` | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'` |
| `storage.objects` | Documents: entregas atualizacao | UPDATE | authenticated | permissive | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas'` | `bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas'` |
| `storage.objects` | Ocorrencias fotos: atualizacao autenticada | UPDATE | authenticated | permissive | `bucket_id = 'ocorrencias-fotos'` | `bucket_id = 'ocorrencias-fotos'` |
| … +29 linhas — lista completa em `context.json` | | | | | | |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `transportadoras` | `id` | PK; default gen_random_uuid() |
| `transportadoras` | `razao_social` | obrigatório |
| `transportadoras` | `cnpj` | obrigatório; único |
| `transportadoras` | `nome_fantasia` | obrigatório |
| `transportadoras` | `contato_comercial` | obrigatório |
| `transportadoras` | `email_comercial` | obrigatório |
| `transportadoras` | `regioes_atendidas` | default '{}' |
| `transportadoras` | `api_disponivel` | default FALSE |
| `transportadoras` | `homologada` | default true |
| `transportadoras` | `data_homologacao` | default now() |
| `transportadoras` | `score_performance` | default 0 |
| `transportadoras` | `created_at` | default now() |
| `transportadoras` | `updated_at` | default now() |
| `transportadoras` | `version` | default 1 |
| `transportadoras` | `credentials` | default '{}'::jsonb |
| `transportadoras` | `coverage_details` | default '{}'::jsonb |
| `transportadoras` | `non_api_config` | default '{}'::jsonb |
| `transportadoras` | `limite_peso_modal` | obrigatório |
| `fornecedores` | `id` | PK; default gen_random_uuid() |
| `fornecedores` | `razao_social` | obrigatório |
| `fornecedores` | `endereco_completo` | obrigatório |
| `fornecedores` | `created_at` | default now() |
| `fornecedores` | `updated_at` | default now() |
| `coletas` | `id` | PK; default gen_random_uuid() |
| `coletas` | `numero_coleta` | obrigatório; único |
| `coletas` | `fornecedor_id` | FK → fornecedores.id |
| `coletas` | `endereco_coleta` | obrigatório |
| `coletas` | `tipo_coleta` | default 'lalamove' |
| `coletas` | `transportadora_id` | FK → transportadoras.id |
| `coletas` | `qtd_volumes` | default 1 |
| `coletas` | `status` | default 'aguardando_liberacao' |
| `coletas` | `created_at` | default now() |
| `coletas` | `updated_at` | default now() |
| `coletas` | `version` | default 0 |
| `coletas` | `is_reverse` | default false |
| `coletas` | `is_urgent` | default false |
| `coletas` | `custo_estimado` | default 0 |
| `coletas` | `custo_real` | default 0 |
| `coletas` | `(tabela)` | constraint fk_coletas_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON DELETE SET NULL |
| `coletas` | `(tabela)` | constraint fk_coletas_transportadora FOREIGN KEY (transportadora_id) REFERENCES public.transportadoras(id) ON DELETE SET NULL |
| `coletas` | `(tabela)` | constraint fk_coletas_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON DELETE SET NULL |
| `coletas` | `(tabela)` | constraint fk_coletas_transportadora FOREIGN KEY (transportadora_id) REFERENCES public.transportadoras(id) ON DELETE SET NULL |
| `coletas` | `(tabela)` | constraint coletas_qtd_volumes_nonneg CHECK (qtd_volumes IS NULL OR qtd_volumes >= 0) NOT VALID |
| `clientes` | `id` | PK; default gen_random_uuid() |
| `clientes` | `razao_social` | obrigatório |
| `clientes` | `endereco_completo` | obrigatório |
| `clientes` | `created_at` | default now() |
| `clientes` | `updated_at` | default now() |
| `entregas` | `id` | PK; default gen_random_uuid() |
| `entregas` | `numero_entrega` | obrigatório; único |
| `entregas` | `cliente_id` | FK → clientes.id |
| `entregas` | `endereco_entrega` | obrigatório |
| `entregas` | `transportadora_id` | FK → transportadoras.id |
| `entregas` | `tipo_frete` | default 'cif' |
| `entregas` | `status` | default 'aguardando_producao' |
| `entregas` | `created_at` | default now() |
| `entregas` | `updated_at` | default now() |
| `entregas` | `is_cross_docking` | default false |
| `entregas` | `version` | default 1 |
| `entregas` | `tags` | default '{}' |
| `entregas` | `ocr_data_extraida` | default '{}'::jsonb |
| `entregas` | `comprovante_audit_info` | default '{}'::jsonb |
| `entregas` | `weather_risk_score` | default 0 |
| `entregas` | `(tabela)` | constraint entregas_valor_frete_nonneg CHECK (valor_frete IS NULL OR valor_frete >= 0) NOT VALID |
| `ocorrencias` | `id` | PK; default gen_random_uuid() |
| `ocorrencias` | `entrega_id` | FK → entregas.id |
| `ocorrencias` | `coleta_id` | FK → coletas.id |
| `ocorrencias` | `tipo_ocorrencia` | obrigatório |
| `ocorrencias` | `fotos_urls` | default '{}' |
| `ocorrencias` | `resolvida` | default FALSE |
| `ocorrencias` | `created_at` | default now() |
| `cotacoes_frete` | `id` | PK; default gen_random_uuid() |
| `cotacoes_frete` | `entrega_id` | obrigatório; FK → entregas.id |
| `cotacoes_frete` | `transportadora_id` | obrigatório; FK → transportadoras.id |
| `cotacoes_frete` | `valor` | obrigatório |
| `cotacoes_frete` | `selecionada` | default FALSE |
| `cotacoes_frete` | `created_at` | default now() |
| `cotacoes_frete` | `version` | default 1 |
| `cotacoes_frete` | `cubado` | obrigatório |
| `cotacoes_frete` | `origem` | obrigatório |
| `cotacoes_frete` | `status` | obrigatório |
| `cotacoes_frete` | `updated_at` | obrigatório |
| `profiles` | `id` | PK; FK → users.id ON DELETE CASCADE |
| `profiles` | `created_at` | default now() |
| `profiles` | `updated_at` | default now() |
| `profiles` | `organization_id` | FK → organizations.id |
| `user_roles` | `id` | PK; default gen_random_uuid() |
| `user_roles` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `user_roles` | `role` | default 'user' |
| `user_roles` | `created_at` | default now() |
| `user_roles` | `(tabela)` | UNIQUE (user_id, role) |
| `user_levels` | `id` | PK; default gen_random_uuid() |
| `user_levels` | `user_id` | obrigatório; único; FK → users.id ON DELETE CASCADE |
| `user_levels` | `current_xp` | default 0 |
| `user_levels` | `total_xp` | default 0 |
| `user_levels` | `level` | default 1 |
| `user_levels` | `coins` | default 0 |
| `user_levels` | `streak_days` | default 0 |
| `user_levels` | `created_at` | default now() |
| `user_levels` | `updated_at` | default now() |
| `user_levels` | `rank_id` | FK → user_ranks.id |
| `user_levels` | `nexus_score` | default 0 |
| `user_levels` | `(tabela)` | constraint user_levels_coins_nonneg CHECK (coins >= 0) NOT VALID |
| `user_levels` | `(tabela)` | constraint user_levels_total_xp_nonneg CHECK (total_xp >= 0) NOT VALID |
| `user_levels` | `(tabela)` | constraint user_levels_level_min CHECK (level >= 1) NOT VALID |
| `user_levels` | `(tabela)` | constraint user_levels_nexus_score_check CHECK ((nexus_score >= 0::numeric) AND (nexus_score <= 100::numeric)) |
| `achievements` | `id` | PK; default gen_random_uuid() |
| `achievements` | `code` | obrigatório; único |
| `achievements` | `name` | obrigatório |
| `achievements` | `description` | obrigatório |
| `achievements` | `icon` | default 'Trophy' |
| `achievements` | `category` | default 'general' |
| `achievements` | `rarity` | default 'common'; CHECK rarity IN ('common', 'rare', 'epic', 'legendary') |
| `achievements` | `xp_reward` | default 50 |
| `achievements` | `coins_reward` | default 10 |
| `achievements` | `requirement_type` | obrigatório |
| `achievements` | `requirement_value` | default 1 |
| `achievements` | `created_at` | default now() |
| `achievements` | `(tabela)` | constraint achievements_rewards_nonneg CHECK (xp_reward >= 0 AND coins_reward >= 0) NOT VALID |
| `user_achievements` | `id` | PK; default gen_random_uuid() |
| `user_achievements` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `user_achievements` | `achievement_id` | obrigatório; FK → achievements.id ON DELETE CASCADE |
| `user_achievements` | `unlocked_at` | default now() |
| `user_achievements` | `(tabela)` | UNIQUE(user_id, achievement_id) |
| `tabelas_frete` | `id` | PK; default gen_random_uuid() |
| `tabelas_frete` | `transportadora_id` | obrigatório; FK → transportadoras.id ON DELETE CASCADE |
| `tabelas_frete` | `regiao_destino` | obrigatório |
| `tabelas_frete` | `estado_destino` | obrigatório |
| `tabelas_frete` | `peso_min_kg` | default 0 |
| `tabelas_frete` | `peso_max_kg` | default 999999 |
| `tabelas_frete` | `preco_por_kg` | obrigatório |
| `tabelas_frete` | `taxa_fixa` | default 0 |
| `tabelas_frete` | `prazo_dias` | default 5 |
| `tabelas_frete` | `ativo` | default true |
| `tabelas_frete` | `created_at` | default now() |
| `tabelas_frete` | `updated_at` | default now() |
| `alertas_custo` | `id` | PK; default gen_random_uuid() |
| `alertas_custo` | `tipo` | obrigatório; CHECK tipo IN ('transportadora', 'rota', 'global') |
| `alertas_custo` | `transportadora_id` | FK → transportadoras.id ON DELETE CASCADE |
| `alertas_custo` | `limite_mensal` | obrigatório |
| `alertas_custo` | `ativo` | default true |
| `alertas_custo` | `notificar_percentual` | default 80 |
| `alertas_custo` | `created_at` | default now() |
| `alertas_custo` | `updated_at` | default now() |
| `alertas_custo` | `created_by` | FK → users.id |
| `notificacoes_custo` | `id` | PK; default gen_random_uuid() |
| `notificacoes_custo` | `alerta_id` | FK → alertas_custo.id ON DELETE CASCADE |
| `notificacoes_custo` | `tipo_notificacao` | obrigatório; CHECK tipo_notificacao IN ('warning', 'critical', 'exceeded') |
| `notificacoes_custo` | `mensagem` | obrigatório |
| `notificacoes_custo` | `valor_atual` | obrigatório |
| `notificacoes_custo` | `limite` | obrigatório |
| `notificacoes_custo` | `percentual_atingido` | obrigatório |
| `notificacoes_custo` | `lida` | default false |
| `notificacoes_custo` | `created_at` | default now() |
| `rastreamento_alertas` | `id` | PK; default gen_random_uuid() |
| `rastreamento_alertas` | `lalamove_order_id` | obrigatório |
| `rastreamento_alertas` | `coleta_id` | FK → coletas.id ON DELETE SET NULL |
| `rastreamento_alertas` | `alert_type` | obrigatório |
| `rastreamento_alertas` | `severity` | obrigatório |
| `rastreamento_alertas` | `message` | obrigatório |
| `rastreamento_alertas` | `resolved` | default false |
| `rastreamento_alertas` | `created_at` | default now() |
| `fretes_internos` | `id` | PK; default gen_random_uuid() |
| `fretes_internos` | `origem` | obrigatório |
| `fretes_internos` | `destino` | obrigatório |
| `fretes_internos` | `quantidade_itens` | default 1 |
| `fretes_internos` | `status` | default 'pendente' |
| `fretes_internos` | `xp_reward` | default 50 |
| `fretes_internos` | `created_at` | default now() |
| `fretes_internos` | `updated_at` | default now() |
| `fretes_internos` | `organization_id` | FK → organizations.id |
| `fretes_internos` | `(tabela)` | constraint fretes_internos_xp_nonneg CHECK (xp_reward IS NULL OR xp_reward >= 0) NOT VALID |
| `notifications` | `id` | PK; default gen_random_uuid() |
| `notifications` | `user_id` | obrigatório |
| `notifications` | `title` | obrigatório |
| `notifications` | `message` | obrigatório |
| `notifications` | `type` | default 'info'::public.notification_type |
| `notifications` | `read` | default false |
| `notifications` | `metadata` | default '{}'::jsonb |
| `notifications` | `created_at` | default now() |
| `comments` | `id` | PK; default gen_random_uuid() |
| `comments` | `content` | obrigatório |
| `comments` | `entity_type` | obrigatório; CHECK entity_type IN ('ocorrencia', 'coleta', 'entrega', 'frete_interno') |
| `comments` | `entity_id` | obrigatório |
| `comments` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `comments` | `created_at` | default now() |
| `comments` | `updated_at` | default now() |
| `comments` | `(tabela)` | constraint comments_entity_type_check CHECK ((entity_type = ANY (ARRAY['ocorrencia'::text,'coleta'::text,'entrega'::text,'frete_interno'::text]))) |
| `reward_items` | `id` | PK; default gen_random_uuid() |
| `reward_items` | `name` | obrigatório |
| `reward_items` | `description` | obrigatório |
| `reward_items` | `coins_cost` | default 100 |
| `reward_items` | `category` | default 'geral' |
| `reward_items` | `icon` | default 'Gift' |
| `reward_items` | `rarity` | default 'common' |
| `reward_items` | `available` | default true |
| `reward_items` | `stock` | default NULL |
| `reward_items` | `created_at` | default now() |
| `reward_items` | `(tabela)` | constraint reward_items_cost_nonneg CHECK (coins_cost >= 0) NOT VALID |
| `reward_purchases` | `id` | PK; default gen_random_uuid() |
| `reward_purchases` | `user_id` | obrigatório |
| `reward_purchases` | `reward_item_id` | obrigatório; FK → reward_items.id ON DELETE CASCADE |
| `reward_purchases` | `coins_spent` | obrigatório |
| `reward_purchases` | `status` | default 'pending' |
| `reward_purchases` | `redeemed_at` | default NULL |
| `reward_purchases` | `created_at` | default now() |
| `reward_purchases` | `(tabela)` | constraint reward_purchases_coins_nonneg CHECK (coins_spent >= 0) NOT VALID |
| `conciliacoes` | `id` | PK; default gen_random_uuid() |
| `conciliacoes` | `tipo` | obrigatório; CHECK tipo IN ('faturas_entregas', 'custos_previstos_realizados', 'pagamentos_notas') |
| `conciliacoes` | `nome` | obrigatório |
| `conciliacoes` | `status` | default 'rascunho'; CHECK status IN ('rascunho', 'em_andamento', 'concluida', 'arquivada') |
| `conciliacoes` | `total_itens_importados` | default 0 |
| `conciliacoes` | `total_itens_conciliados` | default 0 |
| `conciliacoes` | `total_divergencias` | default 0 |
| `conciliacoes` | `valor_total_importado` | default 0 |
| `conciliacoes` | `valor_total_sistema` | default 0 |
| `conciliacoes` | `diferenca_total` | default 0 |
| `conciliacoes` | `created_by` | FK → users.id |
| `conciliacoes` | `created_at` | default now() |
| `conciliacoes` | `updated_at` | default now() |
| `conciliacao_itens_importados` | `id` | PK; default gen_random_uuid() |
| `conciliacao_itens_importados` | `conciliacao_id` | obrigatório; FK → conciliacoes.id ON DELETE CASCADE |
| `conciliacao_itens_importados` | `valor` | obrigatório |
| `conciliacao_itens_importados` | `status` | default 'pendente'; CHECK status IN ('pendente', 'conciliado', 'divergencia', 'ignorado') |
| `conciliacao_itens_importados` | `conciliado_por` | FK → users.id |
| `conciliacao_itens_importados` | `created_at` | default now() |
| `user_onboarding` | `id` | PK; default gen_random_uuid() |
| `user_onboarding` | `user_id` | obrigatório; único |
| `user_onboarding` | `completed_steps` | default '{}' |
| `user_onboarding` | `current_step` | default 0 |
| `user_onboarding` | `xp_earned` | default 0 |
| `user_onboarding` | `created_at` | default now() |
| `user_onboarding` | `updated_at` | default now() |
| `business_rules` | `id` | PK; default gen_random_uuid() |
| `business_rules` | `name` | obrigatório |
| `business_rules` | `entity_type` | obrigatório |
| `business_rules` | `trigger_event` | obrigatório |
| `business_rules` | `conditions` | default '[]'::jsonb |
| `business_rules` | `actions` | default '[]'::jsonb |
| `business_rules` | `is_active` | default true |
| `business_rules` | `priority` | default 0 |
| `business_rules` | `created_by` | FK → users.id |
| `business_rules` | `created_at` | default now() |
| `business_rules` | `updated_at` | default now() |
| `rule_execution_logs` | `id` | PK; default gen_random_uuid() |
| `rule_execution_logs` | `rule_id` | FK → business_rules.id ON DELETE CASCADE |
| `rule_execution_logs` | `entity_type` | obrigatório |
| `rule_execution_logs` | `entity_id` | obrigatório |
| `rule_execution_logs` | `trigger_event` | obrigatório |
| `rule_execution_logs` | `conditions_met` | obrigatório |
| `rule_execution_logs` | `created_at` | default now() |
| `transportadora_rotas` | `id` | PK; default gen_random_uuid() |
| `transportadora_rotas` | `transportadora_id` | obrigatório; FK → transportadoras.id ON DELETE CASCADE |
| `transportadora_rotas` | `origem_estado` | obrigatório |
| `transportadora_rotas` | `destino_estado` | obrigatório |
| `transportadora_rotas` | `prazo_dias` | default 5 |
| `transportadora_rotas` | `preco_por_kg` | default 0 |
| `transportadora_rotas` | `taxa_fixa` | default 0 |
| `transportadora_rotas` | `ativo` | default true |
| `transportadora_rotas` | `created_at` | default now() |
| `transportadora_rotas` | `updated_at` | default now() |
| `ai_chat_messages` | `id` | PK; default gen_random_uuid() |
| `ai_chat_messages` | `user_id` | obrigatório |
| `ai_chat_messages` | `role` | obrigatório; CHECK role IN ('user', 'assistant') |
| `ai_chat_messages` | `content` | obrigatório |
| `ai_chat_messages` | `metadata` | default '{}'::jsonb |
| `ai_chat_messages` | `created_at` | default now() |
| `password_reset_requests` | `id` | PK; default gen_random_uuid() |
| `password_reset_requests` | `email` | obrigatório |
| `password_reset_requests` | `user_id` | FK → users.id ON DELETE CASCADE |
| `password_reset_requests` | `status` | default 'pending'; CHECK status IN ('pending', 'approved', 'rejected') |
| `password_reset_requests` | `requested_at` | default now() |
| `password_reset_requests` | `created_at` | default now() |
| `ip_access_rules` | `id` | PK; default gen_random_uuid() |
| `ip_access_rules` | `ip_pattern` | obrigatório |
| `ip_access_rules` | `rule_type` | obrigatório; CHECK rule_type IN ('whitelist', 'blacklist') |
| `ip_access_rules` | `is_active` | default true |
| `ip_access_rules` | `created_at` | default now() |
| `ip_access_rules` | `updated_at` | default now() |
| `login_attempts` | `id` | PK; default gen_random_uuid() |
| `login_attempts` | `email` | obrigatório |
| `login_attempts` | `success` | default false |
| `login_attempts` | `created_at` | default now() |
| `rate_limit_logs` | `id` | PK; default gen_random_uuid() |
| `rate_limit_logs` | `ip_address` | obrigatório |
| `rate_limit_logs` | `endpoint` | obrigatório |
| `rate_limit_logs` | `user_id` | FK → users.id ON DELETE SET NULL |
| `rate_limit_logs` | `request_count` | default 1 |
| `rate_limit_logs` | `blocked` | default false |
| `rate_limit_logs` | `created_at` | default now() |
| `rate_limit_logs` | `window_start` | default now() |
| `user_sessions` | `id` | PK; default gen_random_uuid() |
| `user_sessions` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `user_sessions` | `is_current` | default false |
| `user_sessions` | `last_active_at` | default now() |
| `user_sessions` | `created_at` | default now() |
| `permissions` | `id` | PK; default gen_random_uuid() |
| `permissions` | `code` | obrigatório; único |
| `permissions` | `name` | obrigatório |
| `permissions` | `module` | obrigatório |
| … +963 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| update_transportadoras_updated_at | BEFORE UPDATE | `transportadoras` | `update_updated_at_column` |  |
| update_fornecedores_updated_at | BEFORE UPDATE | `fornecedores` | `update_updated_at_column` |  |
| update_coletas_updated_at | BEFORE UPDATE | `coletas` | `update_updated_at_column` |  |
| update_clientes_updated_at | BEFORE UPDATE | `clientes` | `update_updated_at_column` |  |
| generate_coleta_numero_trigger | BEFORE INSERT | `coletas` | `generate_coleta_numero` | `NEW.numero_coleta IS NULL` |
| generate_entrega_numero_trigger | BEFORE INSERT | `entregas` | `generate_entrega_numero` | `NEW.numero_entrega IS NULL` |
| on_auth_user_created | AFTER INSERT | `auth.users` | `handle_new_user` |  |
| update_profiles_updated_at | BEFORE UPDATE | `profiles` | `update_updated_at_column` |  |
| audit_fornecedores | AFTER INSERT OR UPDATE OR DELETE | `fornecedores` | `audit_trigger_func` |  |
| audit_clientes | AFTER INSERT OR UPDATE OR DELETE | `clientes` | `audit_trigger_func` |  |
| audit_transportadoras | AFTER INSERT OR UPDATE OR DELETE | `transportadoras` | `audit_trigger_func` |  |
| audit_ocorrencias | AFTER INSERT OR UPDATE OR DELETE | `ocorrencias` | `audit_trigger_func` |  |
| audit_cotacoes_frete | AFTER INSERT OR UPDATE OR DELETE | `cotacoes_frete` | `audit_trigger_func` |  |
| update_user_levels_updated_at | BEFORE UPDATE | `user_levels` | `update_updated_at_column` |  |
| on_auth_user_created_levels | AFTER INSERT | `auth.users` | `handle_new_user_levels` |  |
| update_tabelas_frete_updated_at | BEFORE UPDATE | `tabelas_frete` | `update_updated_at_column` |  |
| update_alertas_custo_updated_at | BEFORE UPDATE | `alertas_custo` | `update_updated_at_column` |  |
| fretes_internos_updated_at | BEFORE UPDATE | `fretes_internos` | `update_fretes_internos_updated_at` |  |
| notify_ocorrencia_trigger | AFTER INSERT | `ocorrencias` | `notify_on_ocorrencia` |  |
| update_fretes_internos_updated_at | BEFORE UPDATE | `fretes_internos` | `update_updated_at_column` |  |
| trigger_notify_entrega_atrasada | AFTER UPDATE | `entregas` | `notify_entrega_atrasada` |  |
| trigger_notify_entrega_concluida | AFTER UPDATE | `entregas` | `notify_entrega_concluida` |  |
| trigger_notify_coleta_atrasada | AFTER UPDATE | `coletas` | `notify_coleta_atrasada` |  |
| trigger_notify_ocorrencia | AFTER INSERT | `ocorrencias` | `notify_ocorrencia_registrada` |  |
| trigger_notify_frete_interno | AFTER UPDATE | `fretes_internos` | `notify_frete_interno_concluido` |  |
| trigger_notify_conquista | AFTER INSERT | `user_achievements` | `notify_conquista_desbloqueada` |  |
| audit_coletas | AFTER INSERT OR UPDATE OR DELETE | `coletas` | `audit_log_trigger` |  |
| audit_entregas | AFTER INSERT OR UPDATE OR DELETE | `entregas` | `audit_log_trigger` |  |
| trigger_comments_updated_at | BEFORE UPDATE | `comments` | `update_comments_updated_at` |  |
| update_comments_updated_at | BEFORE UPDATE | `comments` | `update_updated_at_column` |  |
| update_conciliacoes_updated_at | BEFORE UPDATE | `conciliacoes` | `update_updated_at_column` |  |
| update_user_onboarding_updated_at | BEFORE UPDATE | `user_onboarding` | `update_updated_at_column` |  |
| update_business_rules_updated_at | BEFORE UPDATE | `business_rules` | `update_updated_at_column` |  |
| update_transportadora_rotas_updated_at | BEFORE UPDATE | `transportadora_rotas` | `update_updated_at_column` |  |
| update_known_devices_last_seen | BEFORE UPDATE | `known_devices` | `update_device_last_seen` |  |
| trg_audit_transportadoras | AFTER INSERT OR UPDATE OR DELETE | `transportadoras` | `fn_audit_trigger` |  |
| trg_audit_tabelas_frete | AFTER INSERT OR UPDATE OR DELETE | `tabelas_frete` | `fn_audit_trigger` |  |
| trg_audit_alertas_custo | AFTER INSERT OR UPDATE OR DELETE | `alertas_custo` | `fn_audit_trigger` |  |
| trg_audit_cotacoes_frete | AFTER INSERT OR UPDATE OR DELETE | `cotacoes_frete` | `fn_audit_trigger` |  |
| trg_audit_business_rules | AFTER INSERT OR UPDATE OR DELETE | `business_rules` | `fn_audit_trigger` |  |
| update_user_notification_preferences_updated_at | BEFORE UPDATE | `user_notification_preferences` | `update_updated_at_column` |  |
| update_entregas_updated_at | BEFORE UPDATE | `entregas` | `update_updated_at_column` |  |
| validate_entregas_frete | BEFORE INSERT OR UPDATE | `entregas` | `validate_frete_values` |  |
| update_push_subscriptions_updated_at | BEFORE UPDATE | `push_subscriptions` | `update_updated_at_column` |  |
| update_logistica_reversa_updated_at | BEFORE UPDATE | `logistica_reversa` | `update_updated_at_column` |  |
| update_feature_flags_updated_at | BEFORE UPDATE | `feature_flags` | `update_updated_at_column` |  |
| update_business_rules_updated_at | BEFORE UPDATE | `business_rules_config` | `update_updated_at_column` |  |
| tr_increment_entregas_version | BEFORE UPDATE | `entregas` | `increment_version_column` |  |
| tr_increment_coletas_version | BEFORE UPDATE | `coletas` | `increment_version_column` |  |
| tr_version_entregas | BEFORE UPDATE | `entregas` | `increment_version` |  |
| tr_version_coletas | BEFORE UPDATE | `coletas` | `increment_version` |  |
| tr_version_transportadoras | BEFORE UPDATE | `transportadoras` | `increment_version` |  |
| tr_version_cotacoes | BEFORE UPDATE | `cotacoes_frete` | `increment_version` |  |
| tr_cotacoes_version | BEFORE UPDATE | `cotacoes_frete` | `tr_increment_version` | `OLD.* IS DISTINCT FROM NEW.*` |
| tr_entregas_optimistic_locking | BEFORE UPDATE | `entregas` | `handle_optimistic_locking` |  |
| tr_cotacoes_frete_optimistic_locking | BEFORE UPDATE | `cotacoes_frete` | `handle_optimistic_locking` |  |
| tr_transportadoras_optimistic_locking | BEFORE UPDATE | `transportadoras` | `handle_optimistic_locking` |  |
| trigger_increment_version_entregas | BEFORE UPDATE | `entregas` | `increment_version_column` |  |
| trigger_increment_version_cotacoes | BEFORE UPDATE | `cotacoes_multicanal` | `increment_version_column` |  |
| trigger_increment_version_transportadoras | BEFORE UPDATE | `transportadoras` | `increment_version_column` |  |
| tr_increment_entrega_version | BEFORE UPDATE | `entregas` | `increment_version` |  |
| tr_increment_version_entregas | BEFORE UPDATE | `entregas` | `increment_version_column` |  |
| tr_increment_version_cotacoes_frete | BEFORE UPDATE | `cotacoes_frete` | `increment_version_column` |  |
| tr_increment_version_transportadoras | BEFORE UPDATE | `transportadoras` | `increment_version_column` |  |
| tr_entregas_version | BEFORE UPDATE | `entregas` | `increment_version` |  |
| tr_cotacoes_frete_version | BEFORE UPDATE | `cotacoes_frete` | `increment_version` |  |
| tr_cotacoes_multicanal_version | BEFORE UPDATE | `cotacoes_multicanal` | `increment_version` |  |
| tr_transportadoras_version | BEFORE UPDATE | `transportadoras` | `increment_version` |  |
| trigger_update_carrier_ranking | AFTER UPDATE OF STATUS | `entregas` | `update_carrier_ranking` | `NEW.status IN ('entregue', 'finalizado')` |
| set_updated_at | BEFORE UPDATE | `organizations` | `handle_updated_at` |  |
| tr_log_biometric_anomaly | AFTER INSERT | `bio_sync_telemetry` | `log_biometric_anomaly` |  |
| trg_remediation_updated_at | BEFORE UPDATE | `remediation_actions` | `update_updated_at_column` |  |
| trg_index_proposals_updated_at | BEFORE UPDATE | `index_proposals` | `update_updated_at_column` |  |
| tr_capture_index_proposal_baseline | BEFORE INSERT | `index_proposals` | `capture_index_proposal_baseline` |  |
| trg_entregas_prediction_feedback | AFTER UPDATE OF DATA_ENTREGA_EFETIVA | `entregas` | `mark_predictions_accurate` |  |
| update_prediction_accuracy_settings_updated_at | BEFORE UPDATE | `prediction_accuracy_settings` | `update_updated_at_column` |  |
| update_mitigation_actions_updated_at | BEFORE UPDATE | `mitigation_actions` | `update_updated_at_column` |  |
| update_rte_slo_targets_updated_at | BEFORE UPDATE | `rte_slo_targets` | `update_updated_at_column` |  |
| update_rte_slo_daily_snapshots_updated_at | BEFORE UPDATE | `rte_slo_daily_snapshots` | `update_updated_at_column` |  |
| audit_log_trigger | AFTER INSERT OR DELETE OR UPDATE | `account_lockouts` | `audit_log_trigger` |  |
| audit_log_trigger | AFTER INSERT OR DELETE OR UPDATE | `allowed_ips` | `audit_log_trigger` |  |
| audit_log_trigger | AFTER INSERT OR DELETE OR UPDATE | `email_verification_tokens` | `audit_log_trigger` |  |
| audit_log_trigger | AFTER INSERT OR DELETE OR UPDATE | `system_adr` | `audit_log_trigger` |  |
| trg_notification_templates_updated_at | BEFORE UPDATE | `notification_templates` | `handle_updated_at` |  |
| trg_system_contract_schemas_updated_at | BEFORE UPDATE | `system_contract_schemas` | `handle_updated_at` |  |
| update_account_lockouts_updated_at | BEFORE UPDATE | `account_lockouts` | `update_updated_at_column` |  |
| update_allowed_ips_updated_at | BEFORE UPDATE | `allowed_ips` | `update_updated_at_column` |  |
| update_system_adr_updated_at | BEFORE UPDATE | `system_adr` | `update_updated_at_column` |  |
| trg_increment_logistica_reversa_version | BEFORE UPDATE | `logistica_reversa` | `increment_version` |  |
| on_user_level_up | AFTER UPDATE OF LEVEL | `user_levels` | `update_user_rank` |  |
| on_critical_alert_bitrix_sync | AFTER INSERT | `nexus_tactical_logs` | `trigger_bitrix_alert_notification` |  |
| trg_evento_inbox_processar | AFTER INSERT | `evento_inbox` | `evento_inbox_ao_receber` |  |

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `validate_frete_values` | O valor do frete não pode ser negativo. | `supabase/migrations/20260512142527_53747bb3-b7f1-4e5d-9ad0-fdb4b22cabf7.sql` |
| `get_top_queries_fast` | access denied: admin role required | `supabase/migrations/20260712160921_964f0d7a-8cab-4349-9b12-89053b0d2b7b.sql` |
| `get_cron_jobs_status` | access denied: admin role required | `supabase/migrations/20260712160921_964f0d7a-8cab-4349-9b12-89053b0d2b7b.sql` |
| `get_health_anomalies_fast` | access denied: admin role required | `supabase/migrations/20260712183625_ed8a21e5-2aa1-4965-bdce-5831f0729248.sql` |
| `get_remediation_suggestions_fast` | forbidden | `supabase/migrations/20260712194141_8114c3a0-a949-4517-bf62-4c0a940d1c8c.sql` |
| `get_remediation_mttr_fast` | access denied: admin role required | `supabase/migrations/20260712195313_c3bd1d37-3196-48a7-9203-a54dcef792ef.sql` |
| `get_global_health_score_fast` | access denied: admin role required | `supabase/migrations/20260712195449_e5198bd8-8a64-488a-a2e4-26244e90c7e2.sql` |
| `get_health_score_history_fast` | access denied: admin role required | `supabase/migrations/20260712195636_5a4fbf15-cea4-4b1d-9ec6-b9b2131c2d15.sql` |
| `get_query_detail_fast` | access denied: admin role required | `supabase/migrations/20260712195949_43d7c4d1-32c7-423c-aad5-4f334723a845.sql` |
| `get_query_index_suggestion` | access denied: admin role required | `supabase/migrations/20260712195949_43d7c4d1-32c7-423c-aad5-4f334723a845.sql` |
| `apply_index_proposal` | access denied: admin role required | `supabase/migrations/20260712200133_ab6b07eb-f3d2-4ecb-a237-e3f33c6e40e5.sql` |
| `apply_index_proposal` | proposal not found | `supabase/migrations/20260712200133_ab6b07eb-f3d2-4ecb-a237-e3f33c6e40e5.sql` |
| `apply_index_proposal` | DDL não passou na whitelist de segurança | `supabase/migrations/20260712200133_ab6b07eb-f3d2-4ecb-a237-e3f33c6e40e5.sql` |
| `apply_index_proposal` | DDL contém comandos não permitidos | `supabase/migrations/20260712200133_ab6b07eb-f3d2-4ecb-a237-e3f33c6e40e5.sql` |
| `reject_index_proposal` | access denied: admin role required | `supabase/migrations/20260712200133_ab6b07eb-f3d2-4ecb-a237-e3f33c6e40e5.sql` |
| `measure_index_proposal_impact` | access denied: admin role required | `supabase/migrations/20260712200325_8f1311ec-c79b-4c34-9d5c-d7f20aef22f6.sql` |
| `measure_index_proposal_impact` | proposal not found | `supabase/migrations/20260712200325_8f1311ec-c79b-4c34-9d5c-d7f20aef22f6.sql` |
| `measure_index_proposal_impact` | proposal not yet applied | `supabase/migrations/20260712200325_8f1311ec-c79b-4c34-9d5c-d7f20aef22f6.sql` |
| `measure_index_proposal_impact` | proposal has no queryid to measure | `supabase/migrations/20260712200325_8f1311ec-c79b-4c34-9d5c-d7f20aef22f6.sql` |
| `auto_revert_ineffective_indexes` | access denied: admin role required | `supabase/migrations/20260712200502_c2ad2762-a1b7-4996-8e4e-36b26ce827ce.sql` |
| `get_index_roi_summary` | access denied: admin role required | `supabase/migrations/20260712200616_b71ac0fb-9118-472a-a9bd-632188ca1700.sql` |
| `get_load_heatmap` | access denied: admin role required | `supabase/migrations/20260712200757_895fca3f-1a03-406c-b0da-c3ff374f74c6.sql` |
| `get_maintenance_windows` | access denied: admin role required | `supabase/migrations/20260712200951_b15e8046-3214-4f64-b492-895c2a99c7da.sql` |
| `get_table_coaccess_graph` | access denied | `supabase/migrations/20260712202322_096fee33-6997-4108-b4b1-ece479e85fad.sql` |
| `get_seq_scan_hotspots` | access denied: admin role required | `supabase/migrations/20260712202813_d620fe6b-6a1e-47f8-ae36-75403bdcf9d1.sql` |
| `get_unused_indexes` | access denied: admin role required | `supabase/migrations/20260712202939_d519b1e9-7e7e-47c5-884b-767ea6196d6e.sql` |
| `get_bloat_hotspots` | access denied: admin role required | `supabase/migrations/20260712203121_082005c4-c719-4e8a-a3e6-fbc1cbf44ecf.sql` |
| `get_long_running_queries` | Access denied: admin role required | `supabase/migrations/20260712203444_9c648354-c882-49de-bc6a-9033bba167da.sql` |
| `cancel_long_running_query` | Access denied: admin role required | `supabase/migrations/20260712203444_9c648354-c882-49de-bc6a-9033bba167da.sql` |
| `cancel_long_running_query` | Invalid PID | `supabase/migrations/20260712203444_9c648354-c882-49de-bc6a-9033bba167da.sql` |
| `get_lock_conflicts` | Access denied: admin role required | `supabase/migrations/20260712203614_d5304907-6636-4d5c-877e-f274d6c80792.sql` |
| `get_replication_status` | Access denied: admin role required | `supabase/migrations/20260712203852_62af6721-5bfc-4a0a-999b-cb29357a3ebe.sql` |
| `get_duplicate_indexes` | Access denied: admin role required | `supabase/migrations/20260712204147_630b757b-480e-4da7-beb0-32b1e37ebae8.sql` |
| `get_autovacuum_health` | access denied | `supabase/migrations/20260712205647_66a58041-9842-4f02-9fd1-9b7d1efe18f7.sql` |
| `get_wraparound_status` | Access denied: admin role required | `supabase/migrations/20260712211720_cade28fc-94b3-4840-9df3-055f24ebdfc3.sql` |
| `get_rls_audit` | Access denied: admin role required | `supabase/migrations/20260712212132_d59626e8-c3eb-438c-b158-67882acd95e8.sql` |
| `get_extensions_audit` | Access denied: admin role required | `supabase/migrations/20260712212239_c00d0672-eb45-49c6-8e68-c0e0be52b2a4.sql` |
| `get_active_sessions_summary` | Access denied: admin role required | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_temp_file_stats` | Access denied: admin role required | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_unindexed_foreign_keys` | access denied: admin role required | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_capacity_forecast_fast` | forbidden | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_cache_hit_ratios` | Access denied: admin role required | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_top_tables_by_size` | Access denied: admin role required | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_wal_health` | forbidden | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `get_transaction_health` | forbidden | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `fn_tr_valida_transicao_coleta` | Transição de status inválida: % -> % | `supabase/migrations/20261124090200_fn_valida_transicao_coleta.sql` |
| `fn_tr_valida_transicao_entrega` | Transição de status inválida: % -> % | `supabase/migrations/20261124090300_trigger_entrega_nf_obrigatoria.sql` |
| `fn_tr_valida_transicao_entrega` | NF de simples remessa obrigatória para despachar: preencha nf_remessa antes de mudar o status para despachado. | `supabase/migrations/20261124090300_trigger_entrega_nf_obrigatoria.sql` |
| `cleanup_old_rate_limit_logs` | retention_days tem de ser >= 1 (recebido: %) | `supabase/migrations/20261202170000_expurgo_rate_limit_logs.sql` |
| `purchase_reward` | purchase_reward: sem usuario autenticado | `supabase/migrations/20261202200000_purchase_reward_por_auth_uid.sql` |
| `fn_regras_executar` | % nao tem coluna status | `supabase/migrations/20261203180000_motor_regras_servidor.sql` |
| `fn_regras_executar` | acao "%" nao executada no servidor | `supabase/migrations/20261203180000_motor_regras_servidor.sql` |
| `fn_registrar_leitura_pii` | requer sessão autenticada | `supabase/migrations/20261203210000_lgpd_fks_e_leitura_pii.sql` |
| `fn_registrar_leitura_pii` | tabela e record_id são obrigatórios | `supabase/migrations/20261203210000_lgpd_fks_e_leitura_pii.sql` |
| `fn_guarda_homologacao_transportadora` | Transportadora so e homologada no Singu (checklist e avaliador da Logistica). Ela entra no Loggi como "a validar". | `supabase/migrations/20261206205300_transportadora_nasce_nao_homologada.sql` |
| `fn_guarda_homologacao_transportadora` | Homologacao sem referencia ao Singu (homologacao_origem = singu e homologacao_singu_id) | `supabase/migrations/20261206205300_transportadora_nasce_nao_homologada.sql` |
| `fn_guarda_homologacao_transportadora` | Dados de homologacao vem do Singu e nao sao digitados no Loggi | `supabase/migrations/20261206205300_transportadora_nasce_nao_homologada.sql` |
| `fn_guarda_homologacao_transportadora` | Dados de homologacao vem do Singu e nao sao digitados no Loggi | `supabase/migrations/20261206205300_transportadora_nasce_nao_homologada.sql` |
| `fn_exige_transportadora_homologada` | Transportadora nao homologada (ou excluida): homologue no Singu antes de usar em % | `supabase/migrations/20261206205300_transportadora_nasce_nao_homologada.sql` |
| `contract_health_summary` | access denied: admin role required | `supabase/migrations/20261207013500_contract_health_summary.sql` |
| `grant_user_achievement` | grant_user_achievement: usuario nao autenticado | `supabase/migrations/20261214103000_user_achievements_e_levels_insert_so_backend.sql` |
| `grant_user_achievement` | grant_user_achievement: conquista inexistente | `supabase/migrations/20261214103000_user_achievements_e_levels_insert_so_backend.sql` |
| `loggi_vincular_coleta` | supply_pedido_compra_id_obrigatorio | `supabase/migrations/20261215132000_eventos_vinculo_e_publicacao.sql` |
| `loggi_vincular_coleta` | coleta_inexistente: % | `supabase/migrations/20261215132000_eventos_vinculo_e_publicacao.sql` |
| `loggi_apurar_frete_final` | frete_real_invalido: % | `supabase/migrations/20261215160000_prazo_despacho_e_frete_apurado.sql` |
| `loggi_apurar_frete_final` | entrega_inexistente: % | `supabase/migrations/20261215160000_prazo_despacho_e_frete_apurado.sql` |
| `admin_listar_segundo_fator` | Apenas administradores | `supabase/migrations/20261226220000_exigir_segundo_fator_no_servidor.sql` |
| `eventos_tratador_do_sistema` | evento % nao esta na caixa de entrada | `supabase/migrations/20261226233000_promo_eventos_0230.sql` |
| `eventos_tratador_do_sistema` | loggi_nao_concluiu: % | `supabase/migrations/20261226233000_promo_eventos_0230.sql` |
| `rte_rollup_slo_daily` | access denied: admin role required | `supabase/migrations/20261227155700_botoes_de_desempenho_para_admin.sql` |
| `corrida_loggi_gravar` | sem_permissao: so admin ou gestor grava corrida | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `corrida_loggi_gravar` | loggi_corrida_id_obrigatorio | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `corrida_loggi_gravar` | tipo_invalido: % | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `corrida_loggi_gravar` | solicitada_em_obrigatorio | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `corrida_loggi_gravar` | paradas_insuficientes: a corrida precisa de 2 ou mais paradas | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `corrida_loggi_gravar` | valor_maximo_obrigatorio | `supabase/migrations/20261229160000_corridas_loggi_lalamove.sql` |
| `transportadora_credencial_para_servidor` | chave da credencial e obrigatoria | `supabase/migrations/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credencial_para_servidor` | somente o servidor le credencial de transportadora | `supabase/migrations/20261229200000_credenciais_transportadora_e_dev.sql` |
| `corrida_loggi_recusar` | sem_permissao: so gestor ou admin recusa corrida | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `corrida_loggi_recusar` | motivo_obrigatorio: a recusa precisa de motivo | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `corrida_loggi_recusar` | corrida_nao_encontrada: % | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `corrida_loggi_recusar` | corrida_publicada: recusar so vale antes de publicar | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `corrida_loggi_recusar` | nada_a_recusar: corrida esta % | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `corrida_politica_frete` | sem_permissao: politica de frete e da gestao de Logistica | `supabase/migrations/20261229220000_politica_frete_corrida.sql` |
| `corrida_politica_frete_definir` | sem_permissao: so gestor ou admin altera a politica de frete | `supabase/migrations/20261229220000_politica_frete_corrida.sql` |
| `corrida_politica_frete_definir` | teto_invalido: o teto automatico precisa ser maior que zero | `supabase/migrations/20261229220000_politica_frete_corrida.sql` |
| `corrida_politica_frete_definir` | teto_invalido: % parece engano (maximo R$ 100.000) | `supabase/migrations/20261229220000_politica_frete_corrida.sql` |
| `arquivar_registro` | Apenas administradores podem arquivar registros. | `supabase/migrations/20261230090000_e170_arquivar_nao_apagar.sql` |
| `arquivar_registro` | Informe o motivo do arquivamento. | `supabase/migrations/20261230090000_e170_arquivar_nao_apagar.sql` |
| `arquivar_registro` | Tabela % nao aceita arquivamento. | `supabase/migrations/20261230090000_e170_arquivar_nao_apagar.sql` |
| `arquivar_registro` | Registro % nao encontrado ou ja arquivado. | `supabase/migrations/20261230090000_e170_arquivar_nao_apagar.sql` |
| `eventos_publicar_em` | chave_negocio_obrigatoria: % | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_publicar_em` | versao_invalida: % v% | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_receber_historico` | acesso_nao_vai_como_historico | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_receber_historico` | historico_sem_data | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_republicar` | limite_invalido | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_destino_aceitar_historico` | destino_inexistente: % | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_contrato_ativar` | parametro_invalido | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_contrato_ativar` | quem_mudou_obrigatorio | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `eventos_contrato_ativar` | contrato_inexistente: % | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `corrida_loggi_publicar_liberada` | corrida_nao_encontrada: % | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_publicar_liberada` | corrida_encerrada: % (%) | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | sem_permissao: so gestor ou admin aprova corrida | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | valor_maximo_obrigatorio | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | motivo_obrigatorio: a aprovacao precisa de motivo | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | corrida_nao_encontrada: % | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | corrida_encerrada: % (%) | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | nada_a_aprovar: corrida esta % | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `corrida_loggi_aprovar` | teto_abaixo_do_vigente: aprovado % < atual % | `supabase/migrations/20261230210000_e284_publicar_sem_parametro_liberador.sql` |
| `autorizacoes_gasto_nao_se_apaga` | autorizacao de gasto e prova: nao se apaga nem se trunca (quem autorizou o dinheiro fica registrado) | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | sem_alcada: devolucao so pode ser aberta em nome de quem abriu | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | sem_alcada: abrir devolucao com valor de estorno exige alcada financeira | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | sem_alcada: devolucao nasce pendente | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | sem_alcada: alterar valor de estorno exige alcada financeira | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | sem_alcada: mudar status da devolucao para % exige alcada | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `logistica_reversa_exige_alcada` | estorno_sem_valor: aprovar devolucao exige valor de estorno | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `registrar_autorizacao_gasto` | tipo_autorizacao_invalido: % | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `registrar_autorizacao_gasto` | motivo_obrigatorio | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `registrar_autorizacao_gasto` | sem_alcada: autorizacao de gasto exige alcada financeira | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `tarefas_logistica_concluir` | sem_permissao: planejar o frete e da Logistica | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `tarefas_logistica_concluir` | tarefa_nao_aberta: % (nao existe ou ja foi fechada) | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `tarefas_logistica_cancelar` | sem_permissao: planejar o frete e da Logistica | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `tarefas_logistica_cancelar` | motivo_obrigatorio: cancelar a tarefa exige o motivo | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `tarefas_logistica_cancelar` | tarefa_nao_aberta: % (nao existe ou ja foi fechada) | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `indicadores_360_chave_emitir` | so o administrador emite chave de indicadores | `supabase/migrations/20261231150000_porta_indicadores_360_loggi.sql` |
| `indicadores_360_chave_emitir` | informe um nome para a chave | `supabase/migrations/20261231150000_porta_indicadores_360_loggi.sql` |
| `indicadores_360_chave_revogar` | so o administrador revoga chave de indicadores | `supabase/migrations/20261231150000_porta_indicadores_360_loggi.sql` |
| `indicadores_360_loggi` | chave de indicadores ausente | `supabase/migrations/20261231150000_porta_indicadores_360_loggi.sql` |
| `indicadores_360_loggi` | chave de indicadores invalida ou revogada | `supabase/migrations/20261231150000_porta_indicadores_360_loggi.sql` |
| `ocorrencia_abrir_tarefa` | sem_permissao: ocorrencia e do time de logistica | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `ocorrencia_abrir_tarefa` | prazo_invalido: informe entre 1 e 720 horas | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `ocorrencia_abrir_tarefa` | ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada) | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `ocorrencia_encerrar` | sem_permissao: ocorrencia e do time de logistica | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `ocorrencia_encerrar` | solucao_obrigatoria: descreva o que foi feito antes de encerrar | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `ocorrencia_encerrar` | ocorrencia_nao_aberta: % (nao existe, esta arquivada ou ja foi encerrada) | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `transportadora_credenciais_cifrar_preservando_claro` | chave de cifra ausente em app_config; nada foi alterado | `supabase/migrations/20270101030000_cifra_credenciais_preserva_claro.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_nao_autorizado: remessa sem itens; nao da para conferir o envio parcial | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_quantidade_fracionada: a remessa tem quantidade fracionada para % | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_acima_do_autorizado: falta autorizacao de envio parcial para % | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_travar_parcial_sem_autorizacao` | envio_parcial_nao_autorizado: esta remessa deixa o pedido incompleto e o pedido nao tem envio parcial autorizado | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_guardar_envio_parcial` | aviso sem champions_pedido_id ou champions_decisao_id | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_guardar_envio_parcial` | envio_parcial aprovado sem itens | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_guardar_envio_parcial` | item de envio parcial invalido: % | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `loggi_guardar_envio_parcial` | envio_parcial_quantidade_fracionada: autorizacao com quantidade fracionada para % (% ) | `supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql` |
| `exigir_motivo_cancelamento_fatura` | fatura cancelada sem motivo | `supabase/migrations/20270101090000_e365_operador_fatura.sql` |
| `transportadora_credenciais_migrar_claro` | chave de cifra ausente em app_config | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credenciais_chaves` | somente admin le credenciais de transportadora | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credenciais_gravar` | somente admin altera credenciais de transportadora | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credenciais_gravar` | chave da credencial e obrigatoria | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credenciais_gravar` | transportadora inexistente | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `transportadora_credenciais_gravar` | chave de cifra ausente em app_config | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |
| `corrida_loggi_aplicar_status` | chave_negocio_obrigatoria: corrida.status | `supabase/rollbacks/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `eventos_reenviar_janela` | janela_invalida | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_republicar_sem_destino` | limite_invalido | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | nome_obrigatorio | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | url_invalida: % (https ou localhost/127.0.0.1) | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | tipos_obrigatorios | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | tipo_invalido: % | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | segredo_env_invalido: % | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_salvar` | max_tentativas_invalido: % | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_ativar` | parametro_invalido | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_destino_ativar` | destino_inexistente: % | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_rota_testar` | origem_obrigatoria | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `eventos_rota_testar` | destino_inexistente: % | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `corrida_loggi_publicar` | corrida_nao_encontrada: % | `supabase/rollbacks/20261230220000_rollback_corrida_valor_nao_cai.sql` |
| `corrida_loggi_publicar` | corrida_encerrada: % (%) | `supabase/rollbacks/20261230220000_rollback_corrida_valor_nao_cai.sql` |
| `corrida_loggi_publicar` | valor_obrigatorio: corrida sem valor para conferir o teto | `supabase/rollbacks/20261230220000_rollback_corrida_valor_nao_cai.sql` |
| `espera_recusa` | E382 %: deveria ter recusado | `supabase/tests/e382_envio_parcial_autorizado.sql` |
| `espera_passar` | E382 %: deveria ter passado, recusou com % | `supabase/tests/e382_envio_parcial_autorizado.sql` |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `coletas` | `status` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada`, `cancelada` | `aguardando_liberacao` |
| `entregas` | `status` | `aguardando_producao`, `pronto_despacho`, `cotacao_frete`, `nf_emitida`, `despachado`, `em_transito`, `saiu_entrega`, `entregue`, `ocorrencia`, `finalizado` | `aguardando_producao` |
| `cotacoes_frete` | `status` | `simulada`, `gerada`, `convertida_coleta`, `expirada`, `cancelada` |  |
| `fretes_internos` | `status` | `pendente`, `em_transito`, `entregue`, `atrasado`, `cancelado` | `pendente` |
| `reward_purchases` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `conciliacoes` | `status` | `arquivada`, `concluida`, `em_andamento`, `rascunho` | `rascunho` |
| `conciliacao_itens_importados` | `status` | `conciliado`, `divergencia`, `ignorado`, `pendente` | `pendente` |
| `user_onboarding` | `current_step` | **livre (sem enum/CHECK)** | `0` |
| `password_reset_requests` | `status` | `approved`, `pending`, `rejected` | `pending` |
| `reward_redemptions` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `cotacoes_multicanal` | `status` | `expirado`, `pendente`, `respondido`, `selecionado` | `pendente` |
| `webhook_deliveries` | `response_status` | **livre (sem enum/CHECK)** |  |
| `logistica_reversa` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `architecture_decisions` | `status` | **livre (sem enum/CHECK)** | `accepted` |
| `rastreamento_historico` | `order_status` | **livre (sem enum/CHECK)** |  |
| `idempotency_keys` | `status` | **livre (sem enum/CHECK)** |  |
| `freight_decisions` | `status` | **livre (sem enum/CHECK)** | `success` |
| `automation_audit_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `kanban_history` | `from_status` | **livre (sem enum/CHECK)** |  |
| `kanban_history` | `to_status` | **livre (sem enum/CHECK)** |  |
| `delivery_receipt_audit` | `upload_status` | **livre (sem enum/CHECK)** |  |
| `delivery_receipt_audit` | `ocr_status` | **livre (sem enum/CHECK)** |  |
| `system_heartbeat` | `status` | **livre (sem enum/CHECK)** |  |
| `remediation_actions` | `status` | `ignored`, `in_progress`, `pending`, `resolved` | `pending` |
| `index_proposals` | `status` | `applied`, `approved`, `failed`, `proposed`, `rejected`, `reverted` | `proposed` |
| `mitigation_actions` | `status` | `cancelada`, `concluida`, `em_execucao`, `planejada` | `planejada` |
| `rte_gateway_health` | `http_status` | **livre (sem enum/CHECK)** | `0` |
| `rte_slo_daily_snapshots` | `status` | `atencao`, `ok`, `violado` | `ok` |
| `webhook_inbound_failures` | `response_status` | **livre (sem enum/CHECK)** | `500` |
| `system_adr` | `status` | **livre (sem enum/CHECK)** |  |
| `bitrix_sync_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `outbox_entregas` | `status` | `entregue`, `enviando`, `erro`, `morto`, `pendente` | `pendente` |
| `cron.job_run_details` | `status` | **livre (sem enum/CHECK)** |  |
| `codigos_rastreio` | `fase` | **livre (sem enum/CHECK)** |  |
| `coletas_eventos` | `status_anterior` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada`, `cancelada` |  |
| `coletas_eventos` | `status_novo` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada`, `cancelada` |  |
| `corridas_loggi` | `situacao` | **livre (sem enum/CHECK)** |  |
| `corridas_loggi_aviso_aprovacao` | `status` | **livre (sem enum/CHECK)** |  |
| `corridas_loggi_aviso_orfao` | `status` | **livre (sem enum/CHECK)** |  |
| `envios_transportadora` | `status_normalizado` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202611` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202612` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202701` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202702` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202703` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202704` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202705` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202706` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202707` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202708` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202709` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202710` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202711` | `fase` | **livre (sem enum/CHECK)** |  |
| `eventos_rastreio_y202712` | `fase` | **livre (sem enum/CHECK)** |  |
| `faturas_transportadora` | `status` | `recebida`, `em_conferencia`, `conciliada`, `contestada`, `paga`, `cancelada` |  |
| `fretes_sem_pedido` | `status` | **livre (sem enum/CHECK)** |  |
| `itens_fatura` | `status` | **livre (sem enum/CHECK)** |  |
| `notificacoes_envio` | `status` | `pendente`, `enviado`, `entregue`, `lido`, `falhou`, `bloqueado` |  |
| `evento_rota_saude` | `situacao` | **livre (sem enum/CHECK)** |  |
| `evento_rota_saude` | `ultimo_teste_status` | **livre (sem enum/CHECK)** |  |

### E.2 Mapas de transição declarados no código

_nenhum mapa explícito encontrado — transições só existem implicitamente nos `if`s (veja E.3)_

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `Feature` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/logistics/TrajetoMotorista.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `FeatureCollection` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Inbound` | escreve | `src/pages/Coletas.tsx` |
| `type` | `LineString` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/logistics/TrajetoMotorista.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Point` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Reversa` | escreve | `src/pages/Coletas.tsx` |
| `type` | `SKIP_WAITING` | escreve | `src/components/pwa/UpdatePrompt.tsx` |
| `type` | `Urgente` | escreve | `src/pages/Coletas.tsx` |
| `type` | `achievement` | compara | `src/components/notifications/UserNotificationCenter.tsx` |
| `type` | `active` | escreve | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| `type` | `all` | compara, escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx`<br>`src/pages/CalendarioLogistico.tsx` |
| `type` | `array` | escreve | `src/components/common/CSVImporter.tsx`<br>`src/hooks/common/useImportData.ts`<br>`src/lib/excelImporter.ts`<br>`supabase/functions/resend-email/contract.ts` |
| `type` | `authentication` | escreve | `src/hooks/auth/useWebAuthn.tsx` |
| `type` | `bar` | compara | `src/components/dashboard/PerformanceChart.tsx`<br>`src/components/ui/skeletons.tsx` |
| `type` | `basic` | compara, escreve | `supabase/functions/_shared/carrierRegistry.ts`<br>`supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `bearer` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `binary` | escreve | `src/lib/conciliacaoImport.ts` |
| `type` | `boolean` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
| `type` | `change_status` | compara | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `circle` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `cliente` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `coleta` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx`<br>`src/pages/CalendarioLogistico.tsx` |
| `type` | `coleta_atrasada` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `coletas` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `collection` | compara | `src/components/analytics/OperationalPulse.tsx` |
| `type` | `cost` | escreve | `src/hooks/logistics/useLogisticsIntelligence.tsx` |
| `type` | `create` | compara, escreve | `src/lib/drenarFila.ts`<br>`src/lib/filaPendencias.ts` |
| `type` | `create_alert` | compara | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `crit` | compara | `src/hooks/logistics/useSmartAlerts.tsx`<br>`src/pages/MapaRotas.tsx` |
| `type` | `critical` | compara, escreve | `src/components/common/ConfirmProvider.tsx`<br>`src/hooks/logistics/slaAvisosBrowser.ts`<br>`src/hooks/logistics/useSLANotifications.tsx` |
| `type` | `custos` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `danger` | escreve | `src/components/analytics/MetasEmpresa.tsx`<br>`src/components/cadastros-cotacao/SecaoCadastro.tsx`<br>`src/components/common/ConfirmProvider.tsx`<br>`src/components/ocorrencias/ResponsavelDialog.tsx`<br>`src/components/rodonaves/RTEPickupActions.tsx`<br>… +2 |
| `type` | `data_repair` | escreve | `supabase/functions/nexus-auto-healing/index.ts` |
| `type` | `db_regression` | escreve | `supabase/functions/db-regression-monitor/index.ts` |
| `type` | `delivery` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/pages/RastreamentoRealTime.tsx` |
| `type` | `device` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `divergencia` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| `type` | `entrega` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx`<br>`src/pages/CalendarioLogistico.tsx` |
| `type` | `entrega_atrasada` | compara, escreve | `src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `entregas` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `error` | compara, escreve, filtra | `src/components/notifications/UserNotificationCenter.tsx`<br>`supabase/functions/db-regression-monitor/index.ts` |
| `type` | `event` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `expedicao_diaria` | compara, escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `fornecedor` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `geojson` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `header` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `ia_previsao` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| `type` | `info` | escreve | `src/components/common/ConfirmProvider.tsx`<br>`src/hooks/notifications/useNotifications.tsx`<br>`src/lib/freightForecast.ts`<br>`src/pages/MapaRotas.tsx`<br>`supabase/functions/accuracy-weekly-digest/index.ts` |
| `type` | `invite` | escreve | `supabase/functions/gerenciar-usuarios/index.ts` |
| `type` | `json_object` | escreve | `supabase/functions/normalize-freight-response/index.ts` |
| `type` | `largest-contentful-paint` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `layout-shift` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `line` | compara, escreve | `src/components/map/MapboxMap.tsx`<br>`src/components/ui/skeletons.tsx` |
| `type` | `login` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `mfa` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `mobile` | escreve | `src/components/melhorenvio/MELojasPanel.tsx` |
| `type` | `near_deadline` | compara | `src/components/dashboard/AlertsPanel.tsx` |
| `type` | `nexus_tactical` | escreve | `src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `none` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `number` | escreve | `src/hooks/logistics/useBusinessRules.tsx`<br>`supabase/functions/freight-quote-for-gifts/contract.ts`<br>`supabase/functions/frete-final-apurar/contract.ts`<br>`supabase/functions/scheduled-reports/contract.ts`<br>`supabase/functions/smart-carrier-selection/contract.ts` |
| `type` | `occurrence` | compara, escreve | `src/components/analytics/OperationalPulse.tsx` |
| `type` | `ocorrencia` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| `type` | `page` | escreve | `src/hooks/common/useGlobalSearch.tsx` |
| `type` | `password` | compara | `src/components/ui/input.tsx` |
| `type` | `pie` | compara | `src/components/dashboard/PerformanceChart.tsx`<br>`src/components/ui/skeletons.tsx` |
| `type` | `portal` | compara | `src/pages/TransportadorasForm.tsx` |
| `type` | `prazo_critico` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `process` | escreve | `src/hooks/logistics/useLogisticsIntelligence.tsx` |
| `type` | `public-key` | escreve | `src/hooks/auth/useWebAuthn.tsx` |
| `type` | `raster` | escreve | `src/lib/mapStyles.ts` |
| `type` | `raster-dem` | escreve | `src/lib/mapStyles.ts` |
| `type` | `recovery` | escreve | `supabase/functions/send-password-reset/index.ts` |
| `type` | `registration` | escreve | `src/hooks/auth/useWebAuthn.tsx` |
| `type` | `resource` | escreve | `src/hooks/logistics/useLogisticsIntelligence.tsx` |
| `type` | `security` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `select` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
| `type` | `send_email` | compara | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `send_notification` | compara, escreve | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `servico` | compara | `src/components/melhorenvio/METransportadorasPanel.tsx` |
| `type` | `sla` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `spring` | escreve | `src/components/achievements/AchievementNotification.tsx`<br>`src/components/common/ConfirmProvider.tsx`<br>`src/components/common/StepProgress.tsx`<br>`src/components/dashboard/AlertsPanel.tsx`<br>`src/components/dashboard/FavoriteMetricsBar.tsx`<br>… +10 |
| `type` | `status_stuck` | compara | `src/components/dashboard/AlertsPanel.tsx` |
| `type` | `string` | escreve | `supabase/functions/ai-logistics-assistant/contract.ts`<br>`supabase/functions/check-rate-limit/contract.ts`<br>`supabase/functions/eventos-admin/contract.ts`<br>`supabase/functions/execute-protocol/contract.ts`<br>`supabase/functions/geocode-address/contract.ts`<br>… +7 |
| `type` | `success` | compara, escreve | `src/components/notifications/UserNotificationCenter.tsx`<br>`src/lib/freightForecast.ts` |
| `type` | `symbol` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `system` | escreve | `src/components/analytics/OperationalPulse.tsx` |
| `type` | `text` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
| `type` | `transportadora` | compara, escreve | `src/components/melhorenvio/METransportadorasPanel.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `truck` | compara, escreve | `src/components/map/mapboxMarkers.ts`<br>`src/pages/RastreamentoRealTime.tsx` |
| `type` | `update` | compara | `src/lib/drenarFila.ts` |
| `type` | `violated` | compara | `src/components/dashboard/AlertsPanel.tsx` |
| `type` | `warn` | compara | `src/pages/MapaRotas.tsx` |
| `type` | `warning` | compara, escreve | `src/components/notifications/UserNotificationCenter.tsx`<br>`src/hooks/common/useConfirmExit.ts`<br>`src/hooks/common/useDirtyDialogGuard.ts`<br>`src/hooks/logistics/useSLANotifications.tsx`<br>`src/lib/freightForecast.ts`<br>… +4 |
| `type` | `whatsapp` | compara, escreve | `src/pages/TransportadorasForm.schema.ts`<br>`src/pages/TransportadorasForm.tsx` |
| `type` | `window` | escreve | `public/push-sw.js` |
| `status` | `CHANNEL_ERROR` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `CLOSED` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `COMPLETED` | compara, escreve | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/lalamove-webhook/index.ts`<br>`supabase/functions/lalamove-webhook/index_test.ts` |
| `status` | `ERROR` | escreve | `src/utils/systemTester.ts` |
| `status` | `JOINING` | compara | `src/components/common/RealtimeBadge.tsx`<br>`src/components/common/RealtimeStatus.tsx` |
| `status` | `PASS` | compara | `src/utils/systemTester.ts` |
| `status` | `SUBSCRIBED` | compara | `src/components/common/RealtimeBadge.tsx`<br>`src/components/common/RealtimeStatus.tsx`<br>`src/hooks/common/useRealtimeHealth.ts`<br>`src/hooks/data/useRealtime.tsx`<br>`src/hooks/system/useNexusHealth.ts`<br>… +1 |
| `status` | `Status` | escreve | `src/hooks/common/useExport.tsx`<br>`src/hooks/security/useAuditLogs.tsx`<br>`src/hooks/security/useEntityHistory.tsx` |
| `status` | `TIMED_OUT` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `above` | compara | `src/pages/Analytics.tsx` |
| `status` | `aceito` | compara, escreve | `src/lib/faturas/fatura.ts`<br>`src/pages/FaturasTransportadora.tsx` |
| `status` | `aguardando_liberacao` | compara, escreve, filtra | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/components/coletas/PickupDialog.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/PainelSLA.tsx` |
| `status` | `aguardando_producao` | compara, escreve, filtra | `src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Envios.tsx`<br>`src/services/api/logisticsService.ts` |
| `status` | `all` | compara, escreve | `src/hooks/common/useFilters.ts` |
| `status` | `applied` | compara | `src/features/db-observability/components/IndexProposalsCard.tsx` |
| `status` | `approved` | compara, escreve | `src/features/db-observability/components/IndexProposalsCard.tsx`<br>`src/pages/AprovacaoResetSenha.tsx`<br>`src/pages/aprovacao-reset/ResetRequestsTable.tsx`<br>`supabase/functions/send-password-reset/index.ts` |
| `status` | `aprovado` | escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `arquivada` | compara | `src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `atencao` | compara | `src/components/rodonaves/RTEGatewaySLOPanel.tsx`<br>`src/components/rodonaves/RTESLOHistoryPanel.tsx`<br>`src/lib/rodonaves/gatewaySLO.ts`<br>`src/lib/rodonaves/sloAlerts.ts` |
| `status` | `below` | compara | `src/pages/Analytics.tsx` |
| `status` | `bloqueado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `cancelada` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/lib/faturas/fatura.ts`<br>`src/pages/FaturasTransportadora.tsx`<br>`supabase/functions/_shared/resumoExpedicao.ts`<br>`tests/contracts/executive-metrics-fixtures.ts`<br>… +1 |
| `status` | `cancelado` | escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `canceled` | compara | `src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| `status` | `chegou_expedicao` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `coletada` | filtra | `supabase/functions/nexus-auto-healing/index.ts` |
| `status` | `completed` | compara, escreve | `src/components/common/Timeline.tsx`<br>`src/pages/RastreamentoPublico.tsx`<br>`supabase/functions/_shared/idempotencyState.ts` |
| `status` | `conciliada` | escreve | `src/pages/FaturasTransportadora.tsx` |
| `status` | `conciliado` | compara, escreve, filtra | `src/hooks/logistics/useConciliacao.tsx`<br>`src/lib/faturas/fatura.ts`<br>`src/pages/ConciliacaoAutomatica.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/FaturasTransportadora.tsx`<br>… +2 |
| `status` | `concluida` | compara, escreve | `src/components/predictions/MitigationHistoryPanel.tsx`<br>`src/hooks/logistics/useConciliacao.tsx`<br>`src/lib/predictions/mitigationROI.ts`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `conferencia_ok` | compara | `src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/Coletas.tsx`<br>`tests/contracts/kpi-benchmark-fixtures.ts` |
| `status` | `configured` | compara | `src/hooks/security/useIntegrationValidation.tsx` |
| `status` | `connected` | compara, escreve | `src/hooks/security/useIntegrationValidation.tsx`<br>`src/pages/Configuracoes.tsx` |
| `status` | `contestada` | escreve | `src/pages/FaturasTransportadora.tsx` |
| `status` | `contestado` | compara, escreve | `src/lib/faturas/fatura.ts`<br>`src/pages/FaturasTransportadora.tsx` |
| `status` | `cotacao_frete` | compara | `src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Despachos.tsx` |
| `status` | `critical` | compara | `src/lib/textoAlertaCusto.ts` |
| `status` | `critical_failure` | compara, escreve | `src/features/db-observability/services-health.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `current` | compara | `src/components/common/Timeline.tsx` |
| `status` | `degraded` | compara | `src/lib/systemHealth.ts` |
| `status` | `delivered` | compara | `src/components/melhorenvio/meeEtiquetasColunas.tsx`<br>`src/components/rewards/RewardPurchaseHistory.tsx` |
| `status` | `despachado` | compara, escreve, filtra | `src/hooks/logistics/deliveryStatus.ts`<br>`src/hooks/logistics/useSLAAlerts.tsx`<br>`src/pages/Despachos.tsx`<br>`src/pages/Envios.tsx`<br>`src/pages/KanbanEntregas.tsx`<br>… +3 |
| `status` | `divergencia` | compara | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/ConciliacaoAutomatica.tsx`<br>… +2 |
| `status` | `divergente` | compara, escreve | `src/lib/faturas/fatura.ts`<br>`src/pages/FaturasTransportadora.tsx` |
| `status` | `down` | compara, escreve | `src/lib/systemHealth.ts`<br>`supabase/functions/health-probe/probe_test.ts` |
| `status` | `elite` | escreve | `src/components/admin/DORAMetrics.tsx` |
| `status` | `em_andamento` | compara, escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `em_conferencia` | escreve | `src/pages/FaturasTransportadora.tsx` |
| `status` | `em_execucao` | escreve | `src/hooks/predictions/useMitigationActions.ts` |
| `status` | `em_transito` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/components/common/ActivityTimeline.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Coletas.tsx`<br>… +6 |
| `status` | `empty` | compara, escreve | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `status` | `entregue` | compara, escreve, filtra | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/common/ActivityTimeline.tsx`<br>`src/components/rodonaves/RTEPrazoRealPanel.tsx`<br>`src/hooks/analytics/useExecutiveMetrics.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>… +18 |
| `status` | `enviado` | escreve | `supabase/functions/rodonaves-api/index.ts`<br>`supabase/functions/whatsapp-notification/index.ts` |
| `status` | `error` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/freight/FreightAudit.tsx`<br>`src/hooks/security/useIntegrationValidation.tsx`<br>`src/pages/Configuracoes.tsx`<br>`supabase/functions/accuracy-meta-monitor/channelHealth.ts`<br>… +2 |
| `status` | `exceeded` | compara | `src/lib/textoAlertaCusto.ts` |
| `status` | `expirado` | compara | `src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx` |
| `status` | `falhou` | compara | `src/components/notifications/AvisosEnviadosPanel.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/pages/DashboardCotacoes.tsx` |
| `status` | `finalizada` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/components/common/ActivityTimeline.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/Relatorios.tsx`<br>… +5 |
| `status` | `finalizado` | compara, escreve | `src/hooks/analytics/useExecutiveMetrics.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/lib/rodonaves/situacaoDaRemessa.ts`<br>`src/pages/DashboardExecutivo.tsx`<br>`src/pages/Envios.tsx`<br>… +3 |
| `status` | `healthy` | compara, escreve | `src/hooks/system/useNexusHealth.ts`<br>`src/utils/systemTester.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `ignorado` | compara, escreve | `src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoItensTable.tsx` |
| `status` | `ignored` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `importing` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `in_progress` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `indeterminado` | compara | `src/components/layout/SystemPulse.tsx` |
| `status` | `info` | escreve | `src/components/analytics/OperationalPulse.tsx` |
| `status` | `instavel` | escreve | `src/lib/rodonaves/capabilities.ts` |
| `status` | `investigating` | escreve | `src/features/incidents/types/index.ts` |
| `status` | `liberado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `measured` | compara | `src/features/db-observability/hooks/useIndexProposals.ts` |
| `status` | `morto` | compara | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `status` | `nao_testado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `neutral` | compara | `src/components/dashboard/KPICard.tsx` |
| `status` | `nf_emitida` | compara | `src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Despachos.tsx` |
| `status` | `no_options` | escreve | `supabase/functions/smart-carrier-selection/index.ts` |
| `status` | `none` | compara, escreve | `src/components/ui/avatar.tsx` |
| `status` | `not_configured` | compara, escreve | `src/hooks/security/useIntegrationValidation.tsx` |
| `status` | `ocorrencia` | compara, escreve, filtra | `src/components/common/ActivityTimeline.tsx`<br>`src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/envios/AvisarClienteWhatsApp.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>… +9 |
| `status` | `offline` | compara | `src/components/layout/SystemPulse.tsx` |
| `status` | `ok` | compara, escreve | `src/components/rodonaves/RTEGatewaySLOPanel.tsx`<br>`src/components/rodonaves/RTESLOHistoryPanel.tsx`<br>`src/hooks/logistics/useCostAlerts.tipos.ts`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/hooks/rodonaves/useSLOSnapshots.ts`<br>… +5 |
| `status` | `online` | compara, escreve | `src/components/layout/SystemPulse.tsx`<br>`src/components/ui/badge.tsx` |
| `status` | `operational` | compara, escreve | `src/lib/systemHealth.ts`<br>`supabase/functions/health-probe/index.ts` |
| `status` | `paga` | compara, escreve | `src/lib/faturas/fatura.ts`<br>`src/pages/FaturasTransportadora.tsx` |
| `status` | `parsing` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `pendente` | compara, escreve, filtra | `src/hooks/logistics/logisticaReversaTipos.ts`<br>`src/hooks/logistics/useConciliacao.tsx`<br>`src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/hooks/logistics/useRodonavesTracking.tsx`<br>`src/lib/conciliacaoImport.ts`<br>… +15 |
| `status` | `pending` | compara, escreve | `src/components/common/Timeline.tsx`<br>`src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts`<br>`src/hooks/logistics/useAccuracyMetaCycle.ts`<br>`src/pages/AprovacaoResetSenha.tsx`<br>… +3 |
| `status` | `planejada` | escreve | `src/lib/predictions/mitigationROI.ts` |
| `status` | `posted` | compara | `src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| `status` | `processing` | escreve | `supabase/functions/_shared/idempotencyState.ts` |
| `status` | `pronto_despacho` | compara, escreve, filtra | `src/components/box/BoxDetailModal.tsx`<br>`src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/hooks/logistics/useBoxManagement.tsx`<br>`src/pages/Despachos.tsx`<br>… +1 |
| `status` | `proposed` | compara, escreve | `src/features/db-observability/components/IndexProposalsCard.tsx`<br>`src/features/db-observability/hooks/useIndexProposals.ts`<br>`src/pages/AdminADR.tsx` |
| `status` | `purchased` | compara | `src/components/rewards/RewardPurchaseHistory.tsx` |
| `status` | `rascunho` | compara, escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `read` | compara | `src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| `status` | `recebida` | filtra | `src/pages/FaturasTransportadora.tsx` |
| `status` | `recebido` | compara, escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `rejected` | compara, escreve | `src/hooks/logistics/useSLAAlerts.tsx`<br>`src/pages/AprovacaoResetSenha.tsx`<br>`src/pages/aprovacao-reset/ResetRequestsTable.tsx`<br>`supabase/functions/log-security-event/index.ts` |
| `status` | `released` | compara | `src/components/melhorenvio/meeEtiquetasColunas.tsx` |
| `status` | `resolved` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `respondido` | compara, escreve | `src/hooks/freight/useResponseConsole.ts`<br>`src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/CotacaoMultiCanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx`<br>… +1 |
| `status` | `saiu_entrega` | compara | `src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/RastreamentoRealTime.tsx` |
| `status` | `selecionado` | compara, escreve | `src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/CotacaoMultiCanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx`<br>`src/pages/dashboard-cotacoes/TrechoComparativo.tsx` |
| `status` | `sem_match` | compara, escreve | `src/pages/ConciliacaoAutomatica.tsx` |
| `status` | `sent` | compara, escreve | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `status` | `slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `solicitada` | compara, escreve, filtra | `src/components/coletas/PickupDetailsDialog.tsx`<br>`supabase/functions/predict-delays/index.ts`<br>`supabase/functions/rodonaves-api/index.ts` |
| `status` | `success` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/freight/DecisionAudit.tsx`<br>`src/components/freight/FreightAudit.tsx`<br>`supabase/functions/carrier-webhook-receiver/index.ts`<br>`supabase/functions/lgpd-erase-user/index.ts`<br>… +2 |
| `status` | `throw` | compara, escreve | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| `status` | `unhealthy` | escreve | `supabase/functions/health-check/index.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `unknown` | escreve | `src/hooks/security/useIntegrationValidation.tsx`<br>`supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| `status` | `unread` | compara | `src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| `status` | `validating` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `verified` | compara | `src/components/security/SecurityOverviewPanel.tsx`<br>`src/components/security/TwoFactorSetup.tsx`<br>`src/hooks/auth/useMFA.ts`<br>`src/hooks/auth/useMfaGate.tsx`<br>`src/lib/recarregarAposSegundoFator.ts` |
| `status` | `very_slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `violado` | compara | `src/hooks/rodonaves/useSLOSnapshots.ts`<br>`src/lib/rodonaves/gatewaySLO.ts`<br>`src/lib/rodonaves/sloAlerts.ts`<br>`src/lib/rodonaves/sloReport.ts` |
| `status` | `warning` | compara, escreve | `src/components/analytics/OperationalPulse.tsx` |
| `role` | `admin` | compara, escreve, filtra | `src/hooks/auth/useAuth.tsx`<br>`src/pages/GerenciamentoUsuarios.tsx`<br>`supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/db-health-weekly-report/index.ts`<br>`supabase/functions/db-regression-monitor/index.ts`<br>… +5 |
| `role` | `assistant` | compara, escreve | `src/components/ai/AIAssistant.tsx`<br>`src/hooks/ai/useHistoricoChat.ts` |
| `role` | `authenticated` | compara, escreve | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/_shared/e106_alcada_corrida_test.ts`<br>`supabase/functions/freight-webhook-dispatch/e106_alcada_test.ts`<br>`supabase/functions/gerenciar-usuarios/index_test.ts`<br>`supabase/functions/log-security-event/index.ts`<br>… +1 |
| `role` | `button` | escreve | `src/lib/cardAcionavel.ts` |
| `role` | `dev` | compara | `src/pages/GerenciamentoUsuarios.tsx` |
| `role` | `service_role` | compara, escreve | `supabase/functions/_shared/alcadaFinanceira.ts`<br>`supabase/functions/_shared/auth.ts`<br>`supabase/functions/accuracy-weekly-digest/index.ts`<br>`supabase/functions/braspress-sync/index.ts`<br>`supabase/functions/db-health-snapshot/index.ts`<br>… +7 |
| `role` | `system` | escreve | `supabase/functions/ai-logistics-assistant/index.ts`<br>`supabase/functions/normalize-freight-response/index.ts`<br>`supabase/functions/predict-delays/index.ts` |
| `role` | `user` | compara, escreve | `src/components/ai/AIAssistant.tsx`<br>`src/hooks/ai/useHistoricoChat.ts`<br>`src/pages/GerenciamentoUsuarios.tsx`<br>`supabase/functions/ai-logistics-assistant/index.ts`<br>`supabase/functions/ai-logistics-assistant/parse.ts`<br>… +2 |
| `tipo` | `PF` | compara | `supabase/functions/_shared/rodonaves-quotation.ts` |
| `tipo` | `PJ` | compara | `supabase/functions/_shared/rodonaves-quotation.ts` |
| `tipo` | `acao` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/lib/rodonaves/acoesDaOcorrencia.ts`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `admin` | compara, escreve | `src/components/common/RotasDoRegistro.tsx`<br>`src/lib/rotasComElemento.ts` |
| `tipo` | `all` | compara | `src/hooks/data/useNotificacoesPage.ts` |
| `tipo` | `antigo` | compara, escreve | `src/components/common/RotasDoRegistro.tsx`<br>`src/lib/rotasComElemento.ts` |
| `tipo` | `array` | compara, escreve | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/_shared/harnessContrato/negativeCases.ts`<br>`supabase/functions/push-send/contract.ts` |
| `tipo` | `atraso` | escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `ausente` | escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `avaria` | compara, escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `boolean` | compara, escreve | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/_shared/harnessContrato/negativeCases.ts` |
| `tipo` | `busca` | escreve | `src/components/search/GlobalSearch.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `cTeNumber` | compara, escreve | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `tipo` | `celular` | compara | `src/features/telemetria/NavegacaoIndicadores.tsx`<br>`src/features/telemetria/useEventosNavegacao.ts` |
| `tipo` | `cif` | compara | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `tipo` | `cliente` | escreve | `supabase/functions/rodonaves-api/index.ts` |
| `tipo` | `coleta` | compara, escreve | `src/hooks/logistics/useUnifiedTracking.tsx`<br>`src/lib/statusTransitions.ts`<br>`src/pages/PainelSLA.tsx`<br>`supabase/functions/predict-delays/index.ts` |
| `tipo` | `computador` | compara | `src/features/telemetria/useEventosNavegacao.ts` |
| `tipo` | `cortesia` | compara | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `tipo` | `devolucao` | compara, escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `documentacao` | escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `endereco_incorreto` | escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `entrega` | compara, escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/dashboard/MissionDetail.tsx`<br>`src/components/predictions/DelayPredictionPanel.tsx`<br>`src/hooks/logistics/useDelayPrediction.tsx`<br>`src/hooks/logistics/useUnifiedTracking.tsx`<br>… +5 |
| `tipo` | `extravio` | compara, escreve | `src/lib/rodonaves/acoesDaOcorrencia.ts`<br>`supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `faturas_entregas` | escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx` |
| `tipo` | `formulario` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `global` | compara, escreve | `src/hooks/logistics/useCostAlerts.tsx`<br>`src/lib/alertaCustoValidacao.ts` |
| `tipo` | `invoiceKey` | escreve | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `tipo` | `menu` | escreve | `src/components/layout/AppSidebar.tsx`<br>`src/components/layout/MobileBottomNav.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `nfNumero` | compara, escreve | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `tipo` | `number` | compara, escreve | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/_shared/harnessContrato/negativeCases.ts` |
| `tipo` | `object` | compara | `supabase/functions/_shared/harnessContrato/negativeCases.ts` |
| `tipo` | `outros` | escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `privada` | compara, escreve | `src/components/common/RotasDoRegistro.tsx`<br>`src/lib/rotasComElemento.ts` |
| `tipo` | `protocolNumber` | escreve | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `tipo` | `publica` | escreve | `src/lib/rotasComElemento.ts` |
| `tipo` | `recusa` | compara, escreve | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `tipo` | `redireciona` | compara, escreve | `src/components/common/RotasDoRegistro.tsx`<br>`src/lib/rotasComElemento.ts` |
| `tipo` | `rota` | compara | `src/components/alertas/FormularioAlertaCusto.tsx`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/lib/alertaCustoValidacao.ts`<br>`src/lib/textoAlertaCusto.ts` |
| `tipo` | `string` | compara, escreve | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts`<br>`supabase/functions/_shared/harnessContrato/negativeCases.ts`<br>`supabase/functions/_shared/promo-tarefas/dataDaRetirada.ts` |
| `tipo` | `tela` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/hooks/common/useNavigationHistory.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `tipo_invalido` | escreve | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `tipo` | `transportadora` | compara, escreve | `src/components/alertas/FormularioAlertaCusto.tsx`<br>`src/hooks/logistics/useCostAlerts.tipos.ts`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/lib/alertaCustoValidacao.ts`<br>`src/lib/textoAlertaCusto.ts` |
| `tipo` | `voltar` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/hooks/common/useNavigationHistory.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `situacao` | `aguardando` | compara | `src/hooks/system/useBarramentoEventos.ts` |
| `situacao` | `aguardando_aprovacao` | compara, filtra | `src/hooks/useCorridasAprovacao.ts`<br>`src/hooks/usePedirCorrida.ts` |
| `situacao` | `alerta` | compara | `src/components/integrations/ContractHealthPanel.tsx` |
| `situacao` | `atrasado` | compara | `supabase/functions/_shared/prazoDoCliente.ts` |
| `situacao` | `ausente` | compara | `src/components/cadastros-cotacao/SecaoCadastro.tsx`<br>`src/components/freight/AvisoOrigens.tsx`<br>`src/components/freight/SeletorCaixa.tsx` |
| `situacao` | `carregando` | compara | `src/components/cadastros-cotacao/SecaoCadastro.tsx`<br>`src/components/freight/AvisoOrigens.tsx`<br>`src/components/freight/SeletorCaixa.tsx` |
| `situacao` | `confere` | compara, escreve | `supabase/functions/_shared/comprovanteValidacao.ts` |
| `situacao` | `divergente` | compara, escreve | `supabase/functions/_shared/comprovanteValidacao.ts`<br>`supabase/functions/rodonaves-api/index.ts` |
| `situacao` | `erro` | compara | `src/components/cadastros-cotacao/SecaoCadastro.tsx`<br>`src/components/freight/AvisoOrigens.tsx`<br>`src/components/freight/SeletorCaixa.tsx` |
| `situacao` | `falha` | compara, escreve | `src/features/db-observability/components/CronJobsCard.tsx`<br>`src/features/db-observability/cron-status.ts` |
| `situacao` | `falhando` | compara | `src/components/eventos/SaudeDasRotasPanel.tsx` |
| `situacao` | `integrada` | compara | `src/lib/saudeTransportadoras.ts`<br>`src/pages/IntegracoesTransportadoras.tsx` |
| `situacao` | `normal` | compara | `supabase/functions/rodonaves-api/index.ts` |
| `situacao` | `ok` | escreve | `src/features/db-observability/cron-status.ts`<br>`src/hooks/integrations/useContractHealth.ts`<br>`src/hooks/system/useBarramentoEventos.ts` |
| `situacao` | `parado` | escreve | `src/features/db-observability/cron-status.ts` |
| `situacao` | `pendente` | compara | `src/components/shipping/DespachoLimitePanel.tsx` |
| `situacao` | `pronto` | compara | `src/components/cadastros-cotacao/SecaoCadastro.tsx` |
| `situacao` | `publicada` | escreve | `src/hooks/usePedirCorrida.ts` |
| `situacao` | `sem_extracao` | compara, escreve | `supabase/functions/_shared/comprovanteValidacao.ts` |
| `situacao` | `sem_historico` | escreve | `src/features/db-observability/cron-status.ts` |
| `situacao` | `sem_integracao` | escreve | `src/lib/saudeTransportadoras.ts` |
| `situacao` | `sem_prazo` | compara | `src/components/shipping/DespachoLimitePanel.tsx` |
| `situacao` | `tentar` | compara | `supabase/functions/_shared/comprovantesPendentes.ts` |
| `situacao` | `todos` | compara | `src/components/notifications/AvisosEnviadosPanel.tsx` |
| `situacao` | `vencido` | compara | `src/components/shipping/DespachoLimitePanel.tsx` |
| `step` | `despachar` | compara | `src/pages/CotacaoFrete.tsx` |
| `step` | `scan` | compara | `src/components/coletas/PickupConference.tsx` |
| `state` | `OPEN` | compara | `src/services/resilience/CircuitBreaker.ts` |
| `state` | `degraded` | compara | `src/components/dashboard/SystemHealthWidget.tsx` |
| `state` | `down` | compara | `src/components/dashboard/SystemHealthWidget.tsx` |
| `state` | `granted` | compara | `src/hooks/ui/useQRScanner.tsx` |
| `state` | `installed` | compara | `src/components/pwa/UpdatePrompt.tsx` |
| `state` | `operational` | compara | `src/components/dashboard/SystemHealthWidget.tsx`<br>`src/lib/systemHealth.ts` |
| `state` | `stale` | compara | `src/components/dashboard/SystemHealthWidget.tsx`<br>`src/lib/systemHealth.ts` |
| `state` | `suspended` | compara | `src/utils/celebrationSounds.ts` |
| `phase` | `coletado` | compara, escreve | `src/lib/rodonaves/freightHealth.ts`<br>`supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `desconhecido` | compara | `src/components/rodonaves/RTEFreightAnomalies.tsx`<br>`src/lib/rodonaves/freightHealth.ts`<br>`supabase/functions/_shared/carrierDicionarioCodigos.ts`<br>`supabase/functions/_shared/rodonaves-webhook-status.ts` |
| … +41 linhas — lista completa em `context.json` | | | |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| coleta_tipo | `lalamove`, `transportadora` | banco |
| coleta_status | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada`, `cancelada` | banco |
| entrega_status | `aguardando_producao`, `pronto_despacho`, `cotacao_frete`, `nf_emitida`, `despachado`, `em_transito`, `saiu_entrega`, `entregue`, `ocorrencia`, `finalizado` | banco |
| frete_tipo | `cif`, `fob`, `cortesia` | banco |
| app_role | `admin`, `user`, `visitante` | banco |
| frete_interno_status | `pendente`, `em_transito`, `entregue`, `atrasado`, `cancelado` | banco |
| notification_type | `info`, `success`, `warning`, `error`, `achievement` | banco |
| cotacao_status | `simulada`, `gerada`, `convertida_coleta`, `expirada`, `cancelada` | banco |
| cotacao_origem | `manual`, `automatica`, `multicanal`, `cron` | banco |
| fatura_status | `recebida`, `em_conferencia`, `conciliada`, `contestada`, `paga`, `cancelada` | banco |
| notificacao_canal | `whatsapp`, `email`, `sms`, `push`, `interna` | banco |
| notificacao_status | `pendente`, `enviado`, `entregue`, `lido`, `falhou`, `bloqueado` | banco |
| ColetaStatus | aguardando_liberacao \| solicitada \| em_transito \| chegou_expedicao \| conferencia_ok \| divergencia \| finalizada \| cancelada | `src/components/coletas/types.ts` |
| ColetaTipo | lalamove \| transportadora | `src/components/coletas/types.ts` |
| ConfirmType | danger \| warning \| info \| success \| critical | `src/components/common/ConfirmDialog.tsx` |
| EmptyStateVariant | search \| data \| delivery \| notifications \| users \| error \| inbox \| calendar \| default \| location | `src/components/common/EmptyState.tsx` |
| TipoFalha | rede \| timeout \| servidor \| desconhecido | `src/components/common/ErrorState.tsx` |
| StatusType | pending \| in_progress \| completed \| cancelled \| error \| warning \| aguardando_producao \| pronto_despacho \| despachado \| em_transito \| saiu_entrega \| entregue \| finalizado \| finalizada \| ocorrencia \| divergencia \| atrasado \| solicitada \| chegou_expedicao \| conferencia_ok \| pendente \| ativo \| inativo \| aguardando_liberacao \| cotacao_frete \| nf_emitida \| cancelado | `src/components/common/statusHelpers.ts` |
| WidgetSize | small \| medium \| large \| full | `src/components/dashboard/DraggableDashboard.tsx` |
| SituacaoCron | falha \| atrasado \| sem_historico \| parado \| ok | `src/features/db-observability/cron-status.ts` |
| EstadoServico | healthy \| unhealthy \| desconhecido | `src/features/db-observability/services-health.ts` |
| FiltroReparo | todos \| falhas | `src/features/db-observability/hooks/useSystemIntegrityLogs.ts` |
| RegressionSeverity | critical \| warning \| ok | `src/features/db-observability/types/index.ts` |
| CircuitState | CLOSED \| OPEN \| HALF_OPEN | `src/features/incidents/types/index.ts` |
| Density | compact \| standard \| comfortable | `src/features/preferences/densityTokens.ts` |
| UIDensity | compact \| standard \| comfortable | `src/features/preferences/types/index.ts` |
| ThemeMode | light \| dark \| system | `src/features/preferences/types/index.ts` |
| TipoDispositivo | celular \| computador | `src/features/telemetria/calcularIndicadores.ts` |
| IdIndicador | voltar_por_tela \| abandono_por_etapa \| tempo_primeira_acao \| repeticao_de_clique \| erro_por_campo \| conclusao_por_fluxo | `src/features/telemetria/indicadores.ts` |
| TIPOS_CORRIDA | "coleta", "entrega", "devolucao", "transferencia" | `src/hooks/usePedirCorrida.ts` |
| VEICULOS_CORRIDA | "moto", "carro", "utilitario", "van", "caminhao" | `src/hooks/usePedirCorrida.ts` |
| INDICADORES_META | { id: "otif", rotulo: "OTIF mínimo (%)", padrao: 95, maximo: 100 }, { id: "incidentes", rotulo: "Incidentes máximos (%)", padrao: 1, maximo: 100, }, { id: "divergencia", rotulo: "Divergência máxima nas coletas (%)", padrao: 5, maximo: 100, }, { id: "tempo_coleta", rotulo: "Tempo máximo de coleta (ho … | `src/hooks/analytics/useMetasEmpresa.ts` |
| NavigationDirection | forward \| back \| none | `src/hooks/common/navigationContext.ts` |
| ImportStatus | idle \| parsing \| validating \| importing \| complete \| error | `src/hooks/common/useImportData.ts` |
| NavigationDirection | forward \| back \| none | `src/hooks/common/useNavigationHistory.tsx` |
| SortDirection | asc \| desc | `src/hooks/common/useSorting.ts` |
| TABELAS_LIXEIRA | "clientes", "coletas", "entregas", "fornecedores", "fretes_internos", "transportadoras", | `src/hooks/data/useDeletedRecords.ts` |
| TIPOS_NOTIFICACAO | "info", "success", "warning", "error", "achievement", | `src/hooks/data/useNotificacoesPage.ts` |
| BadgeTier | bronze \| silver \| gold \| platinum \| diamond | `src/hooks/gamification/useGamification.ts` |
| BadgeRarity | common \| rare \| epic \| legendary | `src/hooks/gamification/useGamification.ts` |
| STATUS_PENDENTES_ENTREGA | "purchased", "pending" | `src/hooks/gamification/useRewardDeliveries.ts` |
| REWARD_DELIVERIES_KEY | "reward-deliveries" | `src/hooks/gamification/useRewardDeliveries.ts` |
| FiltroAcao | todas \| falhas | `src/hooks/integrations/useAutomationAuditLogs.ts` |
| OperadorBancoExterno | eq \| neq \| gt \| gte \| lt \| lte \| like \| ilike \| in \| is | `src/hooks/integrations/useExternalDbBridge.tsx` |
| PrioridadeReversa | alta \| media \| baixa | `src/hooks/logistics/logisticaReversaForm.ts` |
| NotificationPermissionState | default \| granted \| denied | `src/hooks/logistics/slaTipos.ts` |
| EntityType | coleta \| entrega \| ocorrencia \| frete | `src/hooks/logistics/useBusinessRules.tsx` |
| TriggerEvent | on_create \| on_update \| on_status_change \| low_performance \| high_cost | `src/hooks/logistics/useBusinessRules.tsx` |
| ConditionOperator | equals \| not_equals \| contains \| greater_than \| less_than \| is_empty \| is_not_empty \| below_threshold | `src/hooks/logistics/useBusinessRules.tsx` |
| ActionType | send_notification \| change_status \| send_email \| add_tag \| assign_user \| create_alert \| block_carrier | `src/hooks/logistics/useBusinessRules.tsx` |
| TabelaDeCadastro | origens_despacho \| caixas_padrao | `src/hooks/logistics/useCadastrosCotacao.ts` |
| SituacaoCadastro | carregando \| pronto \| ausente \| erro | `src/hooks/logistics/useCadastrosCotacao.ts` |
| RankTier | bronze \| silver \| gold \| platinum \| diamond | `src/hooks/logistics/useCarrierRankings.ts` |
| TabelaDeItens | coleta_itens \| entrega_itens | `src/hooks/logistics/useItensDoRegistro.ts` |
| FlowStep | dados \| resultados \| comparar \| despachar | `src/hooks/logistics/useQuotationFlow.tsx` |
| ResultadoExecucao | sucesso \| parcial \| falha | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| FiltroResultado | todos \| falhas | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| FiltroAlerta | abertos \| todos | `src/hooks/logistics/useTrackingAlerts.ts` |
| TrackingFilter | all \| atrasados \| em_transito \| entregue \| pendentes | `src/hooks/logistics/useUnifiedTracking.tsx` |
| MitigationStatus | planejada \| em_execucao \| concluida \| cancelada | `src/hooks/predictions/useMitigationActions.ts` |
| CHAVE_REGRAS_ACESSO | "geo-access-rules" | `src/hooks/security/useGeoBlocking.ts` |
| GeoRuleType | allow \| block | `src/hooks/security/useGeoBlockingRules.ts` |
| GEO_BLOCKING_RULES_KEY | "geo-blocking-rules" | `src/hooks/security/useGeoBlockingRules.ts` |
| IP_ACCESS_RULES_KEY | "ip-access-rules" | `src/hooks/security/useIPAccessRules.ts` |
| FiltroComprovante | todos \| falhas | `src/hooks/security/useReceiptAudit.ts` |
| STATUS_TRAVADOS | "pendente", "enviando", "erro", "morto", | `src/hooks/system/useBarramentoEventos.ts` |
| OnboardingView | welcome \| steps \| complete | `src/hooks/ui/useOnboarding.tsx` |
| ESTADOS_ALERTA_CUSTO | "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO", | `src/lib/alertaCustoValidacao.ts` |
| STATUS_OCUPA_ENTREGA | "conciliado", "divergencia" | `src/lib/conciliacaoSemDuplicar.ts` |
| EstadoDeTela | carregando \| erro \| vazio \| cheio | `src/lib/estadosDeTela.ts` |
| TipoFrete | cif \| fob \| cortesia | `src/lib/freteSobreNf.ts` |
| SeveridadeFreteSobreNf | ok \| atencao \| critico | `src/lib/freteSobreNf.ts` |
| NivelAal | aal1 \| aal2 | `src/lib/gateMfa.ts` |
| AcaoFalha | conectar \| repetir \| aguardar \| suporte | `src/lib/mensagensErro.ts` |
| StatusOcr | pending \| processed \| failed \| not_implemented | `src/lib/ocrComprovante.ts` |
| SituacaoPrazo | sem_prazo \| pendente \| confirmado \| vencido | `src/lib/prazoDespacho.ts` |
| MOTIVOS_AJUSTE_DESPACHO | { codigo: "capacidade_operacional", label: "Capacidade operacional" }, { codigo: "falta_estoque", label: "Falta de estoque" }, { codigo: "atraso_fornecedor", label: "Atraso do fornecedor" }, { codigo: "ajuste_transportadora", label: "Ajuste da transportadora" }, { codigo: "solicitacao_cliente", labe … | `src/lib/prazoDespacho.ts` |
| TipoDeRota | publica \| privada \| admin \| redireciona \| antigo | `src/lib/rotasComElemento.ts` |
| SecaoDoMenu | Visão Geral \| Financeiro \| Operações \| Rede Logística \| Cadastros \| Gamificação \| Administração | `src/lib/routes.ts` |
| SituacaoIntegracao | integrada \| nao_homologada \| api_indisponivel \| cadastro_ausente \| sem_integracao | `src/lib/saudeTransportadoras.ts` |
| EstadoDoTeste | conectado \| credencial_recusada \| respondeu_com_erro \| tempo_esgotado \| instavel \| indisponivel | `src/lib/saudeTransportadoras.ts` |
| OPERACOES_TRANSPORTADORA | "quote", "book", "pickup", "track", "proof", "cancel", "coverage", "invoices", | `src/lib/saudeTransportadoras.ts` |
| TipoTransicao | entrega \| coleta | `src/lib/statusTransitions.ts` |
| ServiceState | operational \| degraded \| down \| stale \| unknown | `src/lib/systemHealth.ts` |
| TAGS_ENTREGA | "frágil", "urgente", "agendado", "refrigerado", "volume grande", "reentrega", | `src/lib/tagsEntrega.ts` |
| TelemetrySeverity | info \| warning \| error \| critical | `src/lib/telemetria.ts` |
| OrigemVoltar | cabecalho \| pagina \| barra \| gesto \| atalho | `src/lib/telemetriaNavegacao.ts` |
| WebVitalMetric | LCP \| INP \| CLS | `src/lib/webVitalsMonitor.ts` |
| Classificacao | bom \| atencao \| ruim \| sem-dados | `src/lib/webVitalsResumo.ts` |
| ModalBraspress | R \| A | `src/lib/braspress/cotacaoBraspress.ts` |
| StatusFatura | recebida \| em_conferencia \| conciliada \| contestada \| paga \| cancelada | `src/lib/faturas/fatura.ts` |
| StatusItem | pendente \| conciliado \| divergente \| contestado \| aceito | `src/lib/faturas/fatura.ts` |
| NivelVencimento | encerrada \| sem_vencimento \| vencida \| vence_hoje \| proxima \| futura | `src/lib/faturas/fatura.ts` |
| COLUNAS_PLANILHA_ITENS | "CT-e", "Chave CT-e", "Chave NF-e", "Valor cobrado", "Valor cotado", "Peso cobrado (kg)", | `src/lib/faturas/planilhaImport.ts` |
| ProvedorDeMapa | google \| mapbox \| openstreetmap | `src/lib/maps/contrato.ts` |
| MitigationPriority | alta \| media \| baixa | `src/lib/predictions/mitigationPriority.ts` |
| RootCauseCategory | clima \| transportadora \| distancia \| feriado \| demanda \| endereco \| documentacao \| outros | `src/lib/predictions/rootCauseAnalyzer.ts` |
| AcaoOcorrencia | confirmar-endereco \| reagendar \| devolucao \| indenizacao \| contato-cliente \| acompanhar \| nenhuma | `src/lib/rodonaves/acoesDaOcorrencia.ts` |
| RTEGateway | quotation \| tracking \| pickup \| customer \| selfattendance \| dne \| payments \| unittocity | `src/lib/rodonaves/capabilities.ts` |
| RTECapabilityStatus | liberado \| bloqueado \| offline \| instavel \| nao_testado | `src/lib/rodonaves/capabilities.ts` |
| RTEEscopoTipo | leitura \| escrita | `src/lib/rodonaves/capabilities.ts` |
| IndicadorCobertura | protocolo \| chaveNfe \| comprovante \| frete | `src/lib/rodonaves/coberturaDados.ts` |
| MotivoComprovanteHq | rotina \| disputa \| auditoria | `src/lib/rodonaves/comprovanteHq.ts` |
| FreightAnomaly | atrasado \| parado \| excecao | `src/lib/rodonaves/freightHealth.ts` |
| FreightSituation | entregue \| em_andamento \| parado \| atrasado \| ocorrencia \| extravio | `src/lib/rodonaves/freightHealth.ts` |
| SLOStatus | ok \| atencao \| violado | `src/lib/rodonaves/gatewaySLO.ts` |
| TipoIdentificadorRastreio | invoiceKey \| protocolNumber \| cTeNumber \| nfNumero | `src/lib/rodonaves/identificadorRastreio.ts` |
| AlertSeverity | info \| warning \| critical | `src/lib/rodonaves/sloAlerts.ts` |
| NonApiChannel | whatsapp \| email \| portal | `src/pages/TransportadorasForm.schema.ts` |
| Destinatario | cliente \| transportadora \| interno | `supabase/functions/_shared/avisoAoCliente.ts` |
| CarrierSlug | rodonaves \| lalamove \| melhor-envio \| braspress \| total-express \| frota | `supabase/functions/_shared/carrierAdapter.ts` |
| CARRIER_OPERATIONS | "quote", "book", "pickup", "track", "proof", "cancel", "coverage", "invoices", | `supabase/functions/_shared/carrierAdapter.ts` |
| SistemaCodigo | event \| step \| proceda \| proprio | `supabase/functions/_shared/carrierDicionarioCodigos.ts` |
| MotivoBloqueio | operacao_desligada \| somente_admin | `supabase/functions/_shared/carrierFlags.ts` |
| EstrategiaConsulta | porNf \| porPedido | `supabase/functions/_shared/carrierRastreioSync.ts` |
| MotivoParada | fase_final \| janela_vencida \| sem_identificador \| sem_documento | `supabase/functions/_shared/carrierRastreioSync.ts` |
| SituacaoDoPrazo | no_prazo \| atrasado \| parado \| final | `supabase/functions/_shared/carrierRastreioSync.ts` |
| EntregaStatusGravavel | aguardando_producao \| pronto_despacho \| cotacao_frete \| nf_emitida \| despachado \| em_transito \| saiu_entrega \| entregue \| ocorrencia \| finalizado | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| FASES_CANONICAS | "cotado", "coleta_agendada", "coletado", "transferencia", "distribuicao", "no_destino", "em_rota", "entregue", "ocorrencia", "devolvido", "extraviado", "cancelado", | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| CircuitState | CLOSED = "CLOSED", // Normal operation OPEN = "OPEN", // Service is failing, stop requests HALF_OPEN = "HALF_OPEN" // Service might be back, try one request | `supabase/functions/_shared/circuitBreaker.ts` |
| ModoDeAprovacao | automatica \| confirmar | `supabase/functions/_shared/coletaAutomatica.ts` |
| TIPOS_DE_BAIXA_RECEBIDA | "204", "0" | `supabase/functions/_shared/coletasNaoRealizadas.ts` |
| SituacaoValidacao | confere \| divergente \| sem_extracao | `supabase/functions/_shared/comprovanteValidacao.ts` |
| SituacaoDoComprovante | tentar \| pendente | `supabase/functions/_shared/comprovantesPendentes.ts` |
| CAMPOS_DO_FECHAMENTO | { chave: "RecipientTaxIdRegistration", rotulo: "CNPJ do destinatário" }, { chave: "ContactName", rotulo: "nome do contato" }, { chave: "ContactPhone", rotulo: "telefone do contato" }, | `supabase/functions/_shared/cotacaoFechamento.ts` |
| AcaoEventos | reenfileirar \| reenviar_janela \| reprocessar_entrada \| reprocessar_inbox \| testar_rota | `supabase/functions/_shared/eventosAdmin.ts` |
| LeituraEventos | fila \| entregas \| entradas \| falhas \| destinos \| rotas | `supabase/functions/_shared/eventosAdmin.ts` |
| EstadoDaChave | nova \| concluida \| emAndamento | `supabase/functions/_shared/idempotencyState.ts` |
| InvokeFunctionFailureReason | config \| timeout \| network \| http | `supabase/functions/_shared/invokeFunction.ts` |
| LalamoveAmbiente | producao \| sandbox | `supabase/functions/_shared/lalamoveAmbiente.ts` |
| MarcoDoCliente | coletado \| chegou_cidade \| saiu_entrega \| entregue | `supabase/functions/_shared/marcosDoCliente.ts` |
| ResultadoNotificacao | enviado \| sem_secret \| falhou | `supabase/functions/_shared/notificarClientesDeStatus.ts` |
| AcaoDaOcorrencia | reagendar_entrega \| confirmar_endereco \| abrir_devolucao \| abrir_indenizacao \| cobrar_transportadora \| tratar_manual | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| SituacaoDoSac | aberta_no_prazo \| aberta_vencida \| respondida_no_prazo \| respondida_fora_do_prazo | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| TIPOS_DE_OCORRENCIA | "atraso", "avaria", "extravio", "endereco_incorreto", "ausente", "recusa", "devolucao", "documentacao", "outros", | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| SituacaoPrazoCliente | normal \| em_risco \| atrasado | `supabase/functions/_shared/prazoDoCliente.ts` |
| RiskSeverity | low \| medium \| high \| critical | `supabase/functions/_shared/riskZoneFromWeather.ts` |
| FonteEndereco | rte_selfattendance \| viacep \| brasilapi | `supabase/functions/_shared/rodonaves-address.ts` |
| CodigoErroTraduzido | RTE_BAD_REQUEST \| RTE_UPSTREAM_ERROR | `supabase/functions/_shared/rodonaves-errors.ts` |
| RTEPhase | coletado \| transferencia \| distribuicao \| no_destino \| em_rota \| entregue \| desconhecido | `supabase/functions/_shared/rodonaves-events.ts` |
| RTEExceptionCategory | tentativa \| recusa \| estabelecimento_fechado \| endereco_nao_localizado \| pessoa_nao_localizada \| aguardando_retirada \| avaria \| extravio \| reagendado \| devolucao \| parcial | `supabase/functions/_shared/rodonaves-events.ts` |
| RTESeverity | info \| atencao \| critico | `supabase/functions/_shared/rodonaves-events.ts` |
| RTECodeSystem | event \| step | `supabase/functions/_shared/rodonaves-events.ts` |
| TipoDestinatario | PF \| PJ | `supabase/functions/_shared/rodonaves-quotation.ts` |
| CAMPOS_OBRIGATORIOS | "OriginZipCode", "OriginCityId", "DestinationZipCode", "DestinationCityId", "TotalWeight", "EletronicInvoiceValue", "CustomerTaxIdRegistration", | `supabase/functions/_shared/rodonaves-quotation.ts` |
| StatusSincronizado | em_transito \| saiu_entrega \| entregue \| ocorrencia | `supabase/functions/_shared/rodonaves-tracking.ts` |
| TipoIdentificadorRastreio | invoiceKey \| protocolNumber \| cTeNumber \| nfNumero | `supabase/functions/_shared/rodonaves-tracking.ts` |
| StatusDoWebhook | entregue \| saiu_entrega \| em_transito \| ocorrencia | `supabase/functions/_shared/rodonaves-webhook-status.ts` |
| TipoOcorrencia | atraso \| avaria \| extravio \| endereco_incorreto \| ausente \| recusa \| documentacao \| outros | `supabase/functions/_shared/rodonaves-webhook-status.ts` |
| NomeContrato | carrier \| rodonaves \| lalamove \| nexus \| melhorenvio | `supabase/functions/_shared/contracts/registry.ts` |
| VersaoContrato | v1 \| v2 | `supabase/functions/_shared/contracts/registry.ts` |
| TipoDoCampo | string \| number \| boolean \| array \| object | `supabase/functions/_shared/harnessContrato/negativeCases.ts` |
| MotivoAssinatura | sem_segredo \| sem_assinatura \| carimbo_invalido \| fora_da_janela \| assinatura_invalida | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| Dialeto | kit \| corpo | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| ModoAssinatura | estrito \| transicao | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| TIPOS_COM_CICLO | 'os.fechada', 'triagem.ok', 'gravacao.concluida' | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| KEYWORDS_SUPORTADAS | '$schema', '$id', 'title', 'description', 'type', 'required', 'properties', 'additionalProperties', 'items', 'minItems', 'enum', 'minLength', 'maxLength', 'pattern', 'minimum', 'format', | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| FORMATOS_SUPORTADOS | 'uuid', 'date-time', 'date' | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| ModoEnvelope | v1 \| v2 \| transicao | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| ModoContrato | off \| avisar \| exigir | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| ModoRemetente | transicao \| exigir | `supabase/functions/_shared/promo-tarefas/remetente.ts` |
| MOTIVOS_DE_CAMPO | 'obrigatorio', // ausente ou null 'tipo_invalido', // veio número onde se espera texto, lista onde se espera objeto... 'vazio', // texto vazio, lista vazia 'formato_invalido', // não é uuid, data, `dominio.fato`... 'valor_invalido', // fora da lista de valores aceitos 'nao_previsto', // campo que o … | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| ENTREGA_STATUS | "aguardando_producao", "pronto_despacho", "cotacao_frete", "nf_emitida", "despachado", "em_transito", "saiu_entrega", "entregue", "ocorrencia", "finalizado", "cancelada", | `supabase/functions/_shared/schemas/common.ts` |
| COLETA_STATUS | "aguardando_liberacao", "solicitada", "em_transito", "chegou_expedicao", "conferencia_ok", "divergencia", "finalizada", "cancelada", | `supabase/functions/_shared/schemas/common.ts` |
| ChannelName | email \| whatsapp | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| ChannelStatus | ok \| error \| throw \| unknown | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| ActionKind | skip_group \| skip_below_threshold \| skip_signature \| update \| insert | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| HISTORY_ROLES | "user", "assistant", "system" | `supabase/functions/ai-logistics-assistant/parse.ts` |
| ACOES | "send_text", "send_cotacao", "list_instances", "check_status", | `supabase/functions/evolution-whatsapp/contract.ts` |
| ACOES_PERMITIDAS | "select", "insert", "update", "delete", "rpc", | `supabase/functions/external-db-bridge/contract.ts` |
| CodigoDeErro | invalid_request \| unauthorized \| rate_limited \| carrier_error \| carrier_timeout | `supabase/functions/freight-quote-for-gifts/contrato.ts` |
| ProbeStatus | operational \| degraded \| down | `supabase/functions/health-probe/probe.ts` |
| LalamoveRoute | quotation \| create_order \| get_order \| cancel_order | `supabase/functions/lalamove-api/parse.ts` |
| ALLOWED_METHODS | "GET", "POST", "PUT" | `supabase/functions/lalamove-api/parse.ts` |
| ALLOWED_PATHS | "/quotations", "/orders", "/orders/{id}", "/orders/{id}/cancel", | `supabase/functions/lalamove-api/parse.ts` |
| SEVERIDADES | "info", "warning", "critical" | `supabase/functions/log-security-event/contract.ts` |
| MelhorEnvioAmbiente | producao \| sandbox | `supabase/functions/melhor-envio-api/ambiente.ts` |
| Frequencia | daily \| weekly \| monthly | `supabase/functions/scheduled-reports/agenda.ts` |
| ALLOWED_ACTIONS | "create", "update", "delete", "list", "generate", // Ficha 06-03: acao do agendador (so com x-internal-secret), nao da tela. "run_due", | `supabase/functions/scheduled-reports/fields.ts` |
| FREQUENCIES | "daily", "weekly", "monthly" | `supabase/functions/scheduled-reports/fields.ts` |
| REPORT_TYPES | "entregas", "coletas", "custos", "sla", "expedicao_diaria", | `supabase/functions/scheduled-reports/fields.ts` |
| ACOES | "encrypt", "decrypt" | `supabase/functions/secure-store/contract.ts` |
| ALLOWED_ACTIONS | "notify_status_change", "list_webhooks", // Etapa 176: reenvio de uma entrega anterior (historico em webhook_deliveries). "redeliver", | `supabase/functions/webhook-status/parse.ts` |
| ALLOWED_ENTITIES | "entrega", "coleta" | `supabase/functions/webhook-status/parse.ts` |
| ACOES | "send_status_update", "send_status_marco", "send_delivery_notification", "send_delivery_receipt", "send_pickup_instructions", "send_reschedule_notice", "send_carrier_pickup_alert", "send_collection_alert", "send_delay_alert", "send_normalization_alert", "send_custom", "send_internal_alert", | `supabase/functions/whatsapp-notification/contract.ts` |

## F. Validações de entrada

### F.1 Schemas Zod

- **ipSchema** (`src/components/security/IPAccessControl.tsx`, z.object):
  ```ts
  { ip_pattern: z .string() .min(1, "IP é obrigatório") .regex( /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$|^\*$/, "IP inválido (ex: 192.168.1.1 ou 192.168.1.0/24)", ), description: z.string().max(200, "Descrição muito longa").optional(), rule_type: z.enum(["whitelist", "blacklist"]), }
  ```
- **conviteSchema** (`src/components/usuarios/ConvidarUsuarioDialog.tsx`, z.object):
  ```ts
  { nome: z.string().trim().min(1, "Informe o nome").max(120, "Nome muito longo"), email: z.string().trim().email("Informe um e-mail válido"), papel: z.enum(["admin", "user"]), }
  ```
- **cnpjSchema** (`src/lib/validations.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “CNPJ inválido - dígitos verificadores incorretos”
- **clienteSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { razao_social: z .string() .min(3, "Razão social deve ter no mínimo 3 caracteres"), nome_fantasia: z.string().optional(), cnpj: cnpjSchema.optional().or(z.literal("")), endereco_completo: z .string() .min(10, "Endereço deve ter no mínimo 10 caracteres"), cidade: z.string().optional(), estado: z .string() .length(2, "UF deve ter 2 caracteres") .optional() .or(z.literal("")), cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")), contato_nome: z.string().optional(), contato_email: z .string() .email("Email inválido") .optional() .or(z.literal("")), contato_telefone: z .string() .regex(phoneRegex, "Telefone inválido") .optional() .or(z.literal("")), horario_entrega: z.string().optional(), restricoes_entrega: z.string().optional(), }
  ```
- **fornecedorSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { razao_social: z .string() .min(3, "Razão social deve ter no mínimo 3 caracteres"), nome_fantasia: z.string().optional(), cnpj: cnpjSchema.optional().or(z.literal("")), endereco_completo: z .string() .min(10, "Endereço deve ter no mínimo 10 caracteres"), cidade: z.string().optional(), estado: z .string() .length(2, "UF deve ter 2 caracteres") .optional() .or(z.literal("")), cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")), contato_nome: z.string().optional(), contato_email: z .string() .email("Email inválido") .optional() .or(z.literal("")), contato_telefone: z .string() .regex(phoneRegex, "Telefone inválido") .optional() .or(z.literal("")), }
  ```
- **transportadoraSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { nome: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"), cnpj: cnpjSchema.optional().or(z.literal("")), endereco: z.string().optional(), cidade: z.string().optional(), uf: z .string() .length(2, "UF deve ter 2 caracteres") .optional() .or(z.literal("")), cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")), telefone: z .string() .regex(phoneRegex, "Telefone inválido") .optional() .or(z.literal("")), email: z.string().email("Email inválido").optional().or(z.literal("")), website: z.string().url("URL inválida").optional().or(z.literal("")), prazo_medio_dias: z.number().min(0).optional(), avaliacao: z.number().min(0).max(5).optional(), ativa: z.boolean().default(true), }
  ```
- **transportadoraCadastroSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { razao_social: z .string() .min(3, "Razão social deve ter no mínimo 3 caracteres"), nome_fantasia: z .string() .min(2, "Nome fantasia deve ter no mínimo 2 caracteres"), cnpj: cnpjSchema.optional().or(z.literal("")), contato_comercial: z.string().optional(), email_comercial: z .string() .email("Email inválido") .optional() .or(z.literal("")), whatsapp_operacional: z .string() .regex(phoneRegex, "Telefone inválido") .optional() .or(z.literal("")), url_rastreamento: z.string().url("URL inválida").optional().or(z.literal("")), observacoes: z.string().optional(), }
  ```
- **coletaSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { // A mensagem tambem vale para o campo ausente: em Zod 4 o `.uuid(msg)` so // cobre string invalida, e undefined saia com o texto tecnico do Zod. fornecedor_id: z .string({ error: "Selecione um fornecedor" }) .uuid("Selecione um fornecedor"), endereco_coleta: z .string() .min(10, "Endereço deve ter no mínimo 10 caracteres"), observacoes: z.string().optional(), tipo_coleta: z.enum(["lalamove", "transportadora"]), transportadora_id: z.string().uuid().optional(), }
  ```
- **entregaSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { cliente_id: z.string().uuid("Selecione um cliente").optional(), endereco_entrega: z .string() .min(10, "Endereço deve ter no mínimo 10 caracteres"), transportadora_id: z.string().uuid().optional(), tipo_frete: z.enum(["cif", "fob", "cortesia"]), previsao_entrega: z.string().optional(), observacoes: z.string().optional(), }
  ```
- **ocorrenciaSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { tipo_ocorrencia: z.string().min(1, "Selecione um tipo"), descricao: z.string().optional(), acao_tomada: z.string().optional(), coleta_id: z.string().uuid().optional(), entrega_id: z.string().uuid().optional(), }
  ```
- **freteInternoSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { origem: z.string().min(3, "Origem deve ter no mínimo 3 caracteres"), destino: z.string().min(3, "Destino deve ter no mínimo 3 caracteres"), motorista: z.string().optional(), quantidade_itens: z.number().min(1, "Mínimo 1 item"), previsao_entrega: z.string().optional(), xp_reward: z.number().min(0).default(50), observacoes: z.string().optional(), }
  ```
- **statusEntregaSchema** (`src/lib/schemas/common.ts`, z.enum):
  ```ts
  Object.keys(STATUS_ENTREGA) as [EntregaStatus, ...EntregaStatus[]],
  ```
- **addressSchema** (`src/lib/schemas/common.ts`, z.object):
  ```ts
  { cep: z.string().regex(/^\d{5}-\d{3}$/, 'CEP inválido'), logradouro: z.string().min(3), numero: z.string(), bairro: z.string(), cidade: z.string(), estado: z.string().length(2), }
  ```
- **carrierSchema** (`src/lib/schemas/common.ts`, z.object):
  ```ts
  { id: z.string().uuid().optional(), nome_fantasia: z.string().min(2), cnpj: z.string().regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'CNPJ inválido'), homologada: z.boolean().default(false), }
  ```
- **deliverySchema** (`src/lib/schemas/common.ts`, z.object):
  ```ts
  { id: z.string().uuid().optional(), status: statusEntregaSchema, valor_frete: z.number().nonnegative(), previsao_entrega: z.string().datetime().optional(), }
  ```
- **clienteCSVSchema** (`src/pages/Clientes.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(1), nome_fantasia: z.string().optional().default(""), cnpj: z.string().optional().default(""), endereco_completo: z.string().min(1), cidade: z.string().optional().default(""), estado: z.string().optional().default(""), cep: z.string().optional().default(""), contato_nome: z.string().optional().default(""), contato_email: z.string().optional().default(""), contato_telefone: z.string().optional().default(""), }
  ```
- **entregaSchema** (`src/pages/ImportacaoMassa.tsx`, z.object):
  ```ts
  { // Vazio quando o usuario escolhe a opcao padrao do template: o DEFAULT da // coluna (proximo_numero_entrega) numera ENT-<ano>-<seq>. Vira `null` antes // do insert — string vazia desliga o DEFAULT e quebra as regras de negocio. numero_entrega: z.string().optional().default(""), endereco_entrega: z.string().min(1, "Endereço obrigatório"), nf_remessa: z.string().optional(), valor_frete: z.coerce.number().optional(), previsao_entrega: z.string().optional(), observacoes: z.string().optional(), }
  ```
- **coletaSchema** (`src/pages/ImportacaoMassa.tsx`, z.object):
  ```ts
  { numero_coleta: z.string().optional().default(""), endereco_coleta: z.string().min(1, "Endereço obrigatório"), contato_coleta: z.string().optional(), peso_estimado_kg: z.coerce.number().optional(), qtd_volumes: z.coerce.number().optional(), observacoes: z.string().optional(), }
  ```
- **fornecedorSchema** (`src/pages/ImportacaoMassa.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(1, "Razão social obrigatória"), endereco_completo: z.string().min(1, "Endereço obrigatório"), // E168: a importação aceitava CNPJ com dígito errado, que o formulário já // recusa. Passa a usar o mesmo validador de `validations.ts`. cnpj: cnpjSchema.optional().or(z.literal("")), nome_fantasia: z.string().optional(), contato_nome: z.string().optional(), contato_email: z.string().email().optional().or(z.literal("")), contato_telefone: z.string().optional(), cidade: z.string().optional(), estado: z.string().optional(), cep: z.string().optional(), }
  ```
- **clienteSchema** (`src/pages/ImportacaoMassa.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(1, "Razão social obrigatória"), endereco_completo: z.string().min(1, "Endereço obrigatório"), cnpj: cnpjSchema.optional().or(z.literal("")), nome_fantasia: z.string().optional(), contato_nome: z.string().optional(), contato_email: z.string().email().optional().or(z.literal("")), contato_telefone: z.string().optional(), cidade: z.string().optional(), estado: z.string().optional(), cep: z.string().optional(), }
  ```
- **resetSchema** (`src/pages/ResetPassword.tsx`, z.object, encadeia refine):
  ```ts
  { password: signupSchema.shape.password, confirmPassword: z.string().min(1, "Confirme sua senha"), }
  ```
  - Regras cruzadas (refine): “As senhas não coincidem”
- **forgotPasswordSchema** (`src/pages/auth/AuthForgotPassword.tsx`, z.object):
  ```ts
  { email: z.string().email("Email inválido") }
  ```
- **loginSchema** (`src/pages/auth/authUtils.ts`, z.object):
  ```ts
  { email: z.string().email("Email inválido"), password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"), }
  ```
- **envelopeV2** (`supabase/functions/_shared/contracts/envelopeV2.ts`, z.object, encadeia superRefine):
  ```ts
  { version: z.literal("v2"), /** ISO-8601 com fuso: sem fuso nao da para ordenar o barramento. */ occurred_at: z .string() .datetime({ offset: true, message: "Data/hora ISO-8601 com fuso" }), /** Id forte do evento; `null` e a ausencia que `paraV2` ja devolve. */ event_id: z.string().min(1).max(128).nullish(), event_type: z .string() .min(1) .max(128) .refine(soEspacos, RECUSA_SO_ESPACOS), /** Campos de negocio do parceiro; o formato e dele, nao do envelope. */ payload: z.record(z.unknown()), }
  ```
  - Regras cruzadas (refine): “body passa de ${BODY_MAX_BYTES} bytes”
- **uuidSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string):
  ```ts
  
  ```
- **cnpjSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
  - Regras cruzadas (refine): “CNPJ invalido (digito verificador)”
- **cpfCnpjSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
  - Regras cruzadas (refine): “CPF/CNPJ invalido”
- **cepSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
  - Regras cruzadas (refine): “CEP deve ter 8 digitos”
- **phoneBrSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
  - Regras cruzadas (refine): “Telefone deve ter DDD + numero”
- **emailSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string):
  ```ts
  
  ```
- **moneySchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.number):
  ```ts
  
  ```
- **dataHoraSchema** (`supabase/functions/_shared/contracts/schemas/common.ts`, z.string):
  ```ts
  
  ```
- **Uuid** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.string):
  ```ts
  
  ```
- **PedidoListarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('listar'), responsavel_id: Uuid, desde_seq: z.unknown().transform((v) => (typeof v === 'number' && v >= 0 ? v : 0)), }
  ```
- **PedidoAtualizarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('atualizar'), tarefa_id: Uuid, autor_id: Uuid, versao: z.number().int(), patch: z.record(z.unknown()), }
  ```
- **PedidoApiSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.discriminatedUnion):
  ```ts
  'acao', [PedidoListarSchema, PedidoAtualizarSchema]
  ```
- **EnvelopeSchema** (`supabase/functions/_shared/promo-tarefas/eventos.ts`, z.object):
  ```ts
  { evento_id: z.string().min(1).regex(UUID), tipo: z.string().min(1).regex(TIPO), dados: z.unknown() .transform((v) => v ?? {}) .pipe(z.record(z.unknown())), ids: z.unknown() .transform((v) => v ?? {}) .pipe( z.record(z.string()).superRefine((ids, ctx) => { for (const chave of Object.keys(ids)) { if (!NOME_ID.test(chave)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: chave, path: [chave] }); } }), ), ocorrido_em: z.unknown() .transform((v) => v ?? null) // "2026-02-30" e a data por extenso passam no Date.parse e caem no Postgres: era 500, e o remetente insistia à toa (0.23.4). .pipe(z.string().refine(dataLegivel).nullable()), versao: z.unknown().transform((v) => (typeof v === 'number' ? v : 1)), origem: z.unknown().transform((v) => (typeof v === 'string' ? v : null)), historico: z.un …
  ```
- **CampoInvalidoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object):
  ```ts
  { campo: z.string().min(1), motivo: z.enum(MOTIVOS_DE_CAMPO), mensagem: z.string().min(1), }
  ```
- **ErroDeValidacaoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object, encadeia refine):
  ```ts
  { erro: z.string().regex(/^[a-z][a-z0-9_]*$/), codigo: z.string().regex(/^[a-z][a-z0-9_]*$/), mensagem: z.string().min(1), campos: z.array(CampoInvalidoSchema), }
  ```
  - Regras cruzadas (refine): “erro_e_codigo_diferentes”
- **addressSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { cep: z.string().regex(CEP_PATTERN, "CEP inválido"), logradouro: z.string().min(3), numero: z.string(), bairro: z.string(), cidade: z.string(), estado: z.string().length(2), }
  ```
- **carrierSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { id: z.string().uuid().optional(), nome_fantasia: z.string().min(2), cnpj: z.string().regex(CNPJ_PATTERN, "CNPJ inválido"), homologada: z.boolean().default(false), }
  ```
- **deliverySchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { id: z.string().uuid().optional(), status: z.enum(ENTREGA_STATUS), valor_frete: z.number().nonnegative(), previsao_entrega: z.string().datetime().optional(), }
  ```
- **coletaSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { id: z.string().uuid().optional(), status: z.enum(COLETA_STATUS), }
  ```
- **itemDoHistorico** (`supabase/functions/ai-logistics-assistant/contract.ts`, z.object):
  ```ts
  { role: z.string().trim().pipe(z.enum(HISTORY_ROLES)), content: z.string().trim().min(1).max(MAX_HISTORY_ITEM_LENGTH), }
  ```
- **v1** (`supabase/functions/ai-logistics-assistant/contract.ts`, z.object, encadeia superRefine):
  ```ts
  { message: z.string().trim().nullish(), /** * Alias aceito pelo app antigo. Fica sem tipo de proposito: o handler so o * le quando `message` e null/ausente (`parse.ts:81`), entao o tipo e * conferido no `superRefine` apenas nesse caso. */ prompt: z.unknown(), conversationHistory: z .array(itemDoHistorico) .max(MAX_HISTORY_ITEMS) .nullish(), stream: z.boolean().nullish(), }
  ```
  - Regras cruzadas (refine): “message must be at most ${MAX_MESSAGE_LENGTH} characters”
- **v1** (`supabase/functions/braspress-sync/contract.ts`, z.object):
  ```ts
  { // `z.unknown()` e nao `z.string().optional()`: o handler nao coage nem // recusa valor de outro tipo, ele IGNORA. Medido em 2026-12-27 com // `{"envioId":123}` e `{"envioId":null}`: os dois caem no modo em lote e // respondem 200/409, nunca 400. envioId: z.unknown().superRefine((valor, ctx) => { if (typeof valor !== "string") return; if (!UUID_ENVIO.test(valor)) { ctx.addIssue({ code: z.ZodIssueCode.invalid_string, validation: "uuid", message: "envioId deve ser um UUID", }); } }), }
  ```
  - Regras cruzadas (refine): “envioId deve ser um UUID”
- **transportadora** (`supabase/functions/carrier-gateway/contract.ts`, z.string, encadeia pipe, transform):
  ```ts
  { required_error: "carrier e obrigatorio", invalid_type_error: "carrier precisa ser o slug da transportadora, em texto", }
  ```
- **operacao** (`supabase/functions/carrier-gateway/contract.ts`, z.string, encadeia pipe, transform):
  ```ts
  { required_error: "operation e obrigatorio", invalid_type_error: "operation precisa ser o nome da operacao, em texto", }
  ```
- **v1** (`supabase/functions/carrier-gateway/contract.ts`, z.object):
  ```ts
  { carrier: transportadora, operation: operacao, /** Repassado cru ao adaptador; quem valida o conteudo e a transportadora. */ payload: z.unknown(), /** So `true` liga o modo; qualquer outro valor ja valia `false`. */ dryRun: z.unknown(), /** Texto vale como chave; qualquer outro tipo ja valia como ausente. */ idempotencyKey: z.unknown(), }
  ```
- **v1** (`supabase/functions/carrier-webhook-receiver/contract.ts`, z.object):
  ```ts
  { carrier_id: z.string().min(2).max(64).refine(soEspacos, RECUSA_SO_ESPACOS), event_type: z.string().min(3).max(64).refine(soEspacos, RECUSA_SO_ESPACOS), event_id: z.string().min(1).max(128).nullish(), id: z.string().min(1).max(128).nullish(), tracking_code: z.string().min(1).max(64).nullish(), codigo_rastreamento: z.string().min(1).max(64).nullish(), numero_entrega: z.string().min(1).max(64).nullish(), delivery_code: z.string().min(1).max(64).nullish(), timestamp: z.union([z.string().max(40), z.number()]).nullish(), occurred_at: z.string().max(40).nullish(), payload: z .record(z.unknown()) .refine( (p) => JSON.stringify(p).length <= PAYLOAD_MAX_BYTES, `payload passa de ${PAYLOAD_MAX_BYTES} bytes`, ) .nullish(), }
  ```
  - Regras cruzadas (refine): “payload passa de ${PAYLOAD_MAX_BYTES} bytes”
- **v1** (`supabase/functions/check-password-breach/contract.ts`, z.object):
  ```ts
  { prefix: z .string() .regex(PREFIXO_SHA1, "prefix deve ter 5 digitos hexadecimais"), }
  ```
- **v1** (`supabase/functions/check-rate-limit/contract.ts`, z.object):
  ```ts
  { ip_address: z.string().superRefine((v, ctx) => { if (v.length === 0) { ctx.addIssue({ code: z.ZodIssueCode.too_small, minimum: 1, type: "string", inclusive: true, message: "ip_address nao pode ser vazio", }); return; } if (v.length > MAX_IP) { ctx.addIssue({ code: z.ZodIssueCode.too_big, maximum: MAX_IP, type: "string", inclusive: true, message: `ip_address ate ${MAX_IP} caracteres`, }); return; } // Mesmo criterio de `validarIp`: IPv4 com octeto <= 255, ou IPv6 (precisa // ter ":" e so digitos hexadecimais e ":"). const valido = IPV4.test(v) ? v.split(".").every((p) => Number(p) <= 255) : v.includes(":") && IPV6.test(v); if (!valido) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: "ip_address precisa ser IPv4 ou IPv6 valido", }); } }), endpoint: z .string() .trim() .superRefine(( …
  ```
  - Regras cruzadas (refine): “ip_address nao pode ser vazio” · “endpoint precisa ter ao menos 2 caracteres” · “user_id precisa ser uuid”
- **instante** (`supabase/functions/eventos-admin/contract.ts`, z.string, encadeia superRefine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante com ao menos ${MIN_INSTANTE} caracteres”
- **eventoId** (`supabase/functions/eventos-admin/contract.ts`, z.string):
  ```ts
  
  ```
- **destino** (`supabase/functions/eventos-admin/contract.ts`, z.string):
  ```ts
  
  ```
- **v1** (`supabase/functions/eventos-admin/contract.ts`, z.discriminatedUnion):
  ```ts
  "acao", [ // --- paineis (`decidirLeitura`) --- z.object({ acao: z.literal("fila") }).passthrough(), z .object({ acao: z.literal("entregas"), status: statusDeEntrega, limite: limiteCoagido, }) .passthrough(), z .object({ acao: z.literal("entradas"), limite: limiteCoagido }) .passthrough(), z.object({ acao: z.literal("falhas"), limite: limiteCoagido }).passthrough(), z.object({ acao: z.literal("destinos") }).passthrough(), z.object({ acao: z.literal("rotas") }).passthrough(), // --- acoes (`decidirChamada`) --- z .object({ acao: z.literal("reenfileirar"), evento_id: eventoId, destino, }) .passthrough(), z .object({ acao: z.literal("reenviar_janela"), destino, de: instante, ate: instante, }) .passthrough(), z .object({ acao: z.literal("reprocessar_entrada"), evento_id: eventoId }) .passthrou …
  ```
- **instancia** (`supabase/functions/evolution-whatsapp/contract.ts`, z.string):
  ```ts
  
  ```
- **telefone** (`supabase/functions/evolution-whatsapp/contract.ts`, z.string):
  ```ts
  
  ```
- **textoCotacao** (`supabase/functions/evolution-whatsapp/contract.ts`, z.string):
  ```ts
  
  ```
- **envioDeTexto** (`supabase/functions/evolution-whatsapp/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_text"), data: z .object({ instance: instancia, phone: telefone, message: z.string().trim().min(1).max(4096), }) .passthrough(), }
  ```
- **envioDeCotacao** (`supabase/functions/evolution-whatsapp/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_cotacao"), data: z .object({ instance: instancia, phone: telefone, transportadora: textoCotacao, origem: textoCotacao, destino: textoCotacao, peso: textoCotacao, volumes: textoCotacao, valor_mercadoria: textoCotacao, }) .passthrough(), }
  ```
- **listarInstancias** (`supabase/functions/evolution-whatsapp/contract.ts`, z.object):
  ```ts
  { action: z.literal("list_instances") }
  ```
- **conferirStatus** (`supabase/functions/evolution-whatsapp/contract.ts`, z.object):
  ```ts
  { action: z.literal("check_status"), // `.nullish()` pelo mesmo motivo de `textoCotacao`: quem manda `data: null` // ja era recusado por `parseStatusRequest` com o campo apontado, e nao e o // envelope que deve mudar esse caso de lugar. data: z.object({ instance: instancia }).passthrough().nullish(), }
  ```
- **v1** (`supabase/functions/evolution-whatsapp/contract.ts`, z.discriminatedUnion):
  ```ts
  "action", [ envioDeTexto, envioDeCotacao, listarInstancias, conferirStatus, ]
  ```
- **v1** (`supabase/functions/execute-protocol/contract.ts`, z.object):
  ```ts
  { vehicle_id: z.string().regex(UUID_PATTERN, "vehicle_id precisa ser uuid"), protocol_name: z .string() .trim() .superRefine((v, ctx) => { if (v.length === 0) { ctx.addIssue({ code: z.ZodIssueCode.too_small, minimum: 1, type: "string", inclusive: true, message: "protocol_name nao pode ser vazio", }); return; } if (v.length > MAX_PROTOCOL_NAME) { ctx.addIssue({ code: z.ZodIssueCode.too_big, maximum: MAX_PROTOCOL_NAME, type: "string", inclusive: true, message: `protocol_name ate ${MAX_PROTOCOL_NAME} caracteres`, }); return; } if (!PROTOCOL_PATTERN.test(v)) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: "protocol_name maiusculo com underscore", }); } }), }
  ```
  - Regras cruzadas (refine): “protocol_name nao pode ser vazio”
- **v1** (`supabase/functions/external-db-bridge/contract.ts`, z.object, encadeia superRefine):
  ```ts
  { /** * Paridade com `requireEnum` (`_shared/validate.ts:97`), que chama * `requireString` antes de comparar: o valor chega APARADO ao `includes`. * Por isso `.trim()` antes do `.pipe(z.enum(...))` — medido com zod 3.22.4: * `{"action":" select "}` passava pelo `requireEnum` de hoje, e um * `z.enum(...)` seco o recusaria. O `.trim()` tambem cobre `" "` sozinho, * entao sai UM erro por campo (`path: ["action"]`), nao dois. */ action: z.string().trim().pipe(z.enum(ACOES_PERMITIDAS)), /** * Primeira linha de `validarFiltros` (`index.ts:84`): o que nao e array e * recusado em `filters`. `undefined` segue aceito porque o handler o troca * por `[]` (`index.ts:258`); `null` NAO entra em `.nullish()` porque * `validarFiltros(null)` ja recusava — e um 422 virando 422, nao um corpo * novo sendo barr …
  ```
  - Regras cruzadas (refine): “table”
- **v1OpenAPI** (`supabase/functions/external-db-bridge/contract.ts`, z.union):
  ```ts
  [ z .object({ action: z.literal("rpc"), rpcName: z.string().trim().min(1), filters: z.array(z.unknown()).optional(), }) .passthrough(), z .object({ action: z.enum(ACOES_COM_TABELA), table: z.string().trim().min(1), filters: z.array(z.unknown()).optional(), }) .passthrough(), ]
  ```
- **gramasInteiras** (`supabase/functions/freight-quote-for-gifts/contract.ts`, z.number, encadeia superRefine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “weight_g: deve ser inteiro maior que zero (gramas)”
- **volume** (`supabase/functions/freight-quote-for-gifts/contract.ts`, z.object):
  ```ts
  { height_cm: medidaEmCm("height_cm"), width_cm: medidaEmCm("width_cm"), length_cm: medidaEmCm("length_cm"), weight_g: gramasInteiras, }
  ```
- **v1** (`supabase/functions/freight-quote-for-gifts/contract.ts`, z.object):
  ```ts
  { origin_cep: z .string() .regex(CEP, "origin_cep: o CEP deve estar no formato 00000-000"), destination_cep: z .string() .regex(CEP, "destination_cep: o CEP deve estar no formato 00000-000"), declared_value_brl: numeroPositivo("declared_value_brl"), volumes: z .array(volume) .min(1, "volumes: precisa de ao menos um item") .max(MAX_VOLUMES, `volumes: no máximo ${MAX_VOLUMES} itens`), /** * `.optional()`, NAO `.nullish()`: o handler so pula a checagem quando o * campo e `undefined` (`contrato.ts:166`), e `null` caia em * `typeof d.ready_date !== "string"` e era RECUSADO. Aceitar `null` agora * seria alargar o contrato sem pedido do dono; o Gifts, unico chamador, * omite o campo quando nao ha data (nao manda `null`). * * `superRefine` com `return`, e nao dois `.refine` encadeados: "2026-02-30 …
  ```
  - Regras cruzadas (refine): “ready_date: deve ser uma data AAAA-MM-DD que existe”
- **v1** (`supabase/functions/freight-webhook-dispatch/contract.ts`, z.object):
  ```ts
  { // `.trim()` antes do `min(1)`: mede o texto aparado, como o // `requireString` das outras funcoes desta migracao, e ja recusa " ". event_type: z.string().trim().min(1), /** * `z.unknown()`, nao `z.string().nullish()`: medido no handler com a rede * cortada, o corpo `{event_type:"entrega.criada",payload:{}, * transportadora_id:12345}` passava da validacao e seguia para a consulta * (500 `FALHA_CONSULTA`) — mesmo com `false` e com `{id:"x"}`. O handler * troca por `null` TUDO que nao e string nao-vazia (`index.ts:96-99`), nao * so null/`""`/ausente, e com `transportadora_id` nulo o evento vai para os * endpoints globais cadastrados. Recusar aqui perderia esse despacho. */ transportadora_id: z.unknown(), payload: z.record(z.unknown()), }
  ```
- **v1** (`supabase/functions/frete-final-apurar/contract.ts`, z.object):
  ```ts
  { entrega_id: z .string() .regex(UUID, "entrega_id precisa ser um UUID de entrega"), frete_real: reais("frete_real"), frete_estimado: reais("frete_estimado").nullish(), }
  ```
- **v1** (`supabase/functions/geocode-address/contract.ts`, z.object):
  ```ts
  { // `superRefine` com `return`, e nao tres `.refine` encadeados: medido em // 2026-12-26, o Zod roda todo refinement mesmo com o valor ja sujo, entao // `{"address":""}` saia com DOIS objetos em `fields`, ambos com path // "address" (um deles dizendo "sem conteudo" para string vazia). Quem monta // a mensagem do formulario por campo recebia duas. address: z .string() .trim() .superRefine((v, ctx) => { if (v.length === 0) { ctx.addIssue({ code: z.ZodIssueCode.too_small, minimum: 1, type: "string", inclusive: true, message: "address nao pode ser vazio", }); return; } if (v.length > MAX_ADDRESS) { ctx.addIssue({ code: z.ZodIssueCode.too_big, maximum: MAX_ADDRESS, type: "string", inclusive: true, message: `address ate ${MAX_ADDRESS} caracteres`, }); return; } if (!/[a-zA-Z0-9]/.test(v)) { ctx …
  ```
  - Regras cruzadas (refine): “address nao pode ser vazio”
- **v1** (`supabase/functions/gerenciar-usuarios/contract.ts`, z.discriminatedUnion):
  ```ts
  "acao", [ z.object({ acao: z.literal("listar") }), z.object({ acao: z.literal("convidar"), email: z.string().trim().toLowerCase().email().max(254), nome: z.string().trim().min(1).max(120), papel: z.enum(["admin", "user"]), }), z.object({ acao: z.literal("desativar"), userId: z.string().uuid() }), z.object({ acao: z.literal("reativar"), userId: z.string().uuid() }), ]
  ```
- **v1** (`supabase/functions/get-weather-data/contract.ts`, z.object, encadeia nullable):
  ```ts
  { lat: coordenada(LIMITE_LAT).nullish(), lon: coordenada(LIMITE_LON).nullish(), }
  ```
- **identificador** (`supabase/functions/ingest-biosync/contract.ts`, z.string):
  ```ts
  
  ```
- **metrica** (`supabase/functions/ingest-biosync/contract.ts`, z.object):
  ```ts
  { name: z.string().trim().min(1), value: z.union([z.number(), z.string()]), unit: z.string().nullish(), captured_at: z.string().nullish(), }
  ```
- **batimento** (`supabase/functions/ingest-biosync/contract.ts`, z.union, encadeia pipe, transform):
  ```ts
  [z.number(), z.string().trim().min(1)]
  ```
- **v1** (`supabase/functions/ingest-biosync/contract.ts`, z.object):
  ```ts
  { driver_id: identificador, vehicle_id: identificador, heart_rate: batimento, /** Etiqueta livre: quem decide o rotulo e o dispositivo, nao este schema. */ fatigue_index: z.string().trim().nullish(), /** Envelope de telemetria do dispositivo. */ device_id: identificador.nullish(), captured_at: z.string().nullish(), metrics: z.array(metrica).nullish(), /** Horario do evento: a dedupe usa o primeiro que existir (etapa 199). */ event_time: z.string().nullish(), timestamp: z.string().nullish(), }
  ```
- **v1** (`supabase/functions/lalamove-api/contract.ts`, z.object):
  ```ts
  { // `.trim()` antes de medir, porque `requireString` compara o texto JA // APARADO (`_shared/validate.ts:27-31`): " /quotations " era aceito e // chegava aparado ao roteador. Isso tambem ja recusa " " sozinho, com um // erro so no campo. path: z .string() .trim() .min(1, "path is required and must be a non-empty string"), // `requireEnum` tambem apara antes de comparar (`validate.ts:99`), entao // "POST " era aceito: o `.trim()` vem antes do `pipe(z.enum(...))` para // manter esse conjunto. method: z.string().trim().pipe(z.enum(ALLOWED_METHODS)), }
  ```
- **v1** (`supabase/functions/lalamove-tracking/contract.ts`, z.discriminatedUnion):
  ```ts
  "action", [ /** * Ping de diagnostico (`src/hooks/security/useIntegrationValidation.tsx:52` * manda so `{action:"test"}`): nao le id nenhum. */ z.object({ action: z.literal("test") }).passthrough(), z .object({ action: z.literal("getOrderDetails"), orderId: identificadorDeRastreio("orderId"), }) .passthrough(), z .object({ action: z.literal("getDriverLocation"), orderId: identificadorDeRastreio("orderId"), driverId: identificadorDeRastreio("driverId"), }) .passthrough(), ]
  ```
- **textoCurto** (`supabase/functions/lalamove-webhook/contract.ts`, z.string):
  ```ts
  
  ```
- **quando** (`supabase/functions/lalamove-webhook/contract.ts`, z.union):
  ```ts
  [z.string().max(40), z.number()]
  ```
- **coordenada** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), }
  ```
- **motorista** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { driverId: textoCurto.nullish(), name: z.string().max(160).nullish(), phone: z.string().max(32).nullish(), plateNumber: z.string().max(16).nullish(), location: coordenada.nullish(), }
  ```
- **alteracaoDeStatus** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { orderId: textoCurto, status: z.string().min(1).max(64), timestamp: quando, location: coordenada.nullish(), }
  ```
- **posicaoDoMotorista** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { orderId: textoCurto, driverId: textoCurto.nullish(), location: coordenada, timestamp: quando, }
  ```
- **motoristaAlocado** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { orderId: textoCurto, driver: motorista, }
  ```
- **pedidoEncerrado** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { orderId: textoCurto, reason: z.string().max(500).nullish(), }
  ```
- **eventId** (`supabase/functions/lalamove-webhook/contract.ts`, z.string):
  ```ts
  
  ```
- **tratados** (`supabase/functions/lalamove-webhook/contract.ts`, z.discriminatedUnion):
  ```ts
  "eventType", [ z .object({ eventType: z.literal("ORDER_STATUS_CHANGED"), data: alteracaoDeStatus, eventId, }) .passthrough(), z .object({ eventType: z.literal("DRIVER_LOCATION_UPDATED"), data: posicaoDoMotorista, eventId, }) .passthrough(), z .object({ eventType: z.literal("DRIVER_ASSIGNED"), data: motoristaAlocado, eventId, }) .passthrough(), z .object({ eventType: z.literal("ORDER_CANCELED"), data: pedidoEncerrado, eventId, }) .passthrough(), z .object({ eventType: z.literal("ORDER_EXPIRED"), data: pedidoEncerrado, eventId, }) .passthrough(), ]
  ```
- **naoTratado** (`supabase/functions/lalamove-webhook/contract.ts`, z.object):
  ```ts
  { eventType: z .string() .min(1) .max(64) .refine(soEspacos, RECUSA_SO_ESPACOS) .refine( (e) => !(EVENTOS_TRATADOS as readonly string[]).includes(e), "evento tratado com data invalido", ), eventId, data: dataLivre, }
  ```
  - Regras cruzadas (refine): “evento tratado com data invalido”
- **v1** (`supabase/functions/lalamove-webhook/contract.ts`, z.object, encadeia superRefine, transform):
  ```ts
  { eventType: z.unknown() }
  ```
  - Regras cruzadas (refine): “data passa de ${DATA_MAX_BYTES} bytes”
- **v1OpenAPI** (`supabase/functions/lalamove-webhook/contract.ts`, z.union):
  ```ts
  [tratados, naoTratado]
  ```
- **v1** (`supabase/functions/lgpd-erase-user/contract.ts`, z.object):
  ```ts
  { userId: z .string({ invalid_type_error: "userId precisa ser uuid" }) .regex(UUID_PATTERN, "userId precisa ser uuid"), // `errorMap` porque `invalid_type_error` nao alcanca `z.literal`: valor // ausente, `false`, `"true"` ou `1` saem todos com o codigo // `invalid_literal` (medido em 2026-12-26), e a mensagem do Zod seria // "Invalid literal value, expected true". confirm: z.literal(true, { errorMap: () => ({ message: "confirm precisa ser o booleano true" }), }), }
  ```
- **email** (`supabase/functions/log-login-attempt/contract.ts`, z.string):
  ```ts
  
  ```
- **v1** (`supabase/functions/log-login-attempt/contract.ts`, z.object):
  ```ts
  { email, success, user_agent: z.unknown(), failure_reason: z.unknown(), }
  ```
- **v1** (`supabase/functions/log-security-event/contract.ts`, z.object):
  ```ts
  { event_type: z .string() .trim() .regex( EVENT_TYPE_PATTERN, "event_type precisa ter de 2 a 64 caracteres, minusculo, letras/numeros/underscore", ), // `.min` e `.max` no mesmo campo nao geram dois erros: sao excludentes // (texto vazio so fere o minimo; texto de 2.001 so fere o teto), entao o // envelope sai com UM objeto em `fields` por campo, que e o que o front usa // para apontar a mensagem no formulario. description: z .string() .trim() .min(1, "description nao pode ser vazia") .max(MAX_DESCRIPTION, `description ate ${MAX_DESCRIPTION} caracteres`), // `.nullish()` e nao `.optional()`: `validarEvento` tratava `undefined` e // `null` igual (`!== undefined && !== null`), entao quem serializa ausencia // como `null` tinha o evento processado — com `.optional()` passaria a // receber 422 …
  ```
  - Regras cruzadas (refine): “metadata ate ${MAX_METADATA_BYTES} bytes serializados”
- **v1** (`supabase/functions/melhor-envio-api/contract.ts`, z.object):
  ```ts
  { action: z.enum(ACOES), /** Sem forma: ver o cabecalho. O conteudo e validado por acao no handler. */ params: z.unknown(), /** Aceito por compatibilidade e ignorado pelo handler, de qualquer tipo. */ useSandbox: z.unknown(), }
  ```
- **deviceInfo** (`supabase/functions/new-device-alert/contract.ts`, z.object):
  ```ts
  { browser: textoDoAparelho("browser"), os: textoDoAparelho("os"), device_type: textoDoAparelho("device_type"), ip_address: z .string({ invalid_type_error: "ip_address precisa ser IPv4 ou IPv6 valido", }) .refine(ipValido, { message: "ip_address precisa ser IPv4 ou IPv6 valido", }) .nullish() // `null` vira `undefined` para o handler cair no IP do pedido, que era // o que o `validarAlerta` ja devolvia. .transform((valor) => typeof valor === "string" ? valor.trim() : undefined, ), location: z .string({ invalid_type_error: `location ate ${TEXTO_MAX} caracteres` }) .max(TEXTO_MAX, `location ate ${TEXTO_MAX} caracteres`) .nullish() // Texto so com espaco era aceito e saia como `undefined` (o e-mail // omite a linha), nao como recusa. .transform((valor) => typeof valor === "string" && valor.trim …
  ```
  - Regras cruzadas (refine): “ip_address precisa ser IPv4 ou IPv6 valido”
- **v1** (`supabase/functions/new-device-alert/contract.ts`, z.object):
  ```ts
  { device_info: deviceInfo, login_time: z .string({ required_error: "login_time precisa ser data ISO valida", invalid_type_error: "login_time precisa ser data ISO valida", }) .superRefine((valor, ctx) => { if (valor.length > LOGIN_TIME_MAX) { ctx.addIssue({ code: z.ZodIssueCode.too_big, maximum: LOGIN_TIME_MAX, type: "string", inclusive: true, message: "login_time precisa ser data ISO valida", }); return; } if (Number.isNaN(Date.parse(valor))) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: "login_time precisa ser data ISO valida", }); } }), }
  ```
  - Regras cruzadas (refine): “login_time precisa ser data ISO valida”
- **remoteJid** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “remoteJid deve comecar com o telefone”
- **chaveDaMensagem** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.object):
  ```ts
  { remoteJid, id: z.string().min(1).max(128).nullish(), fromMe: z.boolean().nullish(), }
  ```
- **eventoEvolution** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.object):
  ```ts
  { event: z.literal("messages.upsert"), data: z.object({ key: chaveDaMensagem }).passthrough(), event_id: z.string().min(1).max(128).nullish(), }
  ```
- **eventoGenerico** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.object):
  ```ts
  { source: z.literal("generic_api"), /** uuid da transportadora ou codigo livre do gateway. */ carrier_id: z.string().min(1).max(64).refine(soEspacos, RECUSA_SO_ESPACOS), /** Texto cru que o `normalize-freight-response` interpreta. */ text: z .string() .min(1) .max(64 * 1024) .refine(soEspacos, RECUSA_SO_ESPACOS), cotacao_id: z.string().uuid().nullish(), event_id: z.string().min(1).max(128).nullish(), }
  ```
- **v1OpenAPI** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.union):
  ```ts
  [eventoEvolution, eventoGenerico]
  ```
- **v1** (`supabase/functions/nexus-webhook-receiver/contract.ts`, z.object, encadeia superRefine, transform):
  ```ts
  { event: z.unknown(), source: z.unknown(), data: z.unknown(), }
  ```
  - Regras cruzadas (refine): “body passa de ${BODY_MAX_BYTES} bytes”
- **v1** (`supabase/functions/normalize-freight-response/contract.ts`, z.object):
  ```ts
  { /** * Texto cru da resposta da transportadora (e-mail, WhatsApp, colagem). O * teto de 20000 vem do `requireString` antigo, que media o texto APARADO * (`_shared/validate.ts:27-39`): `.trim()` do zod transforma antes de medir * e restaura essa paridade — medido, `" " + "a".repeat(20000) + " "` volta * a passar. O mesmo `.trim()` ja recusa `" "` no `.min(1)`, que e o que o * `val.trim().length === 0` do validador antigo fazia. */ text: z.string().trim().min(1).max(20000), /** * Etapa 059: tem que ser uuid de verdade, nao qualquer texto de 36 * caracteres — o valor vai direto em `.eq("id", ...)` sobre * `transportadoras.id` (uuid). `.nullish()` porque cadastro novo manda * ausencia ou `null` e isso sempre foi aceito. */ // `.trim()` porque o `requireString` que recusava antes aparava o val …
  ```
- **v1** (`supabase/functions/notify-client-status/contract.ts`, z.object):
  ```ts
  { /** * SEM `.max(...)`: esta funcao nunca teve teto de campo nem de corpo — a * unica recusa era a truthiness de `if (!entregaId)` e `index.ts:156` lia o * corpo com `req.json()` cru, sem `lerCorpoCru`. Teto que o handler nao * tinha nao se inventa aqui. * * SEM `.uuid()`, pelo mesmo motivo: o handler nunca conferiu formato. Medido * no catalogo em 2026-12-26: `entregas.id` e `uuid`, entao um id fora do * formato cai no erro do PostgREST (22P02) -> `throw error` (`index.ts:189`) * -> 500 `INTERNAL_ERROR`. Era assim antes e segue assim: o schema nao * antecipa essa recusa, so para de deixar passar o que nem texto e. * * `.trim()` ANTES de `min(1)`: o Zod transforma antes de medir, entao " " * ja e recusado aqui sem um segundo `.refine` (um erro so por campo). Isso * nao tira aceitacao nenh …
  ```
- **caminhoDoComprovante** (`supabase/functions/ocr-receipt-processor/contract.ts`, z.string, encadeia superRefine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “storage_path is required and must be a non-empty string”
- **identificadorDaEntrega** (`supabase/functions/ocr-receipt-processor/contract.ts`, z.string, encadeia superRefine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “delivery_id is required and must be a non-empty string”
- **v1** (`supabase/functions/ocr-receipt-processor/contract.ts`, z.object):
  ```ts
  { // Ordem das chaves igual a de `parseReceiptRequest` (`parse.ts:49-52`): // com os dois campos errados, o `fields[0]` do envelope segue sendo // `storage_path`, que e o que a tela ja destacava. storage_path: caminhoDoComprovante, delivery_id: identificadorDaEntrega, }
  ```
- **v1** (`supabase/functions/push-send/contract.ts`, z.object, encadeia superRefine):
  ```ts
  {}
  ```
  - Regras cruzadas (refine): “body”
- **v1OpenAPI** (`supabase/functions/push-send/contract.ts`, z.union):
  ```ts
  [ z.object({ action: z.literal(ACAO_CHAVE_PUBLICA) }).passthrough(), z.object({ title: z.string(), body: z.string() }).passthrough(), ]
  ```
- **v1** (`supabase/functions/resend-email/contract.ts`, z.object):
  ```ts
  { to: destinatarios, subject: textoComTeto(MAX_SUBJECT_LENGTH), html: textoComTeto(MAX_HTML_LENGTH), from: remetente, }
  ```
- **enderecoPublicado** (`supabase/functions/resend-email/contract.ts`, z.string):
  ```ts
  
  ```
- **v1OpenAPI** (`supabase/functions/resend-email/contract.ts`, z.object):
  ```ts
  { to: z.union([ enderecoPublicado, z.array(enderecoPublicado).min(1).max(MAX_RECIPIENTS), ]), subject: textoComTeto(MAX_SUBJECT_LENGTH), html: textoComTeto(MAX_HTML_LENGTH), from: enderecoPublicado.nullish(), }
  ```
- **v1** (`supabase/functions/rodonaves-api/contract.ts`, z.object):
  ```ts
  { // Mesma mensagem da guarda antiga ("action is required"), com um unico // issue por campo: `min(1)` cobre texto vazio e `z.string()` cobre tipo // trocado e `null`, sem refinement encadeado que gere dois `fields[]` com // o mesmo path. action: z .string({ required_error: "action is required", invalid_type_error: "action is required", }) .min(1, "action is required"), }
  ```
- **codigo** (`supabase/functions/rodonaves-webhook/contract.ts`, z.union):
  ```ts
  [z.string().min(1).max(64), z.number()]
  ```
- **quando** (`supabase/functions/rodonaves-webhook/contract.ts`, z.union):
  ```ts
  [z.string().max(40), z.number()]
  ```
- **v1** (`supabase/functions/rodonaves-webhook/contract.ts`, z.object, encadeia superRefine):
  ```ts
  { /** Numero da NF de remessa; alternativa a `codigo_rastreamento`. */ nf_numero: z .string() .min(1) .max(32) .refine(soEspacos, RECUSA_SO_ESPACOS) .optional(), /** Codigo de rastreio da Rodonaves (protocolo/CT-e). */ codigo_rastreamento: z .string() .min(1) .max(64) .refine(soEspacos, RECUSA_SO_ESPACOS) .optional(), /** Chave da nota fiscal (44 digitos), quando o cliente manda. */ chave_nfe: z.string().min(1).max(64).nullish(), /** Codigo do evento; obrigatorio porque e a chave da traducao de status. */ status_code: z.string().min(1).max(16).refine(soEspacos, RECUSA_SO_ESPACOS), status_descricao: z.string().max(500).nullish(), data_evento: quando, /** `TrackingEventResponse.eventCode` / `.procedaCode`: texto no OpenAPI. */ event_code: codigo.nullish(), step_code: codigo.nullish(), proced …
  ```
  - Regras cruzadas (refine): “informe nf_numero ou codigo_rastreamento”
- **idDoRelatorio** (`supabase/functions/scheduled-reports/contract.ts`, z.string):
  ```ts
  { required_error: TEXTO_OBRIGATORIO("reportId"), invalid_type_error: TEXTO_OBRIGATORIO("reportId"), }
  ```
- **horarioDoDia** (`supabase/functions/scheduled-reports/contract.ts`, z.string, encadeia superRefine):
  ```ts
  { required_error: TEXTO_OBRIGATORIO("time_of_day"), invalid_type_error: TEXTO_OBRIGATORIO("time_of_day"), }
  ```
  - Regras cruzadas (refine): “time_of_day has invalid format”
- **dadosDeCriacao** (`supabase/functions/scheduled-reports/contract.ts`, z.object):
  ```ts
  { ...camposComuns, name: z .string({ required_error: TEXTO_OBRIGATORIO("name"), invalid_type_error: TEXTO_OBRIGATORIO("name"), }) .trim() .min(1, TEXTO_OBRIGATORIO("name")) .max( MAX_REPORT_NAME, `name must be at most ${MAX_REPORT_NAME} characters`, ), report_type: enumAparado(REPORT_TYPES, "report_type"), }, DADOS_DO_RELATORIO,
  ```
- **dadosDeAtualizacao** (`supabase/functions/scheduled-reports/contract.ts`, z.object):
  ```ts
  { ...camposComuns, // Sem teto e sem `.min(1)`: `optionalString` so confere o tipo, e ""/null // sao lidos como "campo nao enviado". name: z.string({ invalid_type_error: "name must be a string" }).nullish(), report_type: enumAparado(REPORT_TYPES, "report_type", true).nullish(), }, DADOS_DO_RELATORIO,
  ```
- **dadosDeGeracao** (`supabase/functions/scheduled-reports/contract.ts`, z.object):
  ```ts
  { report_type: enumAparado(REPORT_TYPES, "report_type") }, DADOS_DO_RELATORIO,
  ```
- **v1** (`supabase/functions/scheduled-reports/contract.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z .object({ action: z.literal("create"), reportData: dadosDeCriacao }) .passthrough(), z .object({ action: z.literal("update"), reportId: idDoRelatorio, reportData: dadosDeAtualizacao, }) .passthrough(), z .object({ action: z.literal("delete"), reportId: idDoRelatorio }) .passthrough(), z.object({ action: z.literal("list") }).passthrough(), z .object({ action: z.literal("generate"), reportData: dadosDeGeracao }) .passthrough(), z.object({ action: z.literal("run_due") }).passthrough(), ], { // So o erro do DISCRIMINADOR vira mensagem de campo; o resto segue com o texto // do proprio campo (medido: o errorMap nao vaza para os ramos). Antes disto, // acao fora da allowlist saia "Invalid discriminator value. Expected 'create' // | ...", enquanto o handler dizia `Unknown action: <va …
  ```
- **v1** (`supabase/functions/secure-store/contract.ts`, z.object):
  ```ts
  { /** * SEM `.trim()` antes do enum. Medido no handler: a comparacao era * `ACOES.includes(action)` sobre o valor CRU, sem aparar — `" encrypt"` * com espaco em volta era RECUSADO. Aparar aqui passaria a ACEITAR um corpo * que hoje e recusado, e o contrato so pode mudar o formato da recusa. * * Obrigatorio e nao `.nullish()`: `null` caia em `typeof action !== "string"` * e ja era recusado. */ action: z.enum(ACOES), /** * SEM `.trim()`, ao contrario de `requireString`: o handler media * `value.length` no texto CRU (`value.length === 0 || value.length > 8192`). * Consequencia medida: `" "` (tres espacos) era ACEITO e cifrado, e * `.trim().min(1)` passaria a recusa-lo. Pelo mesmo motivo o teto de 8192 * mede o texto cru: um valor de 8192 com espaco no fim era aceito. * * `z.string()` seco, se …
  ```
- **v1** (`supabase/functions/send-cotacao-email/contract.ts`, z.object):
  ```ts
  { to: textoObrigatorio("to", MAX_TO, EMAIL), transportadora: textoObrigatorio("transportadora", MAX_PARTE), origem: textoObrigatorio("origem", MAX_PARTE), destino: textoObrigatorio("destino", MAX_PARTE), peso_kg: textoOpcional("peso_kg", MAX_NUMERO_TEXTO), volumes: textoOpcional("volumes", MAX_NUMERO_TEXTO), valor_mercadoria: textoOpcional("valor_mercadoria", MAX_NUMERO_TEXTO), observacoes: textoOpcional("observacoes", MAX_OBSERVACOES), }
  ```
- **v1** (`supabase/functions/send-password-reset/contract.ts`, z.object):
  ```ts
  { requestId: z .union([z.string(), z.array(z.unknown())], { errorMap: () => ({ message: "requestId e obrigatorio" }), }) // Mesma coercao que `.eq("id", ...)` ja aplicava ao montar a URL. .transform((valor) => (typeof valor === "string" ? valor : String(valor))) // Um erro so por campo: o `pipe` so roda depois de a uniao passar, entao // `12345` sai com um unico objeto em `fields[]`, no path `requestId`. .pipe(z.string().min(1, "requestId e obrigatorio")), }
  ```
- **estadoDestino** (`supabase/functions/smart-carrier-selection/contract.ts`, z.string, encadeia superRefine):
  ```ts
  { required_error: "estado_destino is required and must be a non-empty string", invalid_type_error: "estado_destino is required and must be a non-empty string", }
  ```
  - Regras cruzadas (refine): “estado_destino is required and must be a non-empty string”
- **pesoKg** (`supabase/functions/smart-carrier-selection/contract.ts`, z.union, encadeia transform):
  ```ts
  [z.number(), z.string()], { errorMap: () => ({ message: "peso_kg is required and must be a number" }), }
  ```
- **v1** (`supabase/functions/smart-carrier-selection/contract.ts`, z.object):
  ```ts
  { estado_destino: estadoDestino, peso_kg: pesoKg, urgencia: z .string({ invalid_type_error: "urgencia must be a string" }) .nullish(), tipo_carga: z .string({ invalid_type_error: "tipo_carga must be a string" }) .nullish(), // Valor invalido e ignorado por `parseRegrasDePreferencia`, nunca recusado. regras: z.unknown(), }
  ```
- **v1** (`supabase/functions/validate-login/contract.ts`, z.object):
  ```ts
  { email: emailTruthy, /** * Lido e gravado como veio, sem validacao nenhuma no handler: medido, * `7`, `null` e `{x:1}` devolviam 200. `z.unknown()` ja aceita ausente e * `null`, que e o que `.nullish()` faria num campo tipado. */ user_agent: z.unknown(), }
  ```
- **textoObrigatorio** (`supabase/functions/webhook-status/contract.ts`, z.string):
  ```ts
  
  ```
- **textoAcessorio** (`supabase/functions/webhook-status/contract.ts`, z.string):
  ```ts
  
  ```
- **entidade** (`supabase/functions/webhook-status/contract.ts`, z.string, encadeia pipe):
  ```ts
  
  ```
- **dadosDeStatus** (`supabase/functions/webhook-status/contract.ts`, z.object):
  ```ts
  { entity: entidade, /** `requireString`: o id chega aqui mesmo quando a entidade e coleta. */ entrega_id: textoObrigatorio, coleta_id: textoAcessorio, /** Sem ele a notificacao nao casa webhook nenhum e morre em silencio. */ new_status: textoObrigatorio, old_status: textoAcessorio, numero_entrega: textoAcessorio, numero_coleta: textoAcessorio, codigo_rastreamento: textoAcessorio, }
  ```
- **dadosDeReenvio** (`supabase/functions/webhook-status/contract.ts`, z.object):
  ```ts
  { delivery_id: textoObrigatorio }
  ```
- **acoes** (`supabase/functions/webhook-status/contract.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z .object({ action: z.literal("notify_status_change"), data: dadosDeStatus, }) .passthrough(), z .object({ action: z.literal("redeliver"), data: dadosDeReenvio, }) .passthrough(), /** `list_webhooks` nao le `data`; se vier, passa pelo passthrough. */ z.object({ action: z.literal("list_webhooks") }).passthrough(), ]
  ```
- **webhookStatusPayloadSchemaV1** (`supabase/functions/webhook-status/payload.ts`, z.discriminatedUnion):
  ```ts
  "event", [ z.object({ event: z.literal("entrega.status_changed"), version: z.literal(PAYLOAD_VERSION), occurred_at: z.string().datetime(), timestamp: z.string().datetime(), data: z.object({ entrega_id: z.string().min(1), numero_entrega: z.string().optional(), old_status: z.string().optional(), new_status: z.string().min(1), codigo_rastreamento: z.string().optional(), }).strict(), }).strict(), z.object({ event: z.literal("coleta.status_changed"), version: z.literal(PAYLOAD_VERSION), occurred_at: z.string().datetime(), timestamp: z.string().datetime(), data: z.object({ coleta_id: z.string().min(1), numero_coleta: z.string().optional(), old_status: z.string().optional(), new_status: z.string().min(1), }).strict(), }).strict(), ]
  ```
- **uuid** (`supabase/functions/whatsapp-notification/contract.ts`, z.string):
  ```ts
  
  ```
- **telefone** (`supabase/functions/whatsapp-notification/contract.ts`, z.string):
  ```ts
  
  ```
- **porEntrega** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_status_update"), entrega_id: uuid, ...base, }
  ```
- **marco** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_status_marco"), entrega_id: uuid, marco: z.enum(MARCOS), ...base, }
  ```
- **notificacaoDeEntrega** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_delivery_notification"), entrega_id: uuid.nullish(), coleta_id: uuid.nullish(), ...base, }
  ```
- **comprovante** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_delivery_receipt"), entrega_id: uuid.nullish(), ...base, }
  ```
- **instrucoesDeColeta** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_pickup_instructions"), coleta_id: uuid.nullish(), ...base, }
  ```
- **reagendamento** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_reschedule_notice"), entrega_id: uuid.nullish(), ...base, }
  ```
- **alertaDeColeta** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_carrier_pickup_alert"), entrega_id: uuid.nullish(), ...base, }
  ```
- **alertaDeRetirada** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_collection_alert"), coleta_id: uuid.nullish(), ...base, }
  ```
- **mensagemLivre** (`supabase/functions/whatsapp-notification/contract.ts`, z.object):
  ```ts
  { action: z.literal("send_custom"), ...base, }
  ```
- **v1** (`supabase/functions/whatsapp-notification/contract.ts`, z.discriminatedUnion):
  ```ts
  "action", [ porEntrega, marco, notificacaoDeEntrega, comprovante, instrucoesDeColeta, reagendamento, alertaDeColeta, alertaDeRetirada, somenteAviso("send_delay_alert"), somenteAviso("send_normalization_alert"), somenteAviso("send_internal_alert"), mensagemLivre, ]
  ```

### F.2 react-hook-form (register/rules)

| Campo | Regras | Arquivo |
|---|---|---|
| `endereco_coleta` | `required: true` | `src/components/coletas/PickupDialog.tsx` |

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `alerta-limite-mensal` | type=number, step=0.01, min=0 | `src/components/alertas/FormularioAlertaCusto.tsx` |
| `alerta-limite-entrega` | type=number, step=0.01, min=0 | `src/components/alertas/FormularioAlertaCusto.tsx` |
| `alerta-percentual` | type=number, step=1, min=1, max=100 | `src/components/alertas/FormularioAlertaCusto.tsx` |
| `nf-anexo-input` | accept=image/*,application/pdf, disabled=enviando | `src/components/coletas/NfAnexoUpload.tsx` |
| `observacoes` | min | `src/components/coletas/PickupDialog.tsx` |
| `csv-upload` | accept=.csv,.xlsx,.xls, disabled=isImporting | `src/components/common/CSVImporter.tsx` |
| `janela-de` | type=datetime-local | `src/components/eventos/EntregasTravadasPanel.tsx` |
| `janela-ate` | type=datetime-local | `src/components/eventos/EntregasTravadasPanel.tsx` |
| `auditoria-peso` | type=number | `src/components/freight/FreightAudit.tsx` |
| `auditoria-valor` | type=number | `src/components/freight/FreightAudit.tsx` |
| `tabela-peso-min` | min, type=number | `src/components/freight/FreightTableManager.tsx` |
| `tabela-peso-max` | max, type=number | `src/components/freight/FreightTableManager.tsx` |
| `tabela-valor-kg` | type=number, step=0.01 | `src/components/freight/FreightTableManager.tsx` |
| `tabela-prazo` | type=number | `src/components/freight/FreightTableManager.tsx` |
| `taxa-fixa-tabela-frete` | type=number, step=0.01, min=0 | `src/components/freight/FreightTableManager.tsx` |
| `cotacao-peso-compacto` | type=number | `src/components/freight/QuotationForm.tsx` |
| `cotacao-peso` | type=number | `src/components/freight/QuotationForm.tsx` |
| `cotacao-volumes` | type=number | `src/components/freight/QuotationForm.tsx` |
| `cotacao-valor-mercadoria` | type=number | `src/components/freight/QuotationForm.tsx` |
| `rodonaves-peso` | type=number | `src/components/freight/RodonavesQuotation.tsx` |
| `rodonaves-volumes` | type=number | `src/components/freight/RodonavesQuotation.tsx` |
| `rodonaves-valor-mercadoria` | type=number | `src/components/freight/RodonavesQuotation.tsx` |
| `volumes` | type=number | `src/components/freight/ScenarioSimulator.tsx` |
| `reajuste-geral` | type=number | `src/components/freight/SimuladorReajuste.tsx` |
| `previsao-peso` | type=number, min=0.1, step=0.1 | `src/components/freight/SmartCarrierSelector.tsx` |
| `m-e-cotacao-panel-largura-cm` | type=number | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `m-e-cotacao-panel-altura-cm` | type=number | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `m-e-cotacao-panel-comp-cm` | type=number | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `m-e-cotacao-panel-peso-kg` | type=number, step=0.1 | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `m-e-cotacao-panel-valor-r` | type=number | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `m-e-cotacao-panel-qtd` | type=number | `src/components/melhorenvio/MECotacaoPanel.tsx` |
| `fieldId` | disabled=disabled, max, max | `src/components/melhorenvio/MEFormField.tsx` |
| `m-e-lojas-panel-email` | type=email | `src/components/melhorenvio/MELojasPanel.tsx` |
| `m-e-usuario-panel-valor-r` | type=number, min=1, step=0.01 | `src/components/melhorenvio/MEUsuarioPanel.tsx` |
| `ocorrencia-prazo` | type=number, min=1, max=720 | `src/components/ocorrencias/ResponsavelDialog.tsx` |
| `mitigation-history-panel-otif-atual` | type=number, step=0.01, min=0, max=100 | `src/components/predictions/MitigationHistoryPanel.tsx` |
| `target-input` | type=number, min=0, max=100 | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `days-input` | type=number, min=1, max=30 | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `scheduled-report-form-dia-do-mes` | type=number, min=1, max=28 | `src/components/reports/ScheduledReportForm.tsx` |
| `premio-nome` | max | `src/components/rewards/RewardItemFormDialog.tsx` |
| `premio-descricao` | max | `src/components/rewards/RewardItemFormDialog.tsx` |
| `premio-custo` | type=number, min=0, step=1 | `src/components/rewards/RewardItemFormDialog.tsx` |
| `rte-coleta-avancada-nova-data` | type=datetime-local | `src/components/rodonaves/RTEAdvancedPickup.tsx` |
| `rte-coleta-avancada-data-da-coleta` | type=datetime-local | `src/components/rodonaves/RTEAdvancedPickup.tsx` |
| `rte-clientes-alterados-desde` | type=date | `src/components/rodonaves/RTECustomerManager.tsx` |
| `rte-clientes-pagina` | type=number | `src/components/rodonaves/RTECustomerManager.tsx` |
| `rte-comprovantes-bill-of-lading-id` | type=number | `src/components/rodonaves/RTEDeliveryReceipts.tsx` |
| `anomaly-start` | type=date | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-end` | type=date | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-days` | type=number, min=1 | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-stalled` | type=number, min=1 | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `slo-uptime` | type=number, min=50, max=100, step=0.1, disabled=!canEdit \|\| saveTarget.isPending | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| `slo-latency` | type=number, min=50, max=120000, step=50, disabled=!canEdit \|\| saveTarget.isPending | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| `rte-lote-cotacao-arquivo-csv` | accept=.csv,text/csv | `src/components/rodonaves/RTELoteCotacao.tsx` |
| `rte-lote-cotacao-cotacoes-simultaneas` | type=number, min=1, max=8 | `src/components/rodonaves/RTELoteCotacao.tsx` |
| `rte-lote-cotacao-conteudo-do-csv` | min | `src/components/rodonaves/RTELoteCotacao.tsx` |
| `rte-pedidos-data-inicio` | type=date | `src/components/rodonaves/RTEOrdersPanel.tsx` |
| `rte-pedidos-data-fim` | type=date | `src/components/rodonaves/RTEOrdersPanel.tsx` |
| `rte-pedidos-pg` | type=number | `src/components/rodonaves/RTEOrdersPanel.tsx` |
| `rte-coleta-acoes-nova-data` | type=datetime-local | `src/components/rodonaves/RTEPickupActions.tsx` |
| `rte-rastreio-data-inicio` | type=date | `src/components/rodonaves/RTETrackingPanel.tsx` |
| `rte-rastreio-data-fim` | type=date | `src/components/rodonaves/RTETrackingPanel.tsx` |
| `rte-rastreio-pagina` | type=number | `src/components/rodonaves/RTETrackingPanel.tsx` |
| `rte-rastreio-data-inicio-2` | type=date | `src/components/rodonaves/RTETrackingPanel.tsx` |
| `rte-rastreio-data-fim-2` | type=date | `src/components/rodonaves/RTETrackingPanel.tsx` |
| `configurar-mfa-segredo` | readOnly | `src/components/security/ConfigurarMfaDialog.tsx` |
| `geo-rule-code` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `geo-rule-name` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `geo-rule-desc` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `ip-access-rule-pattern` | pattern | `src/components/security/IPAccessRuleDialog.tsx` |
| `mfa-code` | pattern=[0-9]*, max | `src/components/security/MFAVerify.tsx` |
| `recebedor-baixa` | max, disabled=isLoading | `src/components/shipping/RecebedorBaixaDialog.tsx` |
| `csv-upload` | accept=.csv | `src/components/transportadoras/BulkRouteImport.tsx` |
| `idCampo` | type=password | `src/components/transportadoras/CredenciaisTransportadora.tsx` |
| `credenciais-transportadora-valor` | type=password | `src/components/transportadoras/CredenciaisTransportadora.tsx` |
| `freight-webhooks-segredo-opcional` | type=password | `src/components/transportadoras/FreightWebhooks.tsx` |
| `rota-form-dialog-prazo-dias` | type=number, min=1 | `src/components/transportadoras/RotaFormDialog.tsx` |
| `rota-form-dialog-taxa-fixa-r` | type=number, step=0.01, min=0 | `src/components/transportadoras/RotaFormDialog.tsx` |
| `rota-form-dialog-preco-kg-r` | type=number, step=0.01, min=0 | `src/components/transportadoras/RotaFormDialog.tsx` |
| `convite-email` | type=email | `src/components/usuarios/ConvidarUsuarioDialog.tsx` |
| `cli-contato-email` | type=email | `src/pages/ClientesForm.tsx` |
| `prazo-medio` | type=number, min=0, max=120 | `src/pages/ConfiguracoesFrete.tsx` |
| `regra-sla-maximo` | max, type=number, max | `src/pages/ConfiguracoesFrete.tsx` |
| `cotacao-multi-canal-valor-do-frete-r` | type=number | `src/pages/CotacaoMultiCanal.tsx` |
| `cotacao-multi-canal-prazo-dias` | type=number | `src/pages/CotacaoMultiCanal.tsx` |
| `dashboard-cotacoes-valor-r` | type=number | `src/pages/DashboardCotacoes.tsx` |
| `dashboard-cotacoes-prazo-dias` | type=number | `src/pages/DashboardCotacoes.tsx` |
| `envios-previsao` | type=date | `src/pages/Envios.tsx` |
| `envios-peso` | type=number, min=0, step=0.001 | `src/pages/Envios.tsx` |
| `envios-volumes` | type=number, min=1, step=1 | `src/pages/Envios.tsx` |
| `envios-comprimento` | type=number, min=0, step=0.1 | `src/pages/Envios.tsx` |
| `envios-largura` | type=number, min=0, step=0.1 | `src/pages/Envios.tsx` |
| `envios-altura` | type=number, min=0, step=0.1 | `src/pages/Envios.tsx` |
| `exportacao-dados-data-inicial` | type=date | `src/pages/ExportacaoDados.tsx` |
| `exportacao-dados-data-final` | type=date | `src/pages/ExportacaoDados.tsx` |
| `fatura-emissao` | type=date | `src/pages/FaturasTransportadora.tsx` |
| `fatura-vencimento` | type=date | `src/pages/FaturasTransportadora.tsx` |
| `contestacao-email` | type=email | `src/pages/FaturasTransportadora.tsx` |
| `contestacao-assunto` | readOnly | `src/pages/FaturasTransportadora.tsx` |
| `forn-contato-email` | type=email | `src/pages/FornecedoresForm.tsx` |
| `fretes-internos-form-previsao` | type=datetime-local | `src/pages/FretesInternosForm.tsx` |
| `fretes-internos-form-qtd-itens` | type=number, min=1 | `src/pages/FretesInternosForm.tsx` |
| `fretes-internos-form-xp-reward` | type=number, min=0 | `src/pages/FretesInternosForm.tsx` |
| `painel-s-l-a-critico-se-restar-horas` | type=number, min=0 | `src/pages/PainelSLA.tsx` |
| `painel-s-l-a-alto-se-restar-horas` | type=number, min=0 | `src/pages/PainelSLA.tsx` |
| `painel-s-l-a-medio-se-restar-horas` | type=number, min=0 | `src/pages/PainelSLA.tsx` |
| `painel-s-l-a-meta-de-otif` | type=number, min=0, max=100 | `src/pages/PainelSLA.tsx` |
| `teto` | type=number, min=1, step=0.01 | `src/pages/PedirCorrida.tsx` |
| `volumes` | type=number, min=1 | `src/pages/PedirCorrida.tsx` |
| `peso` | type=number, min=0.001, step=0.001 | `src/pages/PedirCorrida.tsx` |
| `profile-email` | disabled | `src/pages/Profile.tsx` |
| `transp-email` | type=email | `src/pages/TransportadorasForm.tsx` |
| `transp-score` | type=number, min=0, max=100 | `src/pages/TransportadorasForm.tsx` |
| `transp-prazo-medio` | type=number, min=0 | `src/pages/TransportadorasForm.tsx` |
| `limite` | type=number, min=1, max=500 | `src/pages/admin/BancoExterno.tsx` |
| `conciliacao-dialogs-periodo-inicio` | type=date | `src/pages/conciliacao/ConciliacaoDialogs.tsx` |
| `conciliacao-dialogs-periodo-fim` | type=date | `src/pages/conciliacao/ConciliacaoDialogs.tsx` |
| `cotacao-search-form-peso-kg` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |
| `cotacao-search-form-volumes` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |
| `cotacao-search-form-valor-mercadoria-r` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |
| `cotacao-search-form-comprimento-cm` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |
| `cotacao-search-form-largura-cm` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |
| `cotacao-search-form-altura-cm` | type=number | `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx` |

## G. Fórmulas e derivações (como valores são calculados)

### G.1 Colunas calculadas no banco

| Tabela | Coluna | Expressão |
|---|---|---|
| `mitigation_actions` | `otif_delta` | `COALESCE(otif_after,0) - COALESCE(otif_before,0)` |

### G.2 Views (consultas derivadas)

| View | SELECT |
|---|---|
| `v_prediction_accuracy` | `SELECT date_trunc('day', predicted_at)::date AS dia, risco, COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas, COUNT(*) FILTER (WHERE was_accurate = true) AS total_acertos, ROUND( (COUNT(*) FILTER (WHERE was_accurate = true)::numeric / NULLIF(COUNT(*) FILTER (WHERE confirmed_at I …` |
| `v_prediction_accuracy_by_carrier` | `SELECT COALESCE(transportadora, 'Sem transportadora') AS transportadora, risco, COUNT(*) AS total_predicoes, COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas, COUNT(*) FILTER (WHERE was_accurate = true) AS total_acertos, ROUND( 100.0 * COUNT(*) FILTER (WHERE was_accurate = true) …` |
| `v_prediction_accuracy_daily` | `SELECT DATE_TRUNC('day', predicted_at)::date AS dia, COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas, COUNT(*) FILTER (WHERE was_accurate = true) AS acertos, ROUND( 100.0 * COUNT(*) FILTER (WHERE was_accurate = true) / NULLIF(COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL), 0) …` |
| `v_prediction_accuracy_daily_carrier` | `SELECT DATE_TRUNC('day', predicted_at)::date AS dia, COALESCE(NULLIF(transportadora, ''), 'Sem transportadora') AS transportadora, COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas, COUNT(*) FILTER (WHERE was_accurate = true) AS acertos, ROUND( 100.0 * COUNT(*) FILTER (WHERE was_ …` |
| `evento_fila_motivos` | `select 'sem_destino'::text as motivo, null::text as destino, count(*)::bigint as quantidade, min(f.criado_em) as mais_antiga from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null group by 1 union all select 'entrega_morta', e.destino, count(*), min(e.proxi …` |
| `evento_fila_saude` | `select d.nome as destino, d.ativo, count(*) filter (where e.status = 'pendente') as pendentes, count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro, count(*) filter (where e.status = 'morto') as mortos, (select count(*) from public.evento_publicacao_falh …` |
| `evento_inbox_sem_tratador` | `select i.tipo, i.origem, count(*)::bigint as quantidade, min(i.recebido_em) as mais_antigo, max(i.recebido_em) as mais_recente from public.evento_inbox i where i.processado_em is null and (i.motivo = 'sem_tratador' or exists (select 1 from public.evento_inbox_erros x where x.evento_id = i.evento_id …` |
| `evento_rota_saude` | `select d.nome as destino, d.ativo, case when not d.ativo then 'desligado' when t.status is null then 'sem_teste' when t.status = 'entregue' then 'ok' when t.status in ('pendente', 'enviando') and t.ultimo_erro is null then 'aguardando' else 'falhando' end as situacao, t.pedido_em as ultimo_teste_em, …` |
| `evento_rota_entrada` | `select i.origem, max(i.recebido_em) as ultimo_teste_recebido_em, count(*)::bigint as testes_recebidos from public.evento_inbox i where i.tipo = 'kit.rota.teste' group by i.origem` |

### G.3 Funções de cálculo/decisão no código

- **FreteSobreNfPanel()** — `src/components/alertas/FreteSobreNfPanel.tsx`
  ```
  const { alertas, limites, setLimites, isLoading, isError, refetch } = useFreteSobreNf(); const semLeitura = isError && alertas.length === 0; const criticos = alertas.filter((a) => a.severidade === "critico").length; const porMes = agruparFreteSobreNfPorMes(alertas); const exportar = async () => { await exportToPDF( porMes.map((m) => ({ Mes: m.mes, Ocorrencias: m.total, Criticos: m.criticos, "Pior percentual": `${m.pior_percentual.toFixed(1)}%`, })), ["Mes", "Ocorrencias", "Criticos", "Pior perce …
  ```
- **generateManifestoPDF()** — `src/components/coletas/PickupDetailsDialog.tsx`
  ```
  playSuccess(); const [{ jsPDF }, { default: autoTable }] = await Promise.all([ import("jspdf"), import("jspdf-autotable"), ]); const doc = new jsPDF(); // Header doc.setFillColor(31, 41, 55); doc.rect(0, 0, 210, 40, "F"); doc.setTextColor(255, 255, 255); doc.setFontSize(22); doc.text("MANIFESTO DE COLETA NEXUS", 20, 25); doc.setFontSize(10); doc.text(`ID DO PROTOCOLO: ${pickup.numero_coleta}`, 20, 33); // Body doc.setTextColor(0, 0, 0); doc.setFontSize(14); doc.text("DADOS DA OPERAÇÃO", 20, 55); …
  ```
- **calcularDivergencia(pickup: Pick<Coleta, "qtd_volumes" | "peso_estimado_kg">, qtdRecebida: number, pesoEfetivo: number,)** — `src/components/coletas/conferenciaDeColeta.ts`
  ```
  volumes: boolean; peso: boolean
  ```
- **gerarCodigoErro()** — `src/components/common/ErrorBoundary.tsx`
  ```
  return crypto.randomUUID().split("-")[0].toUpperCase();
  ```
- **aplicarCaixa(caixa: CaixaPadrao, sugeridos: number | null)** — `src/components/freight/RodonavesQuotation.tsx`
  ```
  const quantos = sugeridos ?? (parseInt(form.volumes) || 1); setDims({ lengthCm: String(caixa.comprimento_cm), widthCm: String(caixa.largura_cm), heightCm: String(caixa.altura_cm), quantity: String(quantos), }); setForm((prev) => ({ ...prev, volumes: String(quantos), peso: caixa.peso_kg ? String(pesoDosVolumes(caixa.peso_kg, quantos)) : prev.peso, }));
  ```
- **formatCurrency(value: number)** — `src/components/freight/SmartCarrierSelector.tsx`
  ```
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", }).format(value);
  ```
- **aplicarRumo(svg: SVGElement, heading: number | undefined)** — `src/components/map/mapboxMarkers.ts`
  ```
  if (typeof heading === "number" && Number.isFinite(heading)) { svg.style.transform = `rotate(${heading}deg)`; }
  ```
- **validateReverseForm()** — `src/components/melhorenvio/MECarrinhoPanel.tsx`
  ```
  const errors: Record<string, string> = {}; if (!reverseForm.service.trim()) errors["service"] = "ID do serviço é obrigatório"; if (!reverseForm.from_name.trim()) errors["from_name"] = "Nome é obrigatório"; if (!reverseForm.from_postal_code.replace(/\D/g, "").trim()) errors["from_postal_code"] = "CEP é obrigatório"; if (!reverseForm.from_address.trim()) errors["from_address"] = "Endereço é obrigatório"; if (!reverseForm.from_number.trim()) errors["from_number"] = "Número é obrigatório"; if (!reve …
  ```
- **validateAddressForm(form: AddressFormValues, prefix: "sender" | "to", opts: { requirePostalCode?: boolean } = {},)** — `src/components/melhorenvio/MECartValidation.ts`
  ```
  const errors: Record<string, string> = {}; collectRequiredErrors(form, prefix, errors); collectOptionalFormatErrors(form, prefix, errors); if (opts.requirePostalCode && !(form.postal_code ?? "").trim()) { errors[`${prefix}_postal_code`] = "CEP é obrigatório"; } return errors;
  ```
- **validateCartForms(sender: AddressFormValues, receiver: AddressFormValues,)** — `src/components/melhorenvio/MECartValidation.ts`
  ```
  return { ...validateAddressForm(sender, "sender"), ...validateAddressForm(receiver, "to", { requirePostalCode: true }), };
  ```
- **validarChaveNfe(chave: string)** — `src/components/melhorenvio/MECartValidation.ts`
  ```
  const limpa = normalizarChaveNfe(chave); if (!limpa) return "Chave da NF-e é obrigatória"; if (!/^\d{6}[0-9A-Z]{12}\d{26}$/.test(limpa)) { return "A chave da NF-e tem 44 dígitos"; } let soma = 0; for (let i = 0; i < 43; i++) { soma += (limpa.charCodeAt(42 - i) - 48) * (2 + (i % 8)); } const resto = 11 - (soma % 11); const digito = resto >= 10 ? 0 : resto; return digito === Number(limpa[43]) ? null : "Chave da NF-e inválida: confira os dígitos";
  ```
- **aplicarCaixa(i: number, caixa: CaixaPadrao, sugeridos: number | null,)** — `src/components/melhorenvio/MECotacaoPanel.tsx`
  ```
  
  ```
- **lerValorME(valor: unknown)** — `src/components/melhorenvio/saldo.ts`
  ```
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null; if (typeof valor !== "string" || !valor.trim()) return null; const texto = valor.trim(); const numero = Number( texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto, ); return Number.isFinite(numero) ? numero : null;
  ```
- **somarFretes(itens: Array<{ price?: unknown }>)** — `src/components/melhorenvio/saldo.ts`
  ```
  const centavos = itens.reduce( (soma, item) => soma + Math.round((lerValorME(item.price) ?? 0) * 100), 0, ); return centavos / 100;
  ```
- **paraValores(item: RewardItem | null)** — `src/components/rewards/RewardItemFormDialog.tsx`
  ```
  return { name: item?.name ?? "", description: item?.description ?? "", coins_cost: String(item?.coins_cost ?? 100), stock: item?.stock == null ? "" : String(item.stock), category: item?.category ?? "geral", icon: item?.icon ?? "Gift", rarity: item?.rarity ?? "common", available: item?.available ?? true, };
  ```
- **validar(v: Valores)** — `src/components/rewards/RewardItemFormDialog.tsx`
  ```
  erros: Erros; dados: RewardItemDados
  ```
- **cepValido(cep: string)** — `src/components/rodonaves/RTECoberturaCliente.tsx`
  ```
  cep.replace(/\D/g, "").length === 8;
  ```
- **aplicar()** — `src/components/shipping/ImportarXmlCte.tsx`
  ```
  if (!dados) return; if (!transportadoraId) { toast.error("A entrega nao tem transportadora — o CT-e precisa de uma."); return; } setSalvando(true); try { const { data: vigentes, error: erroVigente } = await supabase .from("envios_transportadora") .select("id") .eq("entrega_id", entregaId) .is("cancelado_em", null) .is("deleted_at", null) .order("created_at", { ascending: false }) .limit(1); if (erroVigente) throw new Error(erroVigente.message); const payload: Json = { origem: "xml_cte", cfop: da …
  ```
- **aplicar()** — `src/components/shipping/ImportarXmlNfe.tsx`
  ```
  if (!dados) return; setSalvando(true); try { const { error, count } = await supabase .from("entregas") .update( { chave_nfe: dados.chave, valor_nf: dados.valor_total, volumes: dados.volumes, peso_kg: dados.peso_bruto_kg, updated_at: new Date().toISOString(), }, { count: "exact" }, ) .eq("id", entregaId); if (error) throw new Error(error.message); assertGravou(count, "Aplicar o XML da NF-e"); toast.success("Dados da NF-e gravados na entrega."); setDados(null); onAplicado?.(); } catch (e) { const …
  ```
- **scoreColor(score: number)** — `src/features/db-observability/components/GlobalHealthScoreCard.tsx`
  ```
  if (score >= 90) return "text-emerald-600"; if (score >= 75) return "text-sky-600"; if (score >= 60) return "text-amber-600"; return "text-destructive";
  ```
- **ScoreMetric({ icon, label, value, weight, detail, }: { icon: React.ReactNode; label: string; value: number; weight: number; detail?:)** — `src/features/db-observability/components/GlobalHealthScoreCard.tsx`
  ```
  return ( <div className="rounded-lg border bg-card p-3 space-y-1"> <div className="flex items-center justify-between text-xs text-muted-foreground"> <span className="flex items-center gap-1">{icon} {label}</span> <span className="text-xs">peso {weight}%</span> </div> <div className={`text-2xl font-semibold ${scoreColor(value)}`}> {Number(value).toFixed(1)} </div> {detail && <p className="text-xs text-muted-foreground">{detail}</p>} </div> );
  ```
- **recalcularSlo(dia: string)** — `src/features/db-observability/hooks/useRecalcularSlo.ts`
  ```
  const { data, error } = await supabase.rpc( "compute_db_slo_for" as never, { p_day: dia } as never, ); if (error) throw error as Error; const linha = data as unknown as SloDaily | null; return linha?.day ? linha : null;
  ```
- **calcularIndicadores(eventos: EventoNavegacaoBruto[], fluxos: Fluxo[] = FLUXOS, limite = LIMITE_PADRAO,)** — `src/features/telemetria/calcularIndicadores.ts`
  ```
  return { voltarPorTela: voltarPorTela(eventos, limite), abandonoPorEtapa: abandonoPorEtapa(eventos, fluxos), tempoPrimeiraAcao: tempoPrimeiraAcao(eventos, limite), repeticaoDeClique: repeticaoDeClique(eventos, limite), erroPorCampo: erroPorCampo(eventos, limite), conclusaoPorFluxo: conclusaoPorFluxo(eventos, fluxos), porDispositivo: { celular: resumoDispositivo(eventos, "celular"), computador: resumoDispositivo(eventos, "computador"), }, };
  ```
- **generateChallenge()** — `src/hooks/auth/useWebAuthn.tsx`
  ```
  const array = new Uint8Array(32); crypto.getRandomValues(array); return base64URLEncode(array.buffer);
  ```
- **calcularTotalPages(count: number | null, currentPage: number, linhas: number, pageSize: number)** — `src/hooks/common/useServerPagination.ts`
  ```
  if (count === null) return currentPage + (linhas === pageSize ? 1 : 0); return Math.max(1, Math.ceil(count / pageSize));
  ```
- **validateMagicBytes(file: File)** — `src/hooks/data/useDocumentUpload.ts`
  ```
  // readHeaderHex preenche cada byte com 2 digitos: sem isso um byte < 0x10 // encurtaria o cabecalho e a comparacao daria falso-negativo. const header = await readHeaderHex(file, 4); return matchesMagicBytes(header, file.type);
  ```
- **scoreCalculado(bruto: number | null | undefined)** — `src/hooks/gamification/useGamification.ts`
  ```
  if (bruto === null || bruto === undefined) return null; const n = Number(bruto); if (!Number.isFinite(n) || n <= 0) return null; return n;
  ```
- **parseValorEstorno(texto: string)** — `src/hooks/logistics/logisticaReversaForm.ts`
  ```
  const bruto = texto.trim(); if (bruto === "") return { ok: true, valor: null }; const normalizado = bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto; if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) { return { ok: false, erro: "Valor de estorno inválido. Use um número positivo com até 2 casas decimais.", }; } const valor = Number(normalizado); if (valor > VALOR_ESTORNO_MAXIMO) { return { ok: false, erro: "Valor de estorno acima do limite permitido." }; } return { ok: true, val …
  ```
- **lerFreteEmReais(texto: string,)** — `src/hooks/logistics/useApurarFreteFinal.ts`
  ```
  ok: true; valor: number
  ```
- **coordenadaValida(lat: number | null | undefined, lon: number | null | undefined,)** — `src/hooks/logistics/useClimaAtual.ts`
  ```
  return ( typeof lat === "number" && typeof lon === "number" && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 );
  ```
- **calculateQuotations(request: QuotationRequest & { event_type?: string },)** — `src/hooks/logistics/useFreightQuotation.tsx`
  ```
  if (!tabelasFrete || tabelasFrete.length === 0) return []; // Fetch selection rules for specific event type if provided const { data: selectionRules } = await ( supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: ( k: string, v: string, ) => { eq: ( k: string, v: boolean, ) => { maybeSingle: () => Promise<{ data: { price_weight?: string; time_weight?: string; max_sla_days?: number; } | null; }>; }; }; }; }; } ) .from("freight_selection_rules") .select("*") .eq("event_typ …
  ```
- **totalizarItens(itens: ItemDoRegistro[])** — `src/hooks/logistics/useItensDoRegistro.ts`
  ```
  let quantidade = 0; let peso = 0; let temPeso = false; for (const item of itens) { quantidade += item.quantidade; if (item.pesoKg !== null) { peso += item.pesoKg; temPeso = true; } } return { linhas: itens.length, quantidade, pesoKg: temPeso ? peso : null, };
  ```
- **calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number,)** — `src/hooks/logistics/useLalamoveTracking.tsx`
  ```
  const R = 6371e3; // Earth radius in meters const φ1 = (lat1 * Math.PI) / 180; const φ2 = (lat2 * Math.PI) / 180; const Δφ = ((lat2 - lat1) * Math.PI) / 180; const Δλ = ((lng2 - lng1) * Math.PI) / 180; const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2); const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); return R * c; // Distance in meters
  ```
- **calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number,)** — `src/hooks/logistics/useTrackingAnalytics.tsx`
  ```
  const R = 6371; // Earth radius in km const φ1 = (lat1 * Math.PI) / 180; const φ2 = (lat2 * Math.PI) / 180; const Δφ = ((lat2 - lat1) * Math.PI) / 180; const Δλ = ((lng2 - lng1) * Math.PI) / 180; const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2); const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); return R * c;
  ```
- **calcDiasAtraso(previsao: string | null, status: string)** — `src/hooks/logistics/useUnifiedTracking.tsx`
  ```
  if ( !previsao || ["entregue", "finalizado", "cancelado", "extraviado"].includes(status) ) return 0; const diff = Math.ceil( (Date.now() - new Date(previsao).getTime()) / (1000 * 60 * 60 * 24), ); return Math.max(0, diff);
  ```
- **invalidate()** — `src/hooks/security/useFeatureFlags.tsx`
  ```
  void queryClient.invalidateQueries({ queryKey: FEATURE_FLAGS_QUERY_KEY });
  ```
- **invalidar(chave: readonly unknown[])** — `src/hooks/security/useGeoBlocking.ts`
  ```
  
  ```
- **validarRegraGeo(input: GeoBlockingRuleInput)** — `src/hooks/security/useGeoBlockingRules.ts`
  ```
  if (!/^[A-Za-z]{2}$/.test(input.country_code.trim())) { return "O código do país deve ter 2 letras (ISO), ex.: BR"; } if (input.country_name.trim().length < 2) return "Informe o nome do país"; if (input.country_name.trim().length > 80) return "O nome do país deve ter até 80 caracteres"; if (input.rule_type !== "allow" && input.rule_type !== "block") return "Escolha o tipo da regra"; if (input.description.trim().length > 300) return "A descrição deve ter até 300 caracteres"; return null;
  ```
- **lerValorJson(texto: string,)** — `src/hooks/system/useParametrosDeNegocio.ts`
  ```
  ok: true; valor: Json
  ```
- **escreverValorJson(valor: Json)** — `src/hooks/system/useParametrosDeNegocio.ts`
  ```
  return JSON.stringify(valor, null, 2);
  ```
- **validarAlertaCusto(form: AlertaCustoFormValues,)** — `src/lib/alertaCustoValidacao.ts`
  ```
  ok: true; payload: AlertaCustoEdicao
  ```
- **validarOrigem(form: Formulario,)** — `src/lib/cadastrosCotacao.ts`
  ```
  const erros: Record<string, string> = {}; const nome = (form.nome ?? "").trim(); const uf = (form.uf ?? "").trim().toUpperCase(); const cep = somenteDigitos(form.cep ?? ""); const cnpj = somenteDigitos(form.cnpj ?? ""); if (!nome) erros.nome = "Informe o nome da origem"; if (!/^[A-Z]{2}$/.test(uf)) erros.uf = "Escolha a UF"; if (!validarCep(cep)) erros.cep = "CEP deve ter 8 dígitos"; if (cnpj.length !== 14 || !documentoValido(cnpj)) { erros.cnpj = "CNPJ inválido: confira os 14 dígitos"; } if (Ob …
  ```
- **validarCaixa(form: Formulario,)** — `src/lib/cadastrosCotacao.ts`
  ```
  const erros: Record<string, string> = {}; const nome = (form.nome ?? "").trim(); if (!nome) erros.nome = "Informe o nome da caixa"; // Limites das colunas do banco: numeric(6,1) nas medidas, numeric(8,3) no peso. const medida = (campo: string) => { const valor = numero(form[campo]); if (valor === null || valor < 0.1 || valor > 99999) { erros[campo] = "Informe um valor maior que zero, em cm"; return 0; } return valor; }; const comprimento_cm = medida("comprimento_cm"); const largura_cm = medida(" …
  ```
- **numeroValido(bruto: string | undefined, min: number, max: number)** — `src/lib/centroDistribuicao.ts`
  ```
  if (bruto === undefined || bruto === null) return null; const texto = String(bruto).trim(); if (texto === "") return null; const valor = Number(texto); if (!Number.isFinite(valor)) return null; if (valor < min || valor > max) return null; return valor;
  ```
- **generateCSVTemplate(columns: { key: string; label: string; example?: string }[],)** — `src/lib/csvImporter.ts`
  ```
  const headers = columns.map((c) => c.label).join(","); const examples = columns.map((c) => c.example || "").join(","); return `${headers}\n${examples}`;
  ```
- **validarRecebedor(nome: string)** — `src/lib/entregaRecebedor.ts`
  ```
  const valor = nome.trim(); if (!valor) return { ok: false, erro: "Informe o nome de quem recebeu." }; if (valor.length > RECEBEDOR_MAX) { return { ok: false, erro: `O nome deve ter no máximo ${RECEBEDOR_MAX} caracteres.`, }; } return { ok: true, valor };
  ```
- **formatCurrency(value: NumberInput)** — `src/lib/formatters.ts`
  ```
  // NaN e Infinity precisam do mesmo traco do vazio: uma divisao por zero em // qualquer KPI fazia o card mostrar "R$ NaN" para o usuario. if (value === null || value === undefined || !Number.isFinite(value)) return "-"; return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", }).format(value);
  ```
- **formatMoneyAmount(value: NumberInput, decimals: number = 2,)** — `src/lib/formatters.ts`
  ```
  if (value === null || value === undefined || !Number.isFinite(value)) return "-"; return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, }).format(value);
  ```
- **gerarInsightsFrete(fonte: FonteInsights)** — `src/lib/freightForecast.ts`
  ```
  return [ insightTendencia(fonte.variacaoProjetada), insightAbusivos(fonte.abusivos), insightConsolidacao(fonte.consolidacao), insightTransportadora(fonte.melhorTransportadora), ].filter((i): i is InsightFrete => i !== null);
  ```
- **avaliarFreteSobreNf(entrega: EntregaFreteNf, limites: Record<TipoFrete, number> = LIMITES_PADRAO_FRETE_SOBRE_NF,)** — `src/lib/freteSobreNf.ts`
  ```
  const frete = Number(entrega.valor_frete ?? 0); const nf = Number(entrega.valor_nf ?? 0); if (frete <= 0 || nf <= 0) return null; const percentual = (frete / nf) * 100; const limite = limiteDoTipo(entrega.tipo_frete, limites); let severidade: SeveridadeFreteSobreNf = "ok"; if (percentual > limite * 2) severidade = "critico"; else if (percentual > limite) severidade = "atencao"; return { percentual, limite, excedido: percentual > limite, severidade, };
  ```
- **agruparFreteSobreNfPorMes(itens: Array<{ created_at?: string | null; percentual: number; severidade: SeveridadeFreteSobreNf; }>,)** — `src/lib/freteSobreNf.ts`
  ```
  const mapa = new Map<string, LinhaMensalFreteSobreNf>(); itens.forEach((i) => { if (!i.created_at) return; const d = new Date(i.created_at); if (Number.isNaN(d.getTime())) return; const mes = d.toISOString().slice(0, 7); const atual = mapa.get(mes) ?? { mes, total: 0, criticos: 0, pior_percentual: 0, }; atual.total += 1; if (i.severidade === "critico") atual.criticos += 1; if (i.percentual > atual.pior_percentual) { atual.pior_percentual = i.percentual; } mapa.set(mes, atual); }); return Array.f …
  ```
- **podeVoltarParaEtapa(indice: number, etapaAtual: number, importando: boolean,)** — `src/lib/importacaoMassa.ts`
  ```
  return !importando && indice < etapaAtual && indice <= ULTIMA_ETAPA_DE_CONFIGURACAO;
  ```
- **gerarRequestId()** — `src/lib/requestId.ts`
  ```
  const api = globalThis.crypto; if (typeof api?.randomUUID === "function") return api.randomUUID(); if (typeof api?.getRandomValues === "function") { const bytes = api.getRandomValues(new Uint8Array(16)); return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""); } return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 12)}`;
  ```
- **mascararValor(valor: unknown, profundidade = 0)** — `src/lib/sentryPrivacidade.ts`
  ```
  if (typeof valor === 'string') return mascararTexto(valor); if (valor === null || typeof valor !== 'object') return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]'; if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1)); const saida: Record<string, unknown> = {}; for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) { saida[chave] = CHAVES_SECRETAS.test(chave) ? '[oculto]' : mascararValor(item, profundidade + 1); } r …
  ```
- **aplicar(valor: number, percentual: number)** — `src/lib/simuladorReajuste.ts`
  ```
  const seguro = Math.max(-100, numero(percentual)); return centavos(numero(valor) * (1 + seguro / 100));
  ```
- **podeTransicionarEntrega(de: EntregaStatus, para: EntregaStatus,)** — `src/lib/statusTransitions.ts`
  ```
  // `cancelada` nao esta no mapa do banco: transicao para ela nao e oferecida. const doMapa = TRANSICOES_ENTREGA as Partial< Record<EntregaStatus, EntregaStatus[]> >; return doMapa[de]?.includes(para) ?? false;
  ```
- **podeTransicionarColeta(de: ColetaStatus, para: ColetaStatus,)** — `src/lib/statusTransitions.ts`
  ```
  const doMapa = TRANSICOES_COLETA as Partial< Record<ColetaStatus, ColetaStatus[]> >; return doMapa[de]?.includes(para) ?? false;
  ```
- **limparValorEnv(bruto: string | undefined | null)** — `src/lib/supabaseEnv.ts`
  ```
  if (bruto === undefined || bruto === null) return ""; let texto = String(bruto).trim(); // remove aspas simples ou duplas que envolvem o valor inteiro while ( texto.length >= 2 && ((texto.startsWith('"') && texto.endsWith('"')) || (texto.startsWith("'") && texto.endsWith("'"))) ) { texto = texto.slice(1, -1).trim(); } // barra final quebra a montagem de `${URL}/functions/v1/...` while (texto.endsWith("/")) { texto = texto.slice(0, -1); } return texto;
  ```
- **coordenadaValida(lat: number, lng: number)** — `src/lib/trajetoMotorista.ts`
  ```
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
  ```
- **validateCNPJDigits(cnpj: string)** — `src/lib/validations.ts`
  ```
  const numbers = cnpj.replace(/\D/g, ""); if (numbers.length !== 14) return false; // Check for known invalid patterns if (/^(\d)\1+$/.test(numbers)) return false; // Calculate first check digit let sum = 0; let weight = 5; for (let i = 0; i < 12; i++) { sum += parseInt(numbers[i]) * weight; weight = weight === 2 ? 9 : weight - 1; } let remainder = sum % 11; const digit1 = remainder < 2 ? 0 : 11 - remainder; if (parseInt(numbers[12]) !== digit1) return false; // Calculate second check digit sum = …
  ```
- **valorEmReais(valor: string | null)** — `src/lib/xmlCte.ts`
  ```
  if (valor === null) return null; let s = valor.trim().replace(/[^\d.,-]/g, ""); if (!s) return null; const virgula = s.lastIndexOf(","); const ponto = s.lastIndexOf("."); if (virgula > -1 && ponto > -1) { s = virgula > ponto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); } else if (virgula > -1) { s = s.replace(".", "").replace(",", "."); } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ""); } const n = Number(s); return Number.isFinite(n) ? n : null;
  ```
- **valorEmReais(valor: string | null)** — `src/lib/xmlNfe.ts`
  ```
  if (valor === null) return null; let s = valor.trim().replace(/[^\d.,-]/g, ""); if (!s) return null; const virgula = s.lastIndexOf(","); const ponto = s.lastIndexOf("."); if (virgula > -1 && ponto > -1) { s = virgula > ponto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); } else if (virgula > -1) { s = s.replace(".", "").replace(",", "."); } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ""); } const n = Number(s); return Number.isFinite(n) ? n : null;
  ```
- **pesoTaxavel(input: Pick< CotacaoBraspressInput, "pesoKg" | "volumes" | "medidas" | "fatorCubagem" >,)** — `src/lib/braspress/cotacaoBraspress.ts`
  ```
  real: number; cubado: number; taxavel: number; pagaVolume: boolean
  ```
- **validadeEmIso(validade: string | null)** — `src/lib/braspress/cotacaoBraspress.ts`
  ```
  const texto = validade?.trim() ?? ""; // dd/mm/aaaa vira aaaa-mm-dd; o resto do texto segue igual. const iso = texto.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, "$3-$2-$1"); const dia = iso.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null; // `Date` aceita 31/02 e rola para março: só vale o dia que volta igual. const calendario = new Date(`${dia}T00:00:00Z`); if (Number.isNaN(calendario.getTime())) return null; if (!calendario.toISOString().startsWith(dia)) return null; const resto = is …
  ```
- **podeDesenharNoMapa(dado: DadoComOrigem, mapa: ProvedorDeMapa,)** — `src/lib/maps/licenca.ts`
  ```
  if (dado.provedor === "google" && mapa !== "google") { return { recusado: true, motivo: `Dado do ${NOMES.google} nao pode ser desenhado no ${NOMES[mapa]}: ` + "os termos do Google Maps Platform proibem uso fora do produto Google.", }; } return { recusado: false };
  ```
- **computeROI(records: readonly MitigationRecord[])** — `src/lib/predictions/mitigationROI.ts`
  ```
  const map = new Map<RootCauseCategory, MitigationRecord[]>(); for (const r of records) { if (r.status !== "concluida") continue; if (r.otif_delta == null || !Number.isFinite(r.otif_delta)) continue; const list = map.get(r.category) ?? []; list.push(r); map.set(r.category, list); } const byCategory: CategoryROI[] = []; let totalDelta = 0; let totalMeasured = 0; for (const [category, list] of map.entries()) { const deltas = list.map((r) => r.otif_delta as number); const sum = deltas.reduce((a, b) …
  ```
- **scoreImpact(bucket: CategoryBucket, maxCount: number, maxHours: number,)** — `src/lib/predictions/mitigationRecommender.ts`
  ```
  const safeMaxCount = Math.max(1, maxCount); const safeMaxHours = Math.max(1, maxHours); const freq = bucket.count / safeMaxCount; const sev = bucket.totalDelayHours / safeMaxHours; const score = freq * 0.7 + sev * 0.3; return Math.round(Math.min(1, Math.max(0, score)) * 100);
  ```
- **rerankByROI(suggestions: readonly MitigationSuggestion[], roi: ROIReport | null | undefined,)** — `src/lib/predictions/mitigationRecommender.ts`
  ```
  const roiByCategory = new Map< RootCauseCategory, { avgDelta: number; measured: number } >(); if (roi) { for (const c of roi.byCategory) { roiByCategory.set(c.category, { avgDelta: c.avgDelta, measured: c.measuredActions, }); } } const ranked: RankedMitigation[] = suggestions.map((s) => { const hist = roiByCategory.get(s.category); let adjustment = 0; if (hist && hist.measured > 0 && Number.isFinite(hist.avgDelta)) { // Clamp delta em [-10, +10] pts OTIF → escala p/ [-30, +30] const clamped = Ma …
  ```
- **canDispatch(action: string)** — `src/lib/rodonaves/actionScope.ts`
  ```
  const capability = getCapability(action); if (!capability) return true; if (capability.status === "bloqueado") return Boolean(capability.fallback); // `instavel` (defeito conhecido na RTE) e `offline` (gateway morto) ficam // impedidos: o botão mostra o motivo em vez de falhar em runtime. return capability.status === "liberado" || capability.status === "nao_testado";
  ```
- **aplicarLiberacoes(matriz: readonly RTECapability[], liberacoes: readonly LiberacaoObservada[],)** — `src/lib/rodonaves/actionScope.ts`
  ```
  if (liberacoes.length === 0) return matriz; const porAcao = new Map(liberacoes.map((l) => [l.action, l])); return matriz.map((capability) => { const liberacao = porAcao.get(capability.action); if (!liberacao) return capability; return { action: capability.action, gateway: capability.gateway, status: liberacao.status, escopo: capability.escopo, note: liberacao.note ?? capability.note, }; });
  ```
- **canDispatchCom(matriz: readonly RTECapability[], action: string, liberacoes: readonly LiberacaoObservada[],)** — `src/lib/rodonaves/actionScope.ts`
  ```
  if (liberacoes.length === 0) return canDispatch(action); const efetiva = aplicarLiberacoes(matriz, liberacoes).find( (c) => c.action === action, ); if (!efetiva) return canDispatch(action); if (efetiva.status === "bloqueado") return Boolean(efetiva.fallback); return efetiva.status === "liberado" || efetiva.status === "nao_testado";
  ```
- **validarColetaManual(campos: CamposColetaManual,)** — `src/lib/rodonaves/coletaManual.ts`
  ```
  const erros: string[] = []; if (!preenchido(campos.senderTaxId)) { erros.push("O remetente e obrigatorio"); } else if (soDigitos(campos.senderTaxId).length !== 11 && soDigitos(campos.senderTaxId).length !== 14) { erros.push("CNPJ/CPF do remetente incompleto"); } if (!preenchido(campos.recipientTaxId)) { erros.push("O tomador e obrigatorio"); } else if (soDigitos(campos.recipientTaxId).length !== 11 && soDigitos(campos.recipientTaxId).length !== 14) { erros.push("CNPJ/CPF do tomador incompleto"); …
  ```
- **computeDrift(points: LatencyTrendPoint[])** — `src/lib/rodonaves/latencyTrend.ts`
  ```
  if (points.length < 2) return 0; const half = Math.floor(points.length / 2); const first = points.slice(0, half); const second = points.slice(half); const mean = (list: LatencyTrendPoint[]) => list.reduce((sum, p) => sum + p.avgLatencyMs, 0) / list.length; const before = mean(first); const after = mean(second); if (before <= 0) return after > 0 ? 100 : 0; return ((after - before) / before) * 100;
  ```
- **valorDe(campo: keyof LinhaDoLote)** — `src/lib/rodonaves/loteCotacao.ts`
  ```
  const indice = indices.get(campo); return indice === undefined ? undefined : celulas[indice]?.trim();
  ```
- **applyAlerts(previous: AlertState[], alerts: SLOAlert[],)** — `src/lib/rodonaves/sloAlerts.ts`
  ```
  const map = new Map<string, AlertState>(); for (const state of previous) { if (state?.gateway) map.set(state.gateway, state); } for (const alert of alerts) { map.set(alert.gateway, { gateway: alert.gateway, severity: alert.severity, firedAt: alert.firedAt, }); } return Array.from(map.values()).sort((a, b) => a.gateway.localeCompare(b.gateway), );
  ```
- **resolveTaxableWeight(declaredKg: number, dimensions: Dimensions, factor: number,)** — `src/lib/rodonaves/taxableWeight.ts`
  ```
  const declared = positive(declaredKg); const cubic = cubicWeightKg(dimensions, factor); const volumeM3 = (positive(dimensions.lengthCm) * positive(dimensions.widthCm) * positive(dimensions.heightCm) * positive(dimensions.quantity)) / 1_000_000; const taxableKg = Math.max(declared, cubic); const billedByCubage = cubic > declared; const surchargePercent = billedByCubage && declared > 0 ? Math.round(((cubic - declared) / declared) * 1000) / 10 : 0; return { declaredKg: declared, cubicKg: cubic, tax …
  ```
- **comValidacao(caixaId: string, schema: typeof clienteSchema | typeof camposDeFormatoCliente, gravar: ()** — `src/pages/Clientes.tsx`
  ```
  void,
  ```
- **taxaNoPeriodo(lista: Coleta[], pred: (c: Coleta)** — `src/pages/Coletas.tsx`
  ```
  boolean,
  ```
- **calcularVariacaoSemanal(coletas: Coleta[])** — `src/pages/Coletas.tsx`
  ```
  variacaoOtif: number | null; variacaoDivergencia: number | null;
  ```
- **setValorMercadoria(v: string)** — `src/pages/CotacaoMultiCanal.tsx`
  ```
  
  ```
- **emailValido(email: string)** — `src/pages/CotacaoMultiCanal.tsx`
  ```
  if (!email || /[\s<>]/.test(email)) return false; const arroba = email.indexOf("@"); if (arroba <= 0 || arroba !== email.lastIndexOf("@")) return false; const dominio = email.slice(arroba + 1); return dominio.includes(".") && dominio.length > 2;
  ```
- **comValidacao(caixaId: string, schema: typeof fornecedorSchema | typeof camposDeFormatoFornecedor, gravar: ()** — `src/pages/Fornecedores.tsx`
  ```
  void,
  ```
- **FretesInternos()** — `src/pages/FretesInternos.tsx`
  ```
  const qc = useQueryClient(); // Etapa 067: criar e editar moram na URL (?novo-frete / ?frete), entao o // Voltar fecha o modal e o link do formulário pode ser colado. const { isOpen: isCreateOpen, open: setIsCreateOpen, close: setIsCreateOpenFalse, } = useDialogQueryParam("novo-frete"); const { isOpen: isEditOpen, open: setIsEditOpen, close: setIsEditOpenFalse, } = useDialogQueryParam("frete"); const [isViewOpen, setIsViewOpen] = useState(false); const [isDeleteOpen, setIsDeleteOpen] = useState( …
  ```
- **comValidacao(caixaId: string, schema: typeof freteInternoSchema | typeof camposDeFormatoFrete, gravar: ()** — `src/pages/FretesInternos.tsx`
  ```
  void,
  ```
- **comValidacao(caixaId: string, gravar: ()** — `src/pages/Ocorrencias.tsx`
  ```
  void) => {
  ```
- **Ranking()** — `src/pages/Ranking.tsx`
  ```
  const { user } = useAuth(); useGamification(); const [period, setPeriod] = useState<"weekly" | "monthly" | "all">("all"); const [levelFilter, setLevelFilter] = useState(""); const { data: leaderboard = [], isLoading, isError, error, refetch, } = useQuery({ queryKey: ["leaderboard", period], queryFn: async () => { const { data, error } = await supabase.rpc("get_leaderboard", { limit_count: 100, period_filter: period, }); if (error) throw error; return (data ?? []) as LeaderboardEntry[]; }, }); // …
  ```
- **generatePDF()** — `src/pages/RelatorioPDF.tsx`
  ```
  setGenerating(true); try { const { jsPDF: JsPDF, autoTable: autoTableFn } = await loadPdfLibs(); const doc = new JsPDF(); const { start, end } = getDateRange(); const periodoLabel = `${format(start, "dd/MM/yyyy")} a ${format(end, "dd/MM/yyyy")}`; // Header doc.setFontSize(20); doc.setTextColor(33, 33, 33); doc.text("Loggi Flow — Relatório", 14, 22); doc.setFontSize(10); doc.setTextColor(100, 100, 100); doc.text( `Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}`, 14, 30, ); …
  ```
- **generateEntregasReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório de Entregas", 14, 50); const total = data.length; const entregues = data.filter( (e) => e.status === "entregue" || e.status === "finalizado", ).length; const emTransito = data.filter((e) => ["despachado", "em_transito", "saiu_entrega"].includes(e.status), ).length; const custoTotal = data.reduce((s, e) => s + (e.valor_frete || 0), 0); doc.setFontSize(10); doc.text( `Total: ${total} | Entregues: ${entregues} | Em Trânsito: ${emTransito} | Custo Total: ${fo …
  ```
- **generateTransportadorasReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Performance de Transportadoras", 14, 50); const byTransp: Record< string, { name: string; total: number; entregues: number; custo: number } > = {}; data.forEach((e) => { const name = e.transportadora?.nome_fantasia || "Sem Transportadora"; if (!byTransp[name]) byTransp[name] = { name, total: 0, entregues: 0, custo: 0 }; byTransp[name].total++; if (e.status === "entregue" || e.status === "finalizado") byTransp[name].entregues++; byTransp[name].custo += e.valor_frete …
  ```
- **generateCustosReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório de Custos Logísticos", 14, 50); const custoTotal = data.reduce((s, e) => s + (e.valor_frete || 0), 0); const comFrete = data.filter((e) => e.valor_frete && e.valor_frete > 0); const custoMedio = comFrete.length > 0 ? custoTotal / comFrete.length : 0; const maiorFrete = Math.max(...comFrete.map((e) => e.valor_frete || 0), 0); doc.setFontSize(10); doc.text( `Custo Total: ${formatCurrency(custoTotal)} | Médio: ${formatCurrency(custoMedio)} | Maior: ${formatC …
  ```
- **generateSLAReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório SLA / OTIF", 14, 50); const entregues = data.filter( (e) => e.status === "entregue" || e.status === "finalizado", ); const noPrazo = entregues.filter((e) => { if (!e.previsao_entrega || !e.data_entrega_efetiva) return false; return new Date(e.data_entrega_efetiva) <= new Date(e.previsao_entrega); }); const otif = entregues.length > 0 ? (noPrazo.length / entregues.length) * 100 : 0; doc.setFontSize(10); doc.text( `OTIF: ${otif.toFixed(1)}% | No Prazo: ${no …
  ```
- **generateAuditoriaReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório de Auditoria Diária (Compliance)", 14, 50); const isAtrasado = (e: EntregaRow) => { if (!e.previsao_entrega) return false; return ( new Date(e.previsao_entrega) < new Date() && !["entregue", "finalizado"].includes(e.status) ); }; const ocorrencias = data.filter((e) => e.status === "ocorrencia"); const atrasados = data.filter(isAtrasado); const semTransportadora = data.filter((e) => !e.transportadora_id); doc.setFontSize(10); doc.text( `Alertas Críticos: $ …
  ```
- **invalidate()** — `src/pages/Transportadoras.tsx`
  ```
  
  ```
- **comValidacao(caixaId: string, gravar: ()** — `src/pages/Transportadoras.tsx`
  ```
  void) => {
  ```
- **limiteValido(texto: string)** — `src/pages/admin/BancoExterno.tsx`
  ```
  return Math.min(500, Math.max(1, Math.trunc(Number(texto)) || 50));
  ```
- **validateLoginIP(email: string,)** — `src/pages/auth/authUtils.ts`
  ```
  try { const data = await invokeEdge<ValidateLoginResult>("validate-login", { email, user_agent: navigator.userAgent, }); return data; } catch { return { allowed: true }; }
  ```
- **validarTrecho()** — `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx`
  ```
  const novos: { origemEstado?: string; destinoEstado?: string } = {}; if (!origemEstado) novos.origemEstado = "Escolha a UF de origem para cotar"; if (!destinoEstado) novos.destinoEstado = "Escolha a UF de destino para cotar"; setErrosTrecho(novos); if (novos.origemEstado) origemEstadoRef.current?.focus(); else if (novos.destinoEstado) destinoEstadoRef.current?.focus(); return Object.keys(novos).length === 0;
  ```
- **aplicarCaixa(caixa: CaixaPadrao, sugeridos: number | null)** — `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx`
  ```
  const quantos = sugeridos ?? (parseInt(volumes) || 1); setMedidaCm("comprimento", String(caixa.comprimento_cm)); setMedidaCm("largura", String(caixa.largura_cm)); setMedidaCm("altura", String(caixa.altura_cm)); if (sugeridos) setVolumes(String(sugeridos)); if (caixa.peso_kg) { setPesoKg(String(pesoDosVolumes(caixa.peso_kg, quantos))); }
  ```
- **RankingPodium({ top3 }: RankingPodiumProps)** — `src/pages/ranking/RankingPodium.tsx`
  ```
  if (top3.length === 0) return null; return ( <m.div className="relative overflow-hidden rounded-2xl border bg-gradient-to-b from-background to-muted/20 p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} > <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-warning/10 blur-3xl rounded-full" /> <div className="relative flex items-end justify-center gap-4 pt-4 pb-2"> {[1, 0, 2].map((pos) => { const user = top3[pos]; if (!user) return null; const Icon = podiumIcons[pos]; return …
  ```
- **hapticFeedback(intensity: 'light' | 'medium' | 'heavy' = 'light')** — `src/utils/haptics.ts`
  ```
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) { const patterns = { light: 10, medium: 20, heavy: 40 }; navigator.vibrate(patterns[intensity]); }
  ```
- **podeAvisarReagendamento(entrada: { jaEnviados: number; limite?: number; })** — `supabase/functions/_shared/avisoReagendamento.ts`
  ```
  const limite = entrada.limite ?? LIMITE_AVISOS_POR_ENVIO; if (!Number.isFinite(limite) || limite <= 0) return false; return (entrada.jaEnviados ?? 0) < limite;
  ```
- **validarPesoPorModal(args: { modal?: unknown; pesoKg: unknown; limiteAereoKg: number; })** — `supabase/functions/_shared/braspressLimites.ts`
  ```
  if (!ehModalAereo(args.modal)) return null; const peso = typeof args.pesoKg === "number" ? args.pesoKg : Number(args.pesoKg); if (!Number.isFinite(peso) || peso <= 0) return null; if (peso <= args.limiteAereoKg) return null; return `modal aéreo da Braspress aceita até ${quilos(args.limiteAereoKg)} kg e o pedido tem ${quilos(peso)} kg — cote no modal rodoviário`;
  ```
- **doisDigitos(valor: number)** — `supabase/functions/_shared/braspressTracking.ts`
  ```
  return String(valor).padStart(2, "0");
  ```
- **valorDaCredencial(supabase: Cliente, transportadoraId: string | null | undefined, chaveDeAmbiente: string,)** — `supabase/functions/_shared/carrierCredentialStore.ts`
  ```
  const achado = await credencialDaTransportadora( supabase, transportadoraId, chaveDeAmbiente, ); return achado.valor;
  ```
- **credenciaisDaTela(supabase: Cliente, slug: string,)** — `supabase/functions/_shared/carrierCredentialStore.ts`
  ```
  const chaves = chavesDaTela(slug); if (chaves.length === 0) return {}; const id = await idDaTransportadoraPorSlug(supabase, slug); if (!id) return {}; const pares = await Promise.all( chaves.map(async (chave) => { const { data, error } = await supabase.rpc( "transportadora_credencial_para_servidor", { p_transportadora_id: id, p_chave: chave }, ); return !error && typeof data === "string" && isSecretConfigured(data) ? [chave, data] as const : null; }), ); return Object.fromEntries(pares.filter((p …
  ```
- **credenciaisConfiguradas(slug: string, env: Record<string, string | undefined>,)** — `supabase/functions/_shared/carrierCredentials.ts`
  ```
  const chaves = chavesDeSegredo(slug); if (chaves.length === 0) return { configurado: false, faltando: [] }; const faltando = chaves.filter((chave) => !isSecretConfigured(env[chave])); return { configurado: faltando.length === 0, faltando };
  ```
- **faseValida(valor: string | null | undefined)** — `supabase/functions/_shared/carrierDicionarioCodigos.ts`
  ```
  return valor && FASES.has(valor) ? (valor as RTEPhase) : null;
  ```
- **categoriaValida(valor: string | null | undefined,)** — `supabase/functions/_shared/carrierDicionarioCodigos.ts`
  ```
  return valor && CATEGORIAS.has(valor) ? (valor as RTEExceptionCategory) : null;
  ```
- **severidadeValida(valor: string | null | undefined)** — `supabase/functions/_shared/carrierDicionarioCodigos.ts`
  ```
  return valor && SEVERIDADES.has(valor) ? (valor as RTESeverity) : null;
  ```
- **podeRepetir(operation: CarrierOperation)** — `supabase/functions/_shared/carrierRetry.ts`
  ```
  return !OPERACOES_ESCRITA.includes(operation);
  ```
- **validarOcorrenciaDeColeta(entrada: EntradaDaOcorrencia,)** — `supabase/functions/_shared/coletaFrustrada.ts`
  ```
  const erros: string[] = []; if (inteiro(entrada.pickupId) === null) { erros.push("Informe a coleta da RTE (id da coleta)"); } if (inteiro(entrada.writeoffId) === null) { erros.push("Escolha o motivo da baixa"); } return erros;
  ```
- **primeiroValor(registro: Record<string, unknown>, chaves: readonly string[],)** — `supabase/functions/_shared/destinatarioRte.ts`
  ```
  for (const chave of chaves) { const valor = registro[chave]; if (valor !== undefined && valor !== null && String(valor).trim() !== "") { return valor; } } return null;
  ```
- **validarCpf(valor: unknown)** — `supabase/functions/_shared/documentoBr.ts`
  ```
  const digitos = somenteDigitos(valor); if (digitos.length !== 11 || digitosRepetidos(digitos)) return false; const numeros = digitos.split("").map(Number); const primeiro = numeros.slice(0, 9).reduce( (soma, numero, indice) => soma + numero * (10 - indice), 0, ); const restoPrimeiro = (primeiro * 10) % 11; if ((restoPrimeiro === 10 ? 0 : restoPrimeiro) !== numeros[9]) return false; const segundo = numeros.slice(0, 10).reduce( (soma, numero, indice) => soma + numero * (11 - indice), 0, ); const r …
  ```
- **validarCnpj(valor: unknown)** — `supabase/functions/_shared/documentoBr.ts`
  ```
  const digitos = somenteDigitos(valor); if (digitos.length !== 14 || digitosRepetidos(digitos)) return false; const numeros = digitos.split("").map(Number); const primeiro = digitoCnpj(numeros.slice(0, 12), PESOS_CNPJ_PRIMEIRO); if (primeiro !== numeros[12]) return false; const segundo = digitoCnpj( [...numeros.slice(0, 12), primeiro], PESOS_CNPJ_SEGUNDO, ); return segundo === numeros[13];
  ```
- **documentoValido(valor: unknown)** — `supabase/functions/_shared/documentoBr.ts`
  ```
  const digitos = somenteDigitos(valor); if (digitos.length === 11) return validarCpf(digitos); if (digitos.length === 14) return validarCnpj(digitos); return false;
  ```
- **validarCep(valor: unknown)** — `supabase/functions/_shared/documentoBr.ts`
  ```
  const digitos = somenteDigitos(valor); if (digitos.length !== 8 || digitosRepetidos(digitos)) return false; return Number(digitos) >= 1000000;
  ```
- **destinosElegiveis(destinos: WebhookDestino[], evento: EventoFrete,)** — `supabase/functions/_shared/freightWebhookDispatch.ts`
  ```
  return destinos.filter((destino) => { if (destino.event_type !== evento.event_type) return false; if (!destino.transportadora_id) return true; return destino.transportadora_id === evento.transportadora_id; });
  ```
- **ipValido(bruto: string | null | undefined)** — `supabase/functions/_shared/ipCliente.ts`
  ```
  if (!bruto) return null; const ip = bruto.trim().replace(/^\[|\]$/g, ""); if (!ip) return null; if (IPV4.test(ip)) return ip; // IPv6: apenas forma hexadecimal com dois-pontos (inclui IPv4 mapeado). if (ip.includes(":") && /^[0-9a-fA-F:.]+$/.test(ip)) return ip; return null;
  ```
- **validadeDoLinkAssinado(url: string | null | undefined,)** — `supabase/functions/_shared/linkComprovante.ts`
  ```
  if (!url) return null; const payload = payloadDoToken(url); const exp = payload?.exp; if (typeof exp !== "number" || !Number.isFinite(exp)) return null; const data = new Date(exp * 1000); return Number.isNaN(data.getTime()) ? null : data;
  ```
- **valorEmReais(valor: number | null | undefined)** — `supabase/functions/_shared/ocorrenciasAutomaticas.ts`
  ```
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) return null; return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  ```
- **aplicarRegrasDePreferencia(opcoes: OpcaoPontuada[], descartadas: Array<CandidatoDoFrete & { motivo: string }>, regras?: RegrasDePreferencia,)** — `supabase/functions/_shared/regrasPreferencia.ts`
  ```
  if (!regras) return { opcoes, descartadas, aplicadas: [] }; const aplicadas: string[] = []; const proibidas = (regras.transportadorasProibidas ?? []).filter(Boolean); const sobreviventes: OpcaoPontuada[] = []; const barradas = [...descartadas]; for (const proibida of proibidas) { const atingidas = opcoes.filter((opcao) => combina(proibida, opcao)); if (atingidas.length === 0) continue; aplicadas.push(`transportadora proibida: ${proibida}`); for (const atingida of atingidas) { barradas.push({ car …
  ```
- **gerarRequestId()** — `supabase/functions/_shared/requestId.ts`
  ```
  return crypto.randomUUID();
  ```
- **freteDoRegistro(registro: Record<string, unknown>,)** — `supabase/functions/_shared/rodonaves-batch.ts`
  ```
  const cte = texto(campo(registro, "cTeNumber") ?? campo(registro, "cteNumber")); const protocolo = texto( campo(registro, "protocolNumber") ?? campo(registro, "protocolo"), ); const nf = texto(campo(registro, "invoiceNumber")) ?? texto(campo(registro, "nfNumero")) ?? texto(campo(registro, "nf")); const eventos = Array.isArray(registro.events) ? registro.events.length : Array.isArray(registro.Events) ? registro.Events.length : 0; const chave = [cte, protocolo, nf].filter(Boolean).join("|"); if (c …
  ```
- **fretesDoLote(payload: unknown)** — `supabase/functions/_shared/rodonaves-batch.ts`
  ```
  const vistos = new Set<string>(); const fretes: FreteDoLote[] = []; for (const registro of registrosDoLote(payload)) { const frete = freteDoRegistro(registro); if (!frete || vistos.has(frete.chave)) continue; vistos.add(frete.chave); fretes.push(frete); } return fretes;
  ```
- **mesValido(mes: string | null | undefined)** — `supabase/functions/_shared/rodonaves-batch.ts`
  ```
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec((mes ?? "").trim()); return match ? `${match[1]}-${match[2]}` : null;
  ```
- **freteNaoVinculado(frete: FreteDoLote, conhecidos: { protocolos: ReadonlySet<string>; ctes: ReadonlySet<string>; nfs: ReadonlySet<string>; )** — `supabase/functions/_shared/rodonaves-fretes-avulsos.ts`
  ```
  if (frete.protocolo && conhecidos.protocolos.has(frete.protocolo)) return false; if (frete.cte && conhecidos.ctes.has(frete.cte)) return false; if (frete.nf && conhecidos.nfs.has(nfNormalizada(frete.nf))) return false; return true;
  ```
- **validateUUID(uuid: string)** — `supabase/functions/_shared/security.ts`
  ```
  const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i; return regex.test(uuid);
  ```
- **telefoneValido(telefone: string | null | undefined)** — `supabase/functions/_shared/telefone.ts`
  ```
  const digitos = String(telefone ?? "").replace(/\D/g, ""); const semPais = digitos.startsWith("55") ? digitos.slice(2) : digitos; return semPais.length === 10 || semPais.length === 11;
  ```
- **validationErrorResponse(err: ValidationError, corsHeaders: Record<string, string>,)** — `supabase/functions/_shared/validate.ts`
  ```
  // Envelope unico de erro dos contratos: `{code, message, fields, version, // requestId}`. Antes saia `{error, field, message}`, um segundo formato de 422 // que o front precisava tratar em separado. O `field` do `ValidationError` vira // `fields[0].path`; o `code` do campo e `invalid_value`, o // generico que o repo ja usa em `fields[].code` (vocabulario minusculo, estilo // issue do Zod: invalid_type, invalid_length, custom): `ValidationError` so // carrega `field` e `message`, sem o tipo da f …
  ```
- **cnpjValido(valor: string)** — `supabase/functions/_shared/contracts/schemas/common.ts`
  ```
  const digitos = apenasDigitos(valor); if (digitos.length !== 14) return false; if (/^(\d)\1{13}$/.test(digitos)) return false; const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const calcula = (base: string, pesos: number[]): number => { const soma = base .split("") .reduce((acc, d, i) => acc + Number(d) * pesos[i], 0); const resto = soma % 11; return resto < 2 ? 0 : 11 - resto; }; const dv1 = calcula(digitos.slice(0, 12), pesos1); if (d …
  ```
- **calcula(base: string, pesos: number[])** — `supabase/functions/_shared/contracts/schemas/common.ts`
  ```
  const soma = base .split("") .reduce((acc, d, i) => acc + Number(d) * pesos[i], 0); const resto = soma % 11; return resto < 2 ? 0 : 11 - resto;
  ```
- **cpfValido(valor: string)** — `supabase/functions/_shared/contracts/schemas/common.ts`
  ```
  const digitos = apenasDigitos(valor); if (digitos.length !== 11) return false; if (/^(\d)\1{10}$/.test(digitos)) return false; const dv = (base: string): number => { const soma = base .split("") .reduce((acc, d, i) => acc + Number(d) * (base.length + 1 - i), 0); const resto = (soma * 10) % 11; return resto === 10 ? 0 : resto; }; if (dv(digitos.slice(0, 9)) !== Number(digitos[9])) return false; return dv(digitos.slice(0, 10)) === Number(digitos[10]);
  ```
- **valorInvalido(tipo: TipoDoCampo)** — `supabase/functions/_shared/harnessContrato/negativeCases.ts`
  ```
  switch (tipo) { case "string": return 12345; case "number": return "abc"; case "boolean": return "sim"; case "array": return { nao: "array" }; case "object": return "nao-objeto"; }
  ```
- **gerarCasosNegativos(_payloadValido: Record<string, unknown>, campos: CampoDoPayload[],)** — `supabase/functions/_shared/harnessContrato/negativeCases.ts`
  ```
  const casos: CasoNegativo[] = []; for (const campo of campos) { if (campo.obrigatorio !== false) { casos.push({ titulo: `${campo.nome} ausente`, path: campo.nome, aplicar: (p) => { const c = clonar(p); delete c[campo.nome]; return c; }, }); } casos.push({ titulo: `${campo.nome} com tipo trocado`, path: campo.nome, aplicar: (p) => ({ ...clonar(p), [campo.nome]: valorInvalido(campo.tipo) }), }); for (const vazio of valoresVazios(campo.tipo)) { casos.push({ titulo: `${campo.nome} como ${vazio.rotul …
  ```
- **valoresVazios(tipo: TipoDoCampo)** — `supabase/functions/_shared/harnessContrato/negativeCases.ts`
  ```
  rotulo: string; valor: unknown
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/_shared/promo-tarefas/assinatura.ts`
  ```
  if (a.length !== b.length) return false; let diferenca = 0; for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i); return diferenca === 0;
  ```
- **validarContrato(tipo: string, versao: number, payload: unknown)** — `supabase/functions/_shared/promo-tarefas/contrato.ts`
  ```
  const esquema = ESQUEMAS[chaveDoContrato(tipo, versao)] as Esquema | undefined; if (!esquema) throw new Error(`contrato_nao_registrado: ${tipo} v${versao}`); const c: Coletor = { erros: [], falhas: [] }; conferir(esquema, payload, 'payload', c); return { ok: c.erros.length === 0, erros: c.erros, falhas: c.falhas };
  ```
- **valorNoCaminho(entrada: unknown, caminho: ReadonlyArray<string | number>)** — `supabase/functions/_shared/promo-tarefas/validacao.ts`
  ```
  let atual = entrada; for (const passo of caminho) { if (atual === null || typeof atual !== 'object') return undefined; atual = (atual as Record<string | number, unknown>)[passo]; } return atual;
  ```
- **aplicarPlanoDeOcorrencias(// deno-lint-ignore no-explicit-any supabase: any, entrada: { entregaId: string; clienteId: string | null; valorNf: numb)** — `supabase/functions/braspress-sync/index.ts`
  ```
  const vazio: PlanoAplicado = { abertas: 0, fechadas: 0, reversa: false }; const { data: abertas, error: erroAbertas } = await supabase .from("ocorrencias") .select("id, tipo_ocorrencia, acao_tomada") .eq("entrega_id", entrada.entregaId) .eq("resolvida", false); if (erroAbertas) { log.warn("[braspress-sync] Falha ao ler ocorrencias abertas", { entregaId: entrada.entregaId, erro: erroAbertas.message, }); return vazio; } const plano = planejarOcorrencias({ entregaId: entrada.entregaId, clienteId: e …
  ```
- **valorDeFiltroValido(operator: string, value: unknown,)** — `supabase/functions/external-db-bridge/index.ts`
  ```
  if (operator === "is") { return value === null || typeof value === "boolean"; } if (operator === "in") { return ( Array.isArray(value) && value.length > 0 && value.every( (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean", ) ); } return ( value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean" );
  ```
- **validarFiltros(filters: unknown)** — `supabase/functions/external-db-bridge/index.ts`
  ```
  if (!Array.isArray(filters)) { throw new ValidationError("filters", "filters must be an array"); } return filters.map((f, i) => { if (!f || typeof f !== "object" || Array.isArray(f)) { throw new ValidationError("filters", `filters[${i}] must be an object`); } const bruto = f as Record<string, unknown>; for (const chave of Object.keys(bruto)) { if (!FILTER_KEYS.has(chave)) { throw new ValidationError( "filters", `filters[${i}] has unknown field: ${chave}`, ); } } const operator = bruto.operator; …
  ```
- **validarPedido(corpo: unknown)** — `supabase/functions/freight-quote-for-gifts/contrato.ts`
  ```
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) { return { ok: false, message: "o corpo precisa ser um objeto JSON" }; } const d = corpo as Record<string, unknown>; for (const campo of ["origin_cep", "destination_cep"] as const) { if (typeof d[campo] !== "string" || !CEP.test(d[campo] as string)) { return { ok: false, message: `${campo}: o CEP deve estar no formato 00000-000`, }; } } if (!positivo(d.declared_value_brl)) { return { ok: false, message: "declared_value_brl: deve se …
  ```
- **generateSignature(secret: string, method: string, path: string, timestamp: string, body: string = "",)** — `supabase/functions/lalamove-api/index.ts`
  ```
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`; const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const signature = await crypto.subtle.sign( "HMAC", key, encoder.encode(rawSignature), ); return btoa(String.fromCharCode(...new Uint8Array(signature)));
  ```
- **valorLalamove(chave: string)** — `supabase/functions/lalamove-api/index.ts`
  ```
  const supabase = createClient( Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { autoRefreshToken: false, persistSession: false } }, ); return (await credencialDoSlug(supabase, "lalamove", chave)).valor ?? "";
  ```
- **generateSignature(secret: string, timestamp: string, method: string, path: string, body: string = "",)** — `supabase/functions/lalamove-tracking/index.ts`
  ```
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`; const encoder = new TextEncoder(); const keyData = encoder.encode(secret); const messageData = encoder.encode(rawSignature); const key = await crypto.subtle.importKey( "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const signature = await crypto.subtle.sign("HMAC", key, messageData); // Convert to hex string return Array.from(new Uint8Array(signature)) .map((b) => b.toString(16).padStart(2, "0")) …
  ```
- **valorLalamove(chave: string)** — `supabase/functions/lalamove-tracking/index.ts`
  ```
  const supabase = createClient( Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { autoRefreshToken: false, persistSession: false } }, ); const achada = await credencialDoSlug(supabase, "lalamove", chave); return achada.valor;
  ```
- **conferirValorDaCompra(params: Record<string, unknown> | null | undefined, _quem: string | undefined, lerTeto: ()** — `supabase/functions/melhor-envio-api/politicaFrete.ts`
  ```
  Promise<{ teto: number; origem: string }> = lerTetoDeFrete,
  ```
- **ipValido(valor: string)** — `supabase/functions/new-device-alert/contract.ts`
  ```
  if (IPV4.test(valor)) return valor.split(".").every((p) => Number(p) <= 255); return valor.includes(":") && IPV6.test(valor);
  ```
- **validarFechamentoDaCotacao(body: unknown)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  const faltando = camposFaltando((body ?? {}) as Record<string, unknown>); if (faltando.length === 0) return; throw new RTEError( mensagemDeFechamentoIncompleto(faltando), "RTE_BAD_REQUEST", 422, QUOTATION_GATEWAY, );
  ```
- **registrarFretesAvulsos(supabase: SupabaseAdmin, fretes: readonly FreteDoLote[],)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  semPedido: number; comSugestao: number
  ```
- **validarComprovanteDaEntrega(supabase: SupabaseAdmin, entregaId: string,)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  const { data: entrega, error } = await supabase .from("entregas") .select("id, recebedor, comprovante_entrega_url, ocr_data_extraida") .eq("id", entregaId) .is("deleted_at", null) .maybeSingle(); if (error) { throw new RTEError( "Falha ao carregar a entrega para validacao", "RTE_UPSTREAM_ERROR", 502, TRACKING_GATEWAY, ); } if (!entrega) { throw new RTEError( "Entrega nao encontrada", "RTE_BAD_REQUEST", 404, TRACKING_GATEWAY, ); } if (!entrega.comprovante_entrega_url) { throw new RTEError( "Entre …
  ```
- **generateQuotation(p: Record<string, unknown>)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  return apiMutate(QUOTATION_GATEWAY, "POST", "/api/v1/gera-cotacao", p.body);
  ```
- **generateFirstQuotation(p: Record<string, unknown>)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  return apiMutate( QUOTATION_GATEWAY, "POST", "/api/v1/gera-primeira-cotacao", p.body, );
  ```
- **generateDigitalCarrierQuotation(p: Record<string, unknown>)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  return apiMutate( QUOTATION_GATEWAY, "POST", "/api/v1/gera-cotacao-transp-digital", p.body, );
  ```
- **generateAutomaticPickup(p: Record<string, unknown>)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  return apiMutate( PICKUP_GATEWAY, "POST", "/webapi/automaticpickup/generateautomaticpickup", p.body, );
  ```
- **validateCustomerForQuotation(p: Record<string, unknown>)** — `supabase/functions/rodonaves-api/index.ts`
  ```
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/customer/byvalidquotation", { TaxId: p.taxId as string, Origin: p.origin as string, });
  ```
- **validarOpcional(params: Record<string, unknown>, campo: string, opcoes: Regra["opcoes"] = {},)** — `supabase/functions/rodonaves-api/parse.ts`
  ```
  const valor = optionalString(params, campo); if (valor === undefined || !opcoes) return; if (opcoes.minLength !== undefined && valor.length < opcoes.minLength) { throw new ValidationError( campo, `${campo} must have at least ${opcoes.minLength} characters`, ); } if (opcoes.maxLength !== undefined && valor.length > opcoes.maxLength) { throw new ValidationError( campo, `${campo} accepts up to ${opcoes.maxLength} characters`, ); } if (opcoes.pattern && !opcoes.pattern.test(valor)) { throw new Valid …
  ```
- **generateReportData(supabase: any, reportType: string, _filters: any,)** — `supabase/functions/scheduled-reports/index.ts`
  ```
  const now = new Date(); const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1); switch (reportType) { case "entregas": { const { data } = await supabase .from("entregas") .select( "*, transportadora:transportadoras(nome_fantasia), cliente:clientes(nome_fantasia)", ) .gte("created_at", startOfMonth.toISOString()) .order("created_at", { ascending: false }); const deliveries = data || []; const total = deliveries.length; const entregues = deliveries.filter( (e: any) => e.status === "en …
  ```
- **destinatariosValidos(valor: unknown)** — `supabase/functions/scheduled-reports/index.ts`
  ```
  return Array.isArray(valor) ? valor.filter( (r: unknown): r is string => typeof r === "string" && r.trim().length > 0, ) : [];
  ```
- **rankingPorCarrie(r)** — `supabase/functions/smart-carrier-selection/index.ts`
  ```
  sla: number; total: number
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `delay: i * 0.3,` | `src/components/achievements/AchievementNotification.tsx` |
| `transition={{ delay: index * 0.02 }}` | `src/components/box/BoxGrid.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/coletas/PickupDetailsDialog.tsx` |
| `* declarado, ou peso fora de 5% / 2 kg do estimado. Regra pura, para o mesmo` | `src/components/coletas/conferenciaDeColeta.ts` |
| `peso: variacao > pesoEsperado * 0.05 \|\| (pesoEsperado > 0 && variacao > 2),` | `src/components/coletas/conferenciaDeColeta.ts` |
| `transition={{ delay: index * 0.05 }}` | `src/components/common/ActivityTimeline.tsx` |
| `delay: index * 0.1,` | `src/components/dashboard/AlertsPanel.tsx` |
| `// E036 (plano 200 etapas): era `total_spent * 0.05` - 5% do gasto como se` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `delay: idx * 0.05,` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `delay: idx * 0.1,` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `// calculada. Mostrar "sem dados" em vez de inventar 0%.` | `src/components/dashboard/IntelligentLogisticsWidget.tsx` |
| `<span>0%</span>` | `src/components/dashboard/IntelligentLogisticsWidget.tsx` |
| `<span>100%</span>` | `src/components/dashboard/IntelligentLogisticsWidget.tsx` |
| `delay: i * 0.15,` | `src/components/dashboard/IntelligentLogisticsWidget.tsx` |
| `delay: index * 0.1,` | `src/components/dashboard/QuickActions.tsx` |
| `delay: index * 0.1,` | `src/components/dashboard/TransportadoraRanking.tsx` |
| `<span>0% Estabilidade</span>` | `src/components/dashboard/XPProgressBar.tsx` |
| `<span>100% Evolução</span>` | `src/components/dashboard/XPProgressBar.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/freight/QuotationResults.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/freight/SmartCarrierSelector.tsx` |
| `// usually resulting in ~20% lower cost for consolidated volume` | `src/components/freight/StrategySimulator.tsx` |
| `const consolidatedRate = standardRate * 0.75; // 25% discount for consolidated` | `src/components/freight/StrategySimulator.tsx` |
| `y += Math.max(lines.length * 0.45, 0.5);` | `src/components/labels/MaterialLabelPrinter.tsx` |
| `"flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[calc(var(--density-nav-item-padding,0.5rem)*1.25)] rounded-xl transition-all du …` | `src/components/layout/AppSidebar.tsx` |
| `"flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all duration-200 …` | `src/components/layout/AppSidebar.tsx` |
| `"w-full flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all durati …` | `src/components/layout/AppSidebar.tsx` |
| `// Etapa 129: 10 px com 46% de luminosidade nao passava no` | `src/components/layout/MobileBottomNav.tsx` |
| `delay: i * 0.05,` | `src/components/layout/MobileQuickActions.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/map/AnomalyList.tsx` |
| `transition={{ duration: 2, repeat: Infinity, delay: i * 0.2 }}` | `src/components/map/CinematicHUD.tsx` |
| `const midLat = originMarker.lat + latDiff / 2 + dist * 0.15;` | `src/components/map/MapboxMap.tsx` |
| `const outerRadius = (size / 2) * 0.7 * t + radius;` | `src/components/map/MapboxMap.tsx` |
| `const radius = (size / 2) * 0.3;` | `src/components/map/MapboxMap.tsx` |
| `// widget flutuante). O tom desce para 5% e o anel do` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `Todas as tabelas monitoradas estão com cache-hit ≥ 99%.` | `src/features/db-observability/components/CacheHitRatioCard.tsx` |
| `Queries com tempo médio {'>'} 50% acima do baseline diário.` | `src/features/db-observability/components/RegressionsCard.tsx` |
| `// anterior ampliava a pagina em 30% para qualquer perfil sem `fontSize`` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `// calculava 10% das pendentes, número inventado apresentado como medição.` | `src/hooks/analytics/useDashboardMetrics.tsx` |
| `* nesse caso para a tela poder dizer "sem dados" em vez de 0%.` | `src/hooks/gamification/useGamification.ts` |
| `// o recalcula. O `?? 85` antigo mostrava 85% sem calculo; trocar por 0 so` | `src/hooks/gamification/useGamification.ts` |
| `// Abusive freight detection (>20% above state average)` | `src/hooks/logistics/useFreightIntelligence.tsx` |
| `// E035 (plano 200 etapas): antes era `totalCost * 0.3`, um numero` | `src/hooks/logistics/useFreightIntelligence.tsx` |
| `// Logic: (Price * Wp) + (Time * Wt) + (Performance * 0.1)` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `normalizedScore * 0.1;` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `* sempre 100%.` | `src/hooks/logistics/useTaxaDevolucao.tsx` |
| `// Sem entrega na janela não existe taxa. Devolver 0% seria mentir de` | `src/hooks/logistics/useTaxaDevolucao.tsx` |
| `const puxado = distanciaRef.current >= DISPARO * 0.6;` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `const valor = Math.max(0, Math.min(LIMITE, dy * 0.6));` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `/** Valores iniciais de um alerta novo (80% é o default da coluna). */` | `src/lib/alertaCustoValidacao.ts` |
| `* ha margem, e entrega sem NF nao pode virar 100% de margem.` | `src/lib/custosFrete.ts` |
| `* 100% do valor declarado.` | `src/lib/freteSobreNf.ts` |
| `const roiScore = Math.round(normalized * 0.6 + successRate * 0.4);` | `src/lib/predictions/mitigationROI.ts` |
| `const score = freq * 0.7 + sev * 0.3;` | `src/lib/predictions/mitigationRecommender.ts` |
| `* transportadora; base vazia devolve `null` em vez de 0 — 0% sem envio nenhum` | `src/lib/rodonaves/coberturaDados.ts` |
| `/** Meta por indicador, em %. Frete cobrado exige 100% porque e dinheiro. */` | `src/lib/rodonaves/coberturaDados.ts` |
| `* Com meta 100% (budget zero), qualquer downtime consome 100% do orçamento.` | `src/lib/rodonaves/gatewaySLO.ts` |
| `/** Percentual de piora que caracteriza degradação. Padrão: 25%. */` | `src/lib/rodonaves/latencyTrend.ts` |
| `const tolerancia = item.valor * 0.02; // 2% tolerance` | `src/pages/ConciliacaoAutomatica.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/pages/Conquistas.tsx` |
| `Custo superior a 20% da média histórica` | `src/pages/InteligenciaFrete.tsx` |
| `Nenhum frete acima de 20% da média regional no mês.` | `src/pages/InteligenciaFrete.tsx` |
| `transition={{ delay: indice * 0.1 }}` | `src/pages/KanbanEntregas.tsx` |
| `// posicao da linha na lista — o `p.order % 5` marcava 20% dos pontos` | `src/pages/MapaRotas.tsx` |
| `delay: i * 0.5,` | `src/pages/NotFound.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/pages/Ranking.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/pages/Ranking.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/pages/RastreamentoRealTime.tsx` |
| `<span>Meta: 95%</span>` | `src/pages/SLADashboard.tsx` |
| `<Floating key={i} duration={3 + i * 0.4} distance={30 + i * 5}>` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: 0.4 + i * 0.1 }}` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: 0.8 + index * 0.15 }}` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: 1.5 + i * 0.1 }}` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: i * 0.1, type: "spring" }}` | `src/pages/auth/AuthHeroSection.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/pages/cotacao-multicanal/CotacaoCarrierList.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/pages/dashboard-cotacoes/TrechoComparativo.tsx` |
| `gainNode.gain.linearRampToValueAtTime(adjustedVolume * 0.7, startTime + attack + decay);` | `src/utils/celebrationSounds.ts` |
| `playNote(880 * (1 + i * 0.15), now + i * 0.1, 0.15, 0.2, 'triangle');` | `src/utils/celebrationSounds.ts` |
| `playNote(freq, now + i * 0.08, 0.15, 0.15 + i * 0.02, 'triangle');` | `src/utils/celebrationSounds.ts` |
| `playNote(freq, startTime + i * 0.01, duration, volume);` | `src/utils/celebrationSounds.ts` |
| `* Backoff exponencial com jitter limitado a 25% do atraso. O jitter é` | `supabase/functions/_shared/carrierRetry.ts` |
| `const jitter = (((semente * 2654435761) % 1000) / 1000) * 0.25 * teto;` | `supabase/functions/_shared/carrierRetry.ts` |
| `* 0.23.0: nada neste sistema usa o tipo (regra ativa, robô ou espelho). O evento fica` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.0: regra `para_cada` cuja lista não veio no evento (ex.: pedido.formalizado v1, sem itens). */` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.3: efeitos que falharam sem derrubar os outros; o banco guarda o erro e tenta de novo. */` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.3: tarefa que não nasceu porque o aviso que a concluiria já tinha chegado, com hora posterior. */` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.3: chave de cada sistema; a que conferir diz quem mandou (remetente.ts). */` | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `/** 0.23.4: aviso de antes de o destino ser ligado. Atualiza espelho; não cria tarefa nem avisa ninguém. */` | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `/** 0.23.4: papel de acesso antigo não pode voltar, e aviso antigo sem a data passaria por atual. */` | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `/** 0.23.3: chaves por sistema (remetente.ts). A que conferir diz quem mandou. */` | `supabase/functions/_shared/promo-tarefas/http.ts` |
| `/** 0.23.3: chave de cada sistema; a que conferir diz quem mandou (remetente.ts). */` | `supabase/functions/_shared/promo-tarefas/inbox.ts` |

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `UM_ANO_EM_SEGUNDOS` | `60 * 60 * 24 * 365` | `src/components/coletas/NfAnexoUpload.tsx` |
| `USANDO_NAVEGADOR` | `"Vale o cadastro deste computador."` | `src/components/freight/AvisoOrigens.tsx` |
| `MAX_CARACTERES` | `500` | `src/components/layout/CanalConfuso.tsx` |
| `LATENCIA_NAO_MEDIDA` | `"não medida"` | `src/components/layout/SystemPulse.tsx` |
| `MS_PARA_KMH` | `3.6` | `src/components/logistics/ClimaAtualCard.tsx` |
| `SEM_AGENCIA` | `"sem-agencia"` | `src/components/melhorenvio/MEAgenciaPostagem.tsx` |
| `JANELA_MS` | `2000` | `src/components/notifications/AvisosDoNavegador.tsx` |
| `LIMITE` | `50` | `src/components/notifications/AvisosEnviadosPanel.tsx` |
| `ALL` | `"__all__"` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `USOS_MINIMOS_INSTALAR` | `3` | `src/components/pwa/InstallPrompt.tsx` |
| `ESPERA_CONVITE_MS` | `5000` | `src/components/pwa/InstallPrompt.tsx` |
| `LIMITE_ENVIOS` | `5000` | `src/components/rodonaves/RTECoberturaDadosPanel.tsx` |
| `SEM_EFEITO` | `"nenhuma"` | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| `CHAVE` | `"rte-conta-situacao"` | `src/components/rodonaves/RTEContaPanel.tsx` |
| `MARCA_SEM_CADASTRO` | `"sem cadastro"` | `src/components/rodonaves/RTEGatewayHealthPanel.tsx` |
| `FAIXAS_POR_RECONSULTA` | `5` | `src/components/rodonaves/RTEMalhaPanel.tsx` |
| `AMOSTRA_MINIMA` | `3` | `src/components/rodonaves/RTEPrazoRealPanel.tsx` |
| `BULK_BATCH_SIZE` | `200` | `src/components/transportadoras/BulkRouteImport.tsx` |
| `MINUTO` | `60_000` | `src/features/db-observability/cron-status.ts` |
| `JANELA_DIAS` | `370` | `src/features/db-observability/cron-status.ts` |
| `TEXTO_CLARO` | `"0 0% 100%"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `TEXTO_ESCURO` | `"222 47% 4%"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `JANELA_ACAO_MS` | `5 * 60 * 1000` | `src/features/telemetria/calcularIndicadores.ts` |
| `LIMITE_PADRAO` | `5` | `src/features/telemetria/calcularIndicadores.ts` |
| `TIPO_CONFUSO` | `"confuso"` | `src/features/telemetria/canalConfuso.ts` |
| `LIMITE_COMENTARIOS` | `20` | `src/features/telemetria/canalConfuso.ts` |
| `DIA_MS` | `24 * 60 * 60 * 1000` | `src/features/telemetria/comparacaoEtapas.ts` |
| `TIPO_LINHA_DE_BASE` | `"linha_de_base"` | `src/features/telemetria/marcos.ts` |
| `DIAS_JANELA` | `14` | `src/features/telemetria/useEventosNavegacao.ts` |
| `LIMITE_EVENTOS` | `5000` | `src/features/telemetria/useEventosNavegacao.ts` |
| `SUFIXO_CELULAR` | `"Mobi"` | `src/features/telemetria/useEventosNavegacao.ts` |
| `INTERVALO_ATUALIZACAO_MS` | `120_000` | `src/features/telemetria/useEventosNavegacao.ts` |
| `LIMITE_MARCOS` | `50` | `src/features/telemetria/useMarcosNavegacao.ts` |
| `HISTORICO_MAXIMO` | `50` | `src/hooks/ai/useHistoricoChat.ts` |
| `CHAVE_DISPENSADOS` | `"nexus-alertas-dispensados"` | `src/hooks/analytics/useAlertasDoPainel.ts` |
| `TETO_DISPENSADOS` | `500` | `src/hooks/analytics/useAlertasDoPainel.ts` |
| `MAXIMO_ALERTAS` | `15` | `src/hooks/analytics/useDashboardMetrics.tsx` |
| `JANELA_REPETICAO_MS` | `2000` | `src/hooks/analytics/useTelemetriaAcoes.ts` |
| `CHAVE_SESSAO_LOCAL` | `"loggi-flow.session-row-id"` | `src/hooks/auth/useDeviceSessions.ts` |
| `FUNCAO` | `"gerenciar-usuarios"` | `src/hooks/auth/useGestaoUsuarios.ts` |
| `PRAZO_AVALIACAO_MS` | `4000` | `src/hooks/auth/useMfaGate.tsx` |
| `SESSION_DURATION_HOURS` | `24` | `src/hooks/auth/useSessionTimeout.ts` |
| `SESSION_WARNING_MINUTES` | `5` | `src/hooks/auth/useSessionTimeout.ts` |
| `SESSION_CHECK_INTERVAL_MS` | `60 * 1000` | `src/hooks/auth/useSessionTimeout.ts` |
| `MENSAGEM_PADRAO` | `"Você tem alterações não salvas. Deseja realmente sair?"` | `src/hooks/common/useConfirmExit.ts` |
| `DESTAQUE_MS` | `2600` | `src/hooks/common/useDestaqueAlterado.ts` |
| `SHORTCUT_SEQUENCE_TIMEOUT_MS` | `1500` | `src/hooks/common/useKeyboardShortcuts.ts` |
| `CONSULTA_CELULAR` | `"(max-width: 767px)"` | `src/hooks/common/useMediaQuery.ts` |
| `CONSULTA_TABLET` | `"(min-width: 768px) and (max-width: 1023px)"` | `src/hooks/common/useMediaQuery.ts` |
| `CONSULTA_DESKTOP` | `"(min-width: 1024px)"` | `src/hooks/common/useMediaQuery.ts` |
| `MAX_RECENT` | `12` | `src/hooks/common/useNavigationHistory.tsx` |
| `API_CHECK_TIMEOUT_MS` | `8000` | `src/hooks/common/useOnlineStatus.tsx` |
| `ATRASO_PADRAO_MS` | `800` | `src/hooks/common/useRascunhoFluxo.ts` |
| `LIMITE_POR_TABELA` | `100` | `src/hooks/data/useDeletedRecords.ts` |
| `TTL_SEGUNDOS` | `10 * 60` | `src/hooks/data/useFotosAssinadas.ts` |
| `RENOVAR_APOS_MS` | `8 * 60 * 1000` | `src/hooks/data/useFotosAssinadas.ts` |
| `JANELA_RECARGA_MS` | `400` | `src/hooks/data/useNotificacoesRealtime.ts` |
| `MAX_CACHE_SIZE` | `50` | `src/hooks/data/useRealtime.tsx` |
| `REALTIME_FALLBACK_POLL_MS` | `60_000` | `src/hooks/data/useRealtime.tsx` |
| `UM_ANO_EM_SEGUNDOS` | `60 * 60 * 24 * 365` | `src/hooks/data/useRenovarLinkDocumento.ts` |
| `BUCKET_DOCUMENTOS` | `"documents"` | `src/hooks/data/useRenovarLinkDocumento.ts` |
| `MINIMO_OCULTO_MS` | `30_000` | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| `DESFAZER_MS` | `10_000` | `src/hooks/data/useSoftDelete.ts` |
| `STATUS_ENTREGUE` | `"delivered"` | `src/hooks/gamification/useRewardDeliveries.ts` |
| `STATUS_SUCESSO` | `"success"` | `src/hooks/integrations/useAutomationAuditLogs.ts` |
| `VALIDADE_DIAS` | `180` | `src/hooks/integrations/useGeocoding.tsx` |
| `PROVEDOR_DO_GEOCODER` | `"openstreetmap"` | `src/hooks/integrations/useGeocoding.tsx` |
| `DIAS` | `30` | `src/hooks/integrations/useVersoesDeContrato.ts` |
| `LIMITE` | `50` | `src/hooks/integrations/useWebhookEventsProcessed.ts` |
| `VALOR_ESTORNO_MAXIMO` | `99999999.99` | `src/hooks/logistics/logisticaReversaForm.ts` |
| `SEM_VINCULO` | `"__sem_vinculo__"` | `src/hooks/logistics/logisticaReversaForm.ts` |
| `CHAVE_SESSAO` | `"me-available"` | `src/hooks/logistics/melhorEnvioStore.ts` |
| `TOTAL_BOXES` | `16` | `src/hooks/logistics/useBoxManagement.tsx` |
| `LIMITE` | `400` | `src/hooks/logistics/useCarrierApiCalls.ts` |
| `JANELA_DE_FALHAS_MS` | `24 * 60 * 60 * 1000` | `src/hooks/logistics/useCarrierApiCalls.ts` |
| `PAGINA` | `1000` | `src/hooks/logistics/useConciliacao.tsx` |
| `CACHE_TTL` | `1000 * 60 * 5` | `src/hooks/logistics/useDelayPrediction.tsx` |
| `JANELA_DIAS` | `30` | `src/hooks/logistics/useMapIntelligence.ts` |
| `PONTOS_TENDENCIA` | `10` | `src/hooks/logistics/useMapIntelligence.ts` |
| `DIA_MS` | `86_400_000` | `src/hooks/logistics/useMapIntelligence.ts` |
| `CAMINHO_FALHAS` | `"actions_executed->>falhas"` | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| `CONFIG_EVENT` | `"sla-notification-config-changed"` | `src/hooks/logistics/useSLANotifications.tsx` |
| `CACHE_TTL` | `1000 * 60 * 10` | `src/hooks/logistics/useSmartCarrierSelection.tsx` |
| `DIAS_DA_TAXA_DEVOLUCAO` | `30` | `src/hooks/logistics/useTaxaDevolucao.tsx` |
| `SEVERIDADE_ALTA` | `"high"` | `src/hooks/logistics/useTrackingAlerts.ts` |
| `STOP_THRESHOLD_METERS` | `50` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `STOP_TIME_THRESHOLD_SECONDS` | `120` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `TRACKING_POINTS_LIMIT` | `5000` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `JANELA_QUEDA_HORAS` | `2` | `src/hooks/rodonaves/useGatewayHealth.ts` |
| `GLOBAL_SLO_GATEWAY` | `"*"` | `src/hooks/rodonaves/useSLOTargets.ts` |
| `FLAG_COLETA_POS_FATURAMENTO` | `"carrier:rodonaves:pickup-after-invoice"` | `src/hooks/security/useFeatureFlags.tsx` |
| `LIMITE` | `200` | `src/hooks/security/useReceiptAudit.ts` |
| `ATRIBUTO_FILTRO` | `"data-filtro-busca"` | `src/hooks/ui/useAcoesDeListagem.ts` |
| `ATRIBUTO_LINHA` | `"data-linha-navegavel"` | `src/hooks/ui/useLinhasNavegaveis.ts` |
| `LIMITE` | `72` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `DISPARO` | `64` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `EVENTO_ABRIR_ATALHOS` | `"logiflow:abrir-atalhos"` | `src/lib/atalhosTeclado.ts` |
| `JANELA_AVISO_MS` | `5_000` | `src/lib/avisoFalhaGlobal.ts` |
| `EVENTO_ABRIR_BUSCA` | `"logiflow:abrir-busca"` | `src/lib/buscaGlobal.ts` |
| `LAT_MIN` | `-90` | `src/lib/centroDistribuicao.ts` |
| `LAT_MAX` | `90` | `src/lib/centroDistribuicao.ts` |
| `LNG_MIN` | `-180` | `src/lib/centroDistribuicao.ts` |
| `LNG_MAX` | `180` | `src/lib/centroDistribuicao.ts` |
| `FATOR_CUBAGEM_RODOVIARIO` | `300` | `src/lib/custosFrete.ts` |
| `MAXIMO_SEM_BUSCA` | `6` | `src/lib/destinos404.ts` |
| `EVENTO_DRENAR` | `"loggi:drenar-fila"` | `src/lib/drenarFila.ts` |
| `RECEBEDOR_MAX` | `120` | `src/lib/entregaRecebedor.ts` |
| `TOLERANCIA_ATRASO_MS` | `30 * 60 * 1000` | `src/lib/execucaoRelatorioAgendado.ts` |
| `TEXTO_NUNCA_ENVIADO` | `"Nunca enviado"` | `src/lib/execucaoRelatorioAgendado.ts` |
| `TEXTO_AGUARDANDO_CICLO` | `"Aguardando próximo ciclo"` | `src/lib/execucaoRelatorioAgendado.ts` |
| `EDGE_FUNCTIONS` | `56` | `src/lib/fatosDoSistema.ts` |
| `PIPELINES_CI_CD` | `22` | `src/lib/fatosDoSistema.ts` |
| `COBERTURA_RLS_PORCENTO` | `100` | `src/lib/fatosDoSistema.ts` |
| `CHAVE_FILA` | `"pendingOperations"` | `src/lib/filaPendencias.ts` |
| `MUDOU` | `"loggi:fila-pendencias:atualizada"` | `src/lib/filaPendencias.ts` |
| `ID_CONTEUDO_PRINCIPAL` | `"main-content"` | `src/lib/focoConteudo.ts` |
| `SIMBOLO_MOEDA` | `"R$"` | `src/lib/formatters.ts` |
| `MESES_HISTORICO` | `6` | `src/lib/freightForecast.ts` |
| `MESES_PROJECAO` | `3` | `src/lib/freightForecast.ts` |
| `MINIMO_MESES_REAIS` | `3` | `src/lib/freightForecast.ts` |
| `CHAVE_LIMITES_FRETE_SOBRE_NF` | `"loggi:frete-sobre-nf:limites:v1"` | `src/lib/freteSobreNf.ts` |
| `ULTIMA_ETAPA_DE_CONFIGURACAO` | `1` | `src/lib/importacaoMassa.ts` |
| `RAIO_DISPERSAO_GRAUS` | `0.3` | `src/lib/mapFallback.ts` |
| `SELETOR_ITEM` | `"a[href], button:not([disabled])"` | `src/lib/menuTeclado.ts` |
| `MARCA_EDICAO` | `"data-em-edicao"` | `src/lib/momentoSeguro.ts` |
| `CHAVE_USOS` | `"loggi:usos"` | `src/lib/momentoSeguro.ts` |
| `CHAVE_CONVITE_ESPECIAL` | `"loggi:convite-instalar-dispensado"` | `src/lib/momentoSeguro.ts` |
| `NOME_BANCO` | `"loggi-flow-rascunhos"` | `src/lib/rascunhoArquivo.ts` |
| `LOJA` | `"arquivos"` | `src/lib/rascunhoArquivo.ts` |
| `VALIDADE_RASCUNHO_MS` | `7 * 24 * 60 * 60 * 1000` | `src/lib/rascunhoFluxo.ts` |
| `CHAVE_REGRAS` | `"loggi:frete:regras-preferencia"` | `src/lib/regrasPreferencia.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `src/lib/requestId.ts` |
| `CAMINHO_EDGE_FUNCTION` | `"/functions/v1/"` | `src/lib/requestId.ts` |
| `PROFUNDIDADE_MAXIMA` | `6` | `src/lib/sentryPrivacidade.ts` |
| `TETO_EVENTOS_POR_JANELA` | `20` | `src/lib/sentryPrivacidade.ts` |
| `TETO_REPETICAO_POR_ABA` | `2` | `src/lib/sentryPrivacidade.ts` |
| `JANELA_DO_TETO_MS` | `60 * 60 * 1000` | `src/lib/sentryPrivacidade.ts` |
| `MAXIMO_DE_ASSINATURAS` | `500` | `src/lib/sentryPrivacidade.ts` |
| `ERRCODE_TRANSICAO_INVALIDA` | `"23514"` | `src/lib/statusTransitions.ts` |
| `PROBE_INTERVAL_MS` | `5 * 60 * 1000` | `src/lib/systemHealth.ts` |
| `MAX_TEXTO` | `60` | `src/lib/telemetriaNavegacao.ts` |
| `CATEGORIA_NAVEGACAO` | `"navegacao"` | `src/lib/telemetriaNavegacao.ts` |
| `ID_MENSAGEM_VALIDACAO` | `"erro-validacao-formulario"` | `src/lib/validations.ts` |
| `LIMITE_MEDICOES` | `240` | `src/lib/webVitalsMonitor.ts` |
| `LIMITE_ROTAS` | `40` | `src/lib/webVitalsMonitor.ts` |
| `EVENTO_STATUS_ALTERADO` | `"entrega.status_alterado"` | `src/lib/webhooksFrete.ts` |
| `EVENTO_ENTREGA_CRIADA` | `"entrega.criada"` | `src/lib/webhooksFrete.ts` |
| `EVENTO_COTACAO_SOLICITADA` | `"cotacao.solicitada"` | `src/lib/webhooksFrete.ts` |
| `TOLERANCIA` | `0.01` | `src/lib/xmlCte.ts` |
| `TOLERANCIA_DIVERGENCIA` | `1` | `src/lib/faturas/fatura.ts` |
| `TOLERANCIA_PESO_KG` | `1` | `src/lib/faturas/fatura.ts` |
| `MOTIVO_PESO` | `"peso cobrado acima do conhecido"` | `src/lib/faturas/fatura.ts` |
| `DIA_MS` | `24 * 60 * 60 * 1000` | `src/lib/faturas/fatura.ts` |
| `PRAZO_RESPOSTA_CONTESTACAO_DIAS` | `5` | `src/lib/faturas/fatura.ts` |
| `DIA_MS` | `24 * 60 * 60 * 1000` | `src/lib/maps/contrato.ts` |
| `MARCA_CRITICA` | `"ALERTA CRÍTICO"` | `src/lib/ocorrencias/criticidade.ts` |
| `MAX_SCENARIOS` | `20` | `src/lib/predictions/whatIfScenarios.ts` |
| `WHATIF_MAX_CAP` | `25` | `src/lib/predictions/whatIfSimulator.ts` |
| `DEFAULT_STALLED_HOURS` | `48` | `src/lib/rodonaves/freightHealth.ts` |
| `DIAS_COLETA_SEM_ANDAMENTO` | `7` | `src/lib/rodonaves/freightHealth.ts` |
| `CHAVE` | `"loggi:rodonaves:identificador-rastreio"` | `src/lib/rodonaves/identificadorRastreio.ts` |
| `LIMITE` | `50` | `src/lib/rodonaves/identificadorRastreio.ts` |
| `CHAVE_ORIGENS` | `"loggi:rodonaves:origens"` | `src/lib/rodonaves/origens.ts` |
| `CHAVE_ORIGEM_PADRAO` | `"loggi:rodonaves:origem-padrao"` | `src/lib/rodonaves/origens.ts` |
| `DEFAULT_COOLDOWN_MS` | `60 * 60 * 1000` | `src/lib/rodonaves/sloAlerts.ts` |
| `DEFAULT_CUBAGE_FACTOR` | `300` | `src/lib/rodonaves/taxableWeight.ts` |
| `TODAS` | `"todas"` | `src/pages/CalendarioLogistico.tsx` |
| `SEMANA_MS` | `7 * 24 * 60 * 60 * 1000` | `src/pages/Coletas.tsx` |
| `TETO_SEM_APROVACAO` | `150` | `src/pages/PedirCorrida.tsx` |
| `PROVEDOR_DO_MAPA` | `"openstreetmap"` | `src/pages/RastreamentoRealTime.tsx` |
| `SEM_FILTRO` | `"nenhum"` | `src/pages/admin/BancoExterno.tsx` |
| `DIAS_RETRATO_VELHO` | `7` | `src/pages/admin/QualityGate.tsx` |
| `MS_POR_DIA` | `24 * 60 * 60 * 1000` | `src/pages/admin/QualityGate.tsx` |
| `CAPACIDADE_DIARIA_PADRAO` | `8` | `supabase/functions/_shared/agendaDeColetas.ts` |
| `FLAG_AVISO_CLIENTE` | `"client_whatsapp_notices_enabled"` | `supabase/functions/_shared/avisoAoCliente.ts` |
| `FLAG_AVISO_TRANSPORTADORA` | `"carrier_whatsapp_notices_enabled"` | `supabase/functions/_shared/avisoAoCliente.ts` |
| `LIMITE_AVISOS_POR_ENVIO` | `3` | `supabase/functions/_shared/avisoReagendamento.ts` |
| `LIMITE_PESO_AEREO_PADRAO_KG` | `500` | `supabase/functions/_shared/braspressLimites.ts` |
| `OFFSET_BRASILIA_MINUTOS` | `-180` | `supabase/functions/_shared/braspressTracking.ts` |
| `ERRO_NAO_SUPORTADA` | `"operacao_nao_suportada"` | `supabase/functions/_shared/carrierAdapter.ts` |
| `TABELA` | `"carrier_api_calls"` | `supabase/functions/_shared/carrierApiCalls.ts` |
| `LIMITE_ERRO` | `500` | `supabase/functions/_shared/carrierApiCalls.ts` |
| `TEXTO_NAO_CONFIGURADO` | `"não configurado"` | `supabase/functions/_shared/carrierCredentials.ts` |
| `MOTIVO_OPERACAO_DESLIGADA` | `"operacao_desligada"` | `supabase/functions/_shared/carrierFlags.ts` |
| `MOTIVO_SOMENTE_ADMIN` | `"somente_admin"` | `supabase/functions/_shared/carrierFlags.ts` |
| `JANELA_DIAS_RASTREIO` | `90` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `DIAS_APOS_ENTREGA` | `7` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `DIAS_UTEIS_PARA_PARADO` | `2` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `LOTE_PADRAO` | `50` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `DIA_MS` | `24 * 60 * 60 * 1000` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `TETO_RETRY_AFTER_MS` | `5_000` | `supabase/functions/_shared/carrierRetry.ts` |
| `DIAS_DE_REVISAO_DA_MALHA` | `30` | `supabase/functions/_shared/coberturaEstados.ts` |
| `HORA_DE_CORTE_PADRAO` | `15` | `supabase/functions/_shared/coletaAutomatica.ts` |
| `INTERVALO_CONSULTA_HORAS` | `3` | `supabase/functions/_shared/coletasConsultaRte.ts` |
| `LIMITE_CONSULTAS_POR_RODADA` | `12` | `supabase/functions/_shared/coletasConsultaRte.ts` |
| `HORA_FIM_DO_EXPEDIENTE` | `18` | `supabase/functions/_shared/coletasNaoRealizadas.ts` |
| `JANELA_TENTATIVA_DIAS` | `7` | `supabase/functions/_shared/comprovantesPendentes.ts` |
| `JANELA_DE_BUSCA_DIAS` | `60` | `supabase/functions/_shared/comprovantesPendentes.ts` |
| `DIAS_PARA_REVISAO` | `7` | `supabase/functions/_shared/contaRte.ts` |
| `EMPRESA_PADRAO` | `"Promo Brindes"` | `supabase/functions/_shared/contatoSac.ts` |
| `MOTIVO_SEM_DATA_REAL` | `"Data de entrega não informada pela transportadora"` | `supabase/functions/_shared/dataEntregaReal.ts` |
| `USUARIO` | `"11111111-1111-4111-8111-111111111111"` | `supabase/functions/_shared/e106_alcada_corrida_test.ts` |
| `ORIGEM_LOGGI` | `"loggi_flow"` | `supabase/functions/_shared/eventosAdmin.ts` |
| `TETO` | `1_000_000` | `supabase/functions/_shared/freteFinal.ts` |
| `TABELA` | `"idempotency_keys"` | `supabase/functions/_shared/idempotencyState.ts` |
| `PROCESSANDO_VELHO_MS` | `15 * 60 * 1000` | `supabase/functions/_shared/idempotencyState.ts` |
| `DEFAULT_INVOKE_TIMEOUT_MS` | `10_000` | `supabase/functions/_shared/invokeFunction.ts` |
| `PRODUCTION_PROJECT_REF` | `"jvfhclubfpxrtrrazrgr"` | `supabase/functions/_shared/lalamoveAmbiente.ts` |
| `DIAS_VALIDADE_LINK` | `365` | `supabase/functions/_shared/linkComprovante.ts` |
| `MASK` | `"***"` | `supabase/functions/_shared/logger.ts` |
| `DIAS_DE_VALIDADE_DA_MALHA` | `90` | `supabase/functions/_shared/malhaCep.ts` |
| `DIAS_PARA_INDENIZACAO` | `30` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `MARCA_FECHAMENTO` | `"FECHADA AUTOMATICAMENTE"` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `supabase/functions/_shared/requestId.ts` |
| `DIAS_PARA_CONSIDERAR_PARADA` | `3` | `supabase/functions/_shared/resumoExpedicao.ts` |
| `OFFSET_SAO_PAULO_MS` | `-3 * 60 * 60 * 1000` | `supabase/functions/_shared/resumoExpedicao.ts` |
| `CEP_CACHE_TTL_SECONDS` | `2_592_000` | `supabase/functions/_shared/rodonaves-address.ts` |
| `AMOUNT_BY_PAGE_PEQUENO` | `20` | `supabase/functions/_shared/rodonaves-batch.ts` |
| `PROFUNDIDADE_MAXIMA` | `6` | `supabase/functions/_shared/rodonaves-batch.ts` |
| `UM_DIA` | `86_400_000` | `supabase/functions/_shared/rodonaves-batch.ts` |
| `MES_INICIAL_HISTORICO` | `"2022-10"` | `supabase/functions/_shared/rodonaves-batch.ts` |
| `FATOR_CUBAGEM_PADRAO` | `300` | `supabase/functions/_shared/rodonaves-cubagem.ts` |
| `CITY_ID_GENERICO` | `99999` | `supabase/functions/_shared/rodonaves-quotation.ts` |
| `DIAS_AVISO_VENCIMENTO` | `2` | `supabase/functions/_shared/rodonaves-quotation.ts` |
| `ACAO_OCORRENCIA_CRITICA` | `"ALERTA CRÍTICO · contatar transportadora no mesmo dia"` | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `PLACEHOLDER_NEEDS_SETUP` | `"PLACEHOLDER_NEEDS_SETUP"` | `supabase/functions/_shared/secretConfig.ts` |
| `PRODUCTION_PROJECT_REF` | `"jvfhclubfpxrtrrazrgr"` | `supabase/functions/_shared/testMode.ts` |
| `OPENWEATHER_HOST` | `"api.openweathermap.org"` | `supabase/functions/_shared/weather.ts` |
| `JANELA_ASSINATURA_SEGUNDOS` | `300` | `supabase/functions/_shared/webhookSignatureTimestamp.ts` |
| `ENV_COLABORADORES` | `"WHATSAPP_INTERNO_COLABORADORES"` | `supabase/functions/_shared/zappAvisoInterno.ts` |
| `ENV_GRUPOS` | `"ZAPP_GRUPOS_INTERNOS"` | `supabase/functions/_shared/zappAvisoInterno.ts` |
| `PROJETO` | `"loggi_flow"` | `supabase/functions/_shared/zappMensagens.ts` |
| `TEXTO_MAX` | `4096` | `supabase/functions/_shared/zappMensagens.ts` |
| `TIMEOUT_MS` | `10_000` | `supabase/functions/_shared/zappMensagens.ts` |
| `BODY_MAX_BYTES` | `64 * 1024` | `supabase/functions/_shared/contracts/envelopeV2.ts` |
| `LIMITE_PADRAO` | `256_000` | `supabase/functions/_shared/contracts/parseBody.ts` |
| `VERSAO_PADRAO` | `"v1"` | `supabase/functions/_shared/contracts/version.ts` |
| `BASE` | `"https://teste.local"` | `supabase/functions/_shared/harnessContrato/invoke.ts` |
| `JANELA_SEGUNDOS` | `300` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_ASSINATURA` | `'x-webhook-signature'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_TIMESTAMP` | `'x-timestamp'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `VALOR` | `'[A-Za-z0-9_.-]+'` | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| `CABECALHO_CONTRATO` | `'x-evento-contrato'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `CHAVE_PADRAO` | `'ativa'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `MS_HORA` | `3_600_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MS_DIA` | `86_400_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_HORAS_SOMA` | `20_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_DIAS` | `3700` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `STATUS_VALIDACAO` | `422` | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| `CABECALHO_DESCONTINUADO` | `'x-promo-descontinuado'` | `supabase/functions/_shared/promo-tarefas/versionamento.ts` |
| `DISPATCH_TIMEOUT_MS` | `10_000` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `WINDOW_MS` | `24 * 60 * 60 * 1000` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `WINDOW_MS` | `24 * 60 * 60 * 1000` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `CRON_HOUR_UTC` | `8` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `CRON_MINUTE_UTC` | `15` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `WEEK_MS` | `7 * 24 * 60 * 60 * 1000` | `supabase/functions/accuracy-weekly-digest/digest.ts` |
| `CARRIER_ALL_LABEL` | `"Todas as transportadoras"` | `supabase/functions/accuracy-weekly-digest/digest.ts` |
| `DIGEST_EMAIL_TIMEOUT_MS` | `10_000` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `SEM_MENSAGEM` | `"Por favor, envie uma mensagem."` | `supabase/functions/ai-logistics-assistant/contract.ts` |
| `MAX_MESSAGE_LENGTH` | `4000` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `MAX_HISTORY_ITEMS` | `10` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `MAX_HISTORY_ITEM_LENGTH` | `8000` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `SLUG` | `"braspress"` | `supabase/functions/braspress-sync/index.ts` |
| `OPERACAO` | `"track"` | `supabase/functions/braspress-sync/index.ts` |
| `FONTE` | `"braspress-sync"` | `supabase/functions/braspress-sync/index.ts` |
| `IDEMPOTENCY_HEADER` | `"Idempotency-Key"` | `supabase/functions/carrier-gateway/index.ts` |
| `PAYLOAD_MAX_BYTES` | `64 * 1024` | `supabase/functions/carrier-webhook-receiver/contract.ts` |
| `UUID_RODONAVES` | `"0ef05671-8f81-4987-8a02-dac84e36077e"` | `supabase/functions/carrier-webhook-receiver/gateway_test.ts` |
| `MAPEAMENTOS` | `"freight_integration_mappings"` | `supabase/functions/carrier-webhook-receiver/gateway_test.ts` |
| `MAX_IP` | `45` | `supabase/functions/check-rate-limit/contract.ts` |
| `CHAVE` | `"chave-de-servico-sem-valor"` | `supabase/functions/check-rate-limit/handler_test.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60 * 1000` | `supabase/functions/check-rate-limit/index.ts` |
| `MAX_REQUESTS_PER_WINDOW` | `100` | `supabase/functions/check-rate-limit/index.ts` |
| `BLOCK_DURATION_MS` | `15 * 60 * 1000` | `supabase/functions/check-rate-limit/index.ts` |
| `FLAG_ENABLED` | `"db_regression_alerts_enabled"` | `supabase/functions/db-regression-monitor/index.ts` |
| `FLAG_THRESHOLD` | `"db_regression_threshold_pct"` | `supabase/functions/db-regression-monitor/index.ts` |
| `DEFAULT_THRESHOLD_PCT` | `100` | `supabase/functions/db-regression-monitor/index.ts` |
| `LIMITE_MIN` | `1` | `supabase/functions/eventos-admin/contract.ts` |
| `LIMITE_MAX` | `500` | `supabase/functions/eventos-admin/contract.ts` |
| `MIN_INSTANTE` | `10` | `supabase/functions/eventos-admin/contract.ts` |
| `MAX_MESSAGE_LENGTH` | `4096` | `supabase/functions/evolution-whatsapp/parse.ts` |
| `MAX_FIELD_LENGTH` | `200` | `supabase/functions/evolution-whatsapp/parse.ts` |
| `TEMPO_LIMITE_PADRAO_MS` | `7_500` | `supabase/functions/freight-quote-for-gifts/contrato.ts` |
| `MAX_VOLUMES` | `500` | `supabase/functions/freight-quote-for-gifts/limites.ts` |
| `USUARIO` | `"33333333-3333-4333-8333-333333333333"` | `supabase/functions/freight-webhook-dispatch/e106_alcada_test.ts` |
| `TETO_FRETE` | `1_000_000` | `supabase/functions/frete-final-apurar/contract.ts` |
| `MAX_ADDRESS` | `300` | `supabase/functions/geocode-address/contract.ts` |
| `BANIMENTO` | `"876000h"` | `supabase/functions/gerenciar-usuarios/index.ts` |
| `POR_PAGINA` | `1000` | `supabase/functions/gerenciar-usuarios/index.ts` |
| `ADMIN` | `"00000000-0000-4000-8000-00000000000a"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `OUTRO_ADMIN` | `"00000000-0000-4000-8000-00000000000b"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `COMUM` | `"00000000-0000-4000-8000-00000000000c"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `NOVO` | `"00000000-0000-4000-8000-00000000000d"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `FUTURO` | `"2126-01-01T00:00:00Z"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `CONFIRMADO` | `"2026-01-01T00:00:00Z"` | `supabase/functions/gerenciar-usuarios/index_test.ts` |
| `LIMITE_LAT` | `90` | `supabase/functions/get-weather-data/contract.ts` |
| `LIMITE_LON` | `180` | `supabase/functions/get-weather-data/contract.ts` |
| `VERSAO_DO_CONTRATO` | `"v1"` | `supabase/functions/get-weather-data/index.ts` |
| `DEGRADED_ABOVE_MS` | `1_500` | `supabase/functions/health-probe/probe.ts` |
| `CHECK_TIMEOUT_MS` | `5_000` | `supabase/functions/health-probe/probe.ts` |
| … +58 linhas — lista completa em `context.json` | | |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
| `timeout: 120_000,` | `playwright.config.ts` |
| `timeout: 180_000,` | `playwright.config.ts` |
| `gcTime: 5 * 60 * 1000,` | `src/App.tsx` |
| `window.setTimeout(hideSplash, 5000);` | `src/main.tsx` |
| `return 30 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 5 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 6 * 60 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 60 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `setTimeout(() => { setResult(null); setProgress(0); }, 2000);` | `src/components/common/CSVImporter.tsx` |
| `(1000 * 60 * 60 * 24),` | `src/components/common/DateRangePicker.tsx` |
| `const lastMonth = subMonths(new Date(), 1);` | `src/components/common/DateRangePicker.tsx` |
| `const lastWeekEnd = endOfWeek(subDays(new Date(), 7), { locale: ptBR });` | `src/components/common/DateRangePicker.tsx` |
| `const lastWeekStart = startOfWeek(subDays(new Date(), 7), { locale: ptBR });` | `src/components/common/DateRangePicker.tsx` |
| `const start = subDays(end, 13);` | `src/components/common/DateRangePicker.tsx` |
| `const start = subDays(end, 29);` | `src/components/common/DateRangePicker.tsx` |
| `const start = subDays(end, 6);` | `src/components/common/DateRangePicker.tsx` |
| `const start = subDays(end, 89);` | `src/components/common/DateRangePicker.tsx` |
| `const yesterday = subDays(new Date(), 1);` | `src/components/common/DateRangePicker.tsx` |
| `setTimeout(() => { setFile(null); setResult(null); setSheets([]); setProgress(0); }, 2000);` | `src/components/common/ExcelImporter.tsx` |
| `const timer = setTimeout(() => setPulsoEncerrado(true), 2000);` | `src/components/common/RealtimeBadge.tsx` |
| `const startDate = startOfMonth(subMonths(now, 1));` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `rotateTimeoutId = setTimeout(() => { rotateRafId = requestAnimationFrame(rotateCamera); }, 2000);` | `src/components/map/MapboxMap.tsx` |
| `const timer = setTimeout(() => { if (window.Notification.permission === "default" && !dismissed) { setShowPrompt(true); } }, 3000);` | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| `const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);` | `src/components/pwa/InstallPrompt.tsx` |
| `recarregarTimer = setTimeout(handleControllerChange, 3000);` | `src/components/pwa/UpdatePrompt.tsx` |
| `setTimeout(tentar, 3000);` | `src/components/pwa/UpdatePrompt.tsx` |
| `}, 60 * 60 * 1000); // Every hour` | `src/components/pwa/UpdatePrompt.tsx` |
| `setTimeout(() => setSearching(false), 2000);` | `src/components/rodonaves/RTECustomerSync.tsx` |
| `const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);` | `src/components/security/SecurityOverviewPanel.tsx` |
| `const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);` | `src/components/security/SecurityOverviewPanel.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/security/TwoFactorSetup.tsx` |
| `const timer = setTimeout(() => setInternalState(false), 2000);` | `src/components/ui/button.tsx` |
| `setTimeout(() => setCopied(null), 2000);` | `src/features/db-observability/components/QueryDetailDialog.tsx` |
| `staleTime: 10 * 60 * 1000,` | `src/features/db-observability/hooks/useDuplicateIndexes.ts` |
| `const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();` | `src/features/db-observability/hooks/useHealthSnapshots.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/features/db-observability/hooks/useUnindexedForeignKeys.ts` |
| `const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/features/telemetria/WebVitalsPorRota.tsx` |
| `const JANELA_ACAO_MS = 5 * 60 * 1000;` | `src/features/telemetria/calcularIndicadores.ts` |
| `const limiteAntigo = agora - fimDias * 24 * 60 * 60 * 1000;` | `src/features/telemetria/calcularIndicadores.ts` |
| `const limiteRecente = agora - inicioDias * 24 * 60 * 60 * 1000;` | `src/features/telemetria/calcularIndicadores.ts` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/features/telemetria/comparacaoEtapas.ts` |
| `and a.created_at < t.created_at + interval '5 minutes'` | `src/features/telemetria/indicadores.ts` |
| `const desde = new Date(Date.now() - DIAS_JANELA * 24 * 60 * 60 * 1000).toISOString();` | `src/features/telemetria/useEventosNavegacao.ts` |
| `const startDate = dateRange?.from \|\| subMonths(new Date(), 6);` | `src/hooks/analytics/useAnalytics.tsx` |
| `(now.getTime() - created.getTime()) / (1000 * 60 * 60);` | `src/hooks/analytics/useDashboardMetrics.tsx` |
| `now.getTime() - 6 * 60 * 60 * 1000,` | `src/hooks/analytics/useDashboardMetrics.tsx` |
| `(1000 * 60 * 60 * 24),` | `src/hooks/analytics/useKPIBenchmark.tsx` |
| `Date.now() + 30 * 24 * 60 * 60 * 1000,` | `src/hooks/auth/useDeviceSessions.ts` |
| `debounceTimer = setTimeout(handleActivity, 1000);` | `src/hooks/auth/useSessionTimeout.ts` |
| `timeout: 60000,` | `src/hooks/auth/useWebAuthn.tsx` |
| `timer.current = setTimeout(() => setCopiado(false), 2000);` | `src/hooks/common/useCopiarLinkDaVisao.ts` |
| `resetTimerRef.current = setTimeout(() => { setStatus('idle'); setResult(null); setProgress(0); }, 2000);` | `src/hooks/common/useImportData.ts` |
| `progressResetTimerRef.current = setTimeout(() => setProgress(0), 1000);` | `src/hooks/data/useDocumentUpload.ts` |
| `const RENOVAR_APOS_MS = 8 * 60 * 1000;` | `src/hooks/data/useFotosAssinadas.ts` |
| `setTimeout(() => { setNotifications((prev) => prev.filter((n) => n.timestamp !== notification.timestamp)); }, 5000)` | `src/hooks/gamification/useAchievementNotifications.tsx` |
| `const autoCloseTimer = setTimeout(() => notification.close(), 30000);` | `src/hooks/logistics/slaAvisosBrowser.ts` |
| `const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| `batchTimerRef.current = setTimeout(flushLogs, 2000);` | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `export const JANELA_DE_FALHAS_MS = 24 * 60 * 60 * 1000;` | `src/hooks/logistics/useCarrierApiCalls.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/logistics/useClimaAtual.ts` |
| `gcTime: 30 * 60 * 1000,` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `.gte("created_at", subDays(new Date(), 180).toISOString())` | `src/hooks/logistics/useFreteSobreNf.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/logistics/useMelhorEnvio.tsx` |
| `staleTime: 60 * 60 * 1000,` | `src/hooks/logistics/useMelhorEnvio.tsx` |
| `60 * 60 * 1000,` | `src/hooks/logistics/useSLANotifications.tsx` |
| `(now.getTime() - created.getTime()) / (1000 * 60 * 60);` | `src/hooks/logistics/useSmartAlerts.tsx` |
| `const interval = setInterval(checkCriticalDeadlines, 5 * 60 * 1000);` | `src/hooks/logistics/useSmartAlerts.tsx` |
| `Date.now() - DIAS_DA_TAXA_DEVOLUCAO * 24 * 60 * 60 * 1000,` | `src/hooks/logistics/useTaxaDevolucao.tsx` |
| `(Date.now() - new Date(previsao).getTime()) / (1000 * 60 * 60 * 24),` | `src/hooks/logistics/useUnifiedTracking.tsx` |
| `setTimeout(() => notification.close(), 10000),` | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| `const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);` | `src/hooks/security/useSecurityEvents.ts` |
| `const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);` | `src/hooks/security/useSecurityEvents.ts` |
| `const timeout = setTimeout(() => { supabase.removeChannel(channel); // O subscribe não confirmou em 4s — sem medição confiável. resolve(null); }, 4000);` | `src/hooks/system/useNexusHealth.ts` |
| `setTimeout(() => { lastScannedRef.current = ""; }, 2000);` | `src/hooks/ui/useQRScanner.tsx` |
| `export const TOLERANCIA_ATRASO_MS = 30 * 60 * 1000;` | `src/lib/execucaoRelatorioAgendado.ts` |
| `DASHBOARD: 2 * 60 * 1000,` | `src/lib/queryConfig.ts` |
| `SEMI_STATIC: 3 * 60 * 1000,` | `src/lib/queryConfig.ts` |
| `SLA: 5 * 60 * 1000,` | `src/lib/queryConfig.ts` |
| `STATIC: 5 * 60 * 1000,` | `src/lib/queryConfig.ts` |
| `USER: 2 * 60 * 1000,` | `src/lib/queryConfig.ts` |
| `export const VALIDADE_RASCUNHO_MS = 7 * 24 * 60 * 60 * 1000;` | `src/lib/rascunhoFluxo.ts` |
| `export const JANELA_DO_TETO_MS = 60 * 60 * 1000;` | `src/lib/sentryPrivacidade.ts` |
| `export const PROBE_INTERVAL_MS = 5 * 60 * 1000;` | `src/lib/systemHealth.ts` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/lib/faturas/fatura.ts` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/lib/maps/contrato.ts` |
| `export const DEFAULT_COOLDOWN_MS = 60 * 60 * 1000;` | `src/lib/rodonaves/sloAlerts.ts` |
| `setTimeout(() => setCopied(null), 2000);` | `src/pages/APIDocumentation.tsx` |
| `Date.now() - 7 * 24 * 60 * 60 * 1000,` | `src/pages/AdminTelemetria.tsx` |
| `from: dateRange?.from ?? subDays(new Date(), 30),` | `src/pages/Analytics.tsx` |
| `from: subDays(new Date(), 30),` | `src/pages/Analytics.tsx` |
| `onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}` | `src/pages/CalendarioLogistico.tsx` |
| `onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}` | `src/pages/CalendarioLogistico.tsx` |
| `setTimeout(() => setShowConfetti(false), 5000);` | `src/pages/Clientes.tsx` |
| `const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;` | `src/pages/Coletas.tsx` |
| `const startDate = dateRange?.from \|\| subDays(new Date(), 90);` | `src/pages/CustosDashboard.tsx` |
| `from: subDays(new Date(), 90),` | `src/pages/CustosDashboard.tsx` |
| `const endLastMonth = endOfMonth(subMonths(now, 1));` | `src/pages/DashboardExecutivo.tsx` |
| `const lastMonth = startOfMonth(subMonths(now, 1));` | `src/pages/DashboardExecutivo.tsx` |
| `const startDate = dateRange?.from \|\| subDays(new Date(), 90);` | `src/pages/DossieRenegociacao.tsx` |
| `from: subDays(new Date(), 90),` | `src/pages/DossieRenegociacao.tsx` |
| `setTimeout(() => setShowConfetti(false), 5000);` | `src/pages/Envios.tsx` |
| `setTimeout(() => setCurrentStep(0), 5000);` | `src/pages/ImportacaoMassa.tsx` |
| `from: subDays(new Date(), 6),` | `src/pages/Index.tsx` |
| `start: subDays(new Date(), 6),` | `src/pages/Relatorios.tsx` |
| `from: subDays(new Date(), 30),` | `src/pages/SLADashboard.tsx` |
| `const MS_POR_DIA = 24 * 60 * 60 * 1000;` | `src/pages/admin/QualityGate.tsx` |
| `const timeout = setTimeout(() => r('TIMEOUT'), 5000);` | `src/utils/systemTester.ts` |
| `(current_date + (random() * 10 + 1)::int * interval '1 day')::timestamptz,` | `supabase/seed.sql` |
| `(current_date - (random() * 5)::int * interval '1 day')::timestamptz,` | `supabase/seed.sql` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/_shared/carrierRastreioSync.ts` |
| `(agora.getTime() - prazo.getTime()) / (60 * 60 * 1000),` | `supabase/functions/_shared/coletasNaoRealizadas.ts` |
| `const { timeout = 10000 } = options;` | `supabase/functions/_shared/fetch-with-timeout.ts` |
| `export const PROCESSANDO_VELHO_MS = 15 * 60 * 1000;` | `supabase/functions/_shared/idempotencyState.ts` |
| `const horasAbertas = (fimMs - criadaMs) / (60 * 60 * 1000);` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `const prazo = new Date(agora.getTime() + DIAS_PARA_INDENIZACAO * 24 * 60 * 60 * 1000);` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `const prazoMs = criadaMs + horas * 60 * 60 * 1000;` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `return new Date(base.getTime() + horas * 60 * 60 * 1000);` | `supabase/functions/_shared/ocorrenciasAutomaticas.ts` |
| `const OFFSET_SAO_PAULO_MS = -3 * 60 * 60 * 1000;` | `supabase/functions/_shared/resumoExpedicao.ts` |
| `* await safeFetch(url, { timeout: 8000, allowedHosts: ["api.mapbox.com"] });` | `supabase/functions/_shared/safeFetch.ts` |
| `timeout: 8000,` | `supabase/functions/_shared/weather.ts` |
| `const windowStart = now.getTime() - cfg.windowHours * 60 * 60 * 1000;` | `supabase/functions/accuracy-meta-monitor/escalation.ts` |
| `Date.now() - DEFAULT_ESCALATION.windowHours * 60 * 60 * 1000,` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `const WINDOW_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `export const WINDOW_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `delta <= 24 * 60 * 60 * 1000 + 1,` | `supabase/functions/accuracy-meta-monitor/simulator_test.ts` |
| `export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;` | `supabase/functions/accuracy-weekly-digest/digest.ts` |
| `now.getTime() - 7 * 24 * 60 * 60 * 1000,` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),` | `supabase/functions/ai-logistics-assistant/index.ts` |
| `const BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes block` | `supabase/functions/check-rate-limit/index.ts` |
| `const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `supabase/functions/db-regression-monitor/index.ts` |
| `timeout: 6000,` | `supabase/functions/geocode-address/index.ts` |
| `timeout: 8000,` | `supabase/functions/geocode-address/index.ts` |
| `(1000 * 60 * 60 * 24),` | `supabase/functions/predict-delays/index.ts` |
| `Date.now() - 6 * 60 * 60 * 1000,` | `supabase/functions/predict-delays/index.ts` |
| `const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();` | `supabase/functions/predict-delays/index.ts` |
| `.gte("predicted_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());` | `supabase/functions/predict-delays-scheduled/index.ts` |
| `const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();` | `supabase/functions/predict-delays-scheduled/index.ts` |
| `const DEFAULT_TIMEOUT = 15_000;` | `supabase/functions/rodonaves-api/index.ts` |
| `Date.now() - 24 * 60 * 60 * 1000,` | `supabase/functions/validate-login/index.ts` |
| `expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '5 minutes'),` | `supabase/migrations/20251231124450_1019d14d-6c2b-4cc5-bcc3-c26c9c58a2dd.sql` |
| `expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '24 hours'),` | `supabase/migrations/20260317213459_b43e2938-7e00-4530-a940-3aba5c9e7b05.sql` |
| `AND created_at < now() - interval '24 hours';` | `supabase/migrations/20260519163240_a44a9ac2-837f-405f-ab86-8e651c62bd5b.sql` |
| `AND created_at < now() - interval '1 hour'` | `supabase/migrations/20260712183625_ed8a21e5-2aa1-4965-bdce-5831f0729248.sql` |
| `WHERE created_at > now() - interval '7 days'` | `supabase/migrations/20260712183625_ed8a21e5-2aa1-4965-bdce-5831f0729248.sql` |
| `EXTRACT(EPOCH FROM (created_at - (now() - interval '7 days'))) / 3600.0 AS x_hours,` | `supabase/migrations/20260712193601_8340c366-a412-4204-8577-eb6c922fe4a8.sql` |
| `WHERE created_at >= now() - interval '7 days'` | `supabase/migrations/20260712193601_8340c366-a412-4204-8577-eb6c922fe4a8.sql` |
| `WHERE r.created_at >= now() - interval '30 days'` | `supabase/migrations/20260712195313_c3bd1d37-3196-48a7-9203-a54dcef792ef.sql` |
| `AND created_at < now() - interval '1 hour'` | `supabase/migrations/20260712195636_5a4fbf15-cea4-4b1d-9ec6-b9b2131c2d15.sql` |
| `WHERE created_at > now() - interval '7 days'` | `supabase/migrations/20260712195636_5a4fbf15-cea4-4b1d-9ec6-b9b2131c2d15.sql` |
| `WHERE created_at >= now() - interval '30 days';` | `supabase/migrations/20260712195636_5a4fbf15-cea4-4b1d-9ec6-b9b2131c2d15.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260712195804_b2fd8075-d6f0-43eb-a555-f5d4b4de9b44.sql` |
| `WHERE captured_at <= (v_curr.captured_at - interval '20 hours')` | `supabase/migrations/20260712195804_b2fd8075-d6f0-43eb-a555-f5d4b4de9b44.sql` |
| `AND predicted_at > now() - interval '60 days'` | `supabase/migrations/20260723132054_9de9aeb1-7fbc-40f0-8c93-e443f0eeba3e.sql` |
| `WHERE predicted_at > now() - interval '30 days'` | `supabase/migrations/20260723132054_9de9aeb1-7fbc-40f0-8c93-e443f0eeba3e.sql` |
| `WHERE predicted_at > now() - interval '30 days'` | `supabase/migrations/20260723132537_e0ef23f7-0233-426a-b712-d47b6968c957.sql` |
| `WHERE predicted_at > now() - interval '30 days'` | `supabase/migrations/20260723132902_65c49e6d-0ce3-4710-a72f-5711164da92e.sql` |
| `SELECT cron.schedule('cleanup-cron-job-run-details', '30 2 * * *', $$ DELETE FROM cron.job_run_details WHERE end_time < now() - interval '7 days'; $$);` | `supabase/migrations/20260901000000_cron_jobs_canonical.sql` |
| `SELECT cron.schedule('compute-db-slo-daily', '15 3 * * *', $$ SELECT public.compute_db_slo_for((now() - interval '1 day')::date); $$);` | `supabase/migrations/20260901000000_cron_jobs_canonical.sql` |
| `EXTRACT(EPOCH FROM (s.created_at - (now() - interval '7 days'))) / 3600.0 AS x_hours,` | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `WHERE s.created_at >= now() - interval '7 days'` | `supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20261202140000_alerta_rollback_e_wal.sql` |
| `v_fim date := (date_trunc('week', p_referencia) + interval '6 days')::date;` | `supabase/migrations/20261202150000_produtor_performance_metrics.sql` |
| `-- count(*) FILTER (WHERE created_at < now() - interval '7 days'),` | `supabase/migrations/20261202170000_expurgo_rate_limit_logs.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20261203130000_fix_alerta_rollback_lanca_excecao.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20261203170000_alerta_db_colunas_reais.sql` |
| `v_inicio date := date_trunc('month', now() - interval '1 month')::date;` | `supabase/migrations/20261207212000_eventos_rastreio.sql` |
| `WHEN 'monthly' THEN now() - interval '30 days'` | `supabase/migrations/20261210020000_get_leaderboard_periodo.sql` |
| `WHEN 'weekly' THEN now() - interval '7 days'` | `supabase/migrations/20261210020000_get_leaderboard_periodo.sql` |
| `v_inicio date := date_trunc('month', now() - interval '1 month')::date;` | `supabase/migrations/20261210073000_rls_particoes_eventos_rastreio.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261213200000_promo_eventos.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261213200000_promo_eventos.sql` |
| `AND e.previsao_entrega < v_agora + interval '24 hours'` | `supabase/migrations/20261214025000_produtor_sla_alerts.sql` |
| `ELSE interval '3 days'` | `supabase/migrations/20261214025000_produtor_sla_alerts.sql` |
| `WHEN e.status::text = 'aguardando_producao' THEN interval '7 days'` | `supabase/migrations/20261214025000_produtor_sla_alerts.sql` |
| `-- trecho retirado: DELETE FROM public.security_events WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261215210000_auditoria_guardada_para_sempre.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261224120000_promo_eventos_02001.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261224120000_promo_eventos_02001.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261226233000_promo_eventos_0230.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261226233000_promo_eventos_0230.sql` |
| `and x.ultimo_em + least(interval '5 minutes' * power(2, x.tentativas - 1), interval '6 hours') <= now()` | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261230100000_promo_eventos_0234.sql` |
| `and (avisos < 2 or ultimo_aviso_em < now() - interval '1 day');` | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `prazo_em = case when status = 'aberta' then now() + interval '4 hours' else prazo_em end` | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `AND (o.notificado_em IS NULL OR o.notificado_em < now() - interval '6 hours')` | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `AND created_at < now() - interval '24 hours';` | `supabase/rollbacks/20261125154100_rollback_drop_reconcile_pending_freights.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/rollbacks/20261203170000_rollback_alerta_db_colunas_reais.sql` |
| `v_inicio date := date_trunc('month', now() - interval '1 month')::date;` | `supabase/rollbacks/20261210073000_rollback_rls_particoes_eventos_rastreio.sql` |
| `$$DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '90 days'; DELETE FROM public.security_events WHERE created_at < now() - interval '90 d …` | `supabase/rollbacks/20261215210000_rollback_auditoria_guardada_para_sempre.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/rollbacks/20261230100000_rollback_promo_eventos_0234.sql` |
| `const monthDate = subMonths(hoje, 5 - i);` | `tests/contracts/executive-metrics-fixtures.ts` |
| `created_at: addDays(endOfMonth(agora), 1).toISOString(),` | `tests/contracts/executive-metrics-fixtures.ts` |
| `data_despacho: addDays(criado, 1).toISOString(),` | `tests/contracts/executive-metrics-fixtures.ts` |
| `previsao_entrega: addDays(criado, 2).toISOString(),` | `tests/contracts/executive-metrics-fixtures.ts` |
| `(1000 * 60 * 60 * 24),` | `tests/contracts/kpi-benchmark-fixtures.ts` |
| `created_at: addDays(endOfMonth(agora), 1).toISOString(),` | `tests/contracts/kpi-benchmark-fixtures.ts` |
| `data_despacho: addDays(criado, 1).toISOString(),` | `tests/contracts/kpi-benchmark-fixtures.ts` |
| `data_prevista_coleta: addDays(criado, 1).toISOString(),` | `tests/contracts/kpi-benchmark-fixtures.ts` |
| `previsao_entrega: addDays(criado, 2).toISOString(),` | `tests/contracts/kpi-benchmark-fixtures.ts` |

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 100 | `src/components/admin/TelemetryViewer.tsx` |
| 3 | `src/components/analytics/OperationalPulse.tsx` |
| 5 | `src/components/analytics/OperationalPulse.tsx` |
| 200 | `src/components/coletas/PickupDialog.tsx` |
| 500 | `src/components/coletas/PickupDialog.tsx` |
| 50 | `src/components/dashboard/SystemHealthWidget.tsx` |
| 200 | `src/components/entregas/LixeiraEnvios.tsx` |
| 20 | `src/components/freight/DecisionAudit.tsx` |
| 10 | `src/components/freight/FreightAudit.tsx` |
| 500 | `src/components/labels/MaterialLabelPrinter.tsx` |
| 50 | `src/components/map/TacticalTerminal.tsx` |
| 1000 | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| 2000 | `src/components/rodonaves/RTEMalhaPanel.tsx` |
| 2000 | `src/components/rodonaves/RTEPrazoRealPanel.tsx` |
| 1 | `src/components/rodonaves/RTERetiradaUnidade.tsx` |
| 500 | `src/components/rodonaves/RTEUnidadesPanel.tsx` |
| 50 | `src/components/security/LoginAttemptsLog.tsx` |
| 1 | `src/components/shipping/ImportarXmlCte.tsx` |
| 50 | `src/components/transportadoras/FreightWebhooks.tsx` |
| 2000 | `src/features/db-observability/components/ExportHealthReportButton.tsx` |
| 1000 | `src/features/db-observability/hooks/useHealthSnapshots.ts` |
| 50 | `src/features/db-observability/hooks/useIndexProposals.ts` |
| 200 | `src/features/db-observability/hooks/useRemediationActions.ts` |
| 2000 | `src/features/telemetria/WebVitalsPorRota.tsx` |
| 100 | `src/hooks/useCorridasAprovacao.ts` |
| 500 | `src/hooks/analytics/useAnalytics.tsx` |
| 1000 | `src/hooks/analytics/useDashboardData.tsx` |
| 10 | `src/hooks/analytics/useDashboardMetrics.tsx` |
| 200 | `src/hooks/analytics/useDashboardMetrics.tsx` |
| 5 | `src/hooks/analytics/useDashboardMetrics.tsx` |
| 100 | `src/hooks/analytics/useDrillDown.tsx` |
| 100 | `src/hooks/analytics/useExecutiveMetrics.tsx` |
| 1000 | `src/hooks/analytics/useExecutiveMetrics.tsx` |
| 2000 | `src/hooks/analytics/useExecutiveMetrics.tsx` |
| 5 | `src/hooks/common/useGlobalSearch.tsx` |
| 1 | `src/hooks/data/usePrefetch.ts` |
| 200 | `src/hooks/data/usePrefetch.ts` |
| 50 | `src/hooks/data/usePrefetch.ts` |
| 500 | `src/hooks/data/usePrefetch.ts` |
| 10 | `src/hooks/freight/useResponseConsole.ts` |
| 300 | `src/hooks/gamification/useRewardDeliveries.ts` |
| 100 | `src/hooks/gamification/useRewardPurchases.tsx` |
| 100 | `src/hooks/integrations/useClientWebhooks.tsx` |
| 50 | `src/hooks/integrations/useClientWebhooks.tsx` |
| 2000 | `src/hooks/integrations/useVersoesDeContrato.ts` |
| 500 | `src/hooks/integrations/useVersoesDeContrato.ts` |
| 1 | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| 500 | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| 20 | `src/hooks/logistics/useBiometricAnomalies.ts` |
| 500 | `src/hooks/logistics/useBoxManagement.tsx` |
| 200 | `src/hooks/logistics/useCadastrosCotacao.ts` |
| 100 | `src/hooks/logistics/useCarrierRankings.ts` |
| 100 | `src/hooks/logistics/useColetaEventos.ts` |
| 1 | `src/hooks/logistics/useCostAlerts.tsx` |
| 10 | `src/hooks/logistics/useCostAlerts.tsx` |
| 50 | `src/hooks/logistics/useCostAlerts.tsx` |
| 200 | `src/hooks/logistics/useCotacoesMulticanal.tsx` |
| 1000 | `src/hooks/logistics/useFreightIntelligence.tsx` |
| 1000 | `src/hooks/logistics/useFreteSobreNf.ts` |
| 500 | `src/hooks/logistics/useItensDoRegistro.ts` |
| 1000 | `src/hooks/logistics/useLogisticaReversaReal.tsx` |
| 500 | `src/hooks/logistics/useLogisticsCalendar.tsx` |
| 2000 | `src/hooks/logistics/useLogisticsCosts.tsx` |
| 1000 | `src/hooks/logistics/useResponsavelOcorrencia.ts` |
| 200 | `src/hooks/logistics/useRodonavesTracking.tsx` |
| 500 | `src/hooks/logistics/useSLAAlerts.tsx` |
| 50 | `src/hooks/logistics/useSLANotifications.tsx` |
| 10 | `src/hooks/logistics/useSaudeDoSync.ts` |
| 500 | `src/hooks/logistics/useSmartAlerts.tsx` |
| 200 | `src/hooks/logistics/useUnifiedTracking.tsx` |
| 2000 | `src/hooks/logistics/useUnifiedTracking.tsx` |
| 600 | `src/hooks/logistics/useUnifiedTracking.tsx` |
| 50 | `src/hooks/notifications/useNotifications.tsx` |
| 10 | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| 200 | `src/hooks/predictions/useMitigationActions.ts` |
| 2000 | `src/hooks/rodonaves/useGatewayHealth.ts` |
| 2000 | `src/hooks/rodonaves/useSLOSnapshots.ts` |
| 1 | `src/hooks/security/useGeoBlocking.ts` |
| 50 | `src/hooks/security/useGeoBlocking.ts` |
| 500 | `src/hooks/security/useGeoBlocking.ts` |
| 500 | `src/hooks/security/useGeoBlockingRules.ts` |
| 500 | `src/hooks/security/useIPAccessRules.ts` |
| 500 | `src/hooks/security/useRateLimitLogs.ts` |
| 100 | `src/hooks/shipping/useExpeditionDetails.ts` |
| 1 | `src/hooks/system/useOrganizacoes.ts` |
| 1000 | `src/hooks/system/useOrganizacoes.ts` |
| 1000 | `src/hooks/system/useParametrosDeNegocio.ts` |
| 500 | `src/pages/AdminTelemetria.tsx` |
| 500 | `src/pages/AprovacaoResetSenha.tsx` |
| 5000 | `src/pages/AuditTrail.tsx` |
| 1000 | `src/pages/Clientes.tsx` |
| 500 | `src/pages/Coletas.tsx` |
| 2000 | `src/pages/ConciliacaoAutomatica.tsx` |
| 500 | `src/pages/ConciliacaoAutomatica.tsx` |
| 5000 | `src/pages/ConciliacaoAutomatica.tsx` |
| 200 | `src/pages/ConfiguracoesFrete.tsx` |
| 1000 | `src/pages/DashboardExecutivo.tsx` |
| 2000 | `src/pages/DashboardExecutivo.tsx` |
| 500 | `src/pages/DashboardExecutivo.tsx` |
| 200 | `src/pages/Despachos.tsx` |
| 1 | `src/pages/Envios.tsx` |
| 200 | `src/pages/Envios.tsx` |
| 500 | `src/pages/Envios.tsx` |
| 5000 | `src/pages/ExportacaoDados.tsx` |
| 1 | `src/pages/FaturasTransportadora.tsx` |
| 300 | `src/pages/FaturasTransportadora.tsx` |
| 1000 | `src/pages/Fornecedores.tsx` |
| 500 | `src/pages/FretesInternos.tsx` |
| 10 | `src/pages/ImportacaoMassa.tsx` |
| 500 | `src/pages/KanbanEntregas.tsx` |
| 1 | `src/pages/MapaRotas.tsx` |
| 50 | `src/pages/MapaRotas.tsx` |
| 200 | `src/pages/MatrizCapacidades.tsx` |
| 50 | `src/pages/Ocorrencias.tsx` |
| 500 | `src/pages/Ocorrencias.tsx` |
| 2000 | `src/pages/PainelOTIF.tsx` |
| 500 | `src/pages/PainelSLA.tsx` |
| 20 | `src/pages/RastreamentoMotorista.tsx` |
| 2000 | `src/pages/RelatorioPDF.tsx` |
| 1000 | `src/pages/Relatorios.tsx` |
| 5000 | `src/pages/Relatorios.tsx` |
| 200 | `src/pages/RotasTransportadoras.tsx` |
| 500 | `src/pages/Transportadoras.tsx` |
| 200 | `src/services/api/logisticsService.ts` |
| 200 | `src/services/api/rastreioHistoricoService.ts` |
| 1 | `src/utils/systemTester.ts` |
| 1 | `supabase/functions/_shared/idempotencyState.ts` |
| 1 | `supabase/functions/_shared/rateLimiter.ts` |
| 500 | `supabase/functions/accuracy-weekly-digest/index.ts` |
| 10 | `supabase/functions/ai-logistics-assistant/index.ts` |
| 50 | `supabase/functions/ai-logistics-assistant/index.ts` |
| 1 | `supabase/functions/carrier-webhook-receiver/index.ts` |
| 5 | `supabase/functions/carrier-webhook-receiver/index.ts` |
| 1 | `supabase/functions/check-rate-limit/index.ts` |
| 1 | `supabase/functions/db-health-snapshot/index.ts` |
| 50 | `supabase/functions/freight-webhook-dispatch/index.ts` |
| 1 | `supabase/functions/health/index.ts` |
| 1 | `supabase/functions/health-check/index.ts` |
| 1 | `supabase/functions/health-probe/index.ts` |
| 1 | `supabase/functions/ingest-biosync/index.ts` |
| 5 | `supabase/functions/nexus-auto-healing/index.ts` |
| 1 | `supabase/functions/nexus-webhook-receiver/index.ts` |
| 5 | `supabase/functions/notify-client-status/index.ts` |
| 100 | `supabase/functions/predict-delays/index.ts` |
| 1 | `supabase/functions/predict-delays-scheduled/index.ts` |
| 1 | `supabase/functions/rodonaves-api/index.ts` |
| 300 | `supabase/functions/rodonaves-api/index.ts` |
| 1 | `supabase/functions/rodonaves-webhook/index.ts` |
| 25 | `supabase/functions/scheduled-reports/index.ts` |
| 500 | `supabase/functions/smart-carrier-selection/index.ts` |
| 1 | `supabase/functions/validate-login/index.ts` |
| 1 | `supabase/functions/whatsapp-notification/index.ts` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
| Root element not found | `src/main.tsx` |
|          aria-live= | `src/components/accessibility/LiveRegion.tsx` |
| useLiveRegion must be used within LiveRegionProvider | `src/components/accessibility/LiveRegion.tsx` |
| ERRO AO SALVAR CONFIGURAÇÕES | `src/components/admin/telemetry/BioSyncConfig.tsx` |
| Assistente de IA desativado nas configurações | `src/components/ai/AIAssistant.tsx` |
| Erro ao processar mensagem estratégica. | `src/components/ai/AIAssistant.tsx` |
| Limite de requisições atingido. | `src/components/ai/AIAssistant.tsx` |
| Stream não disponível | `src/components/ai/AIAssistant.tsx` |
|  className= | `src/components/alertas/FormularioAlertaCusto.tsx` |
|  className= | `src/components/analytics/MetasEmpresa.tsx` |
| Falha ao restaurar ${failed} registro(s). | `src/components/audit/AuditTrailViewer.tsx` |
|  && (                     <Input                       value={action.config.alert_message \|\|  | `src/components/automation/RuleEditor.tsx` |
| ; import { Button } from  | `src/components/cadastros-cotacao/SecaoCadastro.tsx` |
| Apenas imagens (JPG, PNG) ou PDFs são permitidos | `src/components/coletas/NfAnexoUpload.tsx` |
| Erro ao anexar a NF: ${e instanceof Error ? e.message :  | `src/components/coletas/NfAnexoUpload.tsx` |
| Falha ao gerar URL do anexo da NF | `src/components/coletas/NfAnexoUpload.tsx` |
| Não foi possível copiar o pedido | `src/components/coletas/PedidoDeColeta.tsx` |
| ; import { Package, AlertTriangle, Loader2, Weight, Camera, ShieldCheck, Zap, FileText } from  | `src/components/coletas/PickupConference.tsx` |
| Dados incompletos | `src/components/coletas/PickupConference.tsx` |
| Erro na conferência | `src/components/coletas/PickupConference.tsx` |
| A transportadora não tem WhatsApp operacional cadastrado. | `src/components/coletas/PickupDetailsDialog.tsx` |
| Informe o custo real em reais, por exemplo 1234,56 | `src/components/coletas/PickupDetailsDialog.tsx` |
| Informe o motivo do cancelamento. | `src/components/coletas/PickupDetailsDialog.tsx` |
| Falha Crítica_NODE | `src/components/coletas/PickupDialog.tsx` |
| Apenas imagens (JPG, PNG) ou PDF são aceitos | `src/components/coletas/PickupReceiptUpload.tsx` |
| Erro ao remover o comprovante:  | `src/components/coletas/PickupReceiptUpload.tsx` |
| Falha ao anexar o comprovante:  | `src/components/coletas/PickupReceiptUpload.tsx` |
| Falha ao gerar URL do comprovante | `src/components/coletas/PickupReceiptUpload.tsx` |
| ; import { Progress } from  | `src/components/common/CSVImporter.tsx` |
| Erro ao ler arquivo: ${error.message} | `src/components/common/CSVImporter.tsx` |
| Erro na Importação | `src/components/common/CSVImporter.tsx` |
| useConfirm must be used within a ConfirmProvider | `src/components/common/ConfirmProvider.tsx` |
|  className= | `src/components/common/DocumentoLinkRenovavel.tsx` |
|        className={cn(          | `src/components/common/ErrorState.tsx` |
| ; import { Progress } from  | `src/components/common/ExcelImporter.tsx` |
| Erro ao importar dados para o sistema. Tente novamente. | `src/components/common/ExcelImporter.tsx` |
| Erro ao processar planilha. Verifique a estrutura do arquivo. | `src/components/common/ExcelImporter.tsx` |
| Não foi possível ler o arquivo Excel. Verifique se o formato é .xlsx ou .xls. | `src/components/common/ExcelImporter.tsx` |
|        aria-live= | `src/components/common/FormErrorAlert.tsx` |
| Protocolo de auto-reparo falhou. Verifique logs. | `src/components/common/RealtimeStatus.tsx` |
| ; import { Button } from  | `src/components/common/RetomadaRascunho.tsx` |
| Anomalia sem veículo associado: protocolo não executado. | `src/components/dashboard/LogisticsMapWidget.tsx` |
| Erro ao executar protocolo:  | `src/components/dashboard/LogisticsMapWidget.tsx` |
| Erro ao restaurar: ${e.message} | `src/components/entregas/LixeiraEnvios.tsx` |
| Nenhum envio foi restaurado | `src/components/entregas/LixeiraEnvios.tsx` |
| Preencha todos os campos para auditoria | `src/components/freight/FreightAudit.tsx` |
| Arquivo CSV vazio. | `src/components/freight/FreightTableManager.tsx` |
| Falha ao ler o arquivo CSV. | `src/components/freight/FreightTableManager.tsx` |
|          >           <AlertCircle className= | `src/components/freight/QuickQuoteWidget.tsx` |
| Peso tem de ser maior que zero | `src/components/freight/QuickQuoteWidget.tsx` |
| Preencha UF e peso | `src/components/freight/QuickQuoteWidget.tsx` |
| Preencha estado e peso | `src/components/freight/QuotationForm.tsx` |
| Erro ao normalizar: ${(error as Error).message} | `src/components/freight/ResponseConsole.tsx` |
| Informe o CNPJ | `src/components/freight/RodonavesQuotation.tsx` |
| Preencha CEP origem, destino e peso | `src/components/freight/RodonavesQuotation.tsx` |
| Preencha os CEPs | `src/components/freight/RodonavesQuotation.tsx` |
| ; import { Loader2, Plus, Trash2, Webhook, Activity, CheckCircle, XCircle, Copy, AlertTriangle, RefreshCw } from  | `src/components/integrations/WebhookManager.tsx` |
| Selecione ao menos um evento | `src/components/integrations/WebhookManager.tsx` |
| URL é obrigatória | `src/components/integrations/WebhookManager.tsx` |
| Erro ao gerar PDF | `src/components/labels/MaterialLabelPrinter.tsx` |
| Selecione ao menos uma entrega | `src/components/labels/MaterialLabelPrinter.tsx` |
| >         <p className= | `src/components/logistics/ClimaAtualCard.tsx` |
| >               Não foi possível carregar clientes/entregas para vincular.             </p>           )}         </div>         <div className= | `src/components/logistics/LogisticaReversaFormDialog.tsx` |
| Não foi possível conferir o saldo da carteira. A compra não foi enviada. | `src/components/melhorenvio/MECarrinhoPanel.tsx` |
| Saldo insuficiente. A compra não foi enviada. | `src/components/melhorenvio/MECarrinhoPanel.tsx` |
|  className= | `src/components/melhorenvio/MESaldoCarteira.tsx` |
| Selecione pelo menos um evento | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| URL inválida | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| URL é obrigatória | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| Para desativar notificações, use as configurações do navegador. | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| Nenhuma inscrição recebeu a notificação | `src/components/notifications/PushNotificationCard.tsx` |
| Não foi possível copiar o texto | `src/components/ocorrencias/AcoesDeContato.tsx` |
|  className= | `src/components/ocorrencias/EncerrarOcorrenciaDialog.tsx` |
|  className= | `src/components/ocorrencias/ResponsavelDialog.tsx` |
| ; import { Mail, Eye, Loader2 } from  | `src/components/predictions/DigestPreviewPanel.tsx` |
| ; import { Input } from  | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| Armazenamento local indisponível | `src/components/predictions/WhatIfPanel.tsx` |
| ${resumo.falhas} operação(ões) continuam em /pendencias. | `src/components/pwa/DrenarFilaOffline.tsx` |
| Não foi possível reenviar as operações pendentes. | `src/components/pwa/DrenarFilaOffline.tsx` |
|                            className= | `src/components/reports/ScheduledReportsManager.tsx` |
| Adicione pelo menos um destinatário | `src/components/reports/ScheduledReportsManager.tsx` |
| Erro ao gerar relatório | `src/components/reports/ScheduledReportsManager.tsx` |
|  className= | `src/components/rewards/RewardItemFormDialog.tsx` |
| Informe o peso em kg. | `src/components/rodonaves/RTEAdvancedQuotation.tsx` |
| CEP não encontrado | `src/components/rodonaves/RTECepAutoFill.tsx` |
| Não foi possível classificar o código | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| Só um administrador pode classificar códigos. | `src/components/rodonaves/RTECodigosRastreioPanel.tsx` |
| Informe a data de alteração | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe nome/razão social | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe nome/razão social ou CNPJ/CPF | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe o ID do cliente | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe um CNPJ/CPF válido | `src/components/rodonaves/RTECustomerManager.tsx` |
| Logradouro e cidade são obrigatórios | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe o CNPJ | `src/components/rodonaves/RTECustomerSync.tsx` |
| >           Não foi possível analisar: {error}         </p>       )}        {loaded && (         <>           <div className= | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
|              className= | `src/components/rodonaves/RTEGatewayHealthPanel.tsx` |
|  className= | `src/components/rodonaves/RTEGatewayHealthPanel.tsx` |
|  className= | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| ; import {   rastreioHistoricoService,   type HistoricoRastreio, } from  | `src/components/rodonaves/RTEHistoricoRastreio.tsx` |
| ${consolidado.length - falhas} cotados, ${falhas} com erro. | `src/components/rodonaves/RTELoteCotacao.tsx` |
| Carregue um CSV com pedidos. | `src/components/rodonaves/RTELoteCotacao.tsx` |
| Configure a origem (CEP) na aba Gerar TMS antes de cotar em lote. | `src/components/rodonaves/RTELoteCotacao.tsx` |
| Não foi possível ler o arquivo. | `src/components/rodonaves/RTELoteCotacao.tsx` |
| ; import { Badge } from  | `src/components/rodonaves/RTEMalhaPanel.tsx` |
| Informe o ID da cotação | `src/components/rodonaves/RTEPickupActions.tsx` |
| Informe o protocolo | `src/components/rodonaves/RTEPickupActions.tsx` |
| Informe protocolo e nova data | `src/components/rodonaves/RTEPickupActions.tsx` |
| Informe o telefone do cliente | `src/components/rodonaves/RTERetiradaUnidade.tsx` |
| Nao foi possivel copiar o endereco | `src/components/rodonaves/RTERetiradaUnidade.tsx` |
|  className= | `src/components/rodonaves/RTESLOHistoryPanel.tsx` |
| Nao foi possivel salvar o endereco da unidade | `src/components/rodonaves/RTEUnidadesPanel.tsx` |
| >         <AlertDialogHeader>           <AlertDialogTitle className= | `src/components/security/AvisoMfaIniciado.tsx` |
| Erro ao atualizar:  | `src/components/security/GeoBlockingPanel.tsx` |
| Erro ao remover:  | `src/components/security/GeoBlockingPanel.tsx` |
| O código do país deve ter 2 caracteres | `src/components/security/GeoBlockingPanel.tsx` |
| Preencha código e nome do país | `src/components/security/GeoBlockingPanel.tsx` |
| Selecione um país | `src/components/security/GeoBlockingPanel.tsx` |
|  className= | `src/components/security/GeoBlockingRuleDialog.tsx` |
| Erro ao adicionar regra | `src/components/security/IPAccessControl.tsx` |
| Erro ao atualizar regra | `src/components/security/IPAccessControl.tsx` |
| Erro ao remover regra | `src/components/security/IPAccessControl.tsx` |
| Erro ao salvar permissões:  | `src/components/security/PermissionMatrix.tsx` |
| Informe um valor | `src/components/security/SecureStorePanel.tsx` |
| Resposta sem resultado | `src/components/security/SecureStorePanel.tsx` |
| Código inválido | `src/components/security/TwoFactorSetup.tsx` |
| Erro ao configurar 2FA | `src/components/security/TwoFactorSetup.tsx` |
| Erro ao desativar 2FA | `src/components/security/TwoFactorSetup.tsx` |
| Apenas imagens (JPG, PNG) ou PDFs são permitidos | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Erro ao remover comprovante | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Falha ao gerar URL do comprovante | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Falha no protocolo de upload:  | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Escolha o motivo do ajuste do prazo. | `src/components/shipping/DespachoLimitePanel.tsx` |
| Informe a data-limite de despacho. | `src/components/shipping/DespachoLimitePanel.tsx` |
| Não foi possível gravar o despacho-limite:  | `src/components/shipping/DespachoLimitePanel.tsx` |
| Erro ao atualizar status:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Erro ao salvar a etiqueta:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Erro ao salvar o rastreio:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Informe o endereço completo do rastreio, começando com https:// | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| A entrega nao tem transportadora — o CT-e precisa de uma. | `src/components/shipping/ImportarXmlCte.tsx` |
| Nao foi possivel gravar o CT-e:  | `src/components/shipping/ImportarXmlCte.tsx` |
| XML do CT-e:  | `src/components/shipping/ImportarXmlCte.tsx` |
| Nao foi possivel gravar a NF-e:  | `src/components/shipping/ImportarXmlNfe.tsx` |
| XML da NF-e:  | `src/components/shipping/ImportarXmlNfe.tsx` |
|              className= | `src/components/shipping/RecebedorBaixaDialog.tsx` |
| Erro na importação: ${error instanceof Error ? error.message : String(error)} | `src/components/transportadoras/BulkRouteImport.tsx` |
| Nenhuma rota válida encontrada no arquivo | `src/components/transportadoras/BulkRouteImport.tsx` |
| Selecione um arquivo CSV para importar | `src/components/transportadoras/BulkRouteImport.tsx` |
| Erro ao alterar webhook | `src/components/transportadoras/FreightWebhooks.tsx` |
| Erro ao cadastrar webhook | `src/components/transportadoras/FreightWebhooks.tsx` |
| Erro ao remover webhook | `src/components/transportadoras/FreightWebhooks.tsx` |
| Erro ao processar resposta | `src/components/transportadoras/NormalizationMapping.tsx` |
| Insira um texto para testar | `src/components/transportadoras/NormalizationMapping.tsx` |
|  className={cn(alertVariants({ variant }), className)} {...props} /> )); Alert.displayName =  | `src/components/ui/alert.tsx` |
|  className= | `src/components/usuarios/ConvidarUsuarioDialog.tsx` |
| Falha ao exportar: ${msg} | `src/features/db-observability/components/ExportHealthReportButton.tsx` |
| ; import { AlertTriangle, TrendingDown, TrendingUp } from  | `src/features/db-observability/components/HealthRegressionAlert.tsx` |
| Falha ao ${action} PID ${pid} | `src/features/db-observability/components/LongRunningQueriesCard.tsx` |
| ; import { Activity, AlertTriangle, CheckCircle2, ShieldAlert } from  | `src/features/db-observability/components/TransactionHealthCard.tsx` |
| ; import { HardDriveDownload, AlertTriangle, CheckCircle2, ShieldAlert } from  | `src/features/db-observability/components/WalHealthCard.tsx` |
| Erro: ${e.message} | `src/features/db-observability/hooks/useIndexProposals.ts` |
| Erro:  | `src/features/db-observability/hooks/useLongRunningQueries.ts` |
| Erro ao recalcular: ${e.message} | `src/features/db-observability/hooks/useRecalcularSlo.ts` |
| Sem amostras de saúde em ${dia}: nada foi recalculado | `src/features/db-observability/hooks/useRecalcularSlo.ts` |
| Erro:  | `src/features/preferences/hooks/useUserPreferences.ts` |
| Não gravou a política de frete | `src/hooks/usePoliticaFrete.ts` |
| Histórico da conversa não pôde ser gravado. | `src/hooks/ai/useHistoricoChat.ts` |
| Erro ao remover relatório | `src/hooks/analytics/useScheduledReports.tsx` |
| Erro:  | `src/hooks/analytics/useScheduledReports.tsx` |
| useAuth must be used within an AuthProvider | `src/hooks/auth/useAuth.tsx` |
| Erro ao encerrar sessão | `src/hooks/auth/useDeviceSessions.ts` |
| Erro ao encerrar sessões | `src/hooks/auth/useDeviceSessions.ts` |
| User not authenticated | `src/hooks/auth/useDeviceSessions.ts` |
| Erro:  | `src/hooks/auth/useGestaoUsuarios.ts` |
| Erro:  | `src/hooks/auth/useLgpdErase.ts` |
| Código inválido | `src/hooks/auth/useMFA.ts` |
| Código inválido. Tente novamente. | `src/hooks/auth/useMFA.ts` |
| Erro ao criar desafio de verificação | `src/hooks/auth/useMFA.ts` |
| Erro ao desativar 2FA | `src/hooks/auth/useMFA.ts` |
| Erro ao iniciar configuração do 2FA | `src/hooks/auth/useMFA.ts` |
| useMfaGate exige <MfaGateProvider> acima na árvore (ver src/App.tsx). | `src/hooks/auth/useMfaGate.tsx` |
|  ja grava o IP de quem fez o request  * em  | `src/hooks/auth/useNewDeviceDetection.tsx` |
| Erro ao atribuir role | `src/hooks/auth/useRole.ts` |
| Erro ao remover role | `src/hooks/auth/useRole.ts` |
| Autenticação cancelada | `src/hooks/auth/useWebAuthn.tsx` |
| Autenticação falhou | `src/hooks/auth/useWebAuthn.tsx` |
| Credencial não encontrada para este usuário | `src/hooks/auth/useWebAuthn.tsx` |
| Entre na sua conta antes de confirmar a biometria | `src/hooks/auth/useWebAuthn.tsx` |
| Erro ao registrar passkey | `src/hooks/auth/useWebAuthn.tsx` |
| Erro ao remover passkey | `src/hooks/auth/useWebAuthn.tsx` |
| Erro ao renomear passkey | `src/hooks/auth/useWebAuthn.tsx` |
| Erro de segurança. Verifique se está usando HTTPS | `src/hooks/auth/useWebAuthn.tsx` |
| Erro na autenticação biométrica | `src/hooks/auth/useWebAuthn.tsx` |
| Falha ao criar credencial | `src/hooks/auth/useWebAuthn.tsx` |
| Registro cancelado pelo usuário | `src/hooks/auth/useWebAuthn.tsx` |
| Seu dispositivo não suporta autenticação biométrica | `src/hooks/auth/useWebAuthn.tsx` |
| Você precisa estar logado para registrar uma passkey | `src/hooks/auth/useWebAuthn.tsx` |
| Erro ao atualizar | `src/hooks/common/useBulkActions.ts` |
| Erro ao mover para lixeira | `src/hooks/common/useBulkActions.ts` |
| Erro ao restaurar | `src/hooks/common/useBulkActions.ts` |
| Erro: ${error.message} | `src/hooks/common/useComments.tsx` |
| Usuário não autenticado | `src/hooks/common/useComments.tsx` |
| Não foi possível copiar o link | `src/hooks/common/useCopiarLinkDaVisao.ts` |
| Erro ao exportar:  | `src/hooks/common/useExport.tsx` |
| Nenhum dado para exportar | `src/hooks/common/useExport.tsx` |
| Erro ao importar: ${error instanceof Error ? error.message :  | `src/hooks/common/useImportData.ts` |
| Erro ao processar arquivo: ${error instanceof Error ? error.message :  | `src/hooks/common/useImportData.ts` |
| Nenhum dado válido para importar | `src/hooks/common/useImportData.ts` |
| ${failCount} operações falharam na sincronização | `src/hooks/common/useOnlineStatus.tsx` |
| Você está offline | `src/hooks/common/useOnlineStatus.tsx` |
| useTimezone must be used within a TimezoneProvider | `src/hooks/common/useTimezone.tsx` |
| Arquivo muito grande. Máximo: ${maxSizeMB}MB | `src/hooks/data/useDocumentUpload.ts` |
| Assinatura de arquivo inválida. O arquivo pode estar corrompido ou falsificado. | `src/hooks/data/useDocumentUpload.ts` |
| Erro ao enviar arquivo. | `src/hooks/data/useDocumentUpload.ts` |
| Erro ao remover arquivo. | `src/hooks/data/useDocumentUpload.ts` |
| Não foi possível remover: só quem enviou o arquivo ou um administrador pode removê-lo. | `src/hooks/data/useDocumentUpload.ts` |
| Tipo de arquivo não permitido. Use PDF, JPG ou PNG. | `src/hooks/data/useDocumentUpload.ts` |
| Falha ao gerar URL assinada | `src/hooks/data/useFotosAssinadas.ts` |
| Apenas imagens são permitidas | `src/hooks/data/useImageUpload.tsx` |
| Erro ao excluir imagem | `src/hooks/data/useImageUpload.tsx` |
| Erro no upload: ${error instanceof Error ? error.message :  | `src/hooks/data/useImageUpload.tsx` |
| Não foi possível excluir: só quem enviou a imagem ou um administrador pode excluí-la. | `src/hooks/data/useImageUpload.tsx` |
| Erro ao remover item | `src/hooks/data/useSoftDelete.ts` |
| Erro ao restaurar item | `src/hooks/data/useSoftDelete.ts` |
| useAchievementNotifications must be used within an AchievementProvider | `src/hooks/gamification/useAchievementNotifications.tsx` |
| Erro:  | `src/hooks/gamification/useGamification.ts` |
| Gamificação desativada nas configurações | `src/hooks/gamification/useGamification.ts` |
| User not authenticated | `src/hooks/gamification/useGamification.ts` |
| Verificando se a gamificação está ativa | `src/hooks/gamification/useGamification.ts` |
| Reenvio recusado pelo destino (HTTP ${resposta?.status ??  | `src/hooks/integrations/useClientWebhooks.tsx` |
| Erro ao enviar cotação por e-mail | `src/hooks/integrations/useCotacaoEmail.tsx` |
| Erro ao enviar WhatsApp | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Erro ao enviar cotação via WhatsApp | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Erro:  | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Serviço WhatsApp temporariamente indisponível (Circuit Breaker) | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Erro no banco externo: ${e.message} | `src/hooks/integrations/useExternalDbBridge.tsx` |
| Melhor Envio indisponível: token não configurado no Supabase. | `src/hooks/logistics/melhorEnvioStore.ts` |
| )         .eq( | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| A transportadora recusou a consulta: ${falha.erro} | `src/hooks/logistics/useAtualizarRastreio.ts` |
| Erro ao alocar entrega no box | `src/hooks/logistics/useBoxManagement.tsx` |
| Erro ao atualizar Cross-docking | `src/hooks/logistics/useBoxManagement.tsx` |
| Erro ao liberar box | `src/hooks/logistics/useBoxManagement.tsx` |
| ) {     await acaoNotificar(action, rule);     return;   }   if (action.type ===  | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| ;   await supabase.from( | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| regra  | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| , label:  | `src/hooks/logistics/useBusinessRules.tsx` |
| Erro ao atualizar regra: ${error.message} | `src/hooks/logistics/useBusinessRules.tsx` |
| Erro ao criar regra: ${error.message} | `src/hooks/logistics/useBusinessRules.tsx` |
| Erro ao excluir regra: ${error.message} | `src/hooks/logistics/useBusinessRules.tsx` |
| Resposta inválida do serviço de clima | `src/hooks/logistics/useClimaAtual.ts` |
| Arquivo vazio | `src/hooks/logistics/useConciliacao.tsx` |
| Arquivo vazio ou formato inválido | `src/hooks/logistics/useConciliacao.tsx` |
| Conciliação financeira desativada nas configurações | `src/hooks/logistics/useConciliacao.tsx` |
| Erro ao importar:  | `src/hooks/logistics/useConciliacao.tsx` |
| Erro:  | `src/hooks/logistics/useConciliacao.tsx` |
| Esta entrega ja foi conciliada em outro item. Recarregue a lista para ver qual. | `src/hooks/logistics/useConciliacao.tsx` |
| Nenhum item pendente para conciliar | `src/hooks/logistics/useConciliacao.tsx` |
| Valor nao reconhecido em ${valoresIlegiveis.length} linha(s), importadas com R$ 0,00: ${amostra}${resto}. Corrija a planilha e importe de novo. | `src/hooks/logistics/useConciliacao.tsx` |
| Verificando se a conciliação está ativa | `src/hooks/logistics/useConciliacao.tsx` |
| Erro ao atualizar alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro ao criar alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro ao remover alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro:  | `src/hooks/logistics/useCotacoesMulticanal.tsx` |
| Circuit Breaker: O serviço de análise preditiva está temporariamente suspenso devido a falhas recorrentes. | `src/hooks/logistics/useDelayPrediction.tsx` |
| Créditos de IA esgotados. Adicione créditos no workspace. | `src/hooks/logistics/useDelayPrediction.tsx` |
| Erro na análise: ${message} | `src/hooks/logistics/useDelayPrediction.tsx` |
| Limite de requisições excedido. Aguarde alguns minutos. | `src/hooks/logistics/useDelayPrediction.tsx` |
| Serviço de IA temporariamente indisponível (Resiliência Ativa) | `src/hooks/logistics/useDelayPrediction.tsx` |
| ⚠️ ${altos} entrega(s) com risco ALTO de atraso | `src/hooks/logistics/useDelayPrediction.tsx` |
| 🚨 ${criticos} entrega(s) com risco CRÍTICO de atraso! | `src/hooks/logistics/useDelayPrediction.tsx` |
| 🚨 Alerta Crítico: ${criticos} entregas críticas e ${altos} com alto risco de atraso! | `src/hooks/logistics/useDelayPrediction.tsx` |
| Geocodificação incompleta | `src/hooks/logistics/useDeliveryRoutes.tsx` |
| Erro ao salvar alerta:  | `src/hooks/logistics/useEditarAlertaCusto.ts` |
| Erro ao excluir ocorrência:  | `src/hooks/logistics/useExcluirOcorrencia.ts` |
| Erro ao adicionar tabela de frete:  | `src/hooks/logistics/useFreightQuotation.tsx` |
| Erro ao atualizar tabela de frete:  | `src/hooks/logistics/useFreightQuotation.tsx` |
| Erro ao remover tabela de frete:  | `src/hooks/logistics/useFreightQuotation.tsx` |
| Erro ao buscar pedido: ${e.message} | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Erro ao cancelar: ${e.message} | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Erro ao criar pedido: ${e.message} | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Erro na cotação Lalamove: ${e.message} | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Integração Lalamove desativada nas configurações | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Verificando se a integração Lalamove está ativa | `src/hooks/logistics/useLalamoveOrders.tsx` |
| Aguardando motorista aceitar o pedido... | `src/hooks/logistics/useLalamoveTracking.tsx` |
| Erro ao iniciar rastreamento | `src/hooks/logistics/useLalamoveTracking.tsx` |
| ID do pedido é obrigatório | `src/hooks/logistics/useLalamoveTracking.tsx` |
| Não foi possível obter detalhes do pedido | `src/hooks/logistics/useLalamoveTracking.tsx` |
| Rastreamento Lalamove desativado nas configurações | `src/hooks/logistics/useLalamoveTracking.tsx` |
| Erro ao criar solicitação. | `src/hooks/logistics/useLogisticaReversaReal.tsx` |
| Erro ao inserir no carrinho:  | `src/hooks/logistics/useMelhorEnvio.tsx` |
| Erro na compra:  | `src/hooks/logistics/useMelhorEnvio.tsx` |
| Erro na cotação:  | `src/hooks/logistics/useMelhorEnvio.tsx` |
| Erro:  | `src/hooks/logistics/useMelhorEnvio.tsx` |
| Integração Melhor Envio desativada nas configurações | `src/hooks/logistics/useMelhorEnvio.tsx` |
| Verificando se a integração Melhor Envio está ativa | `src/hooks/logistics/useMelhorEnvio.tsx` |
| N\u00e3o foi poss\u00edvel salvar:  | `src/hooks/logistics/usePredictionAccuracySettings.ts` |
| Erro no responsável:  | `src/hooks/logistics/useResponsavelOcorrencia.ts` |
| Dado obtido por rota alternativa | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Informe a entrega ou marque como ignorado | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Integração Rodonaves desativada nas configurações | `src/hooks/logistics/useRodonavesTracking.tsx` |
| … +442 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `assistant` | `src/components/ai/AIAssistant.tsx` |
| `user` | `src/components/ai/AIAssistant.tsx` |
| `default` | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| `granted` | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| `unsupported` | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| `denied` | `src/components/notifications/PushNotificationCard.tsx` |
| `denied` | `src/components/notifications/SLANotificationSettings.tsx` |
| `granted` | `src/components/notifications/SLANotificationSettings.tsx` |
| `permissionId` | `src/components/security/PermissionMatrix.tsx` |
| `role` | `src/components/security/PermissionMatrix.tsx` |
| `denied` | `src/components/security/SecurityNotificationSettings.tsx` |
| `granted` | `src/components/security/SecurityNotificationSettings.tsx` |
| `assistant` | `src/hooks/ai/useHistoricoChat.ts` |
| `user` | `src/hooks/ai/useHistoricoChat.ts` |
| `admin` | `src/hooks/auth/useAuth.tsx` |
| `dev` | `src/hooks/auth/useAuth.tsx` |
| `permissionCode` | `src/hooks/auth/usePermissions.ts` |
| `role` | `src/hooks/auth/useRole.ts` |
| `admin` | `src/hooks/data/useDeletedRecords.ts` |
| `granted` | `src/hooks/logistics/slaAvisosBrowser.ts` |
| `granted` | `src/hooks/logistics/useSLANotifications.tsx` |
| `denied` | `src/hooks/notifications/useNotifications.tsx` |
| `granted` | `src/hooks/notifications/useNotifications.tsx` |
| `granted` | `src/hooks/notifications/usePushNotifications.tsx` |
| `granted` | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| `gestor` | `src/pages/ConfiguracoesFrete.tsx` |
| `gestor` | `src/pages/CorridasAprovacao.tsx` |
| `admin` | `src/pages/GerenciamentoUsuarios.tsx` |
| `r` | `src/pages/GerenciamentoUsuarios.tsx` |
| `service_role` | `supabase/functions/_shared/alcadaFinanceira.ts` |
| `authenticated` | `supabase/functions/_shared/auth.ts` |
| `service_role` | `supabase/functions/_shared/auth.ts` |
| `true` | `supabase/functions/_shared/carrierFlags.ts` |
| `service_role` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `service_role` | `supabase/functions/braspress-sync/index.ts` |
| `undefined` | `supabase/functions/carrier-gateway/index.ts` |
| `service_role` | `supabase/functions/db-health-snapshot/index.ts` |
| `service_role` | `supabase/functions/db-health-weekly-report/index.ts` |
| `service_role` | `supabase/functions/db-regression-monitor/index.ts` |
| `service_role` | `supabase/functions/health-probe/index.ts` |
| `admin` | `supabase/functions/lgpd-erase-user/index.ts` |
| `authenticated` | `supabase/functions/log-security-event/index.ts` |
| `service_role` | `supabase/functions/notify-client-status/index.ts` |
| `service_role` | `supabase/functions/predict-delays-scheduled/index.ts` |
| `service_role` | `supabase/functions/resend-email/index.ts` |
| `service_role` | `supabase/functions/sync-risk-zones/index.ts` |
| `admin` | `supabase/migrations/20261215190000_credenciais_transportadora_cifradas.sql` |
| `admin` | `supabase/migrations/20261226220000_exigir_segundo_fator_no_servidor.sql` |
| `admin` | `supabase/migrations/20261229200000_credenciais_transportadora_e_dev.sql` |
| `dev` | `supabase/migrations/20261229200000_credenciais_transportadora_e_dev.sql` |
| `admin` | `supabase/migrations/20261231010000_alcada_financeira_no_servidor.sql` |
| `admin` | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `user` | `supabase/migrations/20261231070000_e710_tarefa_planejar_frete.sql` |
| `admin` | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `user` | `supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql` |
| `admin` | `supabase/rollbacks/20261229200000_credenciais_transportadora_e_dev.sql` |

## K. Testes como especificação (7466 testes em 892 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts` | 76 | o registro tem os 117 contratos da espinha e dos acrescimos · cada contrato diz quem e o dono e para quem vai · tipo ou versao sem contrato registrado levanta erro (nunca passa calado) · pedido.criado com todos os ids e aprovado … |
| `src/lib/formatters.test.ts` | 64 | formatDate · devolve o traco para vazio e para data invalida · nao desloca o dia ao formatar data pura ISO (guarda de UTC-3) · formata objeto Date no padrao brasileiro dd/MM/yyyy … |
| `tests/contracts/rodonaves-cotacao-payload.spec.ts` | 42 | cotacao Rodonaves — corpo da simulacao v3 · manda os campos que a API v3 exige, com o nome do spec · cobre todo campo obrigatorio do spec gravado · sem id de cidade nao monta corpo (a API devolve 400 sem CityId) … |
| `src/hooks/common/useKeyboardShortcuts.test.tsx` | 41 | isTypingTarget · reconhece input, textarea, select e contenteditable · não considera div comum nem null · useKeySequence … |
| `src/lib/sentryPrivacidade.test.ts` | 40 | mascararTexto · troca e-mail, CPF, telefone e token por marcadores · esconde o valor da chave em erro do Postgres, qualquer que seja a coluna · bateria de cenários: dado de pessoa nunca passa … |
| `src/lib/statusTransitions.test.ts` | 40 | TRANSICOES_ENTREGA · todo valor do enum e chave do mapa · pronto_despacho nao pode ir direto para entregue · saiu_entrega pode ir para entregue ou ocorrencia … |
| `src/lib/conciliacaoImport.test.ts` | 38 | toISODate · formats Date objects · parses Brazilian dd/MM/yyyy strings · parses ISO strings … |
| `src/lib/validations.test.ts` | 36 | isValidEmail · mantem o veredito da implementacao anterior · trata vazio como valido (campo opcional) · responde de imediato a entrada patologica que travava a regex … |
| `src/lib/faturas/fatura.test.ts` | 34 | classificarItem · considera conciliado quando a diferenca cabe na tolerancia · marca divergente quando cobrado acima do cotado · marca divergente quando cobrado abaixo do cotado … |
| `src/components/dashboard/PerformanceChart.test.tsx` | 32 | PerformanceChart — gráfico de área (padrão) · entrega os dados e a chave da série ao AreaChart · série secundária só existe quando secondaryDataKey é passado · xAxisKey customizado chega ao eixo X … |
| `src/components/common/DateRangePicker.test.tsx` | 30 | dateRangePresets — o intervalo que cada atalho promete · hoje e ontem são um único dia · últimos 7/14/30/90 dias incluem hoje (borda: 7 dias = hoje + 6) · esta semana e semana passada seguem domingo→sábado do pt-BR … |
| `supabase/functions/_shared/promo-tarefas/horasUteis.test.ts` | 30 | somarDiasUteis / subtrairDiasUteis: fim de semana não conta: sexta + 1 = segunda; sábado + 1 = segunda · somarDiasUteis / subtrairDiasUteis: feriado no meio da semana é pulado · somarDiasUteis / subtrairDiasUteis: feriado na sexta + na segunda: quinta + 1 = terça · somarDiasUteis / subtrairDiasUteis: virada de ano: 31/12 + 1 = 02/01 com 01/01 feriado … |
| `src/lib/saudeTransportadoras.test.ts` | 29 | situacaoDaIntegracao · sem operação instalada não há integração, mesmo com cadastro · adapter instalado sem cadastro aparece como cadastro ausente · api indisponível vence homologação … |
| `src/lib/rodonaves/eventCodes.test.ts` | 29 | normalizeCode · normaliza nulos e vazios · preserva subníveis decimais · mantém códigos não numéricos intactos … |
| `supabase/functions/_shared/promo-tarefas/contrato.endpoints.test.ts` | 29 | tarefas-api válido: listar e atualizar passam, com resposta de forma fixa · tarefas-api válido: desde_seq ausente, negativo ou texto vira 0 (como sempre foi) · tarefas-api válido: chave fora do contrato é descartada, não recusada · tarefas-api: acao ausente, null, tipo errado, vazia ou desconhecida → 422 acao_desconhecida … |
| `src/hooks/common/useOnlineStatus.cobertura.test.tsx` | 27 | useOnlineStatus · começa com o valor de navigator.onLine · ao perder a conexão marca offline e avisa o usuário · ao voltar depois de ficar offline avisa que a conexão foi restaurada … |
| `src/components/ui/skeletons.cobertura.test.tsx` | 25 | Skeleton · usa shimmer e variante default por padrao · sem shimmer usa animate-pulse · variante %s aplica a classe %s … |
| `src/hooks/auth/useMFA.cobertura.test.tsx` | 25 | useMFA - checkMFAStatus · sem usuário devolve false e não consulta fatores · guarda só os fatores TOTP verificados e marca como inscrito · sem fatores verificados fica não inscrito … |
| `supabase/functions/_shared/promo-tarefas/envelope.test.ts` | 25 | lerChaves: vazio nao devolve chave nenhuma (fail-closed) · lerChaves: formato v1 (texto e virgula) continua valendo · lerChaves: JSON com nomes · lerChaves: JSON por sistema vira sistema.nome … |
| `tests/contracts/carrier-status-canonico.spec.ts` | 25 | etapa 028 - fases canonicas · declara exatamente as doze fases do plano · tem rotulo legivel para toda fase · so entregue, devolvido, extraviado e cancelado encerram o frete … |
| `src/components/rodonaves/RTEPickupActions.cobertura.test.tsx` | 24 | RTEPickupActions · sem a flag da etapa 076, a criação por cotação fica escondida · com a flag ligada, cria a coleta pela cotação e manda o coletaId · protocolo salvo na coleta já vem preenchido no campo … |
| `src/hooks/auth/useAuth.cobertura.test.tsx` | 24 | useAuth - uso fora do provider · lança erro claro sem AuthProvider · AuthProvider - hidratação da sessão em cache · sem sessão guardada começa deslogado, sem buscar perfil … |
| `src/services/api/authService.test.ts` | 24 | authService.fetchProfile · devolve o perfil do usuario consultado · devolve null quando o banco recusa a consulta · devolve null quando o usuario nao tem linha em profiles … |
| `supabase/functions/_shared/motorMulticanal.test.ts` | 24 | normalizarPesos divide pela soma · normalizarPesos cai no padrao quando tudo e zero · normalizarPesos ignora valor negativo · restricao barra peso acima do limite … |
| `src/lib/rodonaves/occurrencePhase.test.ts` | 23 | normalizeOccurrence · aceita número, string e string com zeros à esquerda · parseRTEDate · converte data brasileira com e sem hora … |
| `supabase/functions/_shared/carrierRastreioSync.test.ts` | 23 | decidirConsulta consulta pela NF quando ha documento · decidirConsulta para sem CPF/CNPJ e explica · decidirConsulta cai para o numero do pedido · decidirConsulta para em fase final … |
| `src/hooks/common/useExport.cobertura.test.tsx` | 22 | useExport - CSV · gera CSV com BOM, cabeçalhos, escapes e valores nulos · usa o nome  · informa o erro quando algo lança … |
| `src/hooks/notifications/useNotificationPreferences.cobertura.test.tsx` | 22 | useNotificationPreferences · antes de carregar usa os padroes, isLoaded=false e mostra tudo · carrega do banco e assume true para whatsapp nulo · sem registro, migra o localStorage para o banco e limpa a chave … |
| `tests/contracts/carrier-retry.spec.ts` | 22 | carrier-retry: perfis · cada transportadora tem perfil próprio · frota não repete (não tem edge externa) · só leitura pode repetir … |
| `src/components/logistics/LogisticaReversaFormDialog.cobertura.test.tsx` | 21 | LogisticaReversaFormDialog — vínculos · carrega os vínculos com o formulário aberto · rótulo do cliente inclui o nome fantasia só quando ele difere da razão social · rótulo da entrega traz o código de rastreio quando existe … |
| `src/hooks/system/useOrganizacoes.test.ts` | 21 | slugDoNome · tira acento, espaço e maiúscula · devolve vazio quando não sobra letra nem número · useOrganizacoes … |
| `src/lib/predictions/rootCauseAnalyzer.test.ts` | 21 | classifyMotivo · classifica %s corretamente · retorna  · normalizeMotivos … |
| `src/lib/rodonaves/latencyTrend.test.ts` | 21 | buildLatencyTrend · retorna vazio para entrada vazia · agrupa amostras da mesma hora em um único bucket · separa buckets por hora e ordena cronologicamente … |
| `tests/contracts/carrier-gateway.spec.ts` | 21 | carrier-gateway: catálogo · anuncia as seis transportadoras do plano com as operações de cada uma · transportadora sem integração instalada aparece no catálogo, mas sem operação · carrier-gateway: recusa antes de chamar … |
| `tests/contracts/rodonaves-sync-events.spec.ts` | 21 | rastreio v3: formato do payload · le events em camelCase (spec) e Events em PascalCase (legado) · le o primeiro registro do lote em Data[] · payload sem eventos nao inventa status … |
| `src/components/ui/card.cobertura.test.tsx` | 20 | Card e partes · Card aplica variante, tamanho e hover e repassa ref e props · Card sem props usa a variante default · CardHeader so aplica o degrade com gradient … |
| `src/features/preferences/components/PreferencePanel.cobertura.test.tsx` | 20 | PreferencePanel (cobertura) · mostra as três seções · marca o tema atual como selecionado · trocar o tema grava a preferência e dá feedback tátil leve … |
| `src/hooks/auth/useRole.test.ts` | 20 | useRole - leitura do papel · usuario deslogado: nao consulta o banco e nao e admin · usuario admin: reconhece o papel e filtra pelo proprio id · usuario comum: nao recebe permissao de admin … |
| `src/hooks/ui/useQRScanner.cobertura.test.tsx` | 20 | useQRScanner - suporte e câmeras · isSupported reflete a existência de BarcodeDetector · ao montar lista as câmeras e prefere a traseira · sem câmera traseira escolhe a primeira … |
| `src/lib/systemHealth.test.ts` | 20 | heartbeatAgeMs · devolve a idade em ms · devolve null sem carimbo ou com data invalida · nunca devolve idade negativa … |
| `src/lib/rodonaves/janelasDoLote.test.ts` | 20 | fretesDoLote · identifica o frete por CT-e, protocolo ou NF · sem identificador o registro é ignorado e a chave não se repete · payload vazio devolve lista vazia … |
| `src/pages/LojaRecompensas.cobertura.test.tsx` | 20 | LojaRecompensas — estados da tela · enquanto carrega nao mostra o catalogo · erro de consulta mostra mensagem e acao de tentar novamente · catalogo vazio mostra o estado vazio da loja … |
| `supabase/functions/_shared/promo-tarefas/chaveNegocio.test.ts` | 20 | todo formato declarado no registro é legível por este módulo · os 4 formatos do plano estão declarados nos tipos certos · formato mal escrito é recusado, não compilado em silêncio · {ciclo} e {k} só aceitam número; {id} aceita uuid e código … |
| `tests/contracts/carrier-dicionario.spec.ts` | 20 | dicionário de códigos — etapa 016/027 · com dicionário vazio o evento é idêntico ao normalizador estático · código que nem o banco nem o mapa estático conhecem fica pendente · fase cadastrada no banco manda sobre o mapa estático … |
| `src/components/ai/AIAssistant.cobertura.test.tsx` | 19 | AIAssistant (cobertura) · sem mensagens mostra a boas-vindas e o aviso de modo seguro · as sugestões da boas-vindas preenchem o campo sem enviar · o botão de enviar fica desabilitado com o campo vazio … |
| `src/components/freight/cadastroNaCotacao.test.tsx` | 19 | SeletorCaixa · sugere a quantidade de caixas pelos itens do pedido · pede a quantidade quando o campo está vazio · explica o cadastro %s … |
| `src/components/notifications/UserNotificationCenter.cobertura.test.tsx` | 19 | UserNotificationCenter (cobertura) · sem notificações, o sino não mostra contador · mostra o contador de não lidas e limita a 99+ · mostra o número exato quando abaixo de 100 … |
| `src/components/onboarding/OnboardingWizard.cobertura.test.tsx` | 19 | OnboardingWizard (cobertura) · com showWizard falso não renderiza o diálogo · boas-vindas: mostra o total de módulos e a soma de XP das etapas · Iniciar Workshop troca para a visão de etapas … |
| `src/hooks/data/useRealtime.cobertura.test.tsx` | 19 | useRealtime — eventos · assina postgres_changes com schema, evento e filtro informados · sem filtro, nao inclui a chave filter na config · enabled=false nao abre canal … |
| `src/hooks/logistics/useQuotationFlow.cobertura.test.tsx` | 19 | useQuotationFlow estado inicial e dados derivados · comeca no passo dados, sem busca e sem selecao · normaliza tabelas de frete aplicando defaults e calcula as estatisticas · tolera useFreightQuotation e smartCarrier indefinidos … |
| `src/components/coletas/PickupDetailsDialog.cobertura.test.tsx` | 18 | PickupDetailsDialog — cabeçalho e detalhes · sem coleta não renderiza nada · mostra número, status, fornecedor, endereço, volumes e peso · sem fornecedor, transportadora ou data usa os textos padrão … |
| `src/components/coletas/PickupDialog.cobertura.test.tsx` | 18 | PickupDialog — listas de apoio e selects · ao abrir busca fornecedores e transportadoras ativos com limite · fechado não consulta nada · escolher fornecedor, transportadora e status vai para o insert … |
| `src/components/pwa/InstallPrompt.cobertura.test.tsx` | 18 | InstallPrompt (cobertura) · o convite do navegador é cancelado (preventDefault) para ser reaproveitado · só aparece depois da espera configurada · app já instalado (standalone): nunca mostra o convite … |
| `src/components/rewards/RewardItemManager.test.tsx` | 18 | RewardItemManager — acesso e estados · não admin não vê o cadastro · lista vazia mostra o estado vazio com o botão de cadastro · RewardItemManager — cadastro e edição … |
| `src/features/db-observability/cron-status.test.ts` | 18 | interpretarSchedule · aceita os formatos que o banco usa hoje · expande passo, faixa e lista · recusa formato invalido em vez de chutar … |
| `src/hooks/auth/useMfaGate.test.tsx` | 18 | useMfaGate · libera conta sem 2FA sem consultar a lista de fatores · exige o codigo quando ha TOTP verificado e a sessao esta em aal1 · navegar entre rotas nao volta para carregando nem reconsulta o servidor … |
| `src/hooks/notifications/useNotifications.cobertura.test.tsx` | 18 | useNotifications · busca as 50 notificacoes mais recentes do usuario e calcula derivados · nao consulta o banco sem usuario logado · erro na consulta mantem a lista vazia … |
| `src/lib/freightForecast.test.ts` | 18 | serieHistoricaFrete · devolve vazio sem entrada · soma por mes e completa mes vazio dentro da janela com zero · nao recua alem de 6 meses mesmo com dado antigo … |
| `src/lib/mensagensErro.test.ts` | 18 | mensagemDeFalha (etapas 108-110) · sem conexão manda verificar a rede · tempo esgotado pede para aguardar · falha do servidor e do sistema, não da conexão do usuário … |
| `src/lib/routes.test.ts` | 18 | registro unico de rotas (etapa 001) · toda rota do App tem entrada no registro · o registro nao inventa rota que o App nao monta · todo endereco descontinuado aponta para uma rota registrada … |
| `src/lib/braspress/cotacaoBraspress.test.ts` | 18 | montarPayloadCotacao · manda documento e CEP como string de dígitos e cubagem em metros · aceita CNPJ como destinatário (PJ) e tipo de frete consignado · acumula todos os erros em vez de parar no primeiro … |
| `src/pages/TransportadorasForm.cobertura.test.tsx` | 18 | TransportadorasForm.FormFields — aba Geral · edita cada campo de texto e reflete no estado do formulario · campos mascarados de CNPJ e WhatsApp gravam o valor digitado · mostra os valores iniciais e a homologacao vinda do estado … |
| `tests/contracts/carrier-flags.spec.ts` | 18 | flags de transportadora: chaves e leitura · a chave da operação é derivada do slug e da operação · sem linhas nada é bloqueado · flag de outra transportadora não interfere … |
| `tests/contracts/notificacoes-paginacao-servidor.spec.ts` | 18 | Notificacoes: paginacao, filtro e busca no servidor (etapas 213-215) · pede a contagem exata ao servidor — sem count nao existe total real · recorta a pagina com range e nao com limit · ordena por created_at e desempata por id, nessa ordem … |
| `src/components/alertas/EditarAlertaCustoDialog.cobertura.test.tsx` | 17 | EditarAlertaCustoDialog (cobertura) · alerta global não mostra os campos de transportadora nem de estado · trocar o tipo para transportadora exibe o seletor de transportadora · transportadora sem nome fantasia usa o id como rótulo … |
| `src/components/dashboard/MissionDetail.test.tsx` | 17 | MissionDetail — cabeçalho e dados da missão · mostra status, previsão formatada em pt-BR e código de rastreio · dado ausente não deixa campo vazio: previsão vira travessão, rastreio vira AGUARDANDO e cliente vira CLIENTE FINAL · data em formato inválido é devolvida crua, sem quebrar a tela … |
| `src/components/layout/Header.cobertura.test.tsx` | 17 | Header — conteudo · mostra o titulo da pagina e os blocos laterais · sem perfil mostra Usuario, iniciais U e cargo Operador · com perfil mostra nome, iniciais e cargo … |
| `src/components/ui/button.cobertura.test.tsx` | 17 | buttonVariants · usa variante e tamanho default sem argumentos · variante %s inclui %s · tamanho %s inclui %s … |
| `src/hooks/common/useGlobalSearch.cobertura.test.tsx` | 17 | useGlobalSearch - estado básico · começa vazio, fechado e sem consultar o banco · consulta menor que o mínimo (2) não dispara busca · respeita minQueryLength customizado e ignora espaços nas pontas … |
| `src/hooks/security/useIntegrationValidation.cobertura.test.tsx` | 17 | useIntegrationValidation — validateAll · estado inicial lista as 5 integracoes, Supabase ainda sem medicao · tudo ok: chama cada edge function com o corpo certo e avisa sucesso · erros de cada integracao viram status error com a mensagem e um aviso agregado … |
| `src/lib/desempenhoPrazo.test.ts` | 17 | desempenhoPrazo — o que entra na conta · entrega em trânsito não entra · entrega sem previsão não entra · data inválida não entra … |
| `src/lib/fileSignature.test.ts` | 17 | matchesMagicBytes · aceita PDF cujo cabecalho casa com a assinatura · recusa PNG cujo cabecalho e de JPEG · recusa tipo fora da tabela de assinaturas … |
| `src/lib/rodonaves/capabilities.test.ts` | 17 | matriz de capacidades · não possui ações duplicadas · todo status possui rótulo · todo gateway referenciado possui perfil de latência … |
| `src/lib/rodonaves/freightHealth.test.ts` | 17 | businessDaysBetween · ignora fins de semana · ignora feriados nacionais fixos · aceita feriados customizados … |
| `src/lib/rodonaves/gatewaySLO.test.ts` | 17 | normalizeTarget · usa padrões quando ausente · limita valores fora da faixa · tolera NaN … |
| `src/lib/rodonaves/sloAlerts.test.ts` | 17 | severityForStatus · mapeia status para severidade · evaluateSLOAlerts · dispara alerta crítico sem histórico … |
| `src/pages/Despachos.test.tsx` | 17 | mover entrega de status (Despachos) · transicao permitida com count 1: um update com a versao lida, sucesso e a fila e recarregada · sem destino unico (despachado): nao oferece o botao e nao escreve · count 0 (registro alterado por outro usuario): recusa com a mensagem de conflito, sem anunciar sucesso … |
| `tests/contracts/freight-quote-for-gifts.spec.ts` | 17 | freight-quote-for-gifts — autenticação · chave errada -> 401 unauthorized e o motor não é chamado · sem header -> 401 · secret ausente no ambiente -> 401 até com chave enviada (fail-closed) … |
| `tests/contracts/rodonaves-acoes-bloqueadas.spec.ts` | 17 | escopo por acao · classifica alteracao de cadastro, cotacao e coleta como escrita · classifica leitura e consulta como leitura · acao nao mapeada conta como leitura (fail-open) … |
| `src/components/common/ErrorBoundary.cobertura.test.tsx` | 16 | ErrorBoundary — acoes e fallback · envia a excecao ao Sentry com a pilha de componentes · mostra o fallback customizado em vez da tela padrao · Tentar Restaurar limpa o erro e renderiza os filhos de novo … |
| `src/components/dashboard/LogisticsMapWidget.paineis.cobertura.test.tsx` | 16 | LogisticsMapWidget - painel de performance · calcula totais, taxa de conclusão e atrasos · mostra traço na taxa de conclusão quando não há remessas · agrupa a vazão por faixa de hora e conta atrasos por faixa … |
| `src/hooks/analytics/useExecutiveMetrics.cobertura.test.tsx` | 16 | useExecutiveMetrics · sem usuario nenhuma das tres consultas dispara · trends · devolve seis meses em ordem cronologica, mesmo sem dados … |
| `src/hooks/logistics/useConciliacao.cobertura.test.tsx` | 16 | useConciliacao leitura · lista as conciliacoes mais recentes primeiro · expoe o erro quando a listagem falha · selecionar uma conciliacao carrega itens e entregas do periodo … |
| `src/lib/cadastrosCotacao.test.ts` | 16 | sugerirCaixa · escolhe a menor caixa em que os itens cabem · usa várias da maior quando não cabe em uma · não sugere sem quantidade inteira ou sem capacidade cadastrada … |
| `src/lib/rodonaves/coletasNaoRealizadas.test.ts` | 16 | coletasNaoRealizadas · alerta a coleta do dia sem baixa depois do expediente · nao alerta antes do fim do expediente · nao alerta quando a baixa de recebida chegou … |
| `src/lib/rodonaves/sloReport.test.ts` | 16 | buildSLOReport · retorna relatório vazio sem amostras · agrupa por dia e gateway · calcula uptime e falhas corretamente … |
| `supabase/functions/_shared/ocorrenciasAutomaticas.test.ts` | 16 | 093: fase extraviado vira extravio critico sem depender do texto · 093: fase devolvido vira devolucao critica · 093: descricao do evento define o tipo dentro da fase ocorrencia · 093: extravio vence avaria quando o texto tem os dois … |
| `supabase/functions/_shared/contracts/contracts.test.ts` | 16 | etapa 022: corpo acima do limite morre antes do parse · etapa 022: JSON invalido vira INVALID_JSON (400), nao 500 · etapa 022: falha de schema lista o caminho do campo · etapa 024: versao pedida no cabecalho ou na query; ausente = v1 … |
| `tests/contracts/nexus-contracts.spec.ts` | 16 | schemas compartilhados x banco oficial · ENTREGA_STATUS é exatamente o enum entrega_status do banco · COLETA_STATUS é exatamente o enum coleta_status do banco · as duas metades do types.ts concordam (união de tipos x Constants) … |
| `tests/contracts/ocr-receipt-entrada.spec.ts` | 16 | parseReceiptRequest · aceita o caminho que o componente de upload grava · aceita imagem com qualquer extensão do upload (HEIC, JPEG, PNG) · recusa caminho fora da pasta entregas … |
| `tests/contracts/rodonaves-erros-traduzidos.spec.ts` | 16 | campos do FluentValidation · extrai campo + mensagem em portugues · aceita mensagem unica (string) alem da lista · devolve lista vazia quando nao ha errors … |
| `tests/contracts/rodonaves-eventos-rastreio.spec.ts` | 16 | eventoParaLinha · converte o evento em linha com codigo, fase e descricao · aceita a data do portal em dd/mm/aaaa hh:mm · preserva zeros a esquerda no codigo original … |
| `src/components/coletas/PickupDialog.test.tsx` | 15 | PickupDialog — criar coleta · entrada valida: um insert com os campos obrigatorios e a tela e avisada · Manifesto_ID e · endereço curto: o schema recusa, marca o campo e leva o foco até ele … |
| `src/components/melhorenvio/MECompra.test.tsx` | 15 | compra no carrinho confere o saldo · mostra o saldo e compra quando ele cobre o frete · saldo menor que o frete bloqueia o botão e diz quanto falta · saldo que caiu depois de exibido não deixa a compra sair … |
| `src/components/notifications/BrowserNotificationPrompt.cobertura.test.tsx` | 15 | BrowserNotificationPrompt (cobertura) · navegador sem suporte a Notification não mostra nada · espera 3 segundos antes de convidar quando a permissão é padrão · permissão já concedida: nunca convida … |
| `src/components/notifications/NotificationCenter.cobertura.test.tsx` | 15 | NotificationCenter (cobertura) · sem alertas não mostra contador no sino · mostra o contador exato de não lidos · limita o contador a 9+ … |
| `src/hooks/logistics/useCadastrosCotacao.test.ts` | 15 | leitura dos cadastros · lê só o que não foi excluído · trata tabela que ainda não existe como ausente, sem erro · outra falha de leitura vira erro … |
| `src/hooks/logistics/useLogisticaReversaReal.cobertura.test.tsx` | 15 | useVinculosReversa · desabilitado nao consulta nada · habilitado carrega clientes e entregas ativos ordenados · data nula vira lista vazia … |
| `src/lib/conflitoVersao.test.ts` | 15 | assertAtualizou · lanca quando nenhuma linha foi afetada · nao lanca quando a linha foi afetada · nao lanca quando o update nao pediu count … |
| `src/lib/gateMfa.test.ts` | 15 | decidirGateMfa · exige o segundo fator quando a conta tem fator e a sessão está em aal1 · libera quando a sessão já está em aal2 · libera conta sem 2FA configurado (nextLevel aal1) … |
| `src/lib/supabaseEnv.test.ts` | 15 | limparValorEnv · remove as aspas duplas que a Vercel gravou dentro do valor · remove aspas simples e espacos em volta · remove barra final que duplicaria a barra das edge functions … |
| `src/lib/rodonaves/acoesDaOcorrencia.test.ts` | 15 | categoriaDoEvento · traduz o codigo de ocorrencia do portal · evento operacional nao vira excecao · avaliarEvento … |
| `src/pages/Transportadoras.lista.cobertura.test.tsx` | 15 | Transportadoras — estados e listagem · enquanto carrega nao mostra totais nem cartoes · erro na consulta mostra o estado de erro com a mensagem · lista vazia oferece o caminho para as rotas por transportadora … |
| `tests/contracts/ai-logistics-assistant-texto.spec.ts` | 15 | parseAssistantRequest · aceita o pedido mínimo e assume histórico vazio e stream desligado · apara espaços das pontas da pergunta · mantém o alias prompt aceito pelo app antigo … |
| `tests/contracts/evolution-whatsapp-envio.spec.ts` | 15 | parseSendTextRequest · aceita o envio real do hook com instance da lista e E.164 · aceita telefone com DDI sem o + e recusa o que não é E.164 · recusa telefone curto, com máscara ou com letras em vez de normalizar … |
| `tests/contracts/rodonaves-endereco-cep.spec.ts` | 15 | normalizacao do CEP · aceita mascara e numero · recusa tamanho diferente de 8 · traducao do endereco por fonte … |
| `tests/fuzzing/edge-functions.spec.ts` | 15 | requireString sob entrada hostil · só aceita string não vazia; o resto vira ValidationError · o erro aponta o campo culpado · respeita minLength, maxLength e pattern … |
| `src/components/coletas/PickupDetailsDialog.abas.test.tsx` | 14 | PickupDetailsDialog — abas · conferência concluída relê a coleta e volta para os detalhes · o upload do comprovante recebe a coleta e relê ao terminar · aba RTE só existe para transportadora Rodonaves … |
| `src/components/dashboard/LogisticsMapWidget.filtros.cobertura.test.tsx` | 14 | LogisticsMapWidget - lista, busca e filtros · mostra skeleton e nada do painel enquanto carrega · lista só remessas com coordenadas e conta ativos/filtrados · mostra estado vazio sem remessas … |
| `src/components/freight/FreightTableManager.test.tsx` | 14 | FreightTableManager · abre a tabela existente no formulario e salva pela acao de edicao · sem onEdit nao mostra a acao de editar (tela de leitura segue igual) · exportar CSV monta o arquivo com as tabelas da lista … |
| `src/components/security/SecurityOverviewPanel.regression.test.ts` | 14 | SecurityOverviewPanel — score computation · baseline score is 50 with no signals and MFA disabled · MFA adds 20 points · trusted-devices ratio adds up to 10 rounded … |
| `src/hooks/logistics/useRuleExecutionLogs.test.ts` | 14 | useRuleExecutionLogs · abre em  · pagina por faixa com ordenacao estavel (created_at + id) · no filtro  … |
| `src/hooks/system/useBarramentoEventos.test.ts` | 14 | useFilaDeEventos · lê a view evento_fila_saude e converte os contadores numéricos · useEntregasDeEventos · filtra pelos status travados e embute tipo/origem da outbox … |
| `src/hooks/system/useNexusHealth.cobertura.test.tsx` | 14 | useNexusHealth · estado inicial e unknown, sem medicoes · primeira medicao com todos os checks ok vira healthy e grava latencia >= 1 · desembrulha o payload { checks, latency } da edge (OBS-04) … |
| `src/lib/edgeClient.test.ts` | 14 | invokeEdge · devolve o corpo cru quando a edge responde sem envelope · desembrulha o envelope de contrato { data, version, requestId } · em GET nao manda corpo (o fetch recusa GET com body) … |
| `src/lib/prazoDespacho.test.ts` | 14 | situacaoPrazo · entrega sem prazo do pedido · sugerido gravado e nada confirmado ainda · confirmado com data futura … |
| `src/pages/RastreamentoMotorista.cobertura.test.tsx` | 14 | RastreamentoMotorista (cobertura) · sem pedido selecionado mostra o convite e nao rastreia · lista os pedidos com cliente e usa o numero da coleta como fallback · erro na consulta de pedidos deixa a lista vazia sem quebrar a tela … |
| `supabase/functions/ingest-biosync/contract.test.ts` | 14 | biosync v1: aceita o minimo que o handler consome · biosync v1: aceita envelope de telemetria com metrics · biosync v1: body livre (sem driver_id) recebe 422 · biosync v1: heart_rate texto numerico continua aceito (requireNumber) … |
| `supabase/functions/log-security-event/contract.test.ts` | 14 | evento minimo passa e severity fica para o handler resolver · event_type e description com espaco em volta continuam aceitos e saem aparados · event_type fora do formato e recusado, com um erro so · event_type de rotulo novo continua aceito (UI nao precisa deploy) … |
| `supabase/functions/new-device-alert/contract.test.ts` | 14 | menor corpo valido passa e sai aparado · html em browser atravessa o schema e morre no escape · escaparHtml cobre aspas e e-comercial · ip invalido e recusado em device_info.ip_address … |
| `supabase/functions/send-password-reset/contract.test.ts` | 14 | sem header de origem vale produção · origem da allowlist é usada · origem fora da allowlist é trocada por produção · truque de sufixo não passa … |
| `tests/contracts/cotacao-whatsapp-empresa.spec.ts` | 14 | evolution-whatsapp: list_instances · devolve a lista fechada de conexões da empresa · não devolve a URL nem a chave da Evolution · fica depois do requireRole, que já barra anônimo … |
| `tests/contracts/rodonaves-openapi.spec.ts` | 14 | extracao das chamadas · encontra as chamadas do gateway · le as chaves de query enviadas · gateways versionados … |
| `tests/contracts/zapp-porta-unica.spec.ts` | 14 | zappMensagens: configuracao · exige https e segredo com corpo · zappMensagens: destinos · telefone local ganha DDI 55 e E.164 passa intacto … |
| `src/components/layout/AppSidebar.test.tsx` | 13 | AppSidebar — etapa 140 · o botao de recolher vem antes de todo o menu na ordem de tabulacao · recolhida, cada item do menu tem nome acessivel · recolhida, o botao anuncia o estado e controla o menu … |
| `src/components/search/GlobalSearch.cobertura.test.tsx` | 13 | GlobalSearch · comeca fechado e o botao abre o dialogo · Ctrl+K alterna e o listener sai ao desmontar · digitar no campo repassa para setQuery … |
| `src/hooks/common/useMediaQuery.test.ts` | 13 | useMediaQuery · devolve false quando a media query nao casa · devolve true quando o navegador diz que a media query casa · assina o evento change da query consultada … |
| `src/hooks/common/useNavigationHistory.test.tsx` | 13 | NavigationProvider · resolve o rotulo pelo registro de rotas · na raiz nao oferece voltar · fora da raiz oferece voltar mesmo sem pilha (deep link) … |
| `src/hooks/data/useRealtime.test.tsx` | 13 | isRealtimePublished · reconhece as 5 tabelas da publication do banco oficial · não reconhece as que o código assina mas não recebem evento · useRealtime — fallback de polling … |
| `src/hooks/integrations/useContractHealth.test.ts` | 13 | mapearResumo · sem rejeição → situação ok · rejeição de parceiro → alerta, com o número real · o caso medido em produção: 1512 inválidos, todos da sonda → ruído, não alarme … |
| `src/hooks/logistics/useSLANotifications.cobertura.test.tsx` | 13 | requestNotificationPermission · devolve denied quando o navegador nao suporta notificacoes · repassa a resposta do navegador quando suportado · devolve denied quando o pedido de permissao lanca erro … |
| `src/hooks/logistics/useTrackingAlerts.test.ts` | 13 | mapearAlerta · troca nº de pedido vazio por rótulo em vez de célula em branco · converte coordenada numeric vinda como texto e aceita ausência · trata resolved NULL como não resolvido … |
| `src/hooks/security/useGeoBlockingRules.test.tsx` | 13 | validarRegraGeo · aceita regra válida · recusa código que não tem 2 letras · recusa nome vazio, tipo inválido e descrição longa … |
| `src/hooks/ui/useOnboarding.cobertura.test.tsx` | 13 | useOnboarding — progresso e mutacoes · expoe as 6 etapas fixas e deriva o percentual do progresso salvo · onboarding concluido (completed_at preenchido) marca isCompleted · usuario novo (sem registro) cria o progresso e abre o assistente … |
| `src/lib/zappWeb.test.ts` | 13 | normalizarTelefoneZapp · aceita celular com 11 digitos e devolve com o 55 na frente · nao duplica o 55 de quem ja veio em E.164 · aceita fixo com 10 digitos … |
| `src/lib/rodonaves/fallbackNotice.test.ts` | 13 | extractFallbackNotice · devolve null quando a rota principal respondeu · acha o aviso dentro de data · marca blocked quando nenhuma alternativa existia … |
| `src/lib/rodonaves/fretesAvulsos.test.ts` | 13 | normalização de NF e documento · compara NF sem pontuação e sem zeros à esquerda · formata CNPJ e CPF como o cadastro guarda · freteNaoVinculado … |
| `src/lib/rodonaves/loteCotacao.test.ts` | 13 | parseLoteCsv · le cabecalho com virgula e converte valores BR · trata ponto como decimal, como o resto do sistema · no valor, R$ 1.500 e mil e quinhentos, nao R$ 1,50 … |
| `src/pages/__tests__/Ocorrencias.responsavel.test.tsx` | 13 | Ocorrências: responsável (usuário comum) · mostra  · filtro sem nenhuma minha diz isso, não  · sem a coluna no banco avisa e mantém a lista como antes … |
| `src/pages/admin/BancoExterno.test.tsx` | 13 | Banco Externo: ponte com a edge function · envia o corpo no contrato que a function exige · monta o filtro como array de coluna, operador e valor · mostra as linhas devolvidas … |
| `supabase/functions/_shared/comprovanteNoStorage.test.ts` | 13 | decodificarComprovante: data-url jpeg · decodificarComprovante: png e base64 puro · decodificarComprovante: URL e resposta vazia devolvem null · decodificarComprovante: base64 invalido nao quebra … |
| `supabase/functions/_shared/cors.test.ts` | 13 | x-request-id está na allowlist e no expose do CORS · getCorsHeaders devolve o x-request-id recebido do cliente · getCorsHeaders gera o x-request-id quando o cliente não manda · getCorsHeaders sem Request não inventa correlação … |
| `supabase/functions/_shared/eventosAdmin.test.ts` | 13 | acaoAceita reconhece as quatro acoes e recusa o resto · reenfileirar exige UUID e destino do cadastro · reenviar_janela normaliza as datas e recusa janela invertida · reprocessar_entrada so aceita UUID … |
| `supabase/functions/_shared/promo-tarefas/versionamento.test.ts` | 13 | lerData: só AAAA-MM-DD de calendário vira data; o resto some (env mal escrita não vira cabeçalho) · lerModoEnvelope: v1 (padrão), v2 e transicao; qualquer outra coisa é v1 · cabeçalhos: Deprecation @epoch (RFC 9745), Sunset em data HTTP (RFC 8594), datas mais cedo vencem · registro: a marca vale só para a versão marcada; a v2 e os outros tipos seguem em dia … |
| `supabase/functions/external-db-bridge/contract.test.ts` | 13 | menor corpo valido de select passa · menor corpo valido de rpc passa (sem table) · action com espaco em volta continua aceito · action fora da lista e recusado em  … |
| `tests/contracts/braspress-limites.spec.ts` | 13 | Braspress: teto configurado por ambiente (etapa 025) · sem variavel usa os 500 kg da doc oficial · le numero e texto, incluindo virgula decimal · valor invalido ou nao positivo volta ao padrao … |
| `tests/contracts/nexus-webhook-receiver-erro-generico.spec.ts` | 13 | nexus-webhook-receiver: erro generico na resposta ao webhook · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 para haver reenvio · nao engole o evento: o catch nao responde 2xx nem finge sucesso … |
| `tests/contracts/rodonaves-cobertura-cache.spec.ts` | 13 | etapa 048: cobertura do destino antes de cotar · bloqueia a cotacao quando a malha responde que nao atende · segue cotando quando o destino e atendido · malha indisponivel nao bloqueia a cotacao … |
| `tests/contracts/rodonaves-fator-cubagem.spec.ts` | 13 | fator de cubagem cadastrado · aceita numero e texto (PostgREST devolve NUMERIC como string) · recusa ausente, zero, negativo e lixo · sem fator utilizavel cai no padrao de mercado … |
| `tests/contracts/rodonaves-prazo-cotacao.spec.ts` | 13 | prazo derivado da cotacao · conta dias uteis a partir do dia seguinte · pula o fim de semana no meio do prazo · prazo invalido nao inventa data … |
| `tests/contracts/secure-store-cors.spec.ts` | 13 | secure-store: CORS resolvido pela origem da requisicao · nao tem mais o curinga de CORS escrito a mao · usa o helper compartilhado, nao a constante estatica · resolve a origem antes do preflight, senao o OPTIONS sai sem CORS … |
| `tests/contracts/webhook-status-input.spec.ts` | 13 | webhook-status: entrada validada (etapa 147 / B-04) · preserva os campos de data em notify_status_change · aceita entity=coleta e preserva numero_coleta · recusa entity fora da lista … |
| `src/components/coletas/PickupUpdatePayload.test.tsx` | 12 | PickupDialog — corpo do update de coleta · manda somente as colunas que a tela edita · conserva o travamento otimista: contagem exata e filtro pela versão lida · coleta sem versão (linha antiga) salva sem o filtro de versão … |
| `src/components/common/ResponsiveTable.test.tsx` | 12 | ResponsiveTable — etapa 165 (tablet) · no tablet a tabela esconde as colunas de prioridade 2 · no desktop todas as colunas de prioridade 1 e 2 aparecem · ResponsiveTable — etapa 164 (puxar para atualizar) … |
| `src/components/freight/FreightTableManager.cobertura.test.tsx` | 12 | FreightTableManager - cobertura de fluxos · cria uma tabela: Criar só habilita com transportadora e estado e envia o payload completo · depois de criar, o formulário volta aos valores padrão · edição: alterar campos e salvar envia os novos valores para onEdit … |
| `src/components/notifications/AvisosDoNavegador.test.tsx` | 12 | AvisosDoNavegador · escuta so INSERT do proprio usuario e nao le o que ja estava no banco · abre o popup de um evento de negocio com o id como tag · ignora alerta de banco e notificacao sem evento … |
| `src/components/pwa/UpdatePrompt.cobertura.test.tsx` | 12 | UpdatePrompt (cobertura) · sem suporte a service worker não renderiza nada · sem atualização encontrada o aviso não aparece · nova versão instalada com app controlado mostra o aviso … |
| `src/components/transportadoras/NormalizationMapping.cobertura.test.tsx` | 12 | NormalizationMapping · renderiza com a configuração padrão (IA como estratégia) · usa initialConfig quando informado · esconde o prompt de IA quando a estratégia é somente regex … |
| `src/features/db-observability/hooks/useSystemIntegrityLogs.test.ts` | 12 | idDaEntidade · lê entity_id do metadata e ignora o resto · devolve null quando o metadata não traz entity_id utilizável · mapearReparo … |
| `src/hooks/data/useDocumentUpload.test.ts` | 12 | useDocumentUpload — guardas antes de tocar o storage · recusa arquivo maior que o limite sem chamar o storage · recusa MIME fora da lista sem chamar o storage · recusa cabeçalho que não corresponde ao MIME declarado … |
| `src/hooks/logistics/useConciliacao.mutacoes.cobertura.test.tsx` | 12 | useConciliacao.autoMatch · concilia por referencia ou valor, marca divergencia e atualiza os totais · sem nenhum casamento nao faz upsert mas ainda recalcula os totais · sem itens pendentes avisa o usuario e nao grava … |
| `src/hooks/logistics/useSmartAlerts.cobertura.test.tsx` | 12 | useSmartAlerts prazos criticos · coleta com mais de 48h vira alerta de erro com toast de 8s · consulta so coletas ativas, nao excluidas, limitadas a 500 · coleta entre 40h e 48h vira prazo critico com toast de aviso de 5s … |
| `src/hooks/rodonaves/useGatewayHealth.test.ts` | 12 | aggregateUptime · retorna vazio para histórico vazio · calcula uptime percentual corretamente · separa métricas por gateway … |
| `src/lib/custosFrete.test.ts` | 12 | custosFrete · usa o peso cubado quando existir · calcula o peso cubado das dimensoes pelo fator rodoviario · devolve null quando nao da para cubar, para cair no peso real … |
| `src/lib/execucaoRelatorioAgendado.test.ts` | 12 | formatarDataHoraBR · formata em pt-BR no fuso de Brasília · devolve null para vazio ou data inválida · minutosDeAtraso … |
| `src/lib/featureFlagValue.test.ts` | 12 | readNumericFlag · lê o número do metadata · aceita número em string · cai no fallback quando a flag não existe … |
| `src/lib/helloWeb.test.ts` | 12 | helloBaseUrl · cai no endereco de producao sem VITE_HELLO_URL · buildHelloChamadaUrl · monta a rota da central com o telefone normalizado … |
| `src/lib/rodonaves/freightSituation.test.ts` | 12 | situacaoDoFrete (etapa 063) · classifica entrega como entregue · extravio tem precedência sobre atraso · avaria é ocorrência, não extravio … |
| `src/lib/rodonaves/historico.test.ts` | 12 | identificadoresAfetados · coleciona protocolo, CT-e (com e sem zeros) e NF só com dígitos · entregaAfetada · reconhece a entrega pela NF, mesmo com zeros à esquerda … |
| `supabase/functions/_shared/unidadeRetirada.test.ts` | 12 | cepDoEndereco · pega o CEP com hifen no fim do endereco · aceita CEP sem hifen e ignora numero de 8 digitos no meio · prefere o ultimo CEP quando o endereco tem dois … |
| `supabase/functions/resend-email/contract.test.ts` | 12 | to aceita string solta e lista, com espaco em volta · from ausente, nulo ou vazio continua valendo o padrao · teto mede o texto aparado, nao o cru · campo extra nao derruba a requisicao … |
| `supabase/functions/secure-store/contract.test.ts` | 12 | o teto de value vive so no contrato · menor corpo valido de cada acao passa · action ausente, de tipo trocado, vazia ou null: so o path action · action com espaco em volta continua RECUSADA … |
| `tests/contracts/braspress-tomador-do-frete.spec.ts` | 12 | etapa 065 — de quem é o CNPJ tomador · CIF usa o CNPJ da Promo · cortesia também é frete da Promo · FOB usa o CNPJ do cliente, mesmo com o secret configurado … |
| `tests/contracts/carrier-suite-comum.spec.ts` | 12 | suíte comum: registro · todo adaptador registrado tem slug único e rótulo · nenhum adaptador declara operação fora do contrato · os adaptadores com edge instalada declaram ao menos cotação e rastreio … |
| `tests/contracts/gate-mfa.spec.ts` | 12 | portão de 2FA · o portão é um só, no ProtectedRoute: a tela de login não tem 2FA próprio · ProtectedRoute consulta o portão e mostra o MFAVerify · cancelar o segundo fator encerra a sessão (não deixa AAL1 vivo) … |
| `tests/contracts/melhor-envio-cotacao.spec.ts` | 12 | melhor-envio-api: corpo da cotação (etapa 151 / B-04) · aceita o payload do painel e normaliza os CEPs para 8 dígitos · recusa cotação sem CEP de destino, nomeando o campo · recusa CEP que não tem 8 dígitos … |
| `tests/contracts/mfa-aal2-helper.spec.ts` | 12 | exigir_aal2() — regra de decisão · é SECURITY DEFINER com search_path fixo (policy roda como authenticated, auth.mfa_factors não é legível) · sem sessão devolve false — o chamador decide pelo auth.uid() · lê o aal da sessão do JWT, com aal1 como padrão quando o claim falta … |
| `tests/contracts/notificacoes-realtime-agrupado.spec.ts` | 12 | Notificacoes: tempo real agrupado (etapa 216 / P-02) · a tela mantem o tempo real e nao recarrega a listagem por aviso · o payload do tempo real traz a linha — e por isso o update pode ser pontual · acumula a rajada numa janela de 300 a 500 ms … |
| `tests/contracts/ri[REDACTED].spec.ts` | 12 | avaliarClima · nao cria zona quando o clima esta seguro · nao cria zona quando o clima nao esta disponivel · escala por chuva: media, alta e critica … |
| `tests/contracts/rodonaves-health-gateways.spec.ts` | 12 | paths do health-check por gateway · cobre os sete gateways em operacao · cotacao usa /webapi/healthcheck · clientes usa /webapi/healthcheck … |
| `tests/contracts/rodonaves-webhook-status.spec.ts` | 12 | status do webhook Rodonaves · codigo 1 e transferencia, nunca entregue · codigo 6 e a entrega real · codigo 3 e saida para entrega … |
| `tests/security/rls-access.spec.ts` | 12 | pré-condição · o Supabase está alcançável (obrigatório na CI) · RLS · leitura anônima bloqueada em tabelas sensíveis · SELECT em ${table} retorna [] ou 401/403 … |
| `src/components/analytics/MetasEmpresa.test.tsx` | 11 | MetasEmpresaDialog · nao aparece para quem nao e admin · envia so o que mudou · recusa numero invalido em vez de ignorar o campo … |
| `src/components/coletas/PickupConferenceResponsavel.test.tsx` | 11 | PickupConference — responsável pelo recebimento · grava o nome do perfil de quem fechou a conferência · sem nome no perfil, cai para o e-mail do usuário · sem perfil e sem usuário, grava nulo em vez de string vazia … |
| `src/components/reports/ScheduledReportsManager.cobertura.test.tsx` | 11 | ScheduledReportsManager — estados da lista · carregando mostra esqueletos e nao mostra o estado vazio · sem agendamentos mostra o vazio e o botao abre o dialogo de criacao · cartao mostra nome, frequencia, horario, destinatarios e status ativo … |
| `src/hooks/common/useBulkActions.test.ts` | 11 | useBulkActions — selection state · toggle adds and removes an id idempotently · selectAll captures every id; clearSelection resets to empty · useBulkActions — mutation dispatch … |
| `src/hooks/integrations/useAutomationAuditLogs.test.ts` | 11 | identificadoresDoPayload · extrai só identificadores e descarta dado pessoal do payload · cai para status e numero_entrega quando os campos preferidos faltam · não quebra com payload ausente ou de outro tipo … |
| `src/hooks/logistics/useBoxManagement.cobertura.test.tsx` | 11 | useBoxManagement leitura e montagem dos boxes · monta 16 boxes vazios quando nao ha entregas · ocupa o box pela numeracao com zero a esquerda e separa as pendentes · consulta apenas entregas ativas nos status de expedicao … |
| `src/hooks/security/useReceiptAudit.test.ts` | 11 | rótulos PT-BR · traduz upload e OCR e mantém o valor desconhecido · mapearRegistro · falha é só upload_status failed; error_message de OCR não conta … |
| `src/hooks/system/useParametrosDeNegocio.test.ts` | 11 | lerValorJson · distingue número de string, porque a coluna é jsonb · aceita objeto e lista · recusa texto solto e vazio … |
| `src/lib/maps/contrato.test.ts` | 11 | contrato de provedor de mapas · todo resultado carrega provedor, obtido_em e expira_em · sem validade o resultado nao expira · reconhece o resultado vencido … |
| `src/lib/predictions/mitigationRecommender.test.ts` | 11 | scoreImpact / priorityFromScore · bucket dominante recebe score 100 · bucket vazio recebe score 0 · bordas de prioridade são estáveis … |
| `src/lib/rodonaves/taxableWeight.test.ts` | 11 | resolveCubageFactor · usa o fator informado pela RTE · cai no padrão de mercado quando o fator é inválido · cubicWeightKg … |
| `src/pages/FretesInternos.escritaSilenciosa.test.tsx` | 11 | FretesInternos: escrita que o RLS filtra · excluir com count 0 avisa falha e nao diz que excluiu · excluir com count 1 segue o caminho feliz · editar com count 0 avisa falha e nao diz que atualizou … |
| `src/pages/__tests__/Index.acoesDosAlertas.test.tsx` | 11 | Index — ações do painel de alertas · clicar no alerta de entrega abre a ficha dela · o alerta abre por um botão nativo, sem botão dentro de botão · clicar no alerta de cotação abre a lista de cotações … |
| `src/utils/celebrationSounds.test.ts` | 11 | celebrationSounds · começa ligado, com volume padrão de 30% · alterna o mudo e aceita o estado explícito · mantém o volume entre 0 e 1 … |
| `supabase/functions/_shared/carrierRegistry.braspress.test.ts` | 11 | braspressAdapter.quote preserva zeros à esquerda de CNPJ e CEP (achado B4) · braspressAdapter.quote recusa cubagem vazia sem chamar a rede · braspressAdapter.quote exige cnpjConsignado quando tipoFrete é 3 (consignado) · braspressAdapter.track usa o caminho por NF quando  … |
| `supabase/functions/_shared/coberturaEstados.test.ts` | 11 | ufDoCep · le a UF pelo prefixo do CEP · resolve a faixa estreita do DF antes de GO · ignora CEP incompleto … |
| `supabase/functions/_shared/prazoRealista.test.ts` | 11 | ufDoEndereco · pega a UF no fim do endereco · ignora sigla que nao e UF · mediasPorDestino … |
| `supabase/functions/_shared/promo-tarefas/assinatura.compativel.test.ts` | 11 | dialeto do kit: carimbo + corpo · dialeto do corpo só passa no modo transicao · aceita hex cru, sem o prefixo sha256= · recusa corpo alterado nos dois dialetos … |
| `supabase/functions/check-rate-limit/contract.test.ts` | 11 | pedido válido passa e normaliza o endpoint · IPv6 é aceito · IP inválido é recusado, com um único erro no campo · endpoint com quebra de linha é recusado (injeção de log) … |
| `supabase/functions/lalamove-webhook/contract.test.ts` | 11 | ORDER_STATUS_CHANGED com orderId, status e coordenada passa · ORDER_STATUS_CHANGED sem orderId recusa apontando data.orderId · ORDER_STATUS_CHANGED sem status recusa apontando data.status · ORDER_STATUS_CHANGED com latitude fora da faixa recusa … |
| `supabase/functions/nexus-webhook-receiver/contract.test.ts` | 11 | messages.upsert com key.remoteJid passa · messages.upsert sem data.key recusa apontando data.key · messages.upsert com remoteJid sem telefone recusa · messages.upsert sem eventId ainda passa (chave pelo remoteJid) … |
| `tests/contracts/accuracy-meta-consulta-unica.spec.ts` | 11 | useAccuracyMetaCycle: uma consulta a notifications (etapa 217, P-03) · nao consulta notifications dentro do laco por transportadora · busca o historico uma vez, antes do laco · traz so o campo usado e com teto ordenado … |
| `tests/contracts/braspress-adapter.spec.ts` | 11 | Braspress: erro HTTP traduzido (etapa 030) · 400 com corpo da doc vira mensagem em portugues, nao  · 401 aponta a credencial e nao convida a repetir · corpo de erro sem message continua explicando o status … |
| `tests/contracts/braspress-tracking.spec.ts` | 11 | dataBraspressParaIso · 23:30 do dia 12 continua sendo 12 no calendario de Brasilia · aceita ISO com Z e mantem o dia de Brasilia · data inexistente nao vira data inventada … |
| `tests/contracts/carrier-adapter.spec.ts` | 11 | contrato CarrierAdapter (etapa 025) · declara as oito operações do plano · recusa adaptador que declara operação sem handler · recusa handler de operação não declarada … |
| `tests/contracts/fatos-do-sistema.spec.ts` | 11 | fatos do sistema exibidos na tela de login · EDGE_FUNCTIONS bate com as pastas em supabase/functions · não conta _shared como edge function · PIPELINES_CI_CD bate com os workflows em .github/workflows … |
| `tests/contracts/lalamove-tracking-id.spec.ts` | 11 | lalamove-tracking: identificador de rastreio (etapa 152 / B-04) · aceita o orderId que a Lalamove devolve · aceita identificador com hífen e sublinhado dentro do teto · recusa chamada sem orderId … |
| `tests/contracts/rodonaves-identificador-rastreio.spec.ts` | 11 | etapa 053: identificadores do rastreio na ordem da RTE · coloca chave da NF-e, protocolo, CT-e e numero da NF nesta ordem · ignora campo vazio, nulo e so espacos · pedido sem identificador devolve lista vazia … |
| `tests/contracts/rodonaves-malha-cobertura.spec.ts` | 11 | parametros da malha · manda endereco decomposto do destino · omite os CNPJs quando nao ha nenhum · leitura da malha … |
| `tests/contracts/rodonaves-token-cache.spec.ts` | 11 | politica de token · TTL de 4h50 (300 min menos 10 de folga) · chave e por gateway, sem esquema nem barra final · token com menos de 10 min restantes ja nao serve … |
| `tests/contracts/travamento-otimista.spec.ts` | 11 | travamento otimista nos formulários de registro inteiro · pede a contagem de linhas afetadas · filtra pela versão lida, e só quando existe versão · confere a contagem antes de dar o salvamento como feito … |
| `tests/contracts/whatsapp-aviso-interno-grupos.spec.ts` | 11 | aviso interno (Zapp Web V2): destinos por identificador · colaborador vem por id do DP, sem telefone · e-mail do DP vira destinatario quando nao ha id · id do DP e opaco: o Loggi Flow nao inventa formato de identificador … |
| `src/components/coletas/PickupDetailsDialog.custo.test.tsx` | 10 | PickupDetailsDialog — conflito na troca de status · zero linhas afetadas avisa o conflito e relê a coleta sem registrar sucesso · PickupDetailsDialog — lançar custo real · aceita vírgula decimal, arredonda a centavos e grava com o filtro de versão … |
| `src/components/common/ErrorState.test.tsx` | 10 | ErrorState (etapa 112) · mostra o que falhou e oferece tentar de novo · oferece caminho alternativo quando informado · sem retry nem alternativa mostra so a explicacao … |
| `src/components/reports/ScheduledReportsManager.formulario.test.tsx` | 10 | ScheduledReportsManager — criar agendamento · sem destinatario preenchido avisa e nao grava · destinatario so com espacos conta como vazio · cria com os padroes, descarta destinatarios vazios e fecha o dialogo … |
| `src/components/shipping/ExpeditionDetailsDialog.test.tsx` | 10 | ExpeditionDetailsDialog: escrita sem efeito · salva o link de rastreio e avisa sucesso quando gravou · link de rastreio: count 0 vira erro, nao sucesso · etiqueta: count 0 vira erro, nao sucesso … |
| `src/components/ui/skeleton.test.tsx` | 10 | Skeleton · converte width e height numericos em px e preserva os demais estilos · mantem width e height textuais como vieram · aplica a classe da variante e da animacao escolhidas … |
| `src/features/preferences/hooks/useUserPreferences.test.tsx` | 10 | useUserPreferences por usuário (etapa 192) · deslogado continua guardando no navegador · logado aplica a preferência que veio do banco · primeiro acesso logado sobe o que estava no navegador … |
| `src/hooks/analytics/useMetasEmpresa.test.tsx` | 10 | useMetasEmpresa · le so as metas ativas e completa o resto com o padrao · sem meta cadastrada: vazio e valores padrao · tabela ausente (%s) vira indisponivel, sem erro … |
| `src/hooks/common/useFilters.test.ts` | 10 | useFilters · sem filtro devolve tudo e hasActiveFilters é false · busca ignora maiúscula e varre os campos configurados · busca sem resultado devolve lista vazia, não a lista inteira … |
| `src/hooks/common/useServerPagination.test.ts` | 10 | useServerPagination (etapa 202) · na pagina 1 pede a faixa 0..pageSize-1 · setPage vira a faixa da pagina pedida · total e totalPages vem do count do servidor, nao de rows.length … |
| `src/hooks/logistics/logisticaReversaForm.test.ts` | 10 | parseValorEstorno · vazio vira null (sem estorno) · aceita %s · rejeita %s … |
| `src/hooks/logistics/useApurarFreteFinal.test.ts` | 10 | lerFreteEmReais · aceita ponto e vírgula como separador decimal · recusa vazio, texto e negativo · useFreteApurado … |
| `src/hooks/logistics/useLalamoveTrackingFlag.test.tsx` | 10 | useLalamoveTracking — flag realtime-tracking-lalamove · com a flag ligada, o rastreio consulta a Lalamove · com a flag desligada, o rastreio conta como inativo · com a flag desligada, nenhuma consulta sai e nada é gravado … |
| `src/hooks/logistics/useSmartAlerts.gestao.cobertura.test.tsx` | 10 | useSmartAlerts gerenciamento de alertas · marca um alerta como lido e atualiza a contagem · marca todos como lidos · remove um alerta e depois todos … |
| `src/hooks/ui/useQRScanner.frames.cobertura.test.tsx` | 10 | useQRScanner - leitura de frames · lê um código, chama onScan, guarda o resultado e para (modo simples) · frame sem código reagenda o próximo quadro sem chamar onScan · vídeo ainda sem dados suficientes só reagenda … |
| `src/lib/alertaCustoValidacao.test.ts` | 10 | alertaParaForm · converte o alerta em texto editável, com nulos viram vazio · validarAlertaCusto · aceita alerta global e grava nulo no que o tipo não usa … |
| `src/lib/formatters.robustez.test.ts` | 10 | entrada nao numerica nao vaza para a tela · NaN e Infinity viram o mesmo traco do vazio em moeda, numero e percentual · NaN em duracao nao cai mais no ramo de horas · duracao fracionaria arredonda em vez de escrever ponto decimal … |
| `src/lib/nomeDaTela.test.ts` | 10 | nomeDaTela (etapa 121) · acha o nome de uma rota do menu · registro filho herda o nome da lista · ignora barra final … |
| `src/lib/origemDeDespacho.test.ts` | 10 | recomendarOrigem · escolhe o menor custo quando o prazo esta livre · respeita o prazo maximo mesmo custando mais · origem sem estoque fica de fora … |
| `src/lib/storageUrl.test.ts` | 10 | extrairCaminhoStorage · separa bucket e caminho de URL assinada · decodifica o caminho (espaços e acentos) · devolve null para vazio ou URL que não é do storage … |
| `src/lib/xmlCte.test.ts` | 10 | lerXmlCte · le chave, numero, frete, peso e enderecos do CT-e · resolve o tomador do grupo indicado em toma3 · usa o peso bruto e nao soma bruto com cubado … |
| `src/lib/rodonaves/passosDetalhados.test.ts` | 10 | passosDetalhados · lê envelope do edge com steps em camelCase · aceita lista solta e PascalCase · descarta passo sem StepCode e não confunde com EventCode … |
| `src/pages/RastreamentoMotoristaTrajeto.test.tsx` | 10 | RastreamentoMotorista — trajeto, falha e parada · com o rastreio desligado, mostra o histórico gravado e o trajeto sem os pontos 0,0 · a posição gravada durante o rastreio entra na lista e no trajeto · o mapa recebe o worker do maplibre emitido pelo build … |
| `src/pages/Transportadoras.editar.cobertura.test.tsx` | 10 | Transportadoras — editar · carrega o cadastro no formulario com padroes para campos nulos · carrega valores existentes como texto · salvar atualiza pelo id com travamento por versao e estampa a data ao homologar … |
| `supabase/functions/_shared/promo-tarefas/remetente.test.ts` | 10 | só o DP, com a chave dele, provisiona acesso; dizer que é o DP no envelope não adianta · histórico (0.23.4): a marca do envelope chega às duas portas; acesso, falta de data e marca em  · quem se identifica só manda o que publica; teste de rota e aviso do kit todos mandam · chave comum continua valendo na transição, e deixa de valer em exigir … |
| `supabase/functions/rodonaves-webhook/contract.test.ts` | 10 | ocorrencia com nf_numero e status_code passa · codigo_rastreamento sozinho basta (alternativa a NF) · sem NF e sem codigo de rastreio recusa apontando nf_numero · sem status_code recusa … |
| `supabase/functions/smart-carrier-selection/contract.test.ts` | 10 | menor corpo valido passa no schema · UF com espaco em volta continua aceita e vira maiuscula · peso como string numerica continua aceito · opcionais aceitam ausente, null e texto vazio … |
| `supabase/functions/whatsapp-notification/contract.test.ts` | 10 | as doze acoes da interface estao no contrato · todas as acoes aceitam corpo minimo valido · send_status_update exige entrega_id uuid · send_status_marco so aceita os quatro marcos … |
| `tests/contracts/carrier-idempotency.spec.ts` | 10 | chaveDeEscrita (etapa 029) · payload igual em ordem diferente de chaves gera a mesma chave · payload diferente gera chave diferente · chave informada pelo chamador vence o hash do corpo … |
| `tests/contracts/link-rastreio-entrega.spec.ts` | 10 | modal de despachos grava o rastreio · valida pelo lib compartilhado antes de escrever no banco · o campo tem rótulo acessível e botão de abrir o link gravado · o texto digitado é derivado da entrega aberta, sem useEffect … |
| `tests/contracts/notificacao-status-cliente.spec.ts` | 10 | trigger entregas_notify_client_status · dispara so quando o status muda · chama a function por pg_net com secret interno · falha de enfileiramento nao derruba o UPDATE da entrega … |
| `tests/contracts/retry-after-429.spec.ts` | 10 | 429 com Retry-After (etapa 028) · header em segundos vira retryAfterMs e aparece na mensagem · sem header o envelope nao inventa espera · header em data HTTP tambem e lido … |
| `tests/contracts/rodonaves-api-auth-erro.spec.ts` | 10 | rodonaves-api: erro de login nao carrega dado do parceiro · a mensagem do erro de login nao interpola status nem corpo do parceiro · o status e o corpo do parceiro vao para o log, com corte de tamanho · o erro de login mantem codigo, status HTTP e gateway do contrato … |
| `src/components/alertas/EditarAlertaCustoDialog.test.tsx` | 9 | EditarAlertaCustoDialog · não renderiza nada com alerta nulo · abre preenchido com os valores atuais do alerta · envia o payload validado com o id do alerta … |
| `src/components/automation/RuleExecutionLogs.test.tsx` | 9 | RuleExecutionLogs · abre pedindo somente as falhas · mostra estado de carregando · mostra vazio proprio do filtro de falhas … |
| `src/components/coletas/PickupReceiptUpload.test.tsx` | 9 | PickupReceiptUpload · sobe o arquivo na pasta coletas/ e grava a URL assinada na ficha · recusa arquivo que nao e imagem nem PDF, sem tocar no storage · nao grava nada na ficha quando o upload falha … |
| `src/components/layout/MobileBottomNav.test.tsx` | 9 | MobileBottomNav — etapa 018 (item de admin) · nao mostra Segurança para quem nao e admin · mostra Segurança para administrador · MobileBottomNav — etapa 004 (cobertura da sidebar) … |
| `src/components/map/TacticalTerminal.cobertura.test.tsx` | 9 | TacticalTerminal · começa fechado, só com o botão do terminal · busca os 50 logs mais recentes de nexus_tactical_logs · abre o terminal e lista as entradas em ordem cronológica … |
| `src/components/security/NewDeviceDetector.test.tsx` | 9 | NewDeviceDetector — registro da sessão do dispositivo · grava a sessão no primeiro acesso, sem consultar IP em terceiro · recarregar reaproveita a linha deste navegador · outra máquina com mesmo navegador e sistema é outra sessão … |
| `src/components/shipping/DeliveryReceiptUploadOcrFlag.test.tsx` | 9 | DeliveryReceiptUpload — flag ocr_comprovante_enabled · com a flag ligada, chama o OCR · com a flag desligada, salva o comprovante e NÃO chama o OCR · flag ausente não desliga o OCR … |
| `src/components/shipping/RecebedorBaixaDialog.test.tsx` | 9 | RecebedorBaixaDialog · não confirma com o nome vazio e mostra o erro · não confirma só com espaços · confirma com o nome aparado … |
| `src/components/ui/command.cobertura.test.tsx` | 9 | Command · renderiza input, grupos, itens e atalho · filtra itens ao digitar e mostra o vazio sem resultado · clicar em um item chama onSelect com o valor dele … |
| `src/hooks/auth/useDeviceSessions.test.ts` | 9 | useDeviceSessions — contrato de revogação · desconectar outras usa signOut({ scope:  · a sessão deste navegador é identificada por id guardado localmente · o insert devolve o id da linha (select/single) para poder guardá-lo … |
| `src/hooks/common/useSorting.test.ts` | 9 | useSorting · sem ordenação devolve a lista original · toggleSort cicla asc → desc → sem ordenação · trocar de coluna começa em asc … |
| `src/hooks/logistics/useBoxManagement.acoes.cobertura.test.tsx` | 9 | useBoxManagement.toggleCrossDocking · liga o cross-docking com contagem exata e avisa · count 0 (RLS) vira erro explicito · erro do banco e repassado … |
| `src/hooks/logistics/useMapIntelligence.cobertura.test.tsx` | 9 | useMapIntelligence · consulta entregas ativas dos ultimos 30 dias · sem linhas: SLA nulo, contadores zerados e 10 pontos de tendencia · calcula SLA so com finalizadas que tem previsao e data efetiva … |
| `src/hooks/logistics/useSLANotifications.config.cobertura.test.tsx` | 9 | useSLANotifications polling e configuracao · ignora entregas e coletas ja concluidas ou sem prazo · nao notifica duas vezes o mesmo registro e volta a notificar apos 1 hora · nao consulta o banco quando as notificacoes estao desligadas … |
| `src/hooks/logistics/useSaudeDoSync.test.tsx` | 9 | useSaudeDoSync · enquanto carrega não afirma que nunca rodou · leitura com erro não afirma que nunca rodou · não-admin não lê a tabela (RLS) e não afirma que nunca rodou … |
| `src/lib/cardAcionavel.test.ts` | 9 | onKeyDownAcionavel · Enter e Espaco acionam o cartao · outra tecla nao aciona · tecla dentro de botao ou campo do cartao pertence ao controle … |
| `src/lib/ocrComprovante.test.ts` | 9 | estadoOcrDaResposta · erro da invocação vira failed · resposta da edge com implemented=false vira not_implemented · sucesso sem implemented=false vira processed … |
| `src/lib/requestId.test.ts` | 9 | requestId: correlação das chamadas de edge function · gera um id diferente a cada chamada · reconhece só a URL de edge function · manda x-request-id em toda chamada de edge function … |
| `src/lib/simuladorReajuste.test.ts` | 9 | simularReajuste · sem reajuste nada muda · reajuste na mais barata troca a escolha e encarece o frete · so a transportadora citada muda de valor … |
| `src/lib/predictions/whatIfCompare.test.ts` | 9 | compareScenarios — base · calcula deltas simples e vencedor por OTIF · empate em OTIF → desempata por confiança · empate total → tie … |
| `src/lib/predictions/whatIfSimulator.test.ts` | 9 | simulateWhatIf — comportamento base · retorna projeção neutra sem seleção · usa Δ histórico quando measured>0 · usa estimativa conservadora quando sem histórico … |
| `src/lib/rodonaves/agendaDeColetas.test.ts` | 9 | chaveDoDia · usa o fuso local, nao UTC · devolve null para data invalida · montarAgenda … |
| `src/lib/rodonaves/situacaoDaRemessa.test.ts` | 9 | avaliarSituacaoDaRemessa (etapa 064) · status entregue vence a trilha · sem trilha e sem atraso fica em andamento · sem trilha mas marcado atrasado vira atrasado … |
| `src/pages/OcorrenciasEscritaSemEfeito.test.tsx` | 9 | Ocorrencias — escrita sem efeito · Resolver com solução encerra pela RPC e avisa sucesso · Resolver com zero linha gravada avisa falha e não avisa sucesso · Resolver em lote com count 0 avisa falha e não avisa sucesso … |
| `src/pages/Transportadoras.cadastrar.cobertura.test.tsx` | 9 | Transportadoras — cadastrar · abrir pelo botao poe ?nova-transportadora na URL e Cadastrar exige razao e fantasia · grava o cadastro com nota e prazo normalizados, avisa e fecha o modal · nota ausente vira 0 e prazo ausente vira nulo; negativos viram 0 … |
| `src/pages/__tests__/AlertasCusto.formulario.test.tsx` | 9 | AlertasCusto - novo alerta · Esc não descarta o que foi digitado sem confirmar · só pede o que é gravado: sem nome, origem nem limite por entrega · grava o alerta global com o limite e o percentual informados … |
| `src/pages/__tests__/filtroPeriodo.test.tsx` | 9 | filtro por periodo · o periodo vale por dias inteiros, mesmo com  · Despachos: o periodo tira da fila o que foi criado fora dele · Despachos: o periodo alcanca o que ficou fora das 200 entregas mais recentes … |
| `supabase/functions/_shared/avisoAoCliente.test.ts` | 9 | enderecaCliente: prazo e reagendamento enderecam o cliente · enderecaCliente: canal interno e transportadora nao enderecam · destinatarioDaAcao: transportadora e interno tem porta propria · destinatarioDaAcao: send_custom ambiguo falha fechado como cliente … |
| `supabase/functions/_shared/carrierOcorrenciasSync.test.ts` | 9 | 093: excecao sem ocorrencia aberta abre uma · 093: a mesma ocorrencia nao abre duas vezes · 093: tipo diferente abre ocorrencia nova · 094: frete que volta a andar fecha as abertas preservando o texto … |
| `supabase/functions/_shared/coletaAutomatica.test.ts` | 9 | antes do corte coleta no proximo dia util · depois do corte pula um dia util · sexta antes do corte cai na segunda · sexta depois do corte tambem cai na segunda … |
| `supabase/functions/_shared/contatoSac.test.ts` | 9 | 096: e-mail do SAC leva NF, CT-e e pedido no corpo · 096: prazo do tipo aparece no e-mail · 096: chave da NF-e entra quando existe · 096: frete sem NF ainda monta e-mail valido … |
| `supabase/functions/_shared/requestId.test.ts` | 9 | gerarRequestId devolve uuid distinto a cada chamada · requestIdDe reaproveita o id recebido do cliente · requestIdDe gera um id quando o header não vem · requestIdDe recusa id fora do formato (JSON falso na linha de log) … |
| `supabase/functions/carrier-gateway/contract.test.ts` | 9 | o catalogo do schema e o do registro da function · menor corpo valido passa no schema · caixa alta e espaco em volta continuam aceitos · payload, dryRun e idempotencyKey nao sao tipados … |
| `supabase/functions/log-login-attempt/contract.test.ts` | 9 | menor corpo valido passa e entrega o email aparado · email ausente, vazio ou so-espacos e recusado so em email · email com tipo trocado e recusado so em email · success nao-boolean e recusado so em success … |
| `supabase/functions/melhor-envio-api/contract.test.ts` | 9 | menor corpo valido: so a acao, sem params · acao desconhecida e recusada em  · acao ausente, nula, vazia ou de outro tipo e recusada em  · acao com espaco em volta continua recusada (o switch nao aparava) … |
| `supabase/functions/scheduled-reports/contract.test.ts` | 9 | o menor corpo valido de cada acao passa · os ramos do schema sao exatamente a allowlist de fields.ts · acao fora da allowlist e recusada apontando  · reportId segue com o teto de 64 medido no texto aparado … |
| `tests/contracts/braspress-erros.spec.ts` | 9 | interpretarErroBraspress · 401 com  · CEP sem cobertura traduz e preserva os detalhes que nao conhece · errorList com objetos tambem vira texto … |
| `tests/contracts/ci-secdef.spec.ts` | 9 | gate de justificativa em SECURITY DEFINER (07-15) · reprova migration nova com SECURITY DEFINER sem justificativa · aprova migration com o marcador de justificativa · isenta migration listada no baseline, mas so quando ela existe … |
| `tests/contracts/event-key.spec.ts` | 9 | buildEventKey (etapa 138, achado B-02) · o mesmo evento gera sempre a mesma chave · descarta partes vazias e devolve null quando nada identifica o evento · sem identificador, entra o hash do corpo - deterministico, nunca aleatorio … |
| `tests/contracts/flag-importacao-massa.spec.ts` | 9 | flag bulk_import_enabled: estado da tela · bloqueia e avisa quando a flag esta desligada · libera quando a flag esta ligada · flag ausente nao desliga a importacao … |
| `tests/contracts/flag-rastreio-publico.spec.ts` | 9 | flag public_tracking_enabled: aviso da tela · avisa que a consulta esta desativada quando a flag esta desligada · mantem o aviso de codigo nao encontrado quando a consulta esta ligada · trata estado desconhecido como consulta ligada … |
| `tests/contracts/ingest-biosync-input.spec.ts` | 9 | ingest-biosync: heart_rate validado (etapa 148 / B-04) · aceita leitura válida e preserva os campos do contrato · aceita os limites fisiológicos 20 e 300 · recusa texto no batimento em vez de decidir o alerta por coerção … |
| `tests/contracts/invoke-function-timeout.spec.ts` | 9 | invokeFunction · chama o gateway do projeto com o token de serviço e devolve o corpo · não repete a barra quando a URL já termina em / · devolve ok:false com status quando a função responde erro … |
| `tests/contracts/ip-cliente.spec.ts` | 9 | ipDoRequest · usa x-real-ip quando a plataforma escreve o IP da conexao · sem x-real-ip, usa o primeiro IP encaminhado · cai no cf-connecting-ip quando nao ha os outros headers … |
| `tests/contracts/kpi-benchmark-consulta-unica.spec.ts` | 9 | useKPIBenchmark: uma consulta por tabela (etapa 220 / P-03) · faz exatamente 3 consultas — uma por tabela — e nao 18 · as tres consultas cobrem os seis meses de uma vez, com teto proporcional · a consulta de ocorrencias tambem ganhou teto (achado A-01) … |
| `tests/contracts/lalamove-api-route.spec.ts` | 9 | lalamove-api: path/method por lista fechada (etapa 149 / B-04) · aceita as quatro rotas que o app usa e monta o caminho da Lalamove · tolera barra final, espaços e o prefixo /v3 sem aceitar caminho novo · recusa verbo que não é o da rota, mesmo com caminho válido … |
| `tests/contracts/malha-cep.spec.ts` | 9 | malhaCep · só aceita CEP de 8 dígitos · usa o código de unidade devolvido pela API · grava faixa de um CEP só, com setor e halls, e marca o instante … |
| `tests/contracts/rodonaves-fim-rastreio.spec.ts` | 9 | etapa 058 — fim do rastreio · deixa de consultar entregue, finalizado, devolvido e cancelado · etapa 059 — extravio total · o sync consulta a RTE fora do portal do cliente … |
| `tests/contracts/rodonaves-webhook-erro-generico.spec.ts` | 9 | rodonaves-webhook: erro generico na resposta ao webhook · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 para a Rodonaves reenviar · nao engole o evento: o catch nao responde 2xx nem finge sucesso … |
| `tests/contracts/smart-carrier-selection-input.spec.ts` | 9 | smart-carrier-selection: entrada validada (etapa 146 / B-04) · normaliza a UF para maiúscula e mantém o peso numérico · aceita peso 0 (limite inferior válido) sem confundir com ausente · rejeita peso não numérico em vez de calcular com NaN/0 … |
| `tests/contracts/tags-entrega.spec.ts` | 9 | editor de etiquetas no modal de despachos · usa o vocabulário e a regra do lib, não lista própria · grava o array na entrega aberta · o botão informa estado ligado/desligado para leitor de tela … |
| `src/components/admin/TelemetriaCabecalho.test.tsx` | 8 | TelemetriaCabecalho · identifica a tela e mantém as quatro ações do painel · sem registro, exportar fica bloqueado mas limpar continua possível · durante a recarga só o Sync fica bloqueado … |
| `src/components/common/FilterBar.test.tsx` | 8 | FilterBar · chama onSearchChange com o texto digitado · só mostra o botão de limpar busca quando há texto · renderiza o select de status só quando statusOptions e onStatusChange existem … |
| `src/components/dashboard/FavoriteMetricsBar.test.tsx` | 8 | FavoriteMetricsBar: reordenar metricas fixadas · fora do modo edicao nao oferece mover · move pelos botoes, salva no localStorage e mantem apos remontar · funciona pelo teclado, sem perder o foco, e para nas pontas … |
| … +592 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `UPDATE` | `src/components/coletas/PickupDetailsDialog.tsx` |
| `coleta_atrasada` | `src/components/notifications/AvisosDoNavegador.tsx` |
| `entrega_atrasada` | `src/components/notifications/AvisosDoNavegador.tsx` |
| `messages.upsert` | `supabase/functions/nexus-webhook-receiver/index.ts` |
| `send_carrier_pickup_alert` | `supabase/functions/whatsapp-notification/index.ts` |
| `send_reschedule_notice` | `supabase/functions/whatsapp-notification/index.ts` |
| `send_status_marco` | `supabase/functions/whatsapp-notification/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `.add("splash-hidden"` | `src/main.tsx` |
| `sendPush` | `src/components/notifications/PushNotificationCard.tsx` |
| `notify` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `notify_email` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `notify_whatsapp` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `invoke(` | `src/components/rodonaves/RTECustomerManager.tsx` |
| `.add("dark"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("font-dyslexic"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("high-contrast"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("light"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("reduced-motion"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `notify_email` | `src/hooks/logistics/usePredictionAccuracySettings.ts` |
| `notify_whatsapp` | `src/hooks/logistics/usePredictionAccuracySettings.ts` |
| `notify` | `src/hooks/logistics/useSLAAlerts.tsx` |
| `notify` | `src/hooks/logistics/useSLANotifications.tsx` |
| `notifyListeners` | `src/hooks/logistics/useSmartAlerts.tsx` |
| `sendPush` | `src/hooks/notifications/usePushNotifications.tsx` |
| `notify` | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| `sendNotification` | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| `notify_email` | `src/integrations/supabase/types.ts` |
| `notify_whatsapp` | `src/integrations/supabase/types.ts` |
| `invoke(` | `src/lib/edgeClient.ts` |
| `invoke(` | `src/lib/ocrComprovante.ts` |
| `.add("outros"` | `src/lib/predictions/rootCauseAnalyzer.ts` |
| `notify` | `supabase/functions/_shared/marcosDoCliente.ts` |
| `notify_status_change` | `supabase/functions/_shared/notificarClientesDeStatus.ts` |
| `invoke(` | `supabase/functions/_shared/harnessContrato/chamada.ts` |
| `notify` | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts` |
| `notifyClientStatus` | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts` |
| `notify_status_change` | `supabase/functions/_shared/harnessContrato/contratoDeEntrada.ts` |
| `invoke(` | `supabase/functions/_shared/harnessContrato/invoke.ts` |
| `notify` | `supabase/functions/_shared/harnessContrato/registroHandlers.ts` |
| `notifyClientStatus` | `supabase/functions/_shared/harnessContrato/registroHandlers.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/simulator_test.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/simulator_test.ts` |
| `notify_email` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `invoke(` | `supabase/functions/lalamove-api/index.ts` |
| `notify_whatsapp` | `supabase/functions/normalize-freight-response/index.ts` |
| `notify` | `supabase/functions/notify-client-status/contract.ts` |
| `notify` | `supabase/functions/notify-client-status/index.ts` |
| `notify_whatsapp` | `supabase/functions/predict-delays/index.ts` |
| `sendNotification` | `supabase/functions/push-send/index.ts` |
| `notify_status_change` | `supabase/functions/webhook-status/contract.ts` |
| `notify_status_change` | `supabase/functions/webhook-status/index.ts` |
| `notifying` | `supabase/functions/webhook-status/index.ts` |
| `notify_status_change` | `supabase/functions/webhook-status/parse.ts` |
| `notify` | `supabase/functions/whatsapp-notification/index.ts` |
| `notify_ocorrencia_trigger` | `supabase/migrations/20251220122500_notifications_table.sql` |
| `notify_on_ocorrencia` | `supabase/migrations/20251220122500_notifications_table.sql` |
| `notify_on_sla_violation` | `supabase/migrations/20251220122500_notifications_table.sql` |
| `notify` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20251220131539_fa5f8650-9dcb-4a17-bd00-f7ee9de61e27.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20251220140342_379b1bd3-1c54-4a5d-b031-d7c0a1e4eee7.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260513190513_93f4f96d-ec2d-456b-9a12-801011104b51.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260515144449_7b704312-b9da-4f9c-91bf-0f0e98702fec.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260628122812_3664dd37-7d23-42e1-a906-e5c1c6128ba6.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260711153045_42d1824a-1b6a-485d-bb4f-0b19e2064e9b.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260711183644_f0a68bec-ea27-4334-8540-2f34861aa7b1.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20260711192651_6b921c95-3007-4e58-b2f6-67aa43c8d7bb.sql` |
| `notify_email` | `supabase/migrations/20260723150138_12d335d9-01b2-46d8-b13a-28fc7c5b018d.sql` |
| `notify_whatsapp` | `supabase/migrations/20260723150138_12d335d9-01b2-46d8-b13a-28fc7c5b018d.sql` |
| `notify_on_ocorrencia` | `supabase/migrations/20260831120100_drop_legacy_objects_d2.sql` |
| `notify_on_sla_violation` | `supabase/migrations/20260831120100_drop_legacy_objects_d2.sql` |
| `notify_ocorrencia_trigger` | `supabase/migrations/20260901000001_remediacao_destino.sql` |
| `notify_coleta_atrasada` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_conquista_desbloqueada` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_entrega_atrasada` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_entrega_concluida` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_frete_interno_concluido` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_ocorrencia_registrada` | `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql` |
| `notify_status_change` | `supabase/migrations/20261203190000_webhook_saida_status.sql` |
| `invoke(` | `supabase/migrations/20261203200000_cron_nexus_auto_healing.sql` |
| `notify` | `supabase/migrations/20261203230000_notificacao_status_cliente.sql` |
| `notify_client_delivery_status` | `supabase/migrations/20261203230000_notificacao_status_cliente.sql` |
| `notify_client_delivery_status` | `supabase/migrations/20261204190000_revoga_execute_anon_funcoes_trigger.sql` |
| `notify` | `supabase/migrations/20261229210000_corrida_aprovacao_e_barreira.sql` |
| `notify_client_delivery_status` | `supabase/rollbacks/20261203230000_rollback_notificacao_status_cliente.sql` |
| `notify_client_delivery_status` | `supabase/rollbacks/20261204190000_rollback_revoga_execute_anon_funcoes_trigger.sql` |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| O sonarjs instalado nao tem regra para innerHTML. Os dois pontos legitimos | `eslint.config.js` |
| (icones SVG estaticos de MapboxMap) sao literais sem interpolacao: a regra | `eslint.config.js` |
| A regra só protege o fast-refresh do dev server; não se aplica a esta pasta. | `eslint.config.js` |
| que existiam foram eliminados (orcamento zerado), entao a regra virou | `eslint.config.js` |
| Etapa 125: falha que nenhum `onError` local pegou nao pode sumir — vira um | `src/App.tsx` |
| entao a regra global de `data-reduce-motion` nao as alcancava — menu da barra | `src/components/accessibility/MotionSeguro.tsx` |
| acima do teto de 400. O padrao do repo para tela grande e desligar a regra | `src/components/ai/AIAssistant.tsx` |
| Etapa 100: frete acima de X% do valor da NF, com limite por tipo de frete. | `src/components/alertas/FreteSobreNfPanel.tsx` |
| Texto que nao e numero chega como "": nao pode passar por campo vazio. | `src/components/analytics/MetasEmpresa.tsx` |
| trilha continua abrindo (a tela não pode quebrar por causa da auditoria). | `src/components/audit/AuditTrailViewer.tsx` |
| Cancelar o segundo fator não pode deixar a sessão AAL1 viva. | `src/components/auth/ProtectedRoute.tsx` |
| servidor (ou a consulta estourou o prazo), então nada foi afirmado sobre 2FA | `src/components/auth/ProtectedRoute.tsx` |
| e quem já está autenticado segue — rede ruim não pode virar bloqueio nem | `src/components/auth/ProtectedRoute.tsx` |
| Etapa 019 do plano de UX: antes o sem-permissao era jogado em "/" sem | `src/components/auth/ProtectedRoute.tsx` |
| tela é o `PermissionGate permission="settings.edit"` em Configuracoes.tsx. | `src/components/automation/FeatureFlagsManager.tsx` |
| Voltar para on_status_change evita deixar a regra com um | `src/components/automation/RuleEditor.tsx` |
| nenhuma tela lia a tabela. A visão abre em **"Somente falhas"** porque é o que muda | `src/components/automation/RuleExecutionLogs.tsx` |
| decisão: regra que não dispara (e-mail sem destinatário, ação sem implementação) | `src/components/automation/RuleExecutionLogs.tsx` |
| Sem rede vai para a fila do aparelho (ficha PWA-06); regras de negócio | `src/components/coletas/PickupConference.tsx` |
| Fallback: sem câmera (ou permissão negada), a conferência cega continua | `src/components/coletas/PickupConference.tsx` |
| decimal aceita 1234,56, e a validacao do valor | `src/components/coletas/PickupDetailsDialog.tsx` |
| Fora do `onSubmit` para nao somar complexidade ao handler (limite do ESLint). | `src/components/coletas/PickupDialog.tsx` |
| `required` do HTML barrava algo, e endereco curto ou coleta sem | `src/components/coletas/PickupDialog.tsx` |
| de regras de negocio quebraria ao ler o numero como inteiro. | `src/components/coletas/PickupDialog.tsx` |
| `watch()` do react-hook-form nao pode ser memoizado pelo React Compiler | `src/components/coletas/PickupDialog.tsx` |
| cada render normalmente; o componente apenas fica fora da otimizacao. | `src/components/coletas/PickupDialog.tsx` |
| declarado, ou peso fora de 5% / 2 kg do estimado. Regra pura, para o mesmo | `src/components/coletas/conferenciaDeColeta.ts` |
| Letra isolada: não pode roubar a tecla de quem está digitando. | `src/components/common/KeyboardShortcutsHelp.tsx` |
| Rota antiga que carrega parametro (`/envio/:id`) nao pode usar `<Navigate to>` | `src/components/common/RedirecionarAntigo.tsx` |
| normalmente, apenas fica fora da otimizacao automatica. | `src/components/common/VirtualizedList.tsx` |
| cartao. O cartao nao pode ser botao porque | `src/components/dashboard/AlertsPanel.tsx` |
| Extraido para caber no limite de linhas (max-lines 400); o conteudo e o | `src/components/dashboard/KPICard.tsx` |
| O rotulo entra por regra de CSS, no `src/index.css`. | `src/components/dashboard/LogisticsMapWidget.tsx` |
| navegador, `eventos_reenfileirar` devolveria `permission denied`. | `src/components/eventos/EntregasTravadasPanel.tsx` |
| as acoes ficam visiveis, prazo e data vao para o detalhe. | `src/components/freight/CotacoesFreteManager.tsx` |
| Só quando a regra ativa muda: o form não deve reenviar payload. | `src/components/freight/RegrasPreferencia.tsx` |
| Etapa 045: aviso de validade a partir de 2 dias antes do vencimento. | `src/components/freight/RodonavesQuotation.tsx` |
| Etapa 157: regra escolhida na tela vai junto no payload. | `src/components/freight/SmartCarrierSelector.tsx` |
| mostrava. A lista vive aqui para a tela desenhar sem crescer alem do limite. | `src/components/freight/passosCotacao.ts` |
| quem nao pode abrir. A sidebar ja fazia isso com `adminItems`. | `src/components/layout/MobileBottomNav.tsx` |
| contraste minimo; 11 px e --nav-foreground legivel. | `src/components/layout/MobileBottomNav.tsx` |
| Helpers de escape/validacao usados pelo MapboxMap e por mapboxMarkers. | `src/components/map/MapboxMap.helpers.ts` |
| Sai tudo antes de decidir se ha rota: a fonte nao pode ser removida com | `src/components/map/MapboxMap.tsx` |
| camada usando, e sem pinos a rota antiga nao pode ficar na tela. | `src/components/map/MapboxMap.tsx` |
| Validação de cor para evitar XSS via atributo de estilo (etapa 292) | `src/components/map/mapboxMarkers.ts` |
| Eventos de negocio que viram aviso do navegador; o valor e a categoria das preferencias. | `src/components/notifications/AvisosDoNavegador.tsx` |
| prova mínima sem escolher o gatilho de negócio, que continua decisão do dono. | `src/components/notifications/PushNotificationCard.tsx` |
| componente dentro do limite de 400 linhas (max-lines). | `src/components/predictions/WhatIfPanel.parts.tsx` |
| para respeitar o limite de 400 linhas (max-lines). | `src/components/predictions/whatIfStore.ts` |
| manter o arquivo dentro do limite de 400 linhas do lint (orçamento de | `src/components/reports/ScheduledReportForm.tsx` |
| * Conferir a malha na venda evita prometer prazo que a transportadora nao | `src/components/rodonaves/RTECoberturaCliente.tsx` |
| bloqueio do gateway não pode ser tratado como resultado. | `src/components/rodonaves/RTECustomerManager.tsx` |
| apenas por administradores) e consumo de error budget por gateway. | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| Etapa 079: motorista, placa, setor e horario limite vem na consulta da coleta. | `src/components/rodonaves/RTEPickupActions.tsx` |
| Etapa 094 — prazo real por rota a partir do historico. | `src/components/rodonaves/RTEPrazoRealPanel.tsx` |
| decide apenas o texto do aviso. | `src/components/security/GeoBlockingPanel.tsx` |
| Etapa 128: leitura que falhou nao pode virar "Nenhum país na whitelist". | `src/components/security/GeoBlockingPanel.tsx` |
| Check single permission | `src/components/security/PermissionGate.tsx` |
| Check if role has permission | `src/components/security/PermissionMatrix.tsx` |
| Toggle permission | `src/components/security/PermissionMatrix.tsx` |
| O id da permissão é UUID e tem hífen: `split("-")` o truncava no | `src/components/security/PermissionMatrix.tsx` |
| Confirma ou ajusta o despacho-limite da entrega (`loggi_confirmar_despacho`). | `src/components/shipping/DespachoLimitePanel.tsx` |
| Estado derivado em vez de useEffect: trocar de entrega no modal nao pode | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Etapa 092 do plano Braspress — % no prazo por UF, mês e transportadora. | `src/components/sla/DesempenhoPrazoPanel.tsx` |
| isso em letras, porque uma nota de prazo sem essa ressalva faz o mês corrente | `src/components/sla/DesempenhoPrazoPanel.tsx` |
| parecer pior do que é (todo frete em trânsito contaria como fora do prazo). | `src/components/sla/DesempenhoPrazoPanel.tsx` |
| Use `false` quando o primeiro controle nao deve receber o foco. | `src/components/ui/dialog.tsx` |
| apenas listar os jobs. Nenhuma RPC nova e nenhum DDL. | `src/features/db-observability/cron-status.ts` |
| Regra do cron: com dia-do-mes e dia-da-semana ambos restritos, vale OR; com um deles em `*`, AND. | `src/features/db-observability/cron-status.ts` |
| * O dinheiro e a regra moram no banco (`corrida_loggi_aprovar` / | `src/hooks/useCorridasAprovacao.ts` |
| não tela. Ordenado antes de cortar (regra do teto de listagem). | `src/hooks/useCorridasAprovacao.ts` |
| O dinheiro e a regra moram no banco: `corrida_loggi_gravar` grava e | `src/hooks/usePedirCorrida.ts` |
| A validacao marca os campos depois do evento; ler no proximo ciclo. | `src/hooks/analytics/useTelemetriaAcoes.ts` |
| tela cheia para sempre. Esgotado o prazo, o portão trata como | `src/hooks/auth/useMfaGate.tsx` |
| não de acesso a dado (ver o topo de `@/lib/gateMfa`) — mas NÃO pode virar | `src/hooks/auth/useMfaGate.tsx` |
| SHA-1 no cliente e envio apenas do prefixo de 5 hex: a senha nunca sai do | `src/hooks/auth/usePasswordBreachCheck.ts` |
| pelo limit virava numero errado no cartao e na lista. | `src/hooks/clientes/useClientesContagem.ts` |
| Sem permissao de area de transferencia (navegador antigo, iframe): o | `src/hooks/common/useCopiarLinkDaVisao.ts` |
| `isOpen` derivado nao pode entrar nas deps de um useCallback como boolean | `src/hooks/common/useDialogQueryParam.ts` |
| * A busca grava com `replace` (cada tecla nao pode virar um registro do | `src/hooks/common/useFiltersNaUrl.ts` |
| historico); status e limpeza usam `push`. Ver etapa 169 para a regra. | `src/hooks/common/useFiltersNaUrl.ts` |
| Etapa 136: as telas vem do registro de rotas (secao + permissao), nao mais | `src/hooks/common/useGlobalSearch.tsx` |
| @description Importação de CSV e Excel com validação Zod | `src/hooks/common/useImportData.ts` |
| (como a sequência G+D) não pode roubar a tecla de quem está escrevendo. | `src/hooks/common/useKeyboardShortcuts.ts` |
| segundo `useIsMobile` em `hooks/ui/use-mobile.tsx` com outro limite e as | `src/hooks/common/useMediaQuery.ts` |
| pagina. Valor igual ao padrao sai do endereco (regra da etapa 169), entao a | `src/hooks/common/usePaginacaoNaUrl.ts` |
| registro existente nao pode receber dado de um registro novo. | `src/hooks/common/useRascunhoFluxo.ts` |
| `.range(from, to)` — **nunca** `.range()` junto com `.limit()`. | `src/hooks/common/useServerPagination.ts` |
| Mantem as linhas anteriores durante a troca de pagina (regra 4). | `src/hooks/common/useServerPagination.ts` |
| * Dado pessoal (documento, telefone, e-mail do remetente) nao pode ficar no | `src/hooks/common/useSessionStorage.ts` |
| endereco (regra da etapa 169), entao o caminho puro abre a primeira aba. | `src/hooks/common/useTabNaUrl.ts` |
| puro. Ver a regra completa na etapa 169 do plano. | `src/hooks/common/useUrlState.ts` |
| permissão de restaurar existindo no banco. | `src/hooks/data/useDeletedRecords.ts` |
| guarda credencial de API e não pode ir para o navegador. */ | `src/hooks/data/useDeletedRecords.ts` |
| Includes magic-byte validation for security (Dimension 19). | `src/hooks/data/useDocumentUpload.ts` |
| Magic byte validation for basic types | `src/hooks/data/useDocumentUpload.ts` |
| * Ao voltar, revalida apenas o que esta na tela e ja passou do prazo | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| linhas e sem numero cortado pelo limit. | `src/hooks/fornecedores/useFornecedoresContagem.ts` |
| apenas para `postgres, service_role` — medido no catalogo do banco oficial em | `src/hooks/gamification/useGamification.ts` |
| Recusa de regra de negócio: tentar de novo não adianta, vai o texto puro. | `src/hooks/gamification/useRewardItemsAdmin.ts` |
| Saúde da validação de contrato das integrações (`contract_test_logs`). | `src/hooks/integrations/useContractHealth.ts` |
| passou na validação (`supabase/functions/_shared/registrarContratoLog.ts:31-52`). | `src/hooks/integrations/useContractHealth.ts` |
| para manter o hook dentro do limite de 400 linhas (max-lines). | `src/hooks/logistics/deliveryStatus.ts` |
| Request notification permission | `src/hooks/logistics/slaAvisosBrowser.ts` |
| memoria -- um `.or(...)` com um `contains` por transportadora estouraria o limite de URL do | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| * O limite (10/min por IP) mora na edge function; aqui so traduzimos a | `src/hooks/logistics/useAtualizarRastreio.ts` |
| Add urgency flag based on deadline | `src/hooks/logistics/useBoxManagement.tsx` |
| **nao fazia nada** — e a regra ainda gravava `actions_executed` com ela | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| Business Rule Engine — evaluates rules against entity data and executes actions. | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| Executa uma acao de regra de negocio. Extraida do hook para reduzir a | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| complexidade cognitiva do useCallback (limite sonarjs: 15). | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| Acao sem implementacao nao pode passar em silencio: o log registrava como | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| UI (ACTION_TYPES), mas regra antiga no banco pode ter sido criada com eles. | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| UPDATE de coletas/entregas/ocorrencias e so para admin (RLS): sem permissao o | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| Debounced Batch Logging for high-frequency rule execution | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `actions_executed: rule.actions` (todas, executadas ou não) e o catch | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| descartava o erro — o log dizia que a regra funcionou sempre (ficha 06-01). | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| seguem no tipo `ActionType` (regra antiga no banco pode usá-las) mas saíram do | `src/hooks/logistics/useBusinessRules.tsx` |
| transportadora sozinho — decisão de negócio, não de código. | `src/hooks/logistics/useBusinessRules.tsx` |
| O PostgREST devolve no maximo 1000 linhas por chamada. Sem paginar, um | `src/hooks/logistics/useConciliacao.tsx` |
| limite de 400 linhas (`max-lines`) só por causa deles. Reexportados pelo hook | `src/hooks/logistics/useCostAlerts.tipos.ts` |
| A criação aceita limite 0, que dividiria para Infinity. | `src/hooks/logistics/useCostAlerts.tsx` |
| render: checkCosts faz setState e nao pode rodar sincrono no efeito. | `src/hooks/logistics/useCostAlerts.tsx` |
| Etapa 092 do plano Braspress — % no prazo por UF, mês e transportadora. | `src/hooks/logistics/useDesempenhoPrazo.ts` |
| * A regra de quem entra na conta mora em `src/lib/desempenhoPrazo.ts`, com | `src/hooks/logistics/useDesempenhoPrazo.ts` |
| * A consulta pede **apenas entregas com previsão e com data efetiva**: é o | `src/hooks/logistics/useDesempenhoPrazo.ts` |
| Etapa 100: lista as entregas cujo frete passou do limite (% da NF) e | `src/hooks/logistics/useFreteSobreNf.ts` |
| permite ajustar o limite por tipo de frete. Os limites ficam no navegador | `src/hooks/logistics/useFreteSobreNf.ts` |
| Falha do servidor nao pode deixar a tela sem preco e sem aviso: o | `src/hooks/logistics/useQuotationFlow.tsx` |
| * A página pública não pode ler `eventos_rastreio` direto (o role `anon` não tem | `src/hooks/logistics/useRastreioPublicoEventos.ts` |
| SELECT na tabela, e não deve ter): a trilha vem pelo RPC | `src/hooks/logistics/useRastreioPublicoEventos.ts` |
| Botao de acao bloqueada nao deve chegar na edge: o motivo vai para o toast. | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Etapa 056: carga histórica mês a mês desde out/2022, com limite de chamadas. | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Até aqui **nenhuma tela lia a tabela**: regra que falha em produção (e-mail sem | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| * Leitura liberada pela policy `Authenticated users can view rule logs` | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| falhas, como deve: o log antigo descartava o erro e não há como afirmar que falhou. | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| crua das ações da regra, sem distinguir o que rodou — nesse caso só dá para listar | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| * `onStatusChange` deve ser chamado sempre que um registro mudar de status (apos o update | `src/hooks/logistics/useRuleTriggers.ts` |
| Fallback silencioso: falha de automacao nao pode quebrar o fluxo operacional. | `src/hooks/logistics/useRuleTriggers.ts` |
| Som, aviso do navegador e pedido de permissao sairam para `slaAvisosBrowser.ts`: | `src/hooks/logistics/useSLANotifications.tsx` |
| Configuracao gravada antes de existir `pushEnabled` nao pode virar | `src/hooks/logistics/useSLANotifications.tsx` |
| Request permission | `src/hooks/logistics/useSLANotifications.tsx` |
| Check coletas approaching 48h limit | `src/hooks/logistics/useSmartAlerts.tsx` |
| Abrir = assumir com prazo; encerrar = fechar dizendo o que foi feito (sem | `src/hooks/logistics/useTarefaOcorrencia.ts` |
| O vigente por entrega e o envio nao cancelado mais recente (regra da | `src/hooks/logistics/useUnifiedTracking.tsx` |
| Request browser notification permission | `src/hooks/notifications/useNotifications.tsx` |
| Request notification permission | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| coleta pendente) nao pode virar "enviada" no toast. | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| Mesma regra de `rte_gateway_sustained_downtime` (só o service_role a executa): | `src/hooks/rodonaves/useGatewayHealth.ts` |
| O histórico é somente leitura no cliente; a gravação ocorre no backend. | `src/hooks/rodonaves/useGatewayHealth.ts` |
| * Leitura: qualquer autenticado. Escrita: apenas administradores. | `src/hooks/rodonaves/useSLOTargets.ts` |
| Trocar o periodo nao pode desmontar a barra de filtros com a tela de espera. | `src/hooks/security/useAuditLogs.tsx` |
| `IPAccessControl.tsx` passam a viver aqui. Componente so desenha; regra de | `src/hooks/security/useIPAccessRules.ts` |
| Consulta real ao PostgREST: sem isso o cartao dizia "Conectado" apenas | `src/hooks/security/useIntegrationValidation.tsx` |
| Fetch rate limit logs | `src/hooks/security/useRateLimitLogs.ts` |
| Check rate limit status. | `src/hooks/security/useSecurityEvents.ts` |
| // A edge `check-rate-limit` exige `ip_address` e `endpoint` no corpo | `src/hooks/security/useSecurityEvents.ts` |
| (supabase/functions/check-rate-limit/index.ts:68-74) e responde | `src/hooks/security/useSecurityEvents.ts` |
| direto do navegador devolve erro de permissão em todos os painéis. | `src/hooks/system/useBarramentoEventos.ts` |
| Parâmetros de negócio guardados em `business_rules_config`. | `src/hooks/system/useParametrosDeNegocio.ts` |
| diferentes e a tela não pode escolher por quem está editando. | `src/hooks/system/useParametrosDeNegocio.ts` |
| Check for camera permission | `src/hooks/ui/useQRScanner.tsx` |
| normalmente, apenas fica fora da otimizacao automatica. | `src/hooks/ui/useVirtualTable.ts` |
| E590 — a mesma entrega não pode ser conciliada duas vezes. | `src/lib/conciliacaoSemDuplicar.ts` |
| permissão, registro já apagado, ou filtro que não casa mais —, então a mensagem | `src/lib/conflitoVersao.ts` |
| ha margem, e entrega sem NF nao pode virar 100% de margem. | `src/lib/custosFrete.ts` |
| estava logado nao pode sobrar no navegador para o proximo usuario. | `src/lib/dadosLocaisDoUsuario.ts` |
| Etapa 092 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS — % no prazo. | `src/lib/desempenhoPrazo.ts` |
| * "No prazo" compara a data de entrega efetiva com a previsão: entregou até a | `src/lib/desempenhoPrazo.ts` |
| previsão, está no prazo; entregou depois, está fora. Entrega sem previsão | `src/lib/desempenhoPrazo.ts` |
| **não entra na conta** (não dá para dizer se cumpriu um prazo que ninguém | `src/lib/desempenhoPrazo.ts` |
| prazo cumprido e frete medio. Compara transportadoras dentro da mesma UF | `src/lib/dossieRenegociacao.ts` |
| aparelho para sempre. Aqui fica a regra de reenvio. | `src/lib/drenarFila.ts` |
| estados previsiveis — carregando, vazio, erro e cheio. A regra fica aqui, uma | `src/lib/estadosDeTela.ts` |
| invariante que a CI garante: `npm run test:rls` é required check e reprova | `src/lib/fatosDoSistema.ts` |
| comentario prometia. A regra agora e a do agrupamento estrito: so e milhar o | `src/lib/formatters.ts` |
| exatamente 3 casas decimais e no maximo 3 digitos inteiros ("0.500") e lido | `src/lib/formatters.ts` |
| Numero ja formatado em pt-BR com ate `maximo` casas (minimo 2), para | `src/lib/formatters.ts` |
| do que o produto transportado. O limite e por tipo de frete (`frete_tipo` do | `src/lib/freteSobreNf.ts` |
| Acima do limite ate 2x = atencao; acima de 2x = critico. | `src/lib/freteSobreNf.ts` |
| quem já está autenticado não pode virar bloqueio de acesso. | `src/lib/gateMfa.ts` |
| router ele lanca `invariant` no render, o que derrubava /configuracoes e | `src/lib/guardaSaida.ts` |
| isso reaproveita `normalizarTelefoneZapp` em vez de duplicar a regra. | `src/lib/helloWeb.ts` |
| (mesma regra de `isFlagDisabled`); enquanto as flags carregam, bloqueia sem | `src/lib/importacaoMassa.ts` |
| Mensagem em portugues escrita pela propria regra de negocio: serve como | `src/lib/mensagensErro.ts` |
| `passo` negativo sobe, positivo desce; os extremos param no limite. | `src/lib/menuTeclado.ts` |
| Marca/desmarca o inicio de uma edicao para a regra acima. Conta referencias: | `src/lib/momentoSeguro.ts` |
| considerando preco, prazo e disponibilidade de estoque. Regra pura: sem | `src/lib/origemDeDespacho.ts` |
| Despacho-limite vindo do Champions (`pedido.prazo_iniciado` -> `despacho.data_confirmada`). | `src/lib/prazoDespacho.ts` |
| Situação do despacho-limite da entrega. `vencido` só quando a data já passou e a | `src/lib/prazoDespacho.ts` |
| entrega ainda não saiu (status fora de `despachado`); uma entrega despachada no prazo | `src/lib/prazoDespacho.ts` |
| fechamento da aba. Nao cabe em localStorage (limite de ~5MB e so texto), por | `src/lib/rascunhoArquivo.ts` |
| conveniencia, nunca fonte de verdade: falha de armazenamento nao pode quebrar | `src/lib/rascunhoFluxo.ts` |
| aqui não pode derrubar a ação dele. Quem precisa saber do resultado lê o | `src/lib/registrarEventoSeguranca.ts` |
| secao do menu e a permissao de cada rota — antes era uma lista fixa de 14 | `src/lib/registroDeTelas.ts` |
| apenas isto: o caminho, o componente e o nivel de protecao. Esse dado mora | `src/lib/rotasComElemento.ts` |
| precisa saber: rotulo, secao do menu, permissao, pai declarado e, quando for | `src/lib/routes.ts` |
| (regra max-lines) e todo diff de rota vira churn de 4 linhas por entrada. | `src/lib/routes.ts` |
| Payload mínimo por operação de teste. Não é payload de negócio: quando a | `src/lib/saudeTransportadoras.ts` |
| (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma | `src/lib/sentryPrivacidade.ts` |
| * Limite conhecido: a máscara reconhece FORMATO (e-mail, CPF, telefone, token, | `src/lib/sentryPrivacidade.ts` |
| não é reconhecido — por isso mensagem de erro não deve carregar nome. | `src/lib/sentryPrivacidade.ts` |
| sistemas e não tem limite de taxa por projeto (isso é do plano Business). | `src/lib/sentryPrivacidade.ts` |
| * - O MESMO erro sai no máximo `tetoRepeticao` vezes enquanto a aba estiver | `src/lib/sentryPrivacidade.ts` |
| - Erros DIFERENTES saem no máximo `tetoTotal` vezes por janela; a janela zera | `src/lib/sentryPrivacidade.ts` |
| * Regra pura, sem Supabase e sem UI: recebe as cotacoes ja calculadas, aplica o | `src/lib/simuladorReajuste.ts` |
| reajuste por transportadora e devolve o custo e o prazo antes e depois, | `src/lib/simuladorReajuste.ts` |
| * Ate a etapa 031 levar a regra para o trigger do banco, este era um `if` | `src/lib/statusTransitions.ts` |
| * O `ImageUploader` guarda apenas as URLs das fotos, e `useImageUpload.deleteImage` | `src/lib/storagePath.ts` |
| `true` se a URL assinada já expirou (ou expira em até `margemSegundos`). | `src/lib/storageUrl.ts` |
| `Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL` porque o valor | `src/lib/supabaseEnv.ts` |
| * Painel de env nao tem validacao; o codigo precisa ter. | `src/lib/supabaseEnv.ts` |
| normaliza: telefone com mascara ou sem DDI e recusado com erro de validacao. | `src/lib/telefoneWhatsapp.ts` |
| Custom CNPJ validation with digit verification | `src/lib/validations.ts` |
| conseguia usar. Este espelha os campos reais do formulario; nota e prazo | `src/lib/validations.ts` |
| src/lib/formatters.ts (etapa 141: fonte unica). Aqui so validacao. | `src/lib/validations.ts` |
| // Módulo puro (sem React, sem Supabase): o vitest cobre cada regra sem rede, e a | `src/lib/braspress/cotacaoBraspress.ts` |
| validação são as mesmas do adaptador (`_shared/documentoBr.ts`), reusadas | `src/lib/braspress/cotacaoBraspress.ts` |
| publicada e a resposta de erro de negócio, então cada campo é procurado nas | `src/lib/braspress/cotacaoBraspress.ts` |
| não inventa prazo. | `src/lib/braspress/cotacaoBraspress.ts` |
| A regra mora em `supabase/functions/_shared/pedidoColeta.ts` (modulo puro, | `src/lib/coletas/pedido.ts` |
| `20261207220000`, mas nunca teve tela nem regra de conferencia. Aqui mora a | `src/lib/faturas/fatura.ts` |
| regra pura — cotado x cobrado, vencimento e texto de contestacao — sem | `src/lib/faturas/fatura.ts` |
| Status manual vence a regra: quem aceitou ou contestou um item nao quer que a | `src/lib/faturas/fatura.ts` |
| Data local: vencimento e cobrado no calendario da operacao, nao em UTC. | `src/lib/faturas/fatura.ts` |
| Etapa 124: o alerta de vencimento e o que faz alguem agir antes do boleto | `src/lib/faturas/fatura.ts` |
| faturas usa; separada para o arquivo de regras caber no limite de linhas. | `src/lib/faturas/planilhaImport.ts` |
| Regra: dado de origem Google so pode aparecer em mapa Google. Dado de Mapbox | `src/lib/maps/licenca.ts` |
| * A regra mora em `supabase/functions/_shared/ocorrenciasAutomaticas.ts`, que e | `src/lib/ocorrencias/acoes.ts` |
| Etapa 093: reexport da regra de cobertura por UF usada na cotacao. | `src/lib/rodonaves/coberturaEstados.ts` |
| Etapa 078: validacao local da coleta avulsa antes de chamar a RTE. | `src/lib/rodonaves/coletaManual.ts` |
| Reexport da regra de validade do link assinado (fonte: edge _shared). | `src/lib/rodonaves/comprovantePublico.ts` |
| Etapa 041 — mesma regra de fechamento usada pela Edge, para a tela avisar | `src/lib/rodonaves/cotacaoFechamento.ts` |
| portanto, não carrega dado nenhum — esse payload não pode virar registro ou | `src/lib/rodonaves/fallbackNotice.ts` |
| * Implementa as três regras de negócio derivadas do mapa de EventCodes: | `src/lib/rodonaves/freightHealth.ts` |
| - ATRASADO: dias úteis decorridos desde a emissão > prazo previsto, | `src/lib/rodonaves/freightHealth.ts` |
| Guarda de segurança: no máximo 10 anos de iteração. | `src/lib/rodonaves/freightHealth.ts` |
| inteira. Guardado por pedido no navegador: nao e dado de negocio, e a | `src/lib/rodonaves/identificadorRastreio.ts` |
| sem espaco/quota: a memoria e conveniencia, nao regra de negocio | `src/lib/rodonaves/identificadorRastreio.ts` |
| lançar exceção — o painel nunca deve quebrar por dado sujo do banco. | `src/lib/rodonaves/latencyTrend.ts` |
| Etapa 094: reexport da regra de prazo real por rota. | `src/lib/rodonaves/prazoRealista.ts` |
| previsão de entrega como prazo previsto. | `src/lib/rodonaves/situacaoDaRemessa.ts` |
| Lista de status de entrega da validacao do cliente. | `src/lib/schemas/common.ts` |
| Etapa 072: limpeza em massa nao pode sair com um clique. | `src/pages/AdminTelemetria.tsx` |
| sem permissao (nao "nenhum alerta"). | `src/pages/AlertasCusto.tsx` |
| Endereco com valor desconhecido abre no padrao (regra da etapa 169). | `src/pages/CentralRastreamento.tsx` |
| Etapa 130: a regra central decide o estado — espera vence erro, para uma | `src/pages/CentralRastreamento.tsx` |
| anterior: mesmo que o item nao esteja nesta leva, a entrega nao pode voltar | `src/pages/ConciliacaoAutomatica.tsx` |
| entrega em dois lançamentos concilia fatura errada (mesma regra do #1101). | `src/pages/ConciliacaoAutomatica.tsx` |
| * O dono aprovou a regra: acima do teto a corrida NAO sai sozinha. Antes desta | `src/pages/CorridasAprovacao.tsx` |
| de transportadora e não pode ser gravado como cotação de API. | `src/pages/CotacaoMultiCanal.tsx` |
| não fala direto com a transportadora. A validação acontece antes da chamada | `src/pages/CotacaoMultiCanal.tsx` |
| a marca impede a tela de mostrá-lo como prazo da Braspress. | `src/pages/CotacaoMultiCanal.tsx` |
| mensagem de erro de cada um. `somente` repete só o que falhou. | `src/pages/CotacaoMultiCanal.tsx` |
| padrão de 24h do banco: não é prazo de ninguém. | `src/pages/DashboardCotacoes.tsx` |
| Etapa 130: a regra central decide o estado — espera vence erro, para uma | `src/pages/Despachos.tsx` |
| a renegociacao (frete medio, prazo e concentracao); o resto fica no detalhe. | `src/pages/DossieRenegociacao.tsx` |
| A lista já vem filtrada pelo banco; o limite é de leitura, não de filtro. | `src/pages/Envios.tsx` |
| numeracao sobrescreve o DEFAULT e as regras de negocio quebram ao ler | `src/pages/Envios.tsx` |
| alerta vencimento e gera a contestacao para a transportadora. | `src/pages/FaturasTransportadora.tsx` |
| do insert — string vazia desliga o DEFAULT e quebra as regras de negocio. | `src/pages/ImportacaoMassa.tsx` |
| (ex.: "Key (cnpj)=(123) already exists."). Guardamos apenas `message`, que | `src/pages/ImportacaoMassa.tsx` |
| descreve a regra violada sem expor dado da planilha (LGPD). | `src/pages/ImportacaoMassa.tsx` |
| Mesma permissao da sidebar: item adminOnly e a secao Administracao so para admin. | `src/pages/MapaSite.tsx` |
| E036 (plano 200 etapas): sem nenhuma entrega o card dizia "100% no prazo". | `src/pages/PainelSLA.tsx` |
| Etapa 038: saida pos-salvar usa replace — o Voltar nao pode reabrir o | `src/pages/ResetPassword.tsx` |
| padrao, e prazo nulo), em vez de inventar numero. | `src/pages/Transportadoras.tsx` |
| Ao ligar, estampa `data_homologacao` apenas nas que ainda nao estavam | `src/pages/Transportadoras.tsx` |
| Os tres campos abaixo decidem negocio e nenhuma tela os gravava: ficavam no | `src/pages/TransportadorasForm.schema.ts` |
| prazo e no corte de SLA da mesma recomendacao (:201 e :211); `api_disponivel` | `src/pages/TransportadorasForm.schema.ts` |
| decide (score 0, prazo nulo). | `src/pages/TransportadorasForm.schema.ts` |
| `/admin/parametros-negocio` — os valores de `business_rules_config`. | `src/pages/admin/ParametrosDeNegocio.tsx` |
| Limite de idade do retrato. `public/quality-gate-report.json` e um arquivo estatico, regerado | `src/pages/admin/QualityGate.tsx` |
| hook React e nao pode usar `useFeatureFlags`. Le a flag direto: desligada, | `src/services/api/authService.ts` |
| Resume if suspended (required for user interaction policy) | `src/utils/celebrationSounds.ts` |
| sem PII, mesma regra do `_shared/logger.ts` das edges. | `src/utils/logSeguro.ts` |
| mais uma coleta. A capacidade vem de configuracao — sem numero de negocio | `supabase/functions/_shared/agendaDeColetas.ts` |
| ainda e `aal1`. Quem decide e o banco (`exigir_aal2`), a mesma regra das policies. | `supabase/functions/_shared/auth.ts` |
| Aceita apenas role 'authenticated' (com sub) ou 'service_role' — o anon key é | `supabase/functions/_shared/auth.ts` |
| cliente tem regra propria e ainda nao tem contrato (mural 2026-12-15, | `supabase/functions/_shared/avisoAoCliente.ts` |
| aviso de prazo ao cliente (`rodonaves-api`) e ao alerta de SLA do gestor | `supabase/functions/_shared/avisoAoCliente.ts` |
| recorrentes: com texto igual, o alerta de hoje nao pode ser suprimido pelo de | `supabase/functions/_shared/avisoAoCliente.ts` |
| repassado aqui) não pode virar falha na mão do adaptador. | `supabase/functions/_shared/braspressErros.ts` |
| Limite de peso por modal da Braspress — etapa 025 do | `supabase/functions/_shared/braspressLimites.ts` |
| * A doc oficial declara 500 kg para o aéreo e não declara limite para o | `supabase/functions/_shared/braspressLimites.ts` |
| UTC, ele caia no dia seguinte e a tela contava um dia a mais no prazo. | `supabase/functions/_shared/braspressTracking.ts` |
| regra monta o corpo a partir do cliente local e decide sem chamar a API: a | `supabase/functions/_shared/cadastroDestinatario.ts` |
| (modal e tipo de frete padrão, limite de peso por modal). `null`/ausente | `supabase/functions/_shared/carrierAdapter.ts` |
| responder sempre no mesmo formato — um `throw` de biblioteca não pode virar | `supabase/functions/_shared/carrierAdapter.ts` |
| `null`/vazio em vez de estourar: configuração errada no banco não pode | `supabase/functions/_shared/carrierConfigTransportadora.ts` |
| Banco fora ou funcao ausente nao pode derrubar o rastreio: cai na reserva. | `supabase/functions/_shared/carrierCredentialStore.ts` |
| dicionário mistura transportadoras e só deve ser usado em teste. | `supabase/functions/_shared/carrierDicionarioCodigos.ts` |
| * Regra de ouro: **flag ausente não bloqueia**. Assim ligar este módulo não | `supabase/functions/_shared/carrierFlags.ts` |
| etapa 025). Quem chama `Deno.serve`, valida o JWT e aplica rate limit é o | `supabase/functions/_shared/carrierGateway.ts` |
| chamador usa para decidir retentativa, e por isso não pode ser sempre 200. | `supabase/functions/_shared/carrierGateway.ts` |
| normalizado, porque um adaptador que explode não pode trocar o formato da | `supabase/functions/_shared/carrierGateway.ts` |
| chama registra o aviso — aqui nao ha log de proposito, para a regra continuar | `supabase/functions/_shared/carrierRastreioSync.ts` |
| Etapa 072: monta o lote a partir da fila, sem ultrapassar o limite. Quem nao | `supabase/functions/_shared/carrierRastreioSync.ts` |
| vezes nao pode virar duas linhas em `eventos_rastreio` — o indice unico do | `supabase/functions/_shared/carrierRastreioSync.ts` |
| Etapas 083, 084 e 085: compara a previsao com o prazo cotado, marca atraso e | `supabase/functions/_shared/carrierRastreioSync.ts` |
| … +421 linhas — lista completa em `context.json` | |
