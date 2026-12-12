# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `a70ae08cfc` · branch `main` · 2026-12-12 00:14 UTC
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
| `reward_purchases` | Usuários podem criar compras | INSERT | public | permissive |  | `auth.uid() = user_id` |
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
| `entregas` | Admins can delete entregas | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `clientes` | Admins can delete clientes | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `fornecedores` | Admins can delete fornecedores | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `transportadoras` | Admins can delete transportadoras | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `coletas` | Admins can delete coletas | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin')` |  |
| `permissions` | Authenticated users can view permissions | SELECT | authenticated | permissive | `true` |  |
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
| `logistica_reversa` | Logística Reversa visível para todos os usuários autenticados | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `logistica_reversa` | Usuários podem inserir solicitações de logística reversa | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `logistica_reversa` | Apenas admins podem atualizar solicitações | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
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
| `security_events` | Strict insert security events | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `telemetry_logs` | Strict insert telemetry logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `user_achievements` | Strict insert user achievements | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `user_levels` | Strict insert user levels | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `webhook_deliveries` | Strict insert webhook deliveries | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `ai_delay_predictions` | Users can view AI delay predictions | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `ai_delay_predictions` | Admins can manage AI delay predictions | ALL | public | permissive | `EXISTS ( SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin' )` |  |
| `reward_items` | Authenticated users can view reward items | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `feature_flags` | Authenticated users can view feature flags | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `freight_selection_rules` | Allow all for authenticated on rules | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `freight_integration_mappings` | Allow all for authenticated on mappings | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `freight_decisions` | Users can view their own freight decisions | SELECT | public | permissive | `auth.uid() = user_id OR auth.role() = 'service_role'` |  |
| `automation_audit_logs` | Enable all for authenticated users on audit logs | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `performance_metrics` | Full access to performance_metrics for authenticated | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
| `bitrix_sync_logs` | Full access to bitrix_sync_logs for authenticated | ALL | public | permissive | `auth.role() = 'authenticated'` |  |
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
| `freight_integration_mappings` | Admins manage integration mappings | ALL | authenticated | permissive | `public.has_role(auth.uid(),'admin')` | `public.has_role(auth.uid(),'admin')` |
| `freight_selection_rules` | Admins manage selection rules | ALL | authenticated | permissive | `public.has_role(auth.uid(),'admin')` | `public.has_role(auth.uid(),'admin')` |
| `bitrix_sync_config` | Admins manage bitrix_sync_config | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `freight_webhooks` | Admins manage freight_webhooks | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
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
| `fretes_internos` | Authenticated users can insert fretes_internos | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `fretes_internos` | Authenticated users can view fretes_internos | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `notifications` | Users can update their own notifications | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `notifications` | Users can view their own notifications | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `clientes` | Authenticated users can view clientes | SELECT | authenticated | permissive | `true` |  |
| `coletas` | Authenticated users can view coletas | SELECT | authenticated | permissive | `(auth.uid() IS NOT NULL)` |  |
| `entregas` | Authenticated users can view entregas | SELECT | authenticated | permissive | `(auth.uid() IS NOT NULL)` |  |
| `fornecedores` | Authenticated users can view fornecedores | SELECT | authenticated | permissive | `true` |  |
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
| `bio_sync_alert_rules` | Rules are viewable by everyone | SELECT | public | permissive | `true` |  |
| `system_heartbeat` | All users can view heartbeat | SELECT | public | permissive | `true` |  |
| `user_ranks` | Ranks são visíveis por todos | SELECT | public | permissive | `true` |  |
| `allowed_ips` | Admins can manage all allowed IPs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `driver_badges` | Admins can manage driver badges | ALL | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text))))` |  |
| `account_lockouts` | Admins can manage lockouts | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `email_verification_tokens` | Admins can manage verification tokens | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `account_lockouts` | Admins can view lockouts | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| … +18 linhas — lista completa em `context.json` | | | | | | |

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
| `permissions` | `created_at` | default now() |
| … +849 linhas — lista completa em `context.json` | | |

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
| on_critical_alert_bitrix_sync | AFTER INSERT | `nexus_tactical_logs` | `trigger_bitrix_alert_notification` |  |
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
| `add_user_xp` | XP and coins amounts must be non-negative | `supabase/rollbacks/20261209233000_rollback_add_user_xp_exige_dono.sql` |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `coletas` | `status` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada` | `aguardando_liberacao` |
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
| `freight_decisions` | `status` | **livre (sem enum/CHECK)** | `success` |
| `automation_audit_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `bitrix_sync_logs` | `status` | **livre (sem enum/CHECK)** |  |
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
| `codigos_rastreio` | `fase` | **livre (sem enum/CHECK)** |  |
| `coletas_eventos` | `status_anterior` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada` |  |
| `coletas_eventos` | `status_novo` | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada` |  |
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
| `itens_fatura` | `status` | **livre (sem enum/CHECK)** |  |
| `notificacoes_envio` | `status` | `pendente`, `enviado`, `entregue`, `lido`, `falhou`, `bloqueado` |  |

### E.2 Mapas de transição declarados no código

_nenhum mapa explícito encontrado — transições só existem implicitamente nos `if`s (veja E.3)_

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `Feature` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `FeatureCollection` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Inbound` | escreve | `src/pages/Coletas.tsx` |
| `type` | `LineString` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Point` | escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/map/MapboxMap.tsx` |
| `type` | `Polygon` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `Reversa` | escreve | `src/pages/Coletas.tsx` |
| `type` | `SKIP_WAITING` | escreve | `src/components/pwa/UpdatePrompt.tsx` |
| `type` | `Urgente` | escreve | `src/pages/Coletas.tsx` |
| `type` | `achievement` | compara | `src/components/notifications/UserNotificationCenter.tsx` |
| `type` | `active` | escreve | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| `type` | `all` | compara, escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx`<br>`src/pages/CalendarioLogistico.tsx` |
| `type` | `array` | escreve | `src/components/common/CSVImporter.tsx`<br>`src/hooks/common/useImportData.ts`<br>`src/lib/excelImporter.ts` |
| `type` | `authentication` | escreve | `src/hooks/auth/useWebAuthn.tsx` |
| `type` | `bar` | compara | `src/components/dashboard/PerformanceChart.tsx`<br>`src/components/ui/skeletons.tsx` |
| `type` | `basic` | compara, escreve | `supabase/functions/_shared/carrierRegistry.ts`<br>`supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `bearer` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `binary` | escreve | `src/lib/conciliacaoImport.ts` |
| `type` | `boolean` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
| `type` | `change_status` | compara | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `circle` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `cliente` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `coleta` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx` |
| `type` | `coleta_atrasada` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `coletas` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `collection` | compara | `src/components/analytics/OperationalPulse.tsx` |
| `type` | `cost` | escreve | `src/hooks/logistics/useLogisticsIntelligence.tsx` |
| `type` | `create` | escreve | `src/hooks/common/useOnlineStatus.tsx`<br>`src/lib/filaPendencias.ts` |
| `type` | `create_alert` | compara | `src/components/automation/RuleEditor.tsx`<br>`src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `type` | `crit` | compara | `src/hooks/logistics/useSmartAlerts.tsx`<br>`src/pages/MapaRotas.tsx` |
| `type` | `critical` | compara, escreve | `src/components/common/ConfirmProvider.tsx`<br>`src/hooks/logistics/useSLANotifications.tsx` |
| `type` | `custos` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `danger` | escreve | `src/components/common/ConfirmProvider.tsx`<br>`src/components/rodonaves/RTEPickupActions.tsx`<br>`src/pages/Ocorrencias.tsx` |
| `type` | `data_repair` | escreve | `supabase/functions/nexus-auto-healing/index.ts` |
| `type` | `delivery` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/pages/RastreamentoRealTime.tsx` |
| `type` | `device` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `divergencia` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| `type` | `entrega` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx`<br>`src/hooks/logistics/useLogisticsCalendar.tsx`<br>`src/pages/CalendarioLogistico.tsx` |
| `type` | `entrega_atrasada` | compara, escreve | `src/components/notifications/NotificationCenter.tsx`<br>`src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `entregas` | escreve | `supabase/functions/scheduled-reports/index.ts` |
| `type` | `error` | compara, escreve | `src/components/notifications/UserNotificationCenter.tsx`<br>`supabase/functions/db-regression-monitor/index.ts` |
| `type` | `fill` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `first-input` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `fornecedor` | compara, escreve | `src/components/search/GlobalSearch.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `geojson` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `header` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `ia_previsao` | compara, escreve | `src/components/dashboard/AlertsPanel.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx` |
| `type` | `info` | escreve | `src/components/common/ConfirmProvider.tsx`<br>`src/hooks/notifications/useNotifications.tsx`<br>`src/lib/freightForecast.ts`<br>`src/pages/MapaRotas.tsx`<br>`supabase/functions/accuracy-weekly-digest/index.ts` |
| `type` | `json_object` | escreve | `supabase/functions/normalize-freight-response/index.ts` |
| `type` | `largest-contentful-paint` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `layout-shift` | escreve | `src/hooks/analytics/usePerformanceMonitor.ts` |
| `type` | `line` | compara, escreve | `src/components/map/MapboxMap.tsx`<br>`src/components/ui/skeletons.tsx` |
| `type` | `login` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `mfa` | escreve | `src/components/security/SecurityOverviewPanel.tsx` |
| `type` | `mobile` | escreve | `src/components/melhorenvio/MELojasPanel.tsx` |
| `type` | `nexus_tactical` | escreve | `src/hooks/logistics/useSmartAlerts.tsx` |
| `type` | `none` | compara, escreve | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| `type` | `number` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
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
| `type` | `spring` | escreve | `src/components/achievements/AchievementNotification.tsx`<br>`src/components/common/ConfirmProvider.tsx`<br>`src/components/common/StepProgress.tsx`<br>`src/components/dashboard/AlertsPanel.tsx`<br>`src/components/dashboard/FavoriteMetricsBar.tsx`<br>… +11 |
| `type` | `success` | compara, escreve | `src/components/notifications/UserNotificationCenter.tsx`<br>`src/lib/freightForecast.ts` |
| `type` | `symbol` | escreve | `src/components/map/MapboxMap.tsx` |
| `type` | `system` | escreve | `src/components/analytics/OperationalPulse.tsx` |
| `type` | `text` | escreve | `src/hooks/logistics/useBusinessRules.tsx` |
| `type` | `transportadora` | compara, escreve | `src/components/melhorenvio/METransportadorasPanel.tsx`<br>`src/hooks/common/useGlobalSearch.tsx` |
| `type` | `truck` | compara, escreve | `src/components/map/mapboxMarkers.ts`<br>`src/pages/RastreamentoRealTime.tsx` |
| `type` | `warn` | compara | `src/pages/MapaRotas.tsx` |
| `type` | `warning` | compara, escreve | `src/components/notifications/UserNotificationCenter.tsx`<br>`src/hooks/common/useConfirmExit.ts`<br>`src/hooks/common/useDirtyDialogGuard.ts`<br>`src/hooks/logistics/useSLANotifications.tsx`<br>`src/lib/freightForecast.ts`<br>… +3 |
| `type` | `whatsapp` | compara, escreve | `src/pages/TransportadorasForm.schema.ts`<br>`src/pages/TransportadorasForm.tsx` |
| `type` | `window` | escreve | `public/push-sw.js` |
| `status` | `ALERT_ENVIADO` | escreve | `supabase/functions/bitrix24-integration/index.ts` |
| `status` | `Ativo` | escreve | `src/pages/IntegracaoBitrix.tsx` |
| `status` | `CHANNEL_ERROR` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `CLOSED` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `COMPLETED` | compara, escreve | `supabase/functions/lalamove-webhook/index.ts`<br>`supabase/functions/lalamove-webhook/index_test.ts` |
| `status` | `ERROR` | escreve | `src/utils/systemTester.ts` |
| `status` | `JOINING` | compara | `src/components/common/RealtimeBadge.tsx`<br>`src/components/common/RealtimeStatus.tsx` |
| `status` | `PASS` | compara | `src/utils/systemTester.ts` |
| `status` | `PENDING_ALERT` | filtra | `src/pages/IntegracaoBitrix.tsx`<br>`supabase/functions/bitrix24-integration/index.ts` |
| `status` | `SUBSCRIBED` | compara | `src/components/common/RealtimeBadge.tsx`<br>`src/components/common/RealtimeStatus.tsx`<br>`src/hooks/data/useRealtime.tsx`<br>`src/hooks/system/useNexusHealth.ts`<br>`src/utils/systemTester.ts` |
| `status` | `SUCCESS` | compara | `src/pages/IntegracaoBitrix.tsx` |
| `status` | `Status` | escreve | `src/hooks/common/useExport.tsx`<br>`src/hooks/security/useAuditLogs.tsx`<br>`src/hooks/security/useEntityHistory.tsx` |
| `status` | `TIMED_OUT` | compara | `src/hooks/data/useRealtime.tsx` |
| `status` | `above` | compara | `src/pages/Analytics.tsx` |
| `status` | `aguardando_liberacao` | compara, escreve, filtra | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/components/coletas/PickupDialog.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/PainelSLA.tsx`<br>`supabase/functions/bitrix24-integration/index.ts` |
| `status` | `aguardando_producao` | compara, escreve, filtra | `src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Envios.tsx`<br>`src/services/api/logisticsService.ts`<br>`supabase/functions/bitrix24-integration/index.ts` |
| `status` | `all` | compara, escreve | `src/hooks/common/useFilters.ts` |
| `status` | `applied` | compara | `src/features/db-observability/components/IndexProposalsCard.tsx` |
| `status` | `approved` | compara, escreve | `src/features/db-observability/components/IndexProposalsCard.tsx`<br>`src/pages/AprovacaoResetSenha.tsx`<br>`src/pages/aprovacao-reset/ResetRequestsTable.tsx`<br>`supabase/functions/send-password-reset/index.ts` |
| `status` | `aprovado` | escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `arquivada` | compara | `src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `atencao` | compara | `src/components/rodonaves/RTEGatewaySLOPanel.tsx`<br>`src/components/rodonaves/RTESLOHistoryPanel.tsx`<br>`src/lib/rodonaves/gatewaySLO.ts`<br>`src/lib/rodonaves/sloAlerts.ts` |
| `status` | `below` | compara | `src/pages/Analytics.tsx` |
| `status` | `bloqueado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `cancelada` | escreve | `tests/contracts/executive-metrics-fixtures.ts`<br>`tests/contracts/kpi-benchmark-fixtures.ts` |
| `status` | `cancelado` | escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `canceled` | compara | `src/components/melhorenvio/MEEtiquetasPanel.tsx` |
| `status` | `chegou_expedicao` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `coletada` | filtra | `supabase/functions/nexus-auto-healing/index.ts` |
| `status` | `completed` | compara, escreve | `src/components/common/Timeline.tsx`<br>`src/pages/RastreamentoPublico.tsx` |
| `status` | `conciliado` | compara, escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/ConciliacaoAutomatica.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoDialogs.tsx`<br>`src/pages/conciliacao/ConciliacaoItensTable.tsx` |
| `status` | `concluida` | compara, escreve | `src/components/predictions/MitigationHistoryPanel.tsx`<br>`src/hooks/logistics/useConciliacao.tsx`<br>`src/lib/predictions/mitigationROI.ts`<br>`src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `conferencia_ok` | compara | `src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/Coletas.tsx`<br>`tests/contracts/kpi-benchmark-fixtures.ts` |
| `status` | `configured` | compara | `src/hooks/security/useIntegrationValidation.tsx` |
| `status` | `connected` | compara, escreve | `src/hooks/security/useIntegrationValidation.tsx`<br>`src/pages/Configuracoes.tsx` |
| `status` | `cotacao_frete` | compara | `src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Despachos.tsx` |
| `status` | `critical` | compara | `src/hooks/logistics/useCostAlerts.tsx` |
| `status` | `critical_failure` | compara, escreve | `src/features/db-observability/services-health.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `current` | compara | `src/components/common/Timeline.tsx` |
| `status` | `degraded` | compara | `src/components/dashboard/LiveStatusBar.tsx`<br>`src/lib/systemHealth.ts` |
| `status` | `delivered` | compara | `src/components/melhorenvio/MEEtiquetasPanel.tsx`<br>`src/components/rewards/RewardPurchaseHistory.tsx` |
| `status` | `despachado` | compara, escreve, filtra | `src/hooks/logistics/deliveryStatus.ts`<br>`src/hooks/logistics/useSLAAlerts.tsx`<br>`src/pages/Despachos.tsx`<br>`src/pages/Envios.tsx`<br>`src/pages/KanbanEntregas.tsx`<br>… +3 |
| `status` | `divergencia` | compara | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/ConciliacaoAutomatica.tsx`<br>… +2 |
| `status` | `down` | compara, escreve | `src/lib/systemHealth.ts`<br>`supabase/functions/health-probe/probe_test.ts` |
| `status` | `elite` | escreve | `src/components/admin/DORAMetrics.tsx` |
| `status` | `em_andamento` | compara, escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `em_execucao` | escreve | `src/hooks/predictions/useMitigationActions.ts` |
| `status` | `em_transito` | compara, escreve | `src/components/coletas/PickupDetailsDialog.tsx`<br>`src/components/common/ActivityTimeline.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Coletas.tsx`<br>… +6 |
| `status` | `empty` | compara, escreve | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `status` | `entregue` | compara, escreve, filtra | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/common/ActivityTimeline.tsx`<br>`src/hooks/analytics/useExecutiveMetrics.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/CalendarioLogistico.tsx`<br>… +16 |
| `status` | `error` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/freight/FreightAudit.tsx`<br>`src/hooks/security/useIntegrationValidation.tsx`<br>`src/pages/Configuracoes.tsx`<br>`supabase/functions/accuracy-meta-monitor/channelHealth.ts`<br>… +2 |
| `status` | `exceeded` | compara | `src/hooks/logistics/useCostAlerts.tsx` |
| `status` | `expirado` | compara | `src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx` |
| `status` | `falhou` | compara | `src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/pages/DashboardCotacoes.tsx` |
| `status` | `finalizada` | compara, escreve | `src/components/common/ActivityTimeline.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/CalendarioLogistico.tsx`<br>`src/pages/Coletas.tsx`<br>`src/pages/Relatorios.tsx`<br>… +4 |
| `status` | `finalizado` | compara, escreve | `src/hooks/analytics/useExecutiveMetrics.tsx`<br>`src/hooks/analytics/useKPIBenchmark.tsx`<br>`src/pages/DashboardExecutivo.tsx`<br>`src/pages/Envios.tsx`<br>`src/pages/RelatorioPDF.tsx`<br>… +2 |
| `status` | `healthy` | compara, escreve | `src/components/dashboard/LiveStatusBar.tsx`<br>`src/hooks/system/useNexusHealth.ts`<br>`src/utils/systemTester.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `ignorado` | compara, escreve | `src/pages/ConciliacaoFinanceira.tsx`<br>`src/pages/conciliacao/ConciliacaoItensTable.tsx` |
| `status` | `ignored` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `importing` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `in_progress` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `indeterminado` | compara, escreve | `src/components/layout/SystemPulse.tsx` |
| `status` | `info` | escreve | `src/components/analytics/OperationalPulse.tsx` |
| `status` | `instavel` | escreve | `src/lib/rodonaves/capabilities.ts` |
| `status` | `investigating` | escreve | `src/features/incidents/types/index.ts` |
| `status` | `liberado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `measured` | compara | `src/features/db-observability/hooks/useIndexProposals.ts` |
| `status` | `nao_testado` | compara, escreve | `src/lib/rodonaves/actionScope.ts`<br>`src/lib/rodonaves/capabilities.ts` |
| `status` | `neutral` | compara | `src/components/dashboard/KPICard.tsx` |
| `status` | `nf_emitida` | compara | `src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/Despachos.tsx` |
| `status` | `no_options` | escreve | `supabase/functions/smart-carrier-selection/index.ts` |
| `status` | `none` | compara, escreve | `src/components/ui/avatar.tsx` |
| `status` | `not_configured` | compara, escreve | `src/hooks/security/useIntegrationValidation.tsx` |
| `status` | `ocorrencia` | compara, escreve, filtra | `src/components/common/ActivityTimeline.tsx`<br>`src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/hooks/analytics/useDashboardData.tsx`<br>`src/hooks/analytics/useDashboardMetrics.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>… +5 |
| `status` | `offline` | compara | `src/components/layout/SystemPulse.tsx` |
| `status` | `ok` | compara, escreve | `src/components/rodonaves/RTEGatewaySLOPanel.tsx`<br>`src/components/rodonaves/RTESLOHistoryPanel.tsx`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/hooks/rodonaves/useSLOSnapshots.ts`<br>`src/lib/rodonaves/gatewaySLO.ts`<br>… +3 |
| `status` | `online` | compara, escreve | `src/components/layout/SystemPulse.tsx`<br>`src/components/ui/badge.tsx` |
| `status` | `operational` | compara, escreve | `src/lib/systemHealth.ts`<br>`supabase/functions/health-probe/index.ts` |
| `status` | `parsing` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `pendente` | compara, escreve, filtra | `src/hooks/logistics/useConciliacao.tsx`<br>`src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/hooks/logistics/useLogisticaReversaReal.tsx`<br>`src/lib/conciliacaoImport.ts`<br>`src/pages/CalendarioLogistico.tsx`<br>… +10 |
| `status` | `pending` | compara, escreve | `src/components/common/Timeline.tsx`<br>`src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts`<br>`src/hooks/logistics/useAccuracyMetaCycle.ts`<br>`src/pages/AprovacaoResetSenha.tsx`<br>… +3 |
| `status` | `planejada` | escreve | `src/lib/predictions/mitigationROI.ts` |
| `status` | `posted` | compara | `src/components/melhorenvio/MEEtiquetasPanel.tsx` |
| `status` | `pronto_despacho` | compara, escreve, filtra | `src/components/box/BoxDetailModal.tsx`<br>`src/components/shipping/ExpeditionDetailsDialog.tsx`<br>`src/hooks/logistics/deliveryStatus.ts`<br>`src/hooks/logistics/useBoxManagement.tsx`<br>`src/pages/Despachos.tsx`<br>… +1 |
| `status` | `proposed` | compara, escreve | `src/features/db-observability/components/IndexProposalsCard.tsx`<br>`src/features/db-observability/hooks/useIndexProposals.ts`<br>`src/pages/AdminADR.tsx` |
| `status` | `purchased` | compara | `src/components/rewards/RewardPurchaseHistory.tsx` |
| `status` | `rascunho` | compara, escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/conciliacao/ConciliacaoList.tsx` |
| `status` | `read` | compara | `src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| `status` | `recebido` | compara, escreve | `src/pages/LogisticaReversa.tsx` |
| `status` | `rejected` | compara, escreve | `src/hooks/logistics/useSLAAlerts.tsx`<br>`src/pages/AprovacaoResetSenha.tsx`<br>`src/pages/aprovacao-reset/ResetRequestsTable.tsx`<br>`supabase/functions/log-security-event/index.ts` |
| `status` | `released` | compara | `src/components/melhorenvio/MEEtiquetasPanel.tsx` |
| `status` | `resolved` | compara, escreve | `src/features/db-observability/components/RemediationHistoryCard.tsx`<br>`src/features/db-observability/hooks/useRemediationActions.ts` |
| `status` | `respondido` | compara, escreve | `src/components/freight/ResponseConsole.tsx`<br>`src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/CotacaoMultiCanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx`<br>… +1 |
| `status` | `saiu_entrega` | compara | `src/hooks/logistics/deliveryStatus.ts`<br>`src/pages/RastreamentoRealTime.tsx` |
| `status` | `selecionado` | compara, escreve | `src/hooks/logistics/useCotacoesMulticanal.tsx`<br>`src/pages/CotacaoMultiCanal.tsx`<br>`src/pages/DashboardCotacoes.tsx`<br>`src/pages/cotacao-multicanal/CotacaoResultsTable.tsx`<br>`src/pages/dashboard-cotacoes/TrechoComparativo.tsx` |
| `status` | `sem_match` | compara, escreve | `src/pages/ConciliacaoAutomatica.tsx` |
| `status` | `sent` | compara, escreve | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `status` | `slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `solicitada` | compara, filtra | `src/components/coletas/PickupDetailsDialog.tsx`<br>`supabase/functions/predict-delays/index.ts` |
| `status` | `success` | compara, escreve | `src/components/analytics/OperationalPulse.tsx`<br>`src/components/dashboard/LiveStatusBar.tsx`<br>`src/components/freight/DecisionAudit.tsx`<br>`src/components/freight/FreightAudit.tsx`<br>`supabase/functions/bitrix24-integration/index.ts`<br>… +4 |
| `status` | `throw` | compara, escreve | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| `status` | `undefined` | compara | `src/components/dashboard/LiveStatusBar.tsx` |
| `status` | `unhealthy` | escreve | `supabase/functions/health-check/index.ts`<br>`supabase/functions/health/index.ts` |
| `status` | `unknown` | escreve | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| `status` | `unread` | compara | `src/components/predictions/AccuracyMetaAuditPanel.tsx` |
| `status` | `validating` | compara | `src/hooks/common/useImportData.ts` |
| `status` | `verified` | compara | `src/components/security/SecurityOverviewPanel.tsx`<br>`src/components/security/TwoFactorSetup.tsx`<br>`src/hooks/auth/useMFA.ts`<br>`src/hooks/auth/useMfaGate.tsx` |
| `status` | `very_slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `violado` | compara | `src/hooks/rodonaves/useSLOSnapshots.ts`<br>`src/lib/rodonaves/gatewaySLO.ts`<br>`src/lib/rodonaves/sloAlerts.ts`<br>`src/lib/rodonaves/sloReport.ts` |
| `status` | `warning` | compara, escreve | `src/components/analytics/OperationalPulse.tsx` |
| `role` | `admin` | compara, escreve, filtra | `src/hooks/auth/useAuth.tsx`<br>`src/pages/GerenciamentoUsuarios.tsx`<br>`supabase/functions/db-health-weekly-report/index.ts`<br>`supabase/functions/db-regression-monitor/index.ts`<br>`supabase/functions/lgpd-erase-user/index.ts`<br>… +2 |
| `role` | `assistant` | compara, escreve | `src/components/ai/AIAssistant.tsx`<br>`src/hooks/ai/useHistoricoChat.ts` |
| `role` | `authenticated` | compara | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/log-security-event/index.ts` |
| `role` | `service_role` | compara, escreve | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/accuracy-weekly-digest/index.ts`<br>`supabase/functions/db-health-snapshot/index.ts`<br>`supabase/functions/db-health-weekly-report/index.ts`<br>`supabase/functions/db-regression-monitor/index.ts`<br>… +5 |
| `role` | `system` | escreve | `supabase/functions/ai-logistics-assistant/index.ts`<br>`supabase/functions/normalize-freight-response/index.ts`<br>`supabase/functions/predict-delays/index.ts` |
| `role` | `user` | compara, escreve | `src/components/ai/AIAssistant.tsx`<br>`src/hooks/ai/useHistoricoChat.ts`<br>`src/pages/GerenciamentoUsuarios.tsx`<br>`supabase/functions/ai-logistics-assistant/index.ts`<br>`supabase/functions/ai-logistics-assistant/parse.ts`<br>… +2 |
| `tipo` | `acao` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `all` | compara | `src/hooks/data/useNotificacoesPage.ts` |
| `tipo` | `busca` | escreve | `src/components/search/GlobalSearch.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `celular` | compara | `src/features/telemetria/NavegacaoIndicadores.tsx`<br>`src/features/telemetria/useEventosNavegacao.ts` |
| `tipo` | `coleta` | compara, escreve | `src/hooks/logistics/useUnifiedTracking.tsx`<br>`src/lib/statusTransitions.ts`<br>`src/pages/PainelSLA.tsx`<br>`supabase/functions/predict-delays/index.ts` |
| `tipo` | `computador` | compara | `src/features/telemetria/useEventosNavegacao.ts` |
| `tipo` | `entrega` | compara, escreve | `src/components/dashboard/LogisticsMapWidget.tsx`<br>`src/components/dashboard/MissionDetail.tsx`<br>`src/components/predictions/DelayPredictionPanel.tsx`<br>`src/hooks/logistics/useDelayPrediction.tsx`<br>`src/hooks/logistics/useUnifiedTracking.tsx`<br>… +5 |
| `tipo` | `faturas_entregas` | escreve | `src/hooks/logistics/useConciliacao.tsx`<br>`src/pages/ConciliacaoFinanceira.tsx` |
| `tipo` | `formulario` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `global` | compara | `src/hooks/logistics/useCostAlerts.tsx` |
| `tipo` | `menu` | escreve | `src/components/layout/AppSidebar.tsx`<br>`src/components/layout/MobileBottomNav.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `rota` | compara | `src/components/alertas/EditarAlertaCustoDialog.tsx`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/lib/alertaCustoValidacao.ts` |
| `tipo` | `tela` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/hooks/common/useNavigationHistory.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `tipo` | `transportadora` | compara, escreve | `src/components/alertas/EditarAlertaCustoDialog.tsx`<br>`src/hooks/logistics/useCostAlerts.tsx`<br>`src/lib/alertaCustoValidacao.ts` |
| `tipo` | `valor_maximo` | escreve | `src/pages/AlertasCusto.tsx` |
| `tipo` | `voltar` | compara, escreve | `src/features/telemetria/calcularIndicadores.ts`<br>`src/hooks/common/useNavigationHistory.tsx`<br>`src/lib/telemetriaNavegacao.ts` |
| `step` | `despachar` | compara | `src/pages/CotacaoFrete.tsx` |
| `step` | `scan` | compara | `src/components/coletas/PickupConference.tsx` |
| `step` | `start` | compara, escreve | `src/components/security/MFAEnroll.tsx` |
| `step` | `verify` | compara | `src/components/security/MFAEnroll.tsx` |
| `state` | `OPEN` | compara | `src/services/resilience/CircuitBreaker.ts` |
| `state` | `collapsed` | compara | `src/components/ui/sidebar.tsx` |
| `state` | `degraded` | compara | `src/components/dashboard/SystemHealthWidget.tsx` |
| `state` | `down` | compara | `src/components/dashboard/SystemHealthWidget.tsx` |
| `state` | `expanded` | escreve | `src/components/ui/sidebar.tsx` |
| `state` | `granted` | compara | `src/hooks/ui/useQRScanner.tsx` |
| `state` | `installed` | compara | `src/components/pwa/UpdatePrompt.tsx` |
| `state` | `operational` | compara | `src/components/dashboard/SystemHealthWidget.tsx`<br>`src/lib/systemHealth.ts` |
| `state` | `stale` | compara | `src/components/dashboard/SystemHealthWidget.tsx`<br>`src/lib/systemHealth.ts` |
| `state` | `suspended` | compara | `src/utils/celebrationSounds.ts` |
| `situacao` | `alerta` | compara | `src/components/integrations/ContractHealthPanel.tsx` |
| `situacao` | `falha` | compara, escreve | `src/features/db-observability/components/CronJobsCard.tsx`<br>`src/features/db-observability/cron-status.ts` |
| `situacao` | `integrada` | compara | `src/lib/saudeTransportadoras.ts`<br>`src/pages/IntegracoesTransportadoras.tsx` |
| `situacao` | `ok` | escreve | `src/features/db-observability/cron-status.ts`<br>`src/hooks/integrations/useContractHealth.ts` |
| `situacao` | `parado` | escreve | `src/features/db-observability/cron-status.ts` |
| `situacao` | `sem_historico` | escreve | `src/features/db-observability/cron-status.ts` |
| `situacao` | `sem_integracao` | escreve | `src/lib/saudeTransportadoras.ts` |
| `phase` | `coletado` | compara | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `desconhecido` | compara | `src/components/rodonaves/RTEFreightAnomalies.tsx`<br>`supabase/functions/_shared/carrierDicionarioCodigos.ts`<br>`supabase/functions/_shared/rodonaves-webhook-status.ts` |
| `phase` | `distribuicao` | compara | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `em_rota` | compara | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `entregue` | compara | `supabase/functions/_shared/carrierDicionarioCodigos.ts`<br>`supabase/functions/_shared/rodonaves-events.ts`<br>`supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `no_destino` | compara | `src/lib/rodonaves/freightHealth.ts`<br>`supabase/functions/_shared/rodonaves-tracking.ts` |
| `phase` | `transferencia` | compara | `supabase/functions/_shared/rodonaves-tracking.ts` |
| `upload_status` | `failed` | compara, escreve, filtra | `src/components/shipping/DeliveryReceiptUpload.tsx`<br>`src/hooks/security/useReceiptAudit.ts` |
| `upload_status` | `success` | escreve | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| `ocr_status` | `failed` | compara | `src/hooks/security/useReceiptAudit.ts` |
| `ocr_status` | `not_implemented` | escreve | `supabase/functions/ocr-receipt-processor/index.ts` |
| `ocr_status` | `pending` | escreve | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| `last_status` | `failed` | compara | `src/features/db-observability/components/CronJobsCard.tsx`<br>`src/features/db-observability/cron-status.ts` |
| `last_status` | `succeeded` | compara | `src/features/db-observability/components/CronJobsCard.tsx` |
| `estado` | `TOTAL` | escreve | `src/pages/InteligenciaFrete.tsx` |
| `estado` | `UF` | escreve | `src/hooks/common/useExport.tsx` |
| `estado` | `conectado` | escreve | `src/lib/saudeTransportadoras.ts` |
| `estado` | `credencial_recusada` | escreve | `src/lib/saudeTransportadoras.ts` |
| `estado` | `desativado` | compara | `src/lib/ocrComprovante.ts` |
| `estado` | `healthy` | compara | `src/features/db-observability/components/ServicesHealthCard.tsx` |
| `estado` | `indisponivel` | escreve | `src/hooks/logistics/useSaudeTransportadoras.ts`<br>`src/lib/saudeTransportadoras.ts` |
| `estado` | `instavel` | escreve | `src/lib/saudeTransportadoras.ts` |
| `estado` | `respondeu_com_erro` | escreve | `src/lib/saudeTransportadoras.ts` |
| `estado` | `tempo_esgotado` | escreve | `src/lib/saudeTransportadoras.ts` |
| `to_status` | `despachado` | escreve | `src/pages/Despachos.tsx` |
| `fase` | `coletado` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `fase` | `distribuicao` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `fase` | `em_rota` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `fase` | `entregue` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `fase` | `no_destino` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `fase` | `transferencia` | compara | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| `order_status` | `motorista_alocado` | escreve | `supabase/functions/lalamove-webhook/index.ts` |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| coleta_tipo | `lalamove`, `transportadora` | banco |
| coleta_status | `aguardando_liberacao`, `solicitada`, `em_transito`, `chegou_expedicao`, `conferencia_ok`, `divergencia`, `finalizada` | banco |
| entrega_status | `aguardando_producao`, `pronto_despacho`, `cotacao_frete`, `nf_emitida`, `despachado`, `em_transito`, `saiu_entrega`, `entregue`, `ocorrencia`, `finalizado` | banco |
| frete_tipo | `cif`, `fob`, `cortesia` | banco |
| app_role | `admin`, `user` | banco |
| frete_interno_status | `pendente`, `em_transito`, `entregue`, `atrasado`, `cancelado` | banco |
| notification_type | `info`, `success`, `warning`, `error`, `achievement` | banco |
| cotacao_status | `simulada`, `gerada`, `convertida_coleta`, `expirada`, `cancelada` | banco |
| cotacao_origem | `manual`, `automatica`, `multicanal`, `cron` | banco |
| fatura_status | `recebida`, `em_conferencia`, `conciliada`, `contestada`, `paga`, `cancelada` | banco |
| notificacao_canal | `whatsapp`, `email`, `sms`, `push`, `interna` | banco |
| notificacao_status | `pendente`, `enviado`, `entregue`, `lido`, `falhou`, `bloqueado` | banco |
| ColetaStatus | aguardando_liberacao \| solicitada \| em_transito \| chegou_expedicao \| conferencia_ok \| divergencia \| finalizada | `src/components/coletas/types.ts` |
| ColetaTipo | lalamove \| transportadora | `src/components/coletas/types.ts` |
| ConfirmType | danger \| warning \| info \| success \| critical | `src/components/common/ConfirmDialog.tsx` |
| EmptyStateVariant | search \| data \| delivery \| notifications \| users \| error \| inbox \| calendar \| default \| location | `src/components/common/EmptyState.tsx` |
| TipoFalha | rede \| timeout \| servidor \| desconhecido | `src/components/common/ErrorState.tsx` |
| StatusType | pending \| in_progress \| completed \| cancelled \| error \| warning \| aguardando_producao \| pronto_despacho \| despachado \| em_transito \| saiu_entrega \| entregue \| finalizado \| finalizada \| ocorrencia \| divergencia \| atrasado \| solicitada \| agendada \| coletada \| cancelada \| pendente \| ativo \| inativo | `src/components/common/statusHelpers.ts` |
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
| BITRIX_CONFIG_KEY | "bitrix-config" | `src/hooks/integrations/useBitrixConfig.ts` |
| PrioridadeReversa | alta \| media \| baixa | `src/hooks/logistics/logisticaReversaForm.ts` |
| EntityType | coleta \| entrega \| ocorrencia \| frete | `src/hooks/logistics/useBusinessRules.tsx` |
| TriggerEvent | on_create \| on_update \| on_status_change \| low_performance \| high_cost | `src/hooks/logistics/useBusinessRules.tsx` |
| ConditionOperator | equals \| not_equals \| contains \| greater_than \| less_than \| is_empty \| is_not_empty \| below_threshold | `src/hooks/logistics/useBusinessRules.tsx` |
| ActionType | send_notification \| change_status \| send_email \| add_tag \| assign_user \| create_alert \| block_carrier | `src/hooks/logistics/useBusinessRules.tsx` |
| RankTier | bronze \| silver \| gold \| platinum \| diamond | `src/hooks/logistics/useCarrierRankings.ts` |
| FlowStep | dados \| resultados \| comparar \| despachar | `src/hooks/logistics/useQuotationFlow.tsx` |
| ResultadoExecucao | sucesso \| parcial \| falha | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| FiltroResultado | todos \| falhas | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| NotificationPermissionState | default \| granted \| denied | `src/hooks/logistics/useSLANotifications.tsx` |
| FiltroAlerta | abertos \| todos | `src/hooks/logistics/useTrackingAlerts.ts` |
| TrackingFilter | all \| atrasados \| em_transito \| entregue \| pendentes | `src/hooks/logistics/useUnifiedTracking.tsx` |
| MitigationStatus | planejada \| em_execucao \| concluida \| cancelada | `src/hooks/predictions/useMitigationActions.ts` |
| GeoRuleType | allow \| block | `src/hooks/security/useGeoBlockingRules.ts` |
| GEO_BLOCKING_RULES_KEY | "geo-blocking-rules" | `src/hooks/security/useGeoBlockingRules.ts` |
| FiltroComprovante | todos \| falhas | `src/hooks/security/useReceiptAudit.ts` |
| OnboardingView | welcome \| steps \| complete | `src/hooks/ui/useOnboarding.tsx` |
| ESTADOS_ALERTA_CUSTO | "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO", | `src/lib/alertaCustoValidacao.ts` |
| TIPOS_FRETE | { value: "cif", label: "CIF - Frete por conta do remetente" }, { value: "fob", label: "FOB - Frete por conta do destinatário" }, { value: "cortesia", label: "Cortesia - Sem cobrança" }, | `src/lib/constants.ts` |
| TIPOS_OCORRENCIA | { value: "atraso", label: "Atraso na Entrega" }, { value: "avaria", label: "Avaria/Dano" }, { value: "extravio", label: "Extravio" }, { value: "endereco_incorreto", label: "Endereço Incorreto" }, { value: "ausente", label: "Destinatário Ausente" }, { value: "recusa", label: "Recusa de Recebimento" } … | `src/lib/constants.ts` |
| EstadoDeTela | carregando \| erro \| vazio \| cheio | `src/lib/estadosDeTela.ts` |
| NivelAal | aal1 \| aal2 | `src/lib/gateMfa.ts` |
| AcaoFalha | conectar \| repetir \| aguardar \| suporte | `src/lib/mensagensErro.ts` |
| StatusOcr | pending \| processed \| failed \| not_implemented | `src/lib/ocrComprovante.ts` |
| SituacaoIntegracao | integrada \| nao_homologada \| api_indisponivel \| cadastro_ausente \| sem_integracao | `src/lib/saudeTransportadoras.ts` |
| EstadoDoTeste | conectado \| credencial_recusada \| respondeu_com_erro \| tempo_esgotado \| instavel \| indisponivel | `src/lib/saudeTransportadoras.ts` |
| OPERACOES_TRANSPORTADORA | "quote", "book", "pickup", "track", "proof", "cancel", "coverage", "invoices", | `src/lib/saudeTransportadoras.ts` |
| TipoTransicao | entrega \| coleta | `src/lib/statusTransitions.ts` |
| ServiceState | operational \| degraded \| down \| stale \| unknown | `src/lib/systemHealth.ts` |
| TAGS_ENTREGA | "frágil", "urgente", "agendado", "refrigerado", "volume grande", "reentrega", | `src/lib/tagsEntrega.ts` |
| TelemetrySeverity | info \| warning \| error \| critical | `src/lib/telemetria.ts` |
| OrigemVoltar | cabecalho \| pagina \| barra \| gesto \| atalho | `src/lib/telemetriaNavegacao.ts` |
| MitigationPriority | alta \| media \| baixa | `src/lib/predictions/mitigationPriority.ts` |
| RootCauseCategory | clima \| transportadora \| distancia \| feriado \| demanda \| endereco \| documentacao \| outros | `src/lib/predictions/rootCauseAnalyzer.ts` |
| RTEGateway | quotation \| tracking \| pickup \| customer \| selfattendance \| dne \| payments \| unittocity | `src/lib/rodonaves/capabilities.ts` |
| RTECapabilityStatus | liberado \| bloqueado \| offline \| instavel \| nao_testado | `src/lib/rodonaves/capabilities.ts` |
| RTEEscopoTipo | leitura \| escrita | `src/lib/rodonaves/capabilities.ts` |
| FreightAnomaly | atrasado \| parado \| excecao | `src/lib/rodonaves/freightHealth.ts` |
| SLOStatus | ok \| atencao \| violado | `src/lib/rodonaves/gatewaySLO.ts` |
| AlertSeverity | info \| warning \| critical | `src/lib/rodonaves/sloAlerts.ts` |
| NonApiChannel | whatsapp \| email \| portal | `src/pages/TransportadorasForm.schema.ts` |
| CarrierSlug | rodonaves \| lalamove \| melhor-envio \| braspress \| total-express \| frota | `supabase/functions/_shared/carrierAdapter.ts` |
| CARRIER_OPERATIONS | "quote", "book", "pickup", "track", "proof", "cancel", "coverage", "invoices", | `supabase/functions/_shared/carrierAdapter.ts` |
| SistemaCodigo | event \| step \| proceda \| proprio | `supabase/functions/_shared/carrierDicionarioCodigos.ts` |
| MotivoBloqueio | operacao_desligada \| somente_admin | `supabase/functions/_shared/carrierFlags.ts` |
| EntregaStatusGravavel | aguardando_producao \| pronto_despacho \| cotacao_frete \| nf_emitida \| despachado \| em_transito \| saiu_entrega \| entregue \| ocorrencia \| finalizado | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| FASES_CANONICAS | "cotado", "coleta_agendada", "coletado", "transferencia", "distribuicao", "no_destino", "em_rota", "entregue", "ocorrencia", "devolvido", "extraviado", "cancelado", | `supabase/functions/_shared/carrierStatusCanonico.ts` |
| CircuitState | CLOSED = "CLOSED", // Normal operation OPEN = "OPEN", // Service is failing, stop requests HALF_OPEN = "HALF_OPEN" // Service might be back, try one request | `supabase/functions/_shared/circuitBreaker.ts` |
| InvokeFunctionFailureReason | config \| timeout \| network \| http | `supabase/functions/_shared/invokeFunction.ts` |
| LalamoveAmbiente | producao \| sandbox | `supabase/functions/_shared/lalamoveAmbiente.ts` |
| LogLevel | INFO = "INFO", WARN = "WARN", ERROR = "ERROR", DEBUG = "DEBUG", | `supabase/functions/_shared/logger.ts` |
| RiskSeverity | low \| medium \| high \| critical | `supabase/functions/_shared/riskZoneFromWeather.ts` |
| FonteEndereco | rte_selfattendance \| viacep \| brasilapi | `supabase/functions/_shared/rodonaves-address.ts` |
| CodigoErroTraduzido | RTE_BAD_REQUEST \| RTE_UPSTREAM_ERROR | `supabase/functions/_shared/rodonaves-errors.ts` |
| RTEPhase | coletado \| transferencia \| distribuicao \| no_destino \| em_rota \| entregue \| desconhecido | `supabase/functions/_shared/rodonaves-events.ts` |
| RTEExceptionCategory | tentativa \| recusa \| estabelecimento_fechado \| endereco_nao_localizado \| pessoa_nao_localizada \| aguardando_retirada \| avaria \| extravio \| reagendado \| devolucao \| parcial | `supabase/functions/_shared/rodonaves-events.ts` |
| RTESeverity | info \| atencao \| critico | `supabase/functions/_shared/rodonaves-events.ts` |
| RTECodeSystem | event \| step | `supabase/functions/_shared/rodonaves-events.ts` |
| CAMPOS_OBRIGATORIOS | "OriginZipCode", "OriginCityId", "DestinationZipCode", "DestinationCityId", "TotalWeight", "EletronicInvoiceValue", "CustomerTaxIdRegistration", | `supabase/functions/_shared/rodonaves-quotation.ts` |
| StatusSincronizado | em_transito \| saiu_entrega \| entregue \| ocorrencia | `supabase/functions/_shared/rodonaves-tracking.ts` |
| StatusDoWebhook | entregue \| saiu_entrega \| em_transito \| ocorrencia | `supabase/functions/_shared/rodonaves-webhook-status.ts` |
| TipoOcorrencia | atraso \| avaria \| extravio \| endereco_incorreto \| ausente \| recusa \| documentacao \| outros | `supabase/functions/_shared/rodonaves-webhook-status.ts` |
| ENTREGA_STATUS | "aguardando_producao", "pronto_despacho", "cotacao_frete", "nf_emitida", "despachado", "em_transito", "saiu_entrega", "entregue", "ocorrencia", "finalizado", | `supabase/functions/_shared/schemas/common.ts` |
| COLETA_STATUS | "aguardando_liberacao", "solicitada", "em_transito", "chegou_expedicao", "conferencia_ok", "divergencia", "finalizada", | `supabase/functions/_shared/schemas/common.ts` |
| ChannelName | email \| whatsapp | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| ChannelStatus | ok \| error \| throw \| unknown | `supabase/functions/accuracy-meta-monitor/channelHealth.ts` |
| ActionKind | skip_group \| skip_below_threshold \| skip_signature \| update \| insert | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| HISTORY_ROLES | "user", "assistant", "system" | `supabase/functions/ai-logistics-assistant/parse.ts` |
| ProbeStatus | operational \| degraded \| down | `supabase/functions/health-probe/probe.ts` |
| LalamoveRoute | quotation \| create_order \| get_order \| cancel_order | `supabase/functions/lalamove-api/parse.ts` |
| ALLOWED_METHODS | "GET", "POST", "PUT" | `supabase/functions/lalamove-api/parse.ts` |
| ALLOWED_PATHS | "/quotations", "/orders", "/orders/{id}", "/orders/{id}/cancel", | `supabase/functions/lalamove-api/parse.ts` |
| MelhorEnvioAmbiente | producao \| sandbox | `supabase/functions/melhor-envio-api/ambiente.ts` |
| Frequencia | daily \| weekly \| monthly | `supabase/functions/scheduled-reports/agenda.ts` |
| ALLOWED_ACTIONS | "create", "update", "delete", "list", "generate", // Ficha 06-03: acao do agendador (so com x-internal-secret), nao da tela. "run_due", | `supabase/functions/scheduled-reports/fields.ts` |
| REPORT_TYPES | "entregas", "coletas", "custos", "sla" | `supabase/functions/scheduled-reports/fields.ts` |
| ALLOWED_ACTIONS | "notify_status_change", "list_webhooks", | `supabase/functions/webhook-status/parse.ts` |
| ALLOWED_ENTITIES | "entrega", "coleta" | `supabase/functions/webhook-status/parse.ts` |

## F. Validações de entrada

### F.1 Schemas Zod

- **ipSchema** (`src/components/security/IPAccessControl.tsx`, z.object):
  ```ts
  { ip_pattern: z.string().min(1, "IP é obrigatório").regex(/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$|^\*$/, "IP inválido (ex: 192.168.1.1 ou 192.168.1.0/24)"), description: z.string().max(200, "Descrição muito longa").optional(), rule_type: z.enum(["whitelist", "blacklist"]), }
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
- **coletaSchema** (`src/lib/validations.ts`, z.object):
  ```ts
  { fornecedor_id: z.string().uuid("Selecione um fornecedor"), endereco_coleta: z .string() .min(10, "Endereço deve ter no mínimo 10 caracteres"), observacoes: z.string().optional(), tipo_coleta: z.enum(["lalamove", "transportadora"]), transportadora_id: z.string().uuid().optional(), }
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
  { id: z.string().uuid().optional(), status: z.enum(['pendente', 'coletado', 'despachado', 'em_transito', 'saiu_entrega', 'entregue', 'atrasado', 'cancelado']), valor_frete: z.number().nonnegative(), previsao_entrega: z.string().datetime().optional(), }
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
  { razao_social: z.string().min(1, "Razão social obrigatória"), endereco_completo: z.string().min(1, "Endereço obrigatório"), cnpj: z.string().optional(), nome_fantasia: z.string().optional(), contato_nome: z.string().optional(), contato_email: z.string().email().optional().or(z.literal("")), contato_telefone: z.string().optional(), cidade: z.string().optional(), estado: z.string().optional(), cep: z.string().optional(), }
  ```
- **clienteSchema** (`src/pages/ImportacaoMassa.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(1, "Razão social obrigatória"), endereco_completo: z.string().min(1, "Endereço obrigatório"), cnpj: z.string().optional(), nome_fantasia: z.string().optional(), contato_nome: z.string().optional(), contato_email: z.string().email().optional().or(z.literal("")), contato_telefone: z.string().optional(), cidade: z.string().optional(), estado: z.string().optional(), cep: z.string().optional(), }
  ```
- **resetSchema** (`src/pages/ResetPassword.tsx`, z.object, encadeia refine):
  ```ts
  { password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"), confirmPassword: z.string().min(6, "Confirme sua senha"), }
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

### F.2 react-hook-form (register/rules)

| Campo | Regras | Arquivo |
|---|---|---|
| `endereco_coleta` | `required: true` | `src/components/coletas/PickupDialog.tsx` |

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `alerta-limite-mensal` | type=number, step=0.01, min=0 | `src/components/alertas/EditarAlertaCustoDialog.tsx` |
| `alerta-limite-entrega` | type=number, step=0.01, min=0 | `src/components/alertas/EditarAlertaCustoDialog.tsx` |
| `alerta-percentual` | type=number, step=1, min=1, max=100 | `src/components/alertas/EditarAlertaCustoDialog.tsx` |
| `nf-anexo-input` | accept=image/*,application/pdf, disabled=enviando | `src/components/coletas/NfAnexoUpload.tsx` |
| `numero_coleta` | readOnly=!pickup?.id | `src/components/coletas/PickupDialog.tsx` |
| `endereco_coleta` | required | `src/components/coletas/PickupDialog.tsx` |
| `data_prevista_coleta` | type=date | `src/components/coletas/PickupDialog.tsx` |
| `qtd_volumes` | type=number | `src/components/coletas/PickupDialog.tsx` |
| `peso_estimado_kg` | type=number, step=0.01 | `src/components/coletas/PickupDialog.tsx` |
| `observacoes` | min | `src/components/coletas/PickupDialog.tsx` |
| `csv-upload` | accept=.csv,.xlsx,.xls, disabled=isImporting | `src/components/common/CSVImporter.tsx` |
| `volumes` | type=number | `src/components/freight/ScenarioSimulator.tsx` |
| `bitrix-map-chave` | disabled=editando | `src/components/integrations/BitrixFieldMapping.tsx` |
| `target-input` | type=number, min=0, max=100 | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `days-input` | type=number, min=1, max=30 | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `anomaly-start` | type=date | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-end` | type=date | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-days` | type=number, min=1 | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `anomaly-stalled` | type=number, min=1 | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
| `slo-uptime` | type=number, min=50, max=100, step=0.1, disabled=!canEdit \|\| saveTarget.isPending | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| `slo-latency` | type=number, min=50, max=120000, step=50, disabled=!canEdit \|\| saveTarget.isPending | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| `geo-rule-code` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `geo-rule-name` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `geo-rule-desc` | max | `src/components/security/GeoBlockingRuleDialog.tsx` |
| `code` | pattern=[0-9]*, max | `src/components/security/MFAEnroll.tsx` |
| `mfa-code` | pattern=[0-9]*, max | `src/components/security/MFAVerify.tsx` |
| `recebedor-baixa` | max, disabled=isLoading | `src/components/shipping/RecebedorBaixaDialog.tsx` |
| `csv-upload` | accept=.csv | `src/components/transportadoras/BulkRouteImport.tsx` |
| `spa.key` | type=number, min=1 | `src/pages/IntegracaoBitrix.tsx` |
| `password` | type=password | `src/pages/ResetPassword.tsx` |
| `confirmPassword` | type=password | `src/pages/ResetPassword.tsx` |
| `forgot-email` | type=email | `src/pages/auth/AuthForgotPassword.tsx` |
| `login-email` | type=email | `src/pages/auth/AuthFormPanel.tsx` |
| `signup-email` | type=email | `src/pages/auth/AuthFormPanel.tsx` |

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

### G.3 Funções de cálculo/decisão no código

- **generateManifestoPDF()** — `src/components/coletas/PickupDetailsDialog.tsx`
  ```
  playSuccess(); const doc = new jsPDF(); // Header doc.setFillColor(31, 41, 55); doc.rect(0, 0, 210, 40, "F"); doc.setTextColor(255, 255, 255); doc.setFontSize(22); doc.text("MANIFESTO DE COLETA NEXUS", 20, 25); doc.setFontSize(10); doc.text(`ID DO PROTOCOLO: ${pickup.numero_coleta}`, 20, 33); // Body doc.setTextColor(0, 0, 0); doc.setFontSize(14); doc.text("DADOS DA OPERAÇÃO", 20, 55); autoTable(doc, { startY: 60, head: [["Campo", "Informação"]], body: [ [ "Fornecedor", pickup.fornecedores?.nome …
  ```
- **gerarCodigoErro()** — `src/components/common/ErrorBoundary.tsx`
  ```
  return crypto.randomUUID().split("-")[0].toUpperCase();
  ```
- **formatCurrency(value: number)** — `src/components/freight/SmartCarrierSelector.tsx`
  ```
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", }).format(value);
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
- **scoreColor(score: number)** — `src/features/db-observability/components/GlobalHealthScoreCard.tsx`
  ```
  if (score >= 90) return "text-emerald-600"; if (score >= 75) return "text-sky-600"; if (score >= 60) return "text-amber-600"; return "text-destructive";
  ```
- **ScoreMetric({ icon, label, value, weight, detail, }: { icon: React.ReactNode; label: string; value: number; weight: number; detail?:)** — `src/features/db-observability/components/GlobalHealthScoreCard.tsx`
  ```
  return ( <div className="rounded-lg border bg-card p-3 space-y-1"> <div className="flex items-center justify-between text-xs text-muted-foreground"> <span className="flex items-center gap-1">{icon} {label}</span> <span className="text-[10px]">peso {weight}%</span> </div> <div className={`text-2xl font-semibold ${scoreColor(value)}`}> {Number(value).toFixed(1)} </div> {detail && <p className="text-xs text-muted-foreground">{detail}</p>} </div> );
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
- **parseValorEstorno(texto: string)** — `src/hooks/logistics/logisticaReversaForm.ts`
  ```
  const bruto = texto.trim(); if (bruto === "") return { ok: true, valor: null }; const normalizado = bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto; if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) { return { ok: false, erro: "Valor de estorno inválido. Use um número positivo com até 2 casas decimais.", }; } const valor = Number(normalizado); if (valor > VALOR_ESTORNO_MAXIMO) { return { ok: false, erro: "Valor de estorno acima do limite permitido." }; } return { ok: true, val …
  ```
- **coordenadaValida(lat: number | null | undefined, lon: number | null | undefined,)** — `src/hooks/logistics/useClimaAtual.ts`
  ```
  return ( typeof lat === "number" && typeof lon === "number" && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 );
  ```
- **calculateQuotations(request: QuotationRequest & { event_type?: string },)** — `src/hooks/logistics/useFreightQuotation.tsx`
  ```
  if (!tabelasFrete || tabelasFrete.length === 0) return []; // Fetch selection rules for specific event type if provided const { data: selectionRules } = await ( supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: ( k: string, v: string, ) => { eq: ( k: string, v: boolean, ) => { maybeSingle: () => Promise<{ data: { price_weight?: string; time_weight?: string; max_sla_days?: number; } | null; }>; }; }; }; }; } ) .from("freight_selection_rules") .select("*") .eq("event_typ …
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
  if (!previsao || ["entregue", "finalizado", "cancelado"].includes(status)) return 0; const diff = Math.ceil( (Date.now() - new Date(previsao).getTime()) / (1000 * 60 * 60 * 24), ); return Math.max(0, diff);
  ```
- **invalidate()** — `src/hooks/security/useFeatureFlags.tsx`
  ```
  void queryClient.invalidateQueries({ queryKey: FEATURE_FLAGS_QUERY_KEY });
  ```
- **validarRegraGeo(input: GeoBlockingRuleInput)** — `src/hooks/security/useGeoBlockingRules.ts`
  ```
  if (!/^[A-Za-z]{2}$/.test(input.country_code.trim())) { return "O código do país deve ter 2 letras (ISO), ex.: BR"; } if (input.country_name.trim().length < 2) return "Informe o nome do país"; if (input.country_name.trim().length > 80) return "O nome do país deve ter até 80 caracteres"; if (input.rule_type !== "allow" && input.rule_type !== "block") return "Escolha o tipo da regra"; if (input.description.trim().length > 300) return "A descrição deve ter até 300 caracteres"; return null;
  ```
- **validarAlertaCusto(form: AlertaCustoFormValues,)** — `src/lib/alertaCustoValidacao.ts`
  ```
  ok: true; payload: AlertaCustoEdicao
  ```
- **validarEntrada(chave: string, texto: string,)** — `src/lib/bitrixFieldMapping.ts`
  ```
  erro: string
  ```
- **exibirValor(chave: string, valor: unknown)** — `src/lib/bitrixFieldMapping.ts`
  ```
  const texto = typeof valor === "string" ? valor : JSON.stringify(valor); if (campoConhecido(chave)?.sigiloso) { return texto.length <= 4 ? "••••" : `••••${texto.slice(-4)}`; } return texto;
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
- **gerarInsightsFrete(fonte: FonteInsights)** — `src/lib/freightForecast.ts`
  ```
  return [ insightTendencia(fonte.variacaoProjetada), insightAbusivos(fonte.abusivos), insightConsolidacao(fonte.consolidacao), insightTransportadora(fonte.melhorTransportadora), ].filter((i): i is InsightFrete => i !== null);
  ```
- **gerarRequestId()** — `src/lib/requestId.ts`
  ```
  const api = globalThis.crypto; if (typeof api?.randomUUID === "function") return api.randomUUID(); if (typeof api?.getRandomValues === "function") { const bytes = api.getRandomValues(new Uint8Array(16)); return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""); } return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 12)}`;
  ```
- **podeTransicionarEntrega(de: EntregaStatus, para: EntregaStatus,)** — `src/lib/statusTransitions.ts`
  ```
  return TRANSICOES_ENTREGA[de].includes(para);
  ```
- **podeTransicionarColeta(de: ColetaStatus, para: ColetaStatus,)** — `src/lib/statusTransitions.ts`
  ```
  return TRANSICOES_COLETA[de].includes(para);
  ```
- **limparValorEnv(bruto: string | undefined | null)** — `src/lib/supabaseEnv.ts`
  ```
  if (bruto === undefined || bruto === null) return ""; let texto = String(bruto).trim(); // remove aspas simples ou duplas que envolvem o valor inteiro while ( texto.length >= 2 && ((texto.startsWith('"') && texto.endsWith('"')) || (texto.startsWith("'") && texto.endsWith("'"))) ) { texto = texto.slice(1, -1).trim(); } // barra final quebra a montagem de `${URL}/functions/v1/...` while (texto.endsWith("/")) { texto = texto.slice(0, -1); } return texto;
  ```
- **validateCNPJDigits(cnpj: string)** — `src/lib/validations.ts`
  ```
  const numbers = cnpj.replace(/\D/g, ""); if (numbers.length !== 14) return false; // Check for known invalid patterns if (/^(\d)\1+$/.test(numbers)) return false; // Calculate first check digit let sum = 0; let weight = 5; for (let i = 0; i < 12; i++) { sum += parseInt(numbers[i]) * weight; weight = weight === 2 ? 9 : weight - 1; } let remainder = sum % 11; const digit1 = remainder < 2 ? 0 : 11 - remainder; if (parseInt(numbers[12]) !== digit1) return false; // Calculate second check digit sum = …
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
- **computeDrift(points: LatencyTrendPoint[])** — `src/lib/rodonaves/latencyTrend.ts`
  ```
  if (points.length < 2) return 0; const half = Math.floor(points.length / 2); const first = points.slice(0, half); const second = points.slice(half); const mean = (list: LatencyTrendPoint[]) => list.reduce((sum, p) => sum + p.avgLatencyMs, 0) / list.length; const before = mean(first); const after = mean(second); if (before <= 0) return after > 0 ? 100 : 0; return ((after - before) / before) * 100;
  ```
- **applyAlerts(previous: AlertState[], alerts: SLOAlert[],)** — `src/lib/rodonaves/sloAlerts.ts`
  ```
  const map = new Map<string, AlertState>(); for (const state of previous) { if (state?.gateway) map.set(state.gateway, state); } for (const alert of alerts) { map.set(alert.gateway, { gateway: alert.gateway, severity: alert.severity, firedAt: alert.firedAt, }); } return Array.from(map.values()).sort((a, b) => a.gateway.localeCompare(b.gateway), );
  ```
- **resolveTaxableWeight(declaredKg: number, dimensions: Dimensions, factor: number,)** — `src/lib/rodonaves/taxableWeight.ts`
  ```
  const declared = positive(declaredKg); const cubic = cubicWeightKg(dimensions, factor); const volumeM3 = (positive(dimensions.lengthCm) * positive(dimensions.widthCm) * positive(dimensions.heightCm) * positive(dimensions.quantity)) / 1_000_000; const taxableKg = Math.max(declared, cubic); const billedByCubage = cubic > declared; const surchargePercent = billedByCubage && declared > 0 ? Math.round(((cubic - declared) / declared) * 1000) / 10 : 0; return { declaredKg: declared, cubicKg: cubic, tax …
  ```
- **taxaNoPeriodo(lista: Coleta[], pred: (c: Coleta)** — `src/pages/Coletas.tsx`
  ```
  boolean,
  ```
- **calcularVariacaoSemanal(coletas: Coleta[])** — `src/pages/Coletas.tsx`
  ```
  variacaoOtif: number | null; variacaoDivergencia: number | null;
  ```
- **emailValido(email: string)** — `src/pages/CotacaoMultiCanal.tsx`
  ```
  if (!email || /[\s<>]/.test(email)) return false; const arroba = email.indexOf("@"); if (arroba <= 0 || arroba !== email.lastIndexOf("@")) return false; const dominio = email.slice(arroba + 1); return dominio.includes(".") && dominio.length > 2;
  ```
- **FretesInternos()** — `src/pages/FretesInternos.tsx`
  ```
  const qc = useQueryClient(); // Etapa 067: criar e editar moram na URL (?novo-frete / ?frete), entao o // Voltar fecha o modal e o link do formulário pode ser colado. const { isOpen: isCreateOpen, open: setIsCreateOpen, close: setIsCreateOpenFalse, } = useDialogQueryParam("novo-frete"); const { isOpen: isEditOpen, open: setIsEditOpen, close: setIsEditOpenFalse, } = useDialogQueryParam("frete"); const [isViewOpen, setIsViewOpen] = useState(false); const [isDeleteOpen, setIsDeleteOpen] = useState( …
  ```
- **Ranking()** — `src/pages/Ranking.tsx`
  ```
  const { user } = useAuth(); useGamification(); const [period, setPeriod] = useState<"weekly" | "monthly" | "all">("all"); const [levelFilter, setLevelFilter] = useState(""); const { data: leaderboard = [], isLoading, isError, error, refetch, } = useQuery({ queryKey: ["leaderboard", period], queryFn: async () => { const { data, error } = await supabase.rpc("get_leaderboard", { limit_count: 100, period_filter: period, }); if (error) throw error; return (data ?? []) as LeaderboardEntry[]; }, }); // …
  ```
- **generatePDF()** — `src/pages/RelatorioPDF.tsx`
  ```
  setGenerating(true); try { const { jsPDF: JsPDF, autoTable: autoTableFn } = await loadPdfLibs(); const doc = new JsPDF(); const { start, end } = getDateRange(); const periodoLabel = `${format(start, "dd/MM/yyyy")} a ${format(end, "dd/MM/yyyy")}`; // Header doc.setFontSize(20); doc.setTextColor(33, 33, 33); doc.text("LogiFlow — Relatório", 14, 22); doc.setFontSize(10); doc.setTextColor(100, 100, 100); doc.text( `Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}`, 14, 30, ); d …
  ```
- **generateEntregasReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório de Entregas", 14, 50); const total = data.length; const entregues = data.filter( (e) => e.status === "entregue" || e.status === "finalizado", ).length; const emTransito = data.filter((e) => ["despachado", "em_transito", "saiu_entrega"].includes(e.status), ).length; const custoTotal = data.reduce((s, e) => s + (e.valor_frete || 0), 0); doc.setFontSize(10); doc.text( `Total: ${total} | Entregues: ${entregues} | Em Trânsito: ${emTransito} | Custo Total: R$ $ …
  ```
- **generateTransportadorasReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Performance de Transportadoras", 14, 50); const byTransp: Record< string, { name: string; total: number; entregues: number; custo: number } > = {}; data.forEach((e) => { const name = e.transportadora?.nome_fantasia || "Sem Transportadora"; if (!byTransp[name]) byTransp[name] = { name, total: 0, entregues: 0, custo: 0 }; byTransp[name].total++; if (e.status === "entregue" || e.status === "finalizado") byTransp[name].entregues++; byTransp[name].custo += e.valor_frete …
  ```
- **generateCustosReport(doc: PdfDoc, data: EntregaRow[], autoTableFn: AutoTableFn,)** — `src/pages/RelatorioPDF.tsx`
  ```
  doc.setFontSize(14); doc.text("Relatório de Custos Logísticos", 14, 50); const custoTotal = data.reduce((s, e) => s + (e.valor_frete || 0), 0); const comFrete = data.filter((e) => e.valor_frete && e.valor_frete > 0); const custoMedio = comFrete.length > 0 ? custoTotal / comFrete.length : 0; const maiorFrete = Math.max(...comFrete.map((e) => e.valor_frete || 0), 0); doc.setFontSize(10); doc.text( `Custo Total: R$ ${custoTotal.toFixed(2)} | Médio: R$ ${custoMedio.toFixed(2)} | Maior: R$ ${maiorFre …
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
- **validateLoginIP(email: string, ipAddress: string | null)** — `src/pages/auth/authUtils.ts`
  ```
  try { const { data, error } = await supabase.functions.invoke("validate-login", { body: { email, ip_address: ipAddress, user_agent: navigator.userAgent }, }); if (error) return { allowed: true }; return data as ValidateLoginResult; } catch { return { allowed: true }; }
  ```
- **RankingPodium({ top3 }: RankingPodiumProps)** — `src/pages/ranking/RankingPodium.tsx`
  ```
  if (top3.length === 0) return null; return ( <motion.div className="relative overflow-hidden rounded-2xl border bg-gradient-to-b from-background to-muted/20 p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} > <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-warning/10 blur-3xl rounded-full" /> <div className="relative flex items-end justify-center gap-4 pt-4 pb-2"> {[1, 0, 2].map((pos) => { const user = top3[pos]; if (!user) return null; const Icon = podiumIcons[pos]; r …
  ```
- **hapticFeedback(intensity: 'light' | 'medium' | 'heavy' = 'light')** — `src/utils/haptics.ts`
  ```
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) { const patterns = { light: 10, medium: 20, heavy: 40 }; navigator.vibrate(patterns[intensity]); }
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
- **validateContract(supabaseClient: any, entityName: string, payload: any, validator: (payload: any)** — `supabase/functions/_shared/contract-validator.ts`
  ```
  void
  ```
- **gerarRequestId()** — `supabase/functions/_shared/requestId.ts`
  ```
  return crypto.randomUUID();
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
  return new Response( JSON.stringify({ error: "Validation error", field: err.field, message: err.message, }), { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" }, }, );
  ```
- **primeiroValor(campo: unknown)** — `supabase/functions/bitrix24-integration/index.ts`
  ```
  const lista = Array.isArray(campo) ? campo : []; const valor = (lista[0] as { VALUE?: unknown } | undefined)?.VALUE; return typeof valor === "string" && valor.trim() ? valor.trim() : undefined;
  ```
- **generateSignature(method: string, path: string, timestamp: string, body: string = "",)** — `supabase/functions/lalamove-api/index.ts`
  ```
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`; const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(LALAMOVE_API_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const signature = await crypto.subtle.sign( "HMAC", key, encoder.encode(rawSignature), ); return btoa(String.fromCharCode(...new Uint8Array(signature)));
  ```
- **generateSignature(secret: string, timestamp: string, method: string, path: string, body: string = "",)** — `supabase/functions/lalamove-tracking/index.ts`
  ```
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`; const encoder = new TextEncoder(); const keyData = encoder.encode(secret); const messageData = encoder.encode(rawSignature); const key = await crypto.subtle.importKey( "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const signature = await crypto.subtle.sign("HMAC", key, messageData); // Convert to hex string return Array.from(new Uint8Array(signature)) .map((b) => b.toString(16).padStart(2, "0")) …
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
- **generateReportData(supabase: any, reportType: string, filters: any,)** — `supabase/functions/scheduled-reports/index.ts`
  ```
  const now = new Date(); const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1); switch (reportType) { case "entregas": { const { data } = await supabase .from("entregas") .select( "*, transportadora:transportadoras(nome_fantasia), cliente:clientes(nome_fantasia)", ) .gte("created_at", startOfMonth.toISOString()) .order("created_at", { ascending: false }); const deliveries = data || []; const total = deliveries.length; const entregues = deliveries.filter( (e: any) => e.status === "en …
  ```
- **destinatariosValidos(valor: unknown)** — `supabase/functions/scheduled-reports/index.ts`
  ```
  return Array.isArray(valor) ? valor.filter( (r: unknown): r is string => typeof r === "string" && r.trim().length > 0, ) : [];
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `delay: i * 0.3,` | `src/components/achievements/AchievementNotification.tsx` |
| `transition={{ delay: index * 0.02 }}` | `src/components/box/BoxGrid.tsx` |
| `// Variação de peso superior a 5% ou absoluta > 2kg` | `src/components/coletas/PickupConference.tsx` |
| `pesoVariacao > pesoEsperado * 0.05 \|\|` | `src/components/coletas/PickupConference.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/coletas/PickupDetailsDialog.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/common/ActivityTimeline.tsx` |
| `delay: index * 0.1,` | `src/components/dashboard/AlertsPanel.tsx` |
| `delay: idx * 0.05,` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `transition={{ duration: 1.5, delay: idx * 0.1 }}` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
| `value: `R$ ${(costSummary?.total_spent ? costSummary.total_spent * 0.05 : 0).toLocaleString("pt-BR")}`,` | `src/components/dashboard/FavoriteMetricsBar.tsx` |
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
| `transition={{ delay: index * 0.05 }}` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `Todas as tabelas monitoradas estão com cache-hit ≥ 99%.` | `src/features/db-observability/components/CacheHitRatioCard.tsx` |
| `Queries com tempo médio {'>'} 50% acima do baseline diário.` | `src/features/db-observability/components/RegressionsCard.tsx` |
| `? Math.floor(data.coletasPendentes * 0.1)` | `src/hooks/analytics/useDashboardMetrics.tsx` |
| `// Abusive freight detection (>20% above state average)` | `src/hooks/logistics/useFreightIntelligence.tsx` |
| `// Estimate 30% savings from consolidation` | `src/hooks/logistics/useFreightIntelligence.tsx` |
| `const potentialSavings = totalCost * 0.3;` | `src/hooks/logistics/useFreightIntelligence.tsx` |
| `// Logic: (Price * Wp) + (Time * Wt) + (Performance * 0.1)` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `normalizedScore * 0.1;` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `const puxado = distanciaRef.current >= DISPARO * 0.6;` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `const valor = Math.max(0, Math.min(LIMITE, dy * 0.6));` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `const roiScore = Math.round(normalized * 0.6 + successRate * 0.4);` | `src/lib/predictions/mitigationROI.ts` |
| `const score = freq * 0.7 + sev * 0.3;` | `src/lib/predictions/mitigationRecommender.ts` |
| `* Com meta 100% (budget zero), qualquer downtime consome 100% do orçamento.` | `src/lib/rodonaves/gatewaySLO.ts` |
| `/** Percentual de piora que caracteriza degradação. Padrão: 25%. */` | `src/lib/rodonaves/latencyTrend.ts` |
| `const tolerancia = item.valor * 0.02; // 2% tolerance` | `src/pages/ConciliacaoAutomatica.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/pages/Conquistas.tsx` |
| `Custo superior a 20% da média histórica` | `src/pages/InteligenciaFrete.tsx` |
| `Nenhum frete acima de 20% da média regional no mês.` | `src/pages/InteligenciaFrete.tsx` |
| `~30% com consolidação` | `src/pages/InteligenciaFrete.tsx` |
| `transition={{ delay: colIdx * 0.1 }}` | `src/pages/KanbanEntregas.tsx` |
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

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `UM_ANO_EM_SEGUNDOS` | `60 * 60 * 24 * 365` | `src/components/coletas/NfAnexoUpload.tsx` |
| `MAX_CARACTERES` | `500` | `src/components/layout/CanalConfuso.tsx` |
| `MS_PARA_KMH` | `3.6` | `src/components/logistics/ClimaAtualCard.tsx` |
| `ALL` | `"__all__"` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `USOS_MINIMOS_INSTALAR` | `3` | `src/components/pwa/InstallPrompt.tsx` |
| `ESPERA_CONVITE_MS` | `5000` | `src/components/pwa/InstallPrompt.tsx` |
| `BULK_BATCH_SIZE` | `200` | `src/components/transportadoras/BulkRouteImport.tsx` |
| `SIDEBAR_COOKIE_MAX_AGE` | `60 * 60 * 24 * 7` | `src/components/ui/sidebar.tsx` |
| `SIDEBAR_WIDTH` | `"16rem"` | `src/components/ui/sidebar.tsx` |
| `SIDEBAR_WIDTH_MOBILE` | `"18rem"` | `src/components/ui/sidebar.tsx` |
| `MINUTO` | `60_000` | `src/features/db-observability/cron-status.ts` |
| `JANELA_DIAS` | `370` | `src/features/db-observability/cron-status.ts` |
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
| `JANELA_REPETICAO_MS` | `2000` | `src/hooks/analytics/useTelemetriaAcoes.ts` |
| `CHAVE_SESSAO_LOCAL` | `"loggi-flow.session-row-id"` | `src/hooks/auth/useDeviceSessions.ts` |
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
| `LIMITE_POR_TABELA` | `100` | `src/hooks/data/useDeletedRecords.ts` |
| `JANELA_RECARGA_MS` | `400` | `src/hooks/data/useNotificacoesRealtime.ts` |
| `MAX_CACHE_SIZE` | `50` | `src/hooks/data/useRealtime.tsx` |
| `REALTIME_FALLBACK_POLL_MS` | `60_000` | `src/hooks/data/useRealtime.tsx` |
| `UM_ANO_EM_SEGUNDOS` | `60 * 60 * 24 * 365` | `src/hooks/data/useRenovarLinkDocumento.ts` |
| `BUCKET_DOCUMENTOS` | `"documents"` | `src/hooks/data/useRenovarLinkDocumento.ts` |
| `MINIMO_OCULTO_MS` | `30_000` | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| `DESFAZER_MS` | `10_000` | `src/hooks/data/useSoftDelete.ts` |
| `STATUS_ENTREGUE` | `"delivered"` | `src/hooks/gamification/useRewardDeliveries.ts` |
| `STATUS_SUCESSO` | `"success"` | `src/hooks/integrations/useAutomationAuditLogs.ts` |
| `LIMITE` | `50` | `src/hooks/integrations/useWebhookEventsProcessed.ts` |
| `VALOR_ESTORNO_MAXIMO` | `99999999.99` | `src/hooks/logistics/logisticaReversaForm.ts` |
| `SEM_VINCULO` | `"__sem_vinculo__"` | `src/hooks/logistics/logisticaReversaForm.ts` |
| `CHAVE_SESSAO` | `"me-available"` | `src/hooks/logistics/melhorEnvioStore.ts` |
| `TOTAL_BOXES` | `16` | `src/hooks/logistics/useBoxManagement.tsx` |
| `CACHE_TTL` | `1000 * 60 * 5` | `src/hooks/logistics/useDelayPrediction.tsx` |
| `JANELA_DIAS` | `30` | `src/hooks/logistics/useMapIntelligence.ts` |
| `PONTOS_TENDENCIA` | `10` | `src/hooks/logistics/useMapIntelligence.ts` |
| `DIA_MS` | `86_400_000` | `src/hooks/logistics/useMapIntelligence.ts` |
| `CAMINHO_FALHAS` | `"actions_executed->>falhas"` | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| `CACHE_TTL` | `1000 * 60 * 10` | `src/hooks/logistics/useSmartCarrierSelection.tsx` |
| `SEVERIDADE_ALTA` | `"high"` | `src/hooks/logistics/useTrackingAlerts.ts` |
| `STOP_THRESHOLD_METERS` | `50` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `STOP_TIME_THRESHOLD_SECONDS` | `120` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `TRACKING_POINTS_LIMIT` | `5000` | `src/hooks/logistics/useTrackingAnalytics.tsx` |
| `GLOBAL_SLO_GATEWAY` | `"*"` | `src/hooks/rodonaves/useSLOTargets.ts` |
| `LIMITE` | `200` | `src/hooks/security/useReceiptAudit.ts` |
| `ATRIBUTO_FILTRO` | `"data-filtro-busca"` | `src/hooks/ui/useAcoesDeListagem.ts` |
| `ATRIBUTO_LINHA` | `"data-linha-navegavel"` | `src/hooks/ui/useLinhasNavegaveis.ts` |
| `LIMITE` | `72` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `DISPARO` | `64` | `src/hooks/ui/usePuxarParaAtualizar.ts` |
| `EVENTO_ABRIR_ATALHOS` | `"logiflow:abrir-atalhos"` | `src/lib/atalhosTeclado.ts` |
| `EVENTO_ABRIR_BUSCA` | `"logiflow:abrir-busca"` | `src/lib/buscaGlobal.ts` |
| `LAT_MIN` | `-90` | `src/lib/centroDistribuicao.ts` |
| `LAT_MAX` | `90` | `src/lib/centroDistribuicao.ts` |
| `LNG_MIN` | `-180` | `src/lib/centroDistribuicao.ts` |
| `LNG_MAX` | `180` | `src/lib/centroDistribuicao.ts` |
| `MAXIMO_SEM_BUSCA` | `6` | `src/lib/destinos404.ts` |
| `RECEBEDOR_MAX` | `120` | `src/lib/entregaRecebedor.ts` |
| `TOLERANCIA_ATRASO_MS` | `30 * 60 * 1000` | `src/lib/execucaoRelatorioAgendado.ts` |
| `TEXTO_NUNCA_ENVIADO` | `"Nunca enviado"` | `src/lib/execucaoRelatorioAgendado.ts` |
| `TEXTO_AGUARDANDO_CICLO` | `"Aguardando próximo ciclo"` | `src/lib/execucaoRelatorioAgendado.ts` |
| `CHAVE_FILA` | `"pendingOperations"` | `src/lib/filaPendencias.ts` |
| `MUDOU` | `"loggi:fila-pendencias:atualizada"` | `src/lib/filaPendencias.ts` |
| `ID_CONTEUDO_PRINCIPAL` | `"main-content"` | `src/lib/focoConteudo.ts` |
| `MESES_HISTORICO` | `6` | `src/lib/freightForecast.ts` |
| `MESES_PROJECAO` | `3` | `src/lib/freightForecast.ts` |
| `MINIMO_MESES_REAIS` | `3` | `src/lib/freightForecast.ts` |
| `RAIO_DISPERSAO_GRAUS` | `0.3` | `src/lib/mapFallback.ts` |
| `SELETOR_ITEM` | `"a[href], button:not([disabled])"` | `src/lib/menuTeclado.ts` |
| `MARCA_EDICAO` | `"data-em-edicao"` | `src/lib/momentoSeguro.ts` |
| `CHAVE_USOS` | `"loggi:usos"` | `src/lib/momentoSeguro.ts` |
| `CHAVE_CONVITE_ESPECIAL` | `"loggi:convite-instalar-dispensado"` | `src/lib/momentoSeguro.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `src/lib/requestId.ts` |
| `CAMINHO_EDGE_FUNCTION` | `"/functions/v1/"` | `src/lib/requestId.ts` |
| `ERRCODE_TRANSICAO_INVALIDA` | `"23514"` | `src/lib/statusTransitions.ts` |
| `PROBE_INTERVAL_MS` | `5 * 60 * 1000` | `src/lib/systemHealth.ts` |
| `MAX_TEXTO` | `60` | `src/lib/telemetriaNavegacao.ts` |
| `CATEGORIA_NAVEGACAO` | `"navegacao"` | `src/lib/telemetriaNavegacao.ts` |
| `MAX_SCENARIOS` | `20` | `src/lib/predictions/whatIfScenarios.ts` |
| `WHATIF_MAX_CAP` | `25` | `src/lib/predictions/whatIfSimulator.ts` |
| `DEFAULT_STALLED_HOURS` | `48` | `src/lib/rodonaves/freightHealth.ts` |
| `DEFAULT_COOLDOWN_MS` | `60 * 60 * 1000` | `src/lib/rodonaves/sloAlerts.ts` |
| `DEFAULT_CUBAGE_FACTOR` | `300` | `src/lib/rodonaves/taxableWeight.ts` |
| `SEMANA_MS` | `7 * 24 * 60 * 60 * 1000` | `src/pages/Coletas.tsx` |
| `DIAS_RETRATO_VELHO` | `7` | `src/pages/admin/QualityGate.tsx` |
| `MS_POR_DIA` | `24 * 60 * 60 * 1000` | `src/pages/admin/QualityGate.tsx` |
| `ERRO_NAO_SUPORTADA` | `"operacao_nao_suportada"` | `supabase/functions/_shared/carrierAdapter.ts` |
| `TEXTO_NAO_CONFIGURADO` | `"não configurado"` | `supabase/functions/_shared/carrierCredentials.ts` |
| `MOTIVO_OPERACAO_DESLIGADA` | `"operacao_desligada"` | `supabase/functions/_shared/carrierFlags.ts` |
| `MOTIVO_SOMENTE_ADMIN` | `"somente_admin"` | `supabase/functions/_shared/carrierFlags.ts` |
| `DEFAULT_INVOKE_TIMEOUT_MS` | `10_000` | `supabase/functions/_shared/invokeFunction.ts` |
| `PRODUCTION_PROJECT_REF` | `"jvfhclubfpxrtrrazrgr"` | `supabase/functions/_shared/lalamoveAmbiente.ts` |
| `MASK` | `"***"` | `supabase/functions/_shared/logger.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `supabase/functions/_shared/requestId.ts` |
| `CEP_CACHE_TTL_SECONDS` | `2_592_000` | `supabase/functions/_shared/rodonaves-address.ts` |
| `CITY_ID_GENERICO` | `99999` | `supabase/functions/_shared/rodonaves-quotation.ts` |
| `PLACEHOLDER_NEEDS_SETUP` | `"PLACEHOLDER_NEEDS_SETUP"` | `supabase/functions/_shared/secretConfig.ts` |
| `PRODUCTION_PROJECT_REF` | `"jvfhclubfpxrtrrazrgr"` | `supabase/functions/_shared/testMode.ts` |
| `OPENWEATHER_HOST` | `"api.openweathermap.org"` | `supabase/functions/_shared/weather.ts` |
| `DISPATCH_TIMEOUT_MS` | `10_000` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `WINDOW_MS` | `24 * 60 * 60 * 1000` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `WINDOW_MS` | `24 * 60 * 60 * 1000` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `CRON_HOUR_UTC` | `8` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `CRON_MINUTE_UTC` | `15` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `WEEK_MS` | `7 * 24 * 60 * 60 * 1000` | `supabase/functions/accuracy-weekly-digest/digest.ts` |
| `CARRIER_ALL_LABEL` | `"Todas as transportadoras"` | `supabase/functions/accuracy-weekly-digest/digest.ts` |
| `DIGEST_EMAIL_TIMEOUT_MS` | `10_000` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `MAX_MESSAGE_LENGTH` | `4000` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `MAX_HISTORY_ITEMS` | `10` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `MAX_HISTORY_ITEM_LENGTH` | `8000` | `supabase/functions/ai-logistics-assistant/parse.ts` |
| `IDEMPOTENCY_HEADER` | `"Idempotency-Key"` | `supabase/functions/carrier-gateway/index.ts` |
| `UUID_RODONAVES` | `"0ef05671-8f81-4987-8a02-dac84e36077e"` | `supabase/functions/carrier-webhook-receiver/gateway_test.ts` |
| `MAPEAMENTOS` | `"freight_integration_mappings"` | `supabase/functions/carrier-webhook-receiver/gateway_test.ts` |
| `CHAVE` | `"chave-de-servico-sem-valor"` | `supabase/functions/check-rate-limit/handler_test.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60 * 1000` | `supabase/functions/check-rate-limit/index.ts` |
| `MAX_REQUESTS_PER_WINDOW` | `100` | `supabase/functions/check-rate-limit/index.ts` |
| `BLOCK_DURATION_MS` | `15 * 60 * 1000` | `supabase/functions/check-rate-limit/index.ts` |
| `FLAG_ENABLED` | `"db_regression_alerts_enabled"` | `supabase/functions/db-regression-monitor/index.ts` |
| `FLAG_THRESHOLD` | `"db_regression_threshold_pct"` | `supabase/functions/db-regression-monitor/index.ts` |
| `DEFAULT_THRESHOLD_PCT` | `100` | `supabase/functions/db-regression-monitor/index.ts` |
| `MAX_MESSAGE_LENGTH` | `4096` | `supabase/functions/evolution-whatsapp/parse.ts` |
| `MAX_FIELD_LENGTH` | `200` | `supabase/functions/evolution-whatsapp/parse.ts` |
| `DEGRADED_ABOVE_MS` | `1_500` | `supabase/functions/health-probe/probe.ts` |
| `CHECK_TIMEOUT_MS` | `5_000` | `supabase/functions/health-probe/probe.ts` |
| `PROBE_VERSION` | `"health-probe-1.0.0"` | `supabase/functions/health-probe/probe.ts` |
| `MAX_ID_LENGTH` | `64` | `supabase/functions/lalamove-tracking/parse.ts` |
| `PRODUCTION_PROJECT_REF` | `"jvfhclubfpxrtrrazrgr"` | `supabase/functions/melhor-envio-api/ambiente.ts` |
| `CONTATO_PADRAO` | `"adm04@promobrindes.com.br"` | `supabase/functions/melhor-envio-api/contato.ts` |
| `MAX_VOLUMES` | `50` | `supabase/functions/melhor-envio-api/parse.ts` |
| `MAX_QUANTITY` | `999` | `supabase/functions/melhor-envio-api/parse.ts` |
| `NORMALIZE_TIMEOUT_MS` | `5_000` | `supabase/functions/nexus-webhook-receiver/index.ts` |
| `FLAG` | `"whatsapp_notifications_enabled"` | `supabase/functions/notify-client-status/index.ts` |
| `FLAG_FORCE_REFRESH` | `"predict_delays_force_refresh"` | `supabase/functions/predict-delays-scheduled/index.ts` |
| `PREDICT_TIMEOUT_MS` | `30_000` | `supabase/functions/predict-delays-scheduled/index.ts` |
| `MAX_BATCH` | `100` | `supabase/functions/push-send/index.ts` |
| `PUSH_TIMEOUT_MS` | `10000` | `supabase/functions/push-send/index.ts` |
| `MAX_RECIPIENTS` | `50` | `supabase/functions/resend-email/parse.ts` |
| `MAX_SUBJECT_LENGTH` | `200` | `supabase/functions/resend-email/parse.ts` |
| `MAX_HTML_LENGTH` | `100_000` | `supabase/functions/resend-email/parse.ts` |
| `TRACKING_GATEWAY` | `"https://tracking-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `QUOTATION_GATEWAY` | `"https://quotation-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `PICKUP_GATEWAY` | `"https://pickup-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `CUSTOMER_GATEWAY` | `"https://customer-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `SELFATTENDANCE_GATEWAY` | `"https://selfattendance-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `UNITTOCITY_GATEWAY` | `"https://unittocity-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `PAYMENTS_GATEWAY` | `"https://payments-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `DNE_GATEWAY` | `"https://dne-apigateway.rte.com.br"` | `supabase/functions/rodonaves-api/index.ts` |
| `DEFAULT_TIMEOUT` | `15_000` | `supabase/functions/rodonaves-api/index.ts` |
| `CEP_CACHE_MEMORIA_MAX` | `500` | `supabase/functions/rodonaves-api/index.ts` |
| `OFFSET_BRASIL_HORAS` | `3` | `supabase/functions/scheduled-reports/agenda.ts` |
| `ANTIGO` | `"2026-12-01T11:00:00.000Z"` | `supabase/functions/scheduled-reports/run_due_test.ts` |
| `SEND_EMAIL_TIMEOUT_MS` | `5_000` | `supabase/functions/send-password-reset/index.ts` |
| `MAX_PONTOS` | `20` | `supabase/functions/sync-risk-zones/index.ts` |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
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
| `setTimeout(() => setCopied(false), 2000);` | `src/components/security/MFAEnroll.tsx` |
| `const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);` | `src/components/security/SecurityOverviewPanel.tsx` |
| `const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);` | `src/components/security/SecurityOverviewPanel.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/security/TwoFactorSetup.tsx` |
| `const timer = setTimeout(() => setInternalState(false), 2000);` | `src/components/ui/button.tsx` |
| `setTimeout(() => setCopied(null), 2000);` | `src/features/db-observability/components/QueryDetailDialog.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useBloatHotspots.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useCacheHitRatios.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/features/db-observability/hooks/useDuplicateIndexes.ts` |
| `const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();` | `src/features/db-observability/hooks/useHealthSnapshots.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useSeqScanHotspots.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useTableCoaccess.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useTempFileStats.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/features/db-observability/hooks/useUnindexedForeignKeys.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/db-observability/hooks/useUnusedIndexes.ts` |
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
| `staleTime: 5 * 60 * 1000,` | `src/hooks/analytics/useKPIBenchmark.tsx` |
| `Date.now() + 30 * 24 * 60 * 60 * 1000,` | `src/hooks/auth/useDeviceSessions.ts` |
| `debounceTimer = setTimeout(handleActivity, 1000);` | `src/hooks/auth/useSessionTimeout.ts` |
| `timeout: 60000,` | `src/hooks/auth/useWebAuthn.tsx` |
| `timer.current = setTimeout(() => setCopiado(false), 2000);` | `src/hooks/common/useCopiarLinkDaVisao.ts` |
| `resetTimerRef.current = setTimeout(() => { setStatus('idle'); setResult(null); setProgress(0); }, 2000);` | `src/hooks/common/useImportData.ts` |
| `progressResetTimerRef.current = setTimeout(() => setProgress(0), 1000);` | `src/hooks/data/useDocumentUpload.ts` |
| `gcTime: 30 * 60 * 1000, // Keep in memory for 30 minutes` | `src/hooks/data/useMemoizedQuery.ts` |
| `setTimeout(() => { setNotifications((prev) => prev.filter((n) => n.timestamp !== notification.timestamp)); }, 5000)` | `src/hooks/gamification/useAchievementNotifications.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| `const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| `batchTimerRef.current = setTimeout(flushLogs, 2000);` | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/logistics/useClimaAtual.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/logistics/useCostAlerts.tsx` |
| `gcTime: 30 * 60 * 1000,` | `src/hooks/logistics/useFreightQuotation.tsx` |
| `staleTime: 2 * 60 * 1000,` | `src/hooks/logistics/useLogisticsCalendar.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/logistics/useLogisticsCalendar.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/logistics/useLogisticsCosts.tsx` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/logistics/useMelhorEnvio.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/logistics/useMelhorEnvio.tsx` |
| `staleTime: 60 * 60 * 1000,` | `src/hooks/logistics/useMelhorEnvio.tsx` |
| `refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes` | `src/hooks/logistics/useSLAAlerts.tsx` |
| `60 * 60 * 1000,` | `src/hooks/logistics/useSLANotifications.tsx` |
| `const autoCloseTimer = setTimeout(() => notification.close(), 30000);` | `src/hooks/logistics/useSLANotifications.tsx` |
| `(now.getTime() - created.getTime()) / (1000 * 60 * 60);` | `src/hooks/logistics/useSmartAlerts.tsx` |
| `const interval = setInterval(checkCriticalDeadlines, 5 * 60 * 1000);` | `src/hooks/logistics/useSmartAlerts.tsx` |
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
| `export const PROBE_INTERVAL_MS = 5 * 60 * 1000;` | `src/lib/systemHealth.ts` |
| `export const DEFAULT_COOLDOWN_MS = 60 * 60 * 1000;` | `src/lib/rodonaves/sloAlerts.ts` |
| `setTimeout(() => setCopied(null), 2000);` | `src/pages/APIDocumentation.tsx` |
| `const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `src/pages/AdminTelemetria.tsx` |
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
| `setTimeout(() => setShowConfetti(false), 5000);` | `src/pages/Envios.tsx` |
| `setTimeout(() => setCurrentStep(0), 5000);` | `src/pages/ImportacaoMassa.tsx` |
| `from: subDays(new Date(), 6),` | `src/pages/Index.tsx` |
| `refetchInterval: 5 * 60 * 1000,` | `src/pages/PainelSLA.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/RastreamentoPublico.tsx` |
| `start: subDays(new Date(), 6),` | `src/pages/Relatorios.tsx` |
| `setTimeout(() => { navigate("/"); }, 2000);` | `src/pages/ResetPassword.tsx` |
| `from: subDays(new Date(), 30),` | `src/pages/SLADashboard.tsx` |
| `const MS_POR_DIA = 24 * 60 * 60 * 1000;` | `src/pages/admin/QualityGate.tsx` |
| `const timeout = setTimeout(() => r('TIMEOUT'), 5000);` | `src/utils/systemTester.ts` |
| `current_date + (random() * 10 + 1)::int * interval '1 day',` | `supabase/seed.sql` |
| `current_date - (random() * 5)::int * interval '1 day',` | `supabase/seed.sql` |
| `const { timeout = 10000 } = options;` | `supabase/functions/_shared/fetch-with-timeout.ts` |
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
| `AND created_at < now() - interval '24 hours';` | `supabase/rollbacks/20261125154100_rollback_drop_reconcile_pending_freights.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/rollbacks/20261203170000_rollback_alerta_db_colunas_reais.sql` |
| `v_inicio date := date_trunc('month', now() - interval '1 month')::date;` | `supabase/rollbacks/20261210073000_rollback_rls_particoes_eventos_rastreio.sql` |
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
| 20 | `src/components/freight/DecisionAudit.tsx` |
| 10 | `src/components/freight/FreightAudit.tsx` |
| 10 | `src/components/freight/ResponseConsole.tsx` |
| 500 | `src/components/labels/MaterialLabelPrinter.tsx` |
| 50 | `src/components/map/TacticalTerminal.tsx` |
| 1 | `src/components/security/GeoBlockingPanel.tsx` |
| 50 | `src/components/security/GeoBlockingPanel.tsx` |
| 50 | `src/components/security/LoginAttemptsLog.tsx` |
| 100 | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| 50 | `src/components/transportadoras/FreightWebhooks.tsx` |
| 2000 | `src/features/db-observability/components/ExportHealthReportButton.tsx` |
| 1000 | `src/features/db-observability/hooks/useHealthSnapshots.ts` |
| 50 | `src/features/db-observability/hooks/useIndexProposals.ts` |
| 200 | `src/features/db-observability/hooks/useRemediationActions.ts` |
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
| 300 | `src/hooks/gamification/useRewardDeliveries.ts` |
| 100 | `src/hooks/gamification/useRewardPurchases.tsx` |
| 1 | `src/hooks/integrations/useBitrixConfig.ts` |
| 100 | `src/hooks/integrations/useClientWebhooks.tsx` |
| 50 | `src/hooks/integrations/useClientWebhooks.tsx` |
| 1 | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| 500 | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
| 20 | `src/hooks/logistics/useBiometricAnomalies.ts` |
| 500 | `src/hooks/logistics/useBoxManagement.tsx` |
| 100 | `src/hooks/logistics/useCarrierRankings.ts` |
| 2000 | `src/hooks/logistics/useConciliacao.tsx` |
| 10 | `src/hooks/logistics/useCostAlerts.tsx` |
| 50 | `src/hooks/logistics/useCostAlerts.tsx` |
| 200 | `src/hooks/logistics/useCotacoesMulticanal.tsx` |
| 1000 | `src/hooks/logistics/useFreightIntelligence.tsx` |
| 1000 | `src/hooks/logistics/useLogisticaReversaReal.tsx` |
| 500 | `src/hooks/logistics/useLogisticsCalendar.tsx` |
| 2000 | `src/hooks/logistics/useLogisticsCosts.tsx` |
| 500 | `src/hooks/logistics/useSLAAlerts.tsx` |
| 50 | `src/hooks/logistics/useSLANotifications.tsx` |
| 500 | `src/hooks/logistics/useSmartAlerts.tsx` |
| 200 | `src/hooks/logistics/useUnifiedTracking.tsx` |
| 50 | `src/hooks/notifications/useNotifications.tsx` |
| 10 | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| 200 | `src/hooks/predictions/useMitigationActions.ts` |
| 2000 | `src/hooks/rodonaves/useGatewayHealth.ts` |
| 2000 | `src/hooks/rodonaves/useSLOSnapshots.ts` |
| 500 | `src/hooks/security/useGeoBlockingRules.ts` |
| 500 | `src/hooks/security/useRateLimitLogs.ts` |
| 500 | `src/pages/AdminTelemetria.tsx` |
| 500 | `src/pages/AprovacaoResetSenha.tsx` |
| 5000 | `src/pages/AuditTrail.tsx` |
| 1000 | `src/pages/Clientes.tsx` |
| 2000 | `src/pages/Clientes.tsx` |
| 500 | `src/pages/Coletas.tsx` |
| 2000 | `src/pages/ConciliacaoAutomatica.tsx` |
| 500 | `src/pages/ConciliacaoAutomatica.tsx` |
| 200 | `src/pages/ConfiguracoesFrete.tsx` |
| 1000 | `src/pages/DashboardExecutivo.tsx` |
| 2000 | `src/pages/DashboardExecutivo.tsx` |
| 500 | `src/pages/DashboardExecutivo.tsx` |
| 200 | `src/pages/Despachos.tsx` |
| 200 | `src/pages/Envios.tsx` |
| 500 | `src/pages/Envios.tsx` |
| 5000 | `src/pages/ExportacaoDados.tsx` |
| 1000 | `src/pages/Fornecedores.tsx` |
| 2000 | `src/pages/Fornecedores.tsx` |
| 500 | `src/pages/FretesInternos.tsx` |
| 10 | `src/pages/ImportacaoMassa.tsx` |
| 10 | `src/pages/IntegracaoBitrix.tsx` |
| 20 | `src/pages/IntegracaoBitrix.tsx` |
| 500 | `src/pages/KanbanEntregas.tsx` |
| 1 | `src/pages/MapaRotas.tsx` |
| 50 | `src/pages/MapaRotas.tsx` |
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
| 1 | `src/utils/systemTester.ts` |
| 1 | `supabase/functions/_shared/rateLimiter.ts` |
| 500 | `supabase/functions/accuracy-weekly-digest/index.ts` |
| 10 | `supabase/functions/ai-logistics-assistant/index.ts` |
| 50 | `supabase/functions/ai-logistics-assistant/index.ts` |
| 1 | `supabase/functions/carrier-webhook-receiver/index.ts` |
| 5 | `supabase/functions/carrier-webhook-receiver/index.ts` |
| 1 | `supabase/functions/check-rate-limit/index.ts` |
| 1 | `supabase/functions/db-health-snapshot/index.ts` |
| 1 | `supabase/functions/health/index.ts` |
| 1 | `supabase/functions/health-check/index.ts` |
| 1 | `supabase/functions/health-probe/index.ts` |
| 1 | `supabase/functions/ingest-biosync/index.ts` |
| 5 | `supabase/functions/nexus-auto-healing/index.ts` |
| 1 | `supabase/functions/nexus-webhook-receiver/index.ts` |
| 100 | `supabase/functions/predict-delays/index.ts` |
| 1 | `supabase/functions/predict-delays-scheduled/index.ts` |
| 1 | `supabase/functions/rodonaves-api/index.ts` |
| 1 | `supabase/functions/rodonaves-webhook/index.ts` |
| 25 | `supabase/functions/scheduled-reports/index.ts` |
| 500 | `supabase/functions/smart-carrier-selection/index.ts` |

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
|  className= | `src/components/alertas/EditarAlertaCustoDialog.tsx` |
| Falha ao restaurar ${failed} registro(s). | `src/components/audit/AuditTrailViewer.tsx` |
|  && (                     <Input                       value={action.config.alert_message \|\|  | `src/components/automation/RuleEditor.tsx` |
| Apenas imagens (JPG, PNG) ou PDFs são permitidos | `src/components/coletas/NfAnexoUpload.tsx` |
| Erro ao anexar a NF: ${e instanceof Error ? e.message :  | `src/components/coletas/NfAnexoUpload.tsx` |
| Falha ao gerar URL do anexo da NF | `src/components/coletas/NfAnexoUpload.tsx` |
| ; import {   Package,   AlertTriangle,   Loader2,   Weight,   Camera,   ShieldCheck,   Zap,   FileText, } from  | `src/components/coletas/PickupConference.tsx` |
| Dados incompletos | `src/components/coletas/PickupConference.tsx` |
| Erro na conferência | `src/components/coletas/PickupConference.tsx` |
| Informe o custo real em reais, por exemplo 1234,56 | `src/components/coletas/PickupDetailsDialog.tsx` |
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
| Anomalia sem veículo associado: protocolo não executado. | `src/components/dashboard/LogisticsMapWidget.tsx` |
| Erro ao executar protocolo:  | `src/components/dashboard/LogisticsMapWidget.tsx` |
| Preencha todos os campos para auditoria | `src/components/freight/FreightAudit.tsx` |
| Arquivo CSV vazio. | `src/components/freight/FreightTableManager.tsx` |
| Falha ao ler o arquivo CSV. | `src/components/freight/FreightTableManager.tsx` |
| Preencha UF e peso | `src/components/freight/QuickQuoteWidget.tsx` |
| Preencha estado e peso | `src/components/freight/QuotationForm.tsx` |
| Erro ao normalizar: ${(error as Error).message} | `src/components/freight/ResponseConsole.tsx` |
| Informe o CNPJ | `src/components/freight/RodonavesQuotation.tsx` |
| Preencha CEP origem, destino e peso | `src/components/freight/RodonavesQuotation.tsx` |
| Preencha os CEPs | `src/components/freight/RodonavesQuotation.tsx` |
|  className= | `src/components/integrations/BitrixFieldMapping.tsx` |
| O campo ${k} já existe: use o lápis para editar. | `src/components/integrations/BitrixFieldMapping.tsx` |
| ; import { Loader2, Plus, Trash2, Webhook, Activity, CheckCircle, XCircle, Copy, AlertTriangle } from  | `src/components/integrations/WebhookManager.tsx` |
| Selecione ao menos um evento | `src/components/integrations/WebhookManager.tsx` |
| URL é obrigatória | `src/components/integrations/WebhookManager.tsx` |
| Erro ao gerar PDF | `src/components/labels/MaterialLabelPrinter.tsx` |
| Selecione ao menos uma entrega | `src/components/labels/MaterialLabelPrinter.tsx` |
| >         <p className= | `src/components/logistics/ClimaAtualCard.tsx` |
| >               Não foi possível carregar clientes/entregas para vincular.             </p>           )}         </div>         <div className= | `src/components/logistics/LogisticaReversaFormDialog.tsx` |
| Selecione pelo menos um evento | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| URL inválida | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| URL é obrigatória | `src/components/melhorenvio/MEWebhookPanel.tsx` |
| Para desativar notificações, use as configurações do navegador. | `src/components/notifications/BrowserNotificationPrompt.tsx` |
| ; import { Mail, Eye, Loader2 } from  | `src/components/predictions/DigestPreviewPanel.tsx` |
| ; import { Input } from  | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| Armazenamento local indisponível | `src/components/predictions/WhatIfPanel.tsx` |
|                            className= | `src/components/reports/ScheduledReportsManager.tsx` |
| Adicione pelo menos um destinatário | `src/components/reports/ScheduledReportsManager.tsx` |
| Erro ao gerar relatório | `src/components/reports/ScheduledReportsManager.tsx` |
| Informe a data de alteração | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe nome/razão social | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe nome/razão social ou CNPJ/CPF | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe o ID do cliente | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe um CNPJ/CPF válido | `src/components/rodonaves/RTECustomerManager.tsx` |
| Logradouro e cidade são obrigatórios | `src/components/rodonaves/RTECustomerManager.tsx` |
| Informe o CNPJ | `src/components/rodonaves/RTECustomerSync.tsx` |
| >           Não foi possível analisar: {error}         </p>       )}        {loaded && (         <>           <div className= | `src/components/rodonaves/RTEFreightAnomalies.tsx` |
|              className= | `src/components/rodonaves/RTEGatewayHealthPanel.tsx` |
|  className= | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| Informe o protocolo | `src/components/rodonaves/RTEPickupActions.tsx` |
| Informe protocolo e nova data | `src/components/rodonaves/RTEPickupActions.tsx` |
|  className= | `src/components/rodonaves/RTESLOHistoryPanel.tsx` |
| Erro ao atualizar:  | `src/components/security/GeoBlockingPanel.tsx` |
| Erro ao remover:  | `src/components/security/GeoBlockingPanel.tsx` |
| O código do país deve ter 2 caracteres | `src/components/security/GeoBlockingPanel.tsx` |
| Preencha código e nome do país | `src/components/security/GeoBlockingPanel.tsx` |
| Selecione um país | `src/components/security/GeoBlockingPanel.tsx` |
|  className= | `src/components/security/GeoBlockingRuleDialog.tsx` |
|  className= | `src/components/security/GeoBlockingRulesList.tsx` |
| Erro ao adicionar regra | `src/components/security/IPAccessControl.tsx` |
| Erro ao atualizar regra | `src/components/security/IPAccessControl.tsx` |
| Erro ao remover regra | `src/components/security/IPAccessControl.tsx` |
|              className= | `src/components/security/MFAEnroll.tsx` |
| Digite um código de 6 dígitos | `src/components/security/MFAEnroll.tsx` |
| Erro ao salvar permissões:  | `src/components/security/PermissionMatrix.tsx` |
| Código inválido | `src/components/security/TwoFactorSetup.tsx` |
| Erro ao configurar 2FA | `src/components/security/TwoFactorSetup.tsx` |
| Erro ao desativar 2FA | `src/components/security/TwoFactorSetup.tsx` |
| Apenas imagens (JPG, PNG) ou PDFs são permitidos | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Erro ao remover comprovante | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Falha ao gerar URL do comprovante | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Falha no protocolo de upload:  | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| Erro ao atualizar status:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Erro ao salvar a etiqueta:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Erro ao salvar o rastreio:  | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Informe o endereço completo do rastreio, começando com https:// | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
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
| useCarousel must be used within a <Carousel /> | `src/components/ui/carousel.tsx` |
| useChart must be used within a <ChartContainer /> | `src/components/ui/chart.tsx` |
| useFormField should be used within <FormField> | `src/components/ui/form.tsx` |
| ; export { Progress } from  | `src/components/ui/index.ts` |
| useSidebar must be used within a SidebarProvider. | `src/components/ui/sidebar.tsx` |
| Falha ao exportar: ${msg} | `src/features/db-observability/components/ExportHealthReportButton.tsx` |
| ; import { AlertTriangle, TrendingDown, TrendingUp } from  | `src/features/db-observability/components/HealthRegressionAlert.tsx` |
| Falha ao ${action} PID ${pid} | `src/features/db-observability/components/LongRunningQueriesCard.tsx` |
| ; import { Activity, AlertTriangle, CheckCircle2, ShieldAlert } from  | `src/features/db-observability/components/TransactionHealthCard.tsx` |
| ; import { HardDriveDownload, AlertTriangle, CheckCircle2, ShieldAlert } from  | `src/features/db-observability/components/WalHealthCard.tsx` |
| Erro: ${e.message} | `src/features/db-observability/hooks/useIndexProposals.ts` |
| Erro ao recalcular: ${e.message} | `src/features/db-observability/hooks/useRecalcularSlo.ts` |
| Sem amostras de saúde em ${dia}: nada foi recalculado | `src/features/db-observability/hooks/useRecalcularSlo.ts` |
| Histórico da conversa não pôde ser gravado. | `src/hooks/ai/useHistoricoChat.ts` |
| Erro ao remover relatório | `src/hooks/analytics/useScheduledReports.tsx` |
| useAuth must be used within an AuthProvider | `src/hooks/auth/useAuth.tsx` |
| Erro ao encerrar sessão | `src/hooks/auth/useDeviceSessions.ts` |
| Erro ao encerrar sessões | `src/hooks/auth/useDeviceSessions.ts` |
| User not authenticated | `src/hooks/auth/useDeviceSessions.ts` |
| Código inválido | `src/hooks/auth/useMFA.ts` |
| Código inválido. Tente novamente. | `src/hooks/auth/useMFA.ts` |
| Erro ao criar desafio de verificação | `src/hooks/auth/useMFA.ts` |
| Erro ao desativar 2FA | `src/hooks/auth/useMFA.ts` |
| Erro ao iniciar configuração do 2FA | `src/hooks/auth/useMFA.ts` |
| useMfaGate exige <MfaGateProvider> acima na árvore (ver src/App.tsx). | `src/hooks/auth/useMfaGate.tsx` |
| ,           {             headers: { Authorization:  | `src/hooks/auth/useNewDeviceDetection.tsx` |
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
| Apenas imagens são permitidas | `src/hooks/data/useImageUpload.tsx` |
| Erro ao excluir imagem | `src/hooks/data/useImageUpload.tsx` |
| Erro no upload: ${error instanceof Error ? error.message :  | `src/hooks/data/useImageUpload.tsx` |
| Não foi possível excluir: só quem enviou a imagem ou um administrador pode excluí-la. | `src/hooks/data/useImageUpload.tsx` |
| Falha na Operação | `src/hooks/data/useResilientMutation.ts` |
| Erro ao remover item | `src/hooks/data/useSoftDelete.ts` |
| Erro ao restaurar item | `src/hooks/data/useSoftDelete.ts` |
| useAchievementNotifications must be used within an AchievementProvider | `src/hooks/gamification/useAchievementNotifications.tsx` |
| Gamificação desativada nas configurações | `src/hooks/gamification/useGamification.ts` |
| User not authenticated | `src/hooks/gamification/useGamification.ts` |
| Verificando se a gamificação está ativa | `src/hooks/gamification/useGamification.ts` |
| Erro ao atualizar no Bitrix24 | `src/hooks/integrations/useBitrixEntregaSync.tsx` |
| Erro ao sincronizar com Bitrix24 | `src/hooks/integrations/useBitrixEntregaSync.tsx` |
| Erro ao enviar cotação por e-mail | `src/hooks/integrations/useCotacaoEmail.tsx` |
| Erro ao enviar WhatsApp | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Erro ao enviar cotação via WhatsApp | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Serviço WhatsApp temporariamente indisponível (Circuit Breaker) | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| Erro no banco externo: ${e.message} | `src/hooks/integrations/useExternalDbBridge.tsx` |
| Melhor Envio indisponível: token não configurado no Supabase. | `src/hooks/logistics/melhorEnvioStore.ts` |
| )         .eq( | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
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
| Nenhum item pendente para conciliar | `src/hooks/logistics/useConciliacao.tsx` |
| Valor nao reconhecido em ${valoresIlegiveis.length} linha(s), importadas com R$ 0,00: ${amostra}${resto}. Corrija a planilha e importe de novo. | `src/hooks/logistics/useConciliacao.tsx` |
| Verificando se a conciliação está ativa | `src/hooks/logistics/useConciliacao.tsx` |
| Erro ao atualizar alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro ao criar alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
| Erro ao remover alerta:  | `src/hooks/logistics/useCostAlerts.tsx` |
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
| Dado obtido por rota alternativa | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Integração Rodonaves desativada nas configurações | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Verificando se a integração Rodonaves está ativa | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Não foi possível registrar os alertas de SLA | `src/hooks/logistics/useSLAAlerts.tsx` |
| 🚨 ${alert.numero_entrega} — ${alert.previsao_atraso ?  | `src/hooks/logistics/useSLAAlerts.tsx` |
| Notificações bloqueadas | `src/hooks/logistics/useSLANotifications.tsx` |
| O gateway devolveu um catálogo inválido | `src/hooks/logistics/useSaudeTransportadoras.ts` |
| Erro ao analisar transportadoras | `src/hooks/logistics/useSmartCarrierSelection.tsx` |
| Erro ao processar seleção inteligente | `src/hooks/logistics/useSmartCarrierSelection.tsx` |
| Erro ao adicionar rota | `src/hooks/logistics/useTransportadoraRotas.tsx` |
| Erro ao atualizar rota | `src/hooks/logistics/useTransportadoraRotas.tsx` |
| Erro ao remover rota | `src/hooks/logistics/useTransportadoraRotas.tsx` |
| Not authenticated | `src/hooks/notifications/useNotificationPreferences.tsx` |
| Erro ao ativar notificações push | `src/hooks/notifications/usePushNotifications.tsx` |
| Erro ao desativar notificações push | `src/hooks/notifications/usePushNotifications.tsx` |
| Erro ao solicitar permissão | `src/hooks/notifications/usePushNotifications.tsx` |
| Notificações push indisponíveis: o servidor não tem chave VAPID configurada | `src/hooks/notifications/usePushNotifications.tsx` |
| Notificações push não são suportadas | `src/hooks/notifications/usePushNotifications.tsx` |
| Notificações push não são suportadas neste navegador | `src/hooks/notifications/usePushNotifications.tsx` |
| Permissão negada. Você não receberá notificações push. | `src/hooks/notifications/usePushNotifications.tsx` |
| Permissão de notificações negada | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| Seu navegador não suporta notificações push | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| Erro ao enviar notificação WhatsApp | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| Notificações WhatsApp desativadas nas configurações | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| Falha ao remover: ${e.message} | `src/hooks/predictions/useMitigationActions.ts` |
| Usuário não autenticado | `src/hooks/predictions/useMitigationActions.ts` |
| ${errors} integração(ões) com erro | `src/hooks/security/useIntegrationValidation.tsx` |
| Erro ao conectar ${result.name}: ${result.message} | `src/hooks/security/useIntegrationValidation.tsx` |
| Unknown integration: ${name} | `src/hooks/security/useIntegrationValidation.tsx` |
| Erro ao bloquear IP | `src/hooks/security/useRateLimitLogs.ts` |
| Erro ao limpar logs | `src/hooks/security/useRateLimitLogs.ts` |
| Not authenticated | `src/hooks/sla/useSLAMetas.ts` |
| Step not found | `src/hooks/ui/useOnboarding.tsx` |
| User not found | `src/hooks/ui/useOnboarding.tsx` |
| User or progress not found | `src/hooks/ui/useOnboarding.tsx` |
| Erro ao iniciar câmera | `src/hooks/ui/useQRScanner.tsx` |
| Permissão de câmera negada | `src/hooks/ui/useQRScanner.tsx` |
| ${servico} ${MENSAGEM_CIRCUITO_ABERTO} | `src/lib/circuitoAberto.ts` |
| O arquivo é ${CONTAINER_LABEL[container]}, não um CSV de texto. Salve como CSV ou importe como planilha. | `src/lib/fileSignature.ts` |
| Erro:  | `src/lib/mensagensErro.ts` |
| Nome do cenário é obrigatório | `src/lib/predictions/whatIfScenarios.ts` |
| Selecione ao menos uma mitigação antes de salvar | `src/lib/predictions/whatIfScenarios.ts` |
| Erro ao remover ADR | `src/pages/AdminADR.tsx` |
| Não foi possível registrar a ADR | `src/pages/AdminADR.tsx` |
| Título obrigatório | `src/pages/AdminADR.tsx` |
| Erro ao gerar PDF | `src/pages/AdminTelemetria.tsx` |
| Erro ao limpar dados antigos | `src/pages/AdminTelemetria.tsx` |
| Nenhum dado | `src/pages/AdminTelemetria.tsx` |
| Nenhum dado para exportar | `src/pages/AdminTelemetria.tsx` |
| Erro ao aprovar | `src/pages/AprovacaoResetSenha.tsx` |
| Erro ao rejeitar | `src/pages/AprovacaoResetSenha.tsx` |
| Erro ao exportar: ${err instanceof Error ? err.message : String(err)} | `src/pages/AuditTrail.tsx` |
| … +292 linhas — lista completa em `context.json` | |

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
| `permissionCode` | `src/hooks/auth/usePermissions.ts` |
| `role` | `src/hooks/auth/useRole.ts` |
| `admin` | `src/hooks/data/useDeletedRecords.ts` |
| `granted` | `src/hooks/logistics/useSLANotifications.tsx` |
| `denied` | `src/hooks/notifications/useNotifications.tsx` |
| `granted` | `src/hooks/notifications/useNotifications.tsx` |
| `granted` | `src/hooks/notifications/usePushNotifications.tsx` |
| `granted` | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| `admin` | `src/pages/GerenciamentoUsuarios.tsx` |
| `authenticated` | `supabase/functions/_shared/auth.ts` |
| `service_role` | `supabase/functions/_shared/auth.ts` |
| `true` | `supabase/functions/_shared/carrierFlags.ts` |
| `service_role` | `supabase/functions/accuracy-weekly-digest/index.ts` |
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

## K. Testes como especificação (4451 testes em 501 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `src/lib/formatters.test.ts` | 51 | formatDate · devolve o traco para vazio e para data invalida · nao desloca o dia ao formatar data pura ISO (guarda de UTC-3) · formata objeto Date no padrao brasileiro dd/MM/yyyy … |
| `src/lib/statusTransitions.test.ts` | 40 | TRANSICOES_ENTREGA · todo valor do enum e chave do mapa · pronto_despacho nao pode ir direto para entregue · saiu_entrega pode ir para entregue ou ocorrencia … |
| `src/hooks/common/useKeyboardShortcuts.test.tsx` | 39 | isTypingTarget · reconhece input, textarea, select e contenteditable · não considera div comum nem null · useKeySequence … |
| `src/lib/conciliacaoImport.test.ts` | 37 | toISODate · formats Date objects · parses Brazilian dd/MM/yyyy strings · parses ISO strings … |
| `src/lib/validations.test.ts` | 36 | isValidEmail · mantem o veredito da implementacao anterior · trata vazio como valido (campo opcional) · responde de imediato a entrada patologica que travava a regex … |
| `src/components/dashboard/PerformanceChart.test.tsx` | 32 | PerformanceChart — gráfico de área (padrão) · entrega os dados e a chave da série ao AreaChart · série secundária só existe quando secondaryDataKey é passado · xAxisKey customizado chega ao eixo X … |
| `src/components/common/DateRangePicker.test.tsx` | 30 | dateRangePresets — o intervalo que cada atalho promete · hoje e ontem são um único dia · últimos 7/14/30/90 dias incluem hoje (borda: 7 dias = hoje + 6) · esta semana e semana passada seguem domingo→sábado do pt-BR … |
| `src/lib/rodonaves/eventCodes.test.ts` | 29 | normalizeCode · normaliza nulos e vazios · preserva subníveis decimais · mantém códigos não numéricos intactos … |
| `src/components/ui/skeletons.cobertura.test.tsx` | 25 | Skeleton · usa shimmer e variante default por padrao · sem shimmer usa animate-pulse · variante %s aplica a classe %s … |
| `src/hooks/auth/useMFA.cobertura.test.tsx` | 25 | useMFA - checkMFAStatus · sem usuário devolve false e não consulta fatores · guarda só os fatores TOTP verificados e marca como inscrito · sem fatores verificados fica não inscrito … |
| `src/lib/saudeTransportadoras.test.ts` | 25 | situacaoDaIntegracao · sem operação instalada não há integração, mesmo com cadastro · adapter instalado sem cadastro aparece como cadastro ausente · api indisponível vence homologação … |
| `src/hooks/auth/useAuth.cobertura.test.tsx` | 24 | useAuth - uso fora do provider · lança erro claro sem AuthProvider · AuthProvider - hidratação da sessão em cache · sem sessão guardada começa deslogado, sem buscar perfil … |
| `src/hooks/common/useOnlineStatus.cobertura.test.tsx` | 24 | useOnlineStatus · começa com o valor de navigator.onLine · ao perder a conexão marca offline e avisa o usuário · ao voltar depois de ficar offline avisa que a conexão foi restaurada … |
| `tests/contracts/carrier-status-canonico.spec.ts` | 24 | etapa 028 - fases canonicas · declara exatamente as doze fases do plano · tem rotulo legivel para toda fase · so entregue, devolvido, extraviado e cancelado encerram o frete … |
| `src/lib/rodonaves/occurrencePhase.test.ts` | 23 | normalizeOccurrence · aceita número, string e string com zeros à esquerda · parseRTEDate · converte data brasileira com e sem hora … |
| `src/services/api/authService.test.ts` | 23 | authService.fetchProfile · devolve o perfil do usuario consultado · devolve null quando o banco recusa a consulta · devolve null quando o usuario nao tem linha em profiles … |
| `src/hooks/common/useExport.cobertura.test.tsx` | 22 | useExport - CSV · gera CSV com BOM, cabeçalhos, escapes e valores nulos · usa o nome  · informa o erro quando algo lança … |
| `tests/contracts/carrier-retry.spec.ts` | 22 | carrier-retry: perfis · cada transportadora tem perfil próprio · frota não repete (não tem edge externa) · só leitura pode repetir … |
| `src/components/logistics/LogisticaReversaFormDialog.cobertura.test.tsx` | 21 | LogisticaReversaFormDialog — vínculos · carrega os vínculos com o formulário aberto · rótulo do cliente inclui o nome fantasia só quando ele difere da razão social · rótulo da entrega traz o código de rastreio quando existe … |
| `src/hooks/notifications/useNotificationPreferences.cobertura.test.tsx` | 21 | useNotificationPreferences · antes de carregar usa os padroes, isLoaded=false e mostra tudo · carrega do banco e assume true para whatsapp nulo · sem registro, migra o localStorage para o banco e limpa a chave … |
| `src/lib/predictions/rootCauseAnalyzer.test.ts` | 21 | classifyMotivo · classifica %s corretamente · retorna  · normalizeMotivos … |
| `src/lib/rodonaves/latencyTrend.test.ts` | 21 | buildLatencyTrend · retorna vazio para entrada vazia · agrupa amostras da mesma hora em um único bucket · separa buckets por hora e ordena cronologicamente … |
| `tests/contracts/carrier-gateway.spec.ts` | 21 | carrier-gateway: catálogo · anuncia as seis transportadoras do plano com as operações de cada uma · transportadora sem integração instalada aparece no catálogo, mas sem operação · carrier-gateway: recusa antes de chamar … |
| `tests/contracts/rodonaves-cotacao-payload.spec.ts` | 21 | cotacao Rodonaves — corpo da simulacao v3 · manda os campos que a API v3 exige, com o nome do spec · cobre todo campo obrigatorio do spec gravado · sem id de cidade nao monta corpo (a API devolve 400 sem CityId) … |
| `tests/contracts/rodonaves-sync-events.spec.ts` | 21 | rastreio v3: formato do payload · le events em camelCase (spec) e Events em PascalCase (legado) · le o primeiro registro do lote em Data[] · payload sem eventos nao inventa status … |
| `src/components/dashboard/MissionDetail.test.tsx` | 20 | MissionDetail — cabeçalho e dados da missão · mostra status, previsão formatada em pt-BR e código de rastreio · dado ausente não deixa campo vazio: previsão vira travessão, rastreio vira AGUARDANDO e cliente vira CLIENTE FINAL · data em formato inválido é devolvida crua, sem quebrar a tela … |
| `src/components/ui/card.cobertura.test.tsx` | 20 | Card e partes · Card aplica variante, tamanho e hover e repassa ref e props · Card sem props usa a variante default · CardHeader so aplica o degrade com gradient … |
| `src/hooks/auth/useRole.test.ts` | 20 | useRole - leitura do papel · usuario deslogado: nao consulta o banco e nao e admin · usuario admin: reconhece o papel e filtra pelo proprio id · usuario comum: nao recebe permissao de admin … |
| `src/hooks/ui/useQRScanner.cobertura.test.tsx` | 20 | useQRScanner - suporte e câmeras · isSupported reflete a existência de BarcodeDetector · ao montar lista as câmeras e prefere a traseira · sem câmera traseira escolhe a primeira … |
| `src/lib/systemHealth.test.ts` | 20 | heartbeatAgeMs · devolve a idade em ms · devolve null sem carimbo ou com data invalida · nunca devolve idade negativa … |
| `tests/contracts/carrier-dicionario.spec.ts` | 20 | dicionário de códigos — etapa 016/027 · com dicionário vazio o evento é idêntico ao normalizador estático · código que nem o banco nem o mapa estático conhecem fica pendente · fase cadastrada no banco manda sobre o mapa estático … |
| `src/components/ai/AIAssistant.cobertura.test.tsx` | 19 | AIAssistant (cobertura) · sem mensagens mostra a boas-vindas e o aviso de modo seguro · as sugestões da boas-vindas preenchem o campo sem enviar · o botão de enviar fica desabilitado com o campo vazio … |
| `src/components/notifications/UserNotificationCenter.cobertura.test.tsx` | 19 | UserNotificationCenter (cobertura) · sem notificações, o sino não mostra contador · mostra o contador de não lidas e limita a 99+ · mostra o número exato quando abaixo de 100 … |
| `src/components/onboarding/OnboardingWizard.cobertura.test.tsx` | 19 | OnboardingWizard (cobertura) · com showWizard falso não renderiza o diálogo · boas-vindas: mostra o total de módulos e a soma de XP das etapas · Iniciar Workshop troca para a visão de etapas … |
| `src/features/preferences/components/PreferencePanel.cobertura.test.tsx` | 19 | PreferencePanel (cobertura) · mostra as três seções · marca o tema atual como selecionado · trocar o tema grava a preferência e dá feedback tátil leve … |
| `src/hooks/data/useRealtime.cobertura.test.tsx` | 19 | useRealtime — eventos · assina postgres_changes com schema, evento e filtro informados · sem filtro, nao inclui a chave filter na config · enabled=false nao abre canal … |
| `src/hooks/logistics/useQuotationFlow.cobertura.test.tsx` | 19 | useQuotationFlow estado inicial e dados derivados · comeca no passo dados, sem busca e sem selecao · normaliza tabelas de frete aplicando defaults e calcula as estatisticas · tolera useFreightQuotation e smartCarrier indefinidos … |
| `src/pages/LojaRecompensas.cobertura.test.tsx` | 19 | LojaRecompensas — estados da tela · enquanto carrega nao mostra o catalogo · erro de consulta mostra mensagem e acao de tentar novamente · catalogo vazio mostra o estado vazio da loja … |
| `src/components/coletas/PickupDialog.cobertura.test.tsx` | 18 | PickupDialog — listas de apoio e selects · ao abrir busca fornecedores e transportadoras ativos com limite · fechado não consulta nada · escolher fornecedor, transportadora e status vai para o insert … |
| `src/components/layout/Header.cobertura.test.tsx` | 18 | Header — conteudo · mostra o titulo da pagina e os blocos laterais · sem perfil mostra Usuario, iniciais U e cargo Operador · com perfil mostra nome, iniciais e cargo … |
| `src/components/pwa/InstallPrompt.cobertura.test.tsx` | 18 | InstallPrompt (cobertura) · o convite do navegador é cancelado (preventDefault) para ser reaproveitado · só aparece depois da espera configurada · app já instalado (standalone): nunca mostra o convite … |
| `src/components/rodonaves/RTEPickupActions.cobertura.test.tsx` | 18 | RTEPickupActions · desabilita as ações enquanto não há protocolo · preenche o protocolo inicial a partir da prop e habilita as ações · habilita as ações ao digitar o protocolo … |
| `src/features/db-observability/cron-status.test.ts` | 18 | interpretarSchedule · aceita os formatos que o banco usa hoje · expande passo, faixa e lista · recusa formato invalido em vez de chutar … |
| `src/hooks/auth/useMfaGate.test.tsx` | 18 | useMfaGate · libera conta sem 2FA sem consultar a lista de fatores · exige o codigo quando ha TOTP verificado e a sessao esta em aal1 · navegar entre rotas nao volta para carregando nem reconsulta o servidor … |
| `src/hooks/notifications/useNotifications.cobertura.test.tsx` | 18 | useNotifications · busca as 50 notificacoes mais recentes do usuario e calcula derivados · nao consulta o banco sem usuario logado · erro na consulta mantem a lista vazia … |
| `src/lib/freightForecast.test.ts` | 18 | serieHistoricaFrete · devolve vazio sem entrada · soma por mes e completa mes vazio dentro da janela com zero · nao recua alem de 6 meses mesmo com dado antigo … |
| `src/pages/IntegracaoBitrix.painel.cobertura.test.tsx` | 18 | IntegracaoBitrix — cartoes de status · sem configuracao nem logs mostra desconectado e sem sincronizacao · configuracao ativa com webhook mostra conectado e o intervalo · linha ativa sem webhook nao conta como conectada … |
| `src/pages/TransportadorasForm.cobertura.test.tsx` | 18 | TransportadorasForm.FormFields — aba Geral · edita cada campo de texto e reflete no estado do formulario · campos mascarados de CNPJ e WhatsApp gravam o valor digitado · mostra os valores iniciais e a homologacao vinda do estado … |
| `tests/contracts/carrier-flags.spec.ts` | 18 | flags de transportadora: chaves e leitura · a chave da operação é derivada do slug e da operação · sem linhas nada é bloqueado · flag de outra transportadora não interfere … |
| `tests/contracts/notificacoes-paginacao-servidor.spec.ts` | 18 | Notificacoes: paginacao, filtro e busca no servidor (etapas 213-215) · pede a contagem exata ao servidor — sem count nao existe total real · recorta a pagina com range e nao com limit · ordena por created_at e desempata por id, nessa ordem … |
| `src/components/alertas/EditarAlertaCustoDialog.cobertura.test.tsx` | 17 | EditarAlertaCustoDialog (cobertura) · alerta global não mostra os campos de transportadora nem de estado · trocar o tipo para transportadora exibe o seletor de transportadora · transportadora sem nome fantasia usa o id como rótulo … |
| `src/components/coletas/PickupDetailsDialog.cobertura.test.tsx` | 17 | PickupDetailsDialog — cabeçalho e detalhes · sem coleta não renderiza nada · mostra número, status, fornecedor, endereço, volumes e peso · sem fornecedor, transportadora ou data usa os textos padrão … |
| `src/components/dashboard/LogisticsMapWidget.paineis.cobertura.test.tsx` | 17 | LogisticsMapWidget - painel de performance · calcula totais, taxa de conclusão e atrasos · mostra traço na taxa de conclusão quando não há remessas · agrupa a vazão por faixa de hora e conta atrasos por faixa … |
| `src/components/ui/button.cobertura.test.tsx` | 17 | buttonVariants · usa variante e tamanho default sem argumentos · variante %s inclui %s · tamanho %s inclui %s … |
| `src/hooks/common/useGlobalSearch.cobertura.test.tsx` | 17 | useGlobalSearch - estado básico · começa vazio, fechado e sem consultar o banco · consulta menor que o mínimo (2) não dispara busca · respeita minQueryLength customizado e ignora espaços nas pontas … |
| `src/lib/fileSignature.test.ts` | 17 | matchesMagicBytes · aceita PDF cujo cabecalho casa com a assinatura · recusa PNG cujo cabecalho e de JPEG · recusa tipo fora da tabela de assinaturas … |
| `src/lib/rodonaves/capabilities.test.ts` | 17 | matriz de capacidades · não possui ações duplicadas · todo status possui rótulo · todo gateway referenciado possui perfil de latência … |
| `src/lib/rodonaves/freightHealth.test.ts` | 17 | businessDaysBetween · ignora fins de semana · ignora feriados nacionais fixos · aceita feriados customizados … |
| `src/lib/rodonaves/gatewaySLO.test.ts` | 17 | normalizeTarget · usa padrões quando ausente · limita valores fora da faixa · tolera NaN … |
| `src/lib/rodonaves/sloAlerts.test.ts` | 17 | severityForStatus · mapeia status para severidade · evaluateSLOAlerts · dispara alerta crítico sem histórico … |
| `tests/contracts/rodonaves-acoes-bloqueadas.spec.ts` | 17 | escopo por acao · classifica alteracao de cadastro, cotacao e coleta como escrita · classifica leitura e consulta como leitura · acao nao mapeada conta como leitura (fail-open) … |
| `src/components/common/ErrorBoundary.cobertura.test.tsx` | 16 | ErrorBoundary — acoes e fallback · envia a excecao ao Sentry com a pilha de componentes · mostra o fallback customizado em vez da tela padrao · Tentar Restaurar limpa o erro e renderiza os filhos de novo … |
| `src/hooks/analytics/useExecutiveMetrics.cobertura.test.tsx` | 16 | useExecutiveMetrics · sem usuario nenhuma das tres consultas dispara · trends · devolve seis meses em ordem cronologica, mesmo sem dados … |
| `src/hooks/logistics/useConciliacao.cobertura.test.tsx` | 16 | useConciliacao leitura · lista as conciliacoes mais recentes primeiro · expoe o erro quando a listagem falha · selecionar uma conciliacao carrega itens e entregas do periodo … |
| `src/hooks/security/useIntegrationValidation.cobertura.test.tsx` | 16 | useIntegrationValidation — validateAll · estado inicial lista as 5 integracoes como nao configuradas · tudo ok: chama cada edge function com o corpo certo e avisa sucesso · erros de cada integracao viram status error com a mensagem e um aviso agregado … |
| `src/lib/rodonaves/sloReport.test.ts` | 16 | buildSLOReport · retorna relatório vazio sem amostras · agrupa por dia e gateway · calcula uptime e falhas corretamente … |
| `tests/contracts/nexus-contracts.spec.ts` | 16 | schemas compartilhados x banco oficial · ENTREGA_STATUS é exatamente o enum entrega_status do banco · COLETA_STATUS é exatamente o enum coleta_status do banco · as duas metades do types.ts concordam (união de tipos x Constants) … |
| `tests/contracts/ocr-receipt-entrada.spec.ts` | 16 | parseReceiptRequest · aceita o caminho que o componente de upload grava · aceita imagem com qualquer extensão do upload (HEIC, JPEG, PNG) · recusa caminho fora da pasta entregas … |
| `tests/contracts/rodonaves-erros-traduzidos.spec.ts` | 16 | campos do FluentValidation · extrai campo + mensagem em portugues · aceita mensagem unica (string) alem da lista · devolve lista vazia quando nao ha errors … |
| `src/components/notifications/BrowserNotificationPrompt.cobertura.test.tsx` | 15 | BrowserNotificationPrompt (cobertura) · navegador sem suporte a Notification não mostra nada · espera 3 segundos antes de convidar quando a permissão é padrão · permissão já concedida: nunca convida … |
| `src/components/notifications/NotificationCenter.cobertura.test.tsx` | 15 | NotificationCenter (cobertura) · sem alertas não mostra contador no sino · mostra o contador exato de não lidos · limita o contador a 9+ … |
| `src/lib/conflitoVersao.test.ts` | 15 | assertAtualizou · lanca quando nenhuma linha foi afetada · nao lanca quando a linha foi afetada · nao lanca quando o update nao pediu count … |
| `src/lib/gateMfa.test.ts` | 15 | decidirGateMfa · exige o segundo fator quando a conta tem fator e a sessão está em aal1 · libera quando a sessão já está em aal2 · libera conta sem 2FA configurado (nextLevel aal1) … |
| `src/lib/supabaseEnv.test.ts` | 15 | limparValorEnv · remove as aspas duplas que a Vercel gravou dentro do valor · remove aspas simples e espacos em volta · remove barra final que duplicaria a barra das edge functions … |
| `src/pages/Despachos.test.tsx` | 15 | mover entrega de status (Despachos) · transicao permitida com count 1: um update com a versao lida, sucesso e a fila e recarregada · sem destino unico (despachado): nao oferece o botao e nao escreve · count 0 (registro alterado por outro usuario): recusa com a mensagem de conflito, sem anunciar sucesso … |
| `src/pages/Transportadoras.lista.cobertura.test.tsx` | 15 | Transportadoras — estados e listagem · enquanto carrega nao mostra totais nem cartoes · erro na consulta mostra o estado de erro com a mensagem · lista vazia oferece o caminho para as rotas por transportadora … |
| `tests/contracts/ai-logistics-assistant-texto.spec.ts` | 15 | parseAssistantRequest · aceita o pedido mínimo e assume histórico vazio e stream desligado · apara espaços das pontas da pergunta · mantém o alias prompt aceito pelo app antigo … |
| `tests/contracts/evolution-whatsapp-envio.spec.ts` | 15 | parseSendTextRequest · aceita o envio real do hook com instance da lista e E.164 · aceita telefone com DDI sem o + e recusa o que não é E.164 · recusa telefone curto, com máscara ou com letras em vez de normalizar … |
| `tests/contracts/rodonaves-endereco-cep.spec.ts` | 15 | normalizacao do CEP · aceita mascara e numero · recusa tamanho diferente de 8 · traducao do endereco por fonte … |
| `tests/fuzzing/edge-functions.spec.ts` | 15 | requireString sob entrada hostil · só aceita string não vazia; o resto vira ValidationError · o erro aponta o campo culpado · respeita minLength, maxLength e pattern … |
| `src/components/dashboard/LogisticsMapWidget.filtros.cobertura.test.tsx` | 14 | LogisticsMapWidget - lista, busca e filtros · mostra skeleton e nada do painel enquanto carrega · lista só remessas com coordenadas e conta ativos/filtrados · mostra estado vazio sem remessas … |
| `src/components/freight/FreightTableManager.test.tsx` | 14 | FreightTableManager · abre a tabela existente no formulario e salva pela acao de edicao · sem onEdit nao mostra a acao de editar (tela de leitura segue igual) · exportar CSV monta o arquivo com as tabelas da lista … |
| `src/components/security/SecurityOverviewPanel.regression.test.ts` | 14 | SecurityOverviewPanel — score computation · baseline score is 50 with no signals and MFA disabled · MFA adds 20 points · trusted-devices ratio adds up to 10 rounded … |
| `src/hooks/common/useMediaQuery.test.ts` | 14 | useMediaQuery · devolve false quando a media query nao casa · devolve true quando o navegador diz que a media query casa · assina o evento change da query consultada … |
| `src/hooks/logistics/useLogisticaReversaReal.cobertura.test.tsx` | 14 | useVinculosReversa · desabilitado nao consulta nada · habilitado carrega clientes e entregas ativos ordenados · data nula vira lista vazia … |
| `src/hooks/logistics/useRuleExecutionLogs.test.ts` | 14 | useRuleExecutionLogs · abre em  · pagina por faixa com ordenacao estavel (created_at + id) · no filtro  … |
| `tests/contracts/cotacao-whatsapp-empresa.spec.ts` | 14 | evolution-whatsapp: list_instances · devolve a lista fechada de conexões da empresa · não devolve a URL nem a chave da Evolution · fica depois do requireRole, que já barra anônimo … |
| `tests/contracts/rodonaves-openapi.spec.ts` | 14 | extracao das chamadas · encontra as chamadas do gateway · le as chaves de query enviadas · gateways versionados … |
| `src/components/coletas/PickupDetailsDialog.abas.test.tsx` | 13 | PickupDetailsDialog — abas · conferência concluída relê a coleta e volta para os detalhes · o upload do comprovante recebe a coleta e relê ao terminar · aba RTE só existe para transportadora Rodonaves … |
| `src/components/search/GlobalSearch.cobertura.test.tsx` | 13 | GlobalSearch · comeca fechado e o botao abre o dialogo · Ctrl+K alterna e o listener sai ao desmontar · digitar no campo repassa para setQuery … |
| `src/hooks/common/useNavigationHistory.test.tsx` | 13 | NavigationProvider · resolve o rotulo pelo registro de rotas · na raiz nao oferece voltar · fora da raiz oferece voltar mesmo sem pilha (deep link) … |
| `src/hooks/data/useRealtime.test.tsx` | 13 | isRealtimePublished · reconhece as 5 tabelas da publication do banco oficial · não reconhece as que o código assina mas não recebem evento · useRealtime — fallback de polling … |
| `src/hooks/integrations/useContractHealth.test.ts` | 13 | mapearResumo · sem rejeição → situação ok · rejeição de parceiro → alerta, com o número real · o caso medido em produção: 1512 inválidos, todos da sonda → ruído, não alarme … |
| `src/hooks/logistics/useSLANotifications.cobertura.test.tsx` | 13 | requestNotificationPermission · devolve denied quando o navegador nao suporta notificacoes · repassa a resposta do navegador quando suportado · devolve denied quando o pedido de permissao lanca erro … |
| `src/hooks/logistics/useTrackingAlerts.test.ts` | 13 | mapearAlerta · troca nº de pedido vazio por rótulo em vez de célula em branco · converte coordenada numeric vinda como texto e aceita ausência · trata resolved NULL como não resolvido … |
| `src/hooks/security/useGeoBlockingRules.test.tsx` | 13 | validarRegraGeo · aceita regra válida · recusa código que não tem 2 letras · recusa nome vazio, tipo inválido e descrição longa … |
| `src/hooks/system/useNexusHealth.cobertura.test.tsx` | 13 | useNexusHealth · estado inicial e unknown, sem medicoes · primeira medicao com todos os checks ok vira healthy e grava latencia >= 1 · a sonda de latencia usa canal unico e o remove ao confirmar … |
| `src/hooks/ui/useOnboarding.cobertura.test.tsx` | 13 | useOnboarding — progresso e mutacoes · expoe as 6 etapas fixas e deriva o percentual do progresso salvo · onboarding concluido (completed_at preenchido) marca isCompleted · usuario novo (sem registro) cria o progresso e abre o assistente … |
| `src/lib/rodonaves/fallbackNotice.test.ts` | 13 | extractFallbackNotice · devolve null quando a rota principal respondeu · acha o aviso dentro de data · marca blocked quando nenhuma alternativa existia … |
| `src/pages/RastreamentoMotorista.cobertura.test.tsx` | 13 | RastreamentoMotorista (cobertura) · sem pedido selecionado mostra o convite e nao rastreia · lista os pedidos com cliente e usa o numero da coleta como fallback · erro na consulta de pedidos deixa a lista vazia sem quebrar a tela … |
| `tests/contracts/secure-store-cors.spec.ts` | 13 | secure-store: CORS resolvido pela origem da requisicao · nao tem mais o curinga de CORS escrito a mao · usa o helper compartilhado, nao a constante estatica · resolve a origem antes do preflight, senao o OPTIONS sai sem CORS … |
| `tests/contracts/webhook-status-input.spec.ts` | 13 | webhook-status: entrada validada (etapa 147 / B-04) · preserva os campos de data em notify_status_change · aceita entity=coleta e preserva numero_coleta · recusa entity fora da lista … |
| `src/components/coletas/PickupUpdatePayload.test.tsx` | 12 | PickupDialog — corpo do update de coleta · manda somente as colunas que a tela edita · conserva o travamento otimista: contagem exata e filtro pela versão lida · coleta sem versão (linha antiga) salva sem o filtro de versão … |
| `src/components/common/ResponsiveTable.test.tsx` | 12 | ResponsiveTable — etapa 165 (tablet) · no tablet a tabela esconde as colunas de prioridade 2 · no desktop todas as colunas de prioridade 1 e 2 aparecem · ResponsiveTable — etapa 164 (puxar para atualizar) … |
| `src/components/freight/FreightTableManager.cobertura.test.tsx` | 12 | FreightTableManager - cobertura de fluxos · cria uma tabela: Criar só habilita com transportadora e estado e envia o payload completo · depois de criar, o formulário volta aos valores padrão · edição: alterar campos e salvar envia os novos valores para onEdit … |
| `src/components/pwa/UpdatePrompt.cobertura.test.tsx` | 12 | UpdatePrompt (cobertura) · sem suporte a service worker não renderiza nada · sem atualização encontrada o aviso não aparece · nova versão instalada com app controlado mostra o aviso … |
| `src/components/transportadoras/NormalizationMapping.cobertura.test.tsx` | 12 | NormalizationMapping · renderiza com a configuração padrão (IA como estratégia) · usa initialConfig quando informado · esconde o prompt de IA quando a estratégia é somente regex … |
| `src/features/db-observability/hooks/useSystemIntegrityLogs.test.ts` | 12 | idDaEntidade · lê entity_id do metadata e ignora o resto · devolve null quando o metadata não traz entity_id utilizável · mapearReparo … |
| `src/hooks/data/useDocumentUpload.test.ts` | 12 | useDocumentUpload — guardas antes de tocar o storage · recusa arquivo maior que o limite sem chamar o storage · recusa MIME fora da lista sem chamar o storage · recusa cabeçalho que não corresponde ao MIME declarado … |
| `src/hooks/logistics/useConciliacao.mutacoes.cobertura.test.tsx` | 12 | useConciliacao.autoMatch · concilia por referencia ou valor, marca divergencia e atualiza os totais · sem nenhum casamento nao faz upsert mas ainda recalcula os totais · sem itens pendentes avisa o usuario e nao grava … |
| `src/hooks/logistics/useSmartAlerts.cobertura.test.tsx` | 12 | useSmartAlerts prazos criticos · coleta com mais de 48h vira alerta de erro com toast de 8s · consulta so coletas ativas, nao excluidas, limitadas a 500 · coleta entre 40h e 48h vira prazo critico com toast de aviso de 5s … |
| `src/lib/execucaoRelatorioAgendado.test.ts` | 12 | formatarDataHoraBR · formata em pt-BR no fuso de Brasília · devolve null para vazio ou data inválida · minutosDeAtraso … |
| `src/lib/featureFlagValue.test.ts` | 12 | readNumericFlag · lê o número do metadata · aceita número em string · cai no fallback quando a flag não existe … |
| `src/pages/IntegracaoBitrix.config.cobertura.test.tsx` | 12 | IntegracaoBitrix — Abrir CRM · sem URL de webhook informada avisa em vez de abrir o CRM · com URL digitada abre somente o dominio, em nova aba segura · IntegracaoBitrix — webhook … |
| `tests/contracts/carrier-suite-comum.spec.ts` | 12 | suíte comum: registro · todo adaptador registrado tem slug único e rótulo · nenhum adaptador declara operação fora do contrato · os adaptadores com edge instalada declaram ao menos cotação e rastreio … |
| `tests/contracts/gate-mfa.spec.ts` | 12 | portão de 2FA · o portão é um só, no ProtectedRoute: a tela de login não tem 2FA próprio · ProtectedRoute consulta o portão e mostra o MFAVerify · cancelar o segundo fator encerra a sessão (não deixa AAL1 vivo) … |
| `tests/contracts/melhor-envio-cotacao.spec.ts` | 12 | melhor-envio-api: corpo da cotação (etapa 151 / B-04) · aceita o payload do painel e normaliza os CEPs para 8 dígitos · recusa cotação sem CEP de destino, nomeando o campo · recusa CEP que não tem 8 dígitos … |
| `tests/contracts/mfa-aal2-helper.spec.ts` | 12 | exigir_aal2() — regra de decisão · é SECURITY DEFINER com search_path fixo (policy roda como authenticated, auth.mfa_factors não é legível) · sem sessão devolve false — o chamador decide pelo auth.uid() · lê o aal da sessão do JWT, com aal1 como padrão quando o claim falta … |
| `tests/contracts/notificacoes-realtime-agrupado.spec.ts` | 12 | Notificacoes: tempo real agrupado (etapa 216 / P-02) · a tela mantem o tempo real e nao recarrega a listagem por aviso · o payload do tempo real traz a linha — e por isso o update pode ser pontual · acumula a rajada numa janela de 300 a 500 ms … |
| `tests/contracts/ri[REDACTED].spec.ts` | 12 | avaliarClima · nao cria zona quando o clima esta seguro · nao cria zona quando o clima nao esta disponivel · escala por chuva: media, alta e critica … |
| `tests/contracts/rodonaves-health-gateways.spec.ts` | 12 | paths do health-check por gateway · cobre os sete gateways em operacao · cotacao usa /webapi/healthcheck · clientes usa /webapi/healthcheck … |
| `tests/contracts/rodonaves-webhook-status.spec.ts` | 12 | status do webhook Rodonaves · codigo 1 e transferencia, nunca entregue · codigo 6 e a entrega real · codigo 3 e saida para entrega … |
| `src/components/coletas/PickupConferenceResponsavel.test.tsx` | 11 | PickupConference — responsável pelo recebimento · grava o nome do perfil de quem fechou a conferência · sem nome no perfil, cai para o e-mail do usuário · sem perfil e sem usuário, grava nulo em vez de string vazia … |
| `src/hooks/common/useBulkActions.test.ts` | 11 | useBulkActions — selection state · toggle adds and removes an id idempotently · selectAll captures every id; clearSelection resets to empty · useBulkActions — mutation dispatch … |
| `src/hooks/integrations/useAutomationAuditLogs.test.ts` | 11 | identificadoresDoPayload · extrai só identificadores e descarta dado pessoal do payload · cai para status e numero_entrega quando os campos preferidos faltam · não quebra com payload ausente ou de outro tipo … |
| `src/hooks/logistics/useBoxManagement.cobertura.test.tsx` | 11 | useBoxManagement leitura e montagem dos boxes · monta 16 boxes vazios quando nao ha entregas · ocupa o box pela numeracao com zero a esquerda e separa as pendentes · consulta apenas entregas ativas nos status de expedicao … |
| `src/hooks/security/useReceiptAudit.test.ts` | 11 | rótulos PT-BR · traduz upload e OCR e mantém o valor desconhecido · mapearRegistro · falha é só upload_status failed; error_message de OCR não conta … |
| `src/lib/mensagensErro.test.ts` | 11 | mensagemDeFalha (etapas 108-110) · sem conexão manda verificar a rede · tempo esgotado pede para aguardar · falha do servidor e do sistema, não da conexão do usuário … |
| `src/lib/predictions/mitigationRecommender.test.ts` | 11 | scoreImpact / priorityFromScore · bucket dominante recebe score 100 · bucket vazio recebe score 0 · bordas de prioridade são estáveis … |
| `src/lib/rodonaves/taxableWeight.test.ts` | 11 | resolveCubageFactor · usa o fator informado pela RTE · cai no padrão de mercado quando o fator é inválido · cubicWeightKg … |
| `tests/contracts/accuracy-meta-consulta-unica.spec.ts` | 11 | useAccuracyMetaCycle: uma consulta a notifications (etapa 217, P-03) · nao consulta notifications dentro do laco por transportadora · busca o historico uma vez, antes do laco · traz so o campo usado e com teto ordenado … |
| `tests/contracts/carrier-adapter.spec.ts` | 11 | contrato CarrierAdapter (etapa 025) · declara as oito operações do plano · recusa adaptador que declara operação sem handler · recusa handler de operação não declarada … |
| `tests/contracts/lalamove-tracking-id.spec.ts` | 11 | lalamove-tracking: identificador de rastreio (etapa 152 / B-04) · aceita o orderId que a Lalamove devolve · aceita identificador com hífen e sublinhado dentro do teto · recusa chamada sem orderId … |
| `tests/contracts/rodonaves-malha-cobertura.spec.ts` | 11 | parametros da malha · manda endereco decomposto do destino · omite os CNPJs quando nao ha nenhum · leitura da malha … |
| `tests/contracts/rodonaves-token-cache.spec.ts` | 11 | politica de token · TTL de 4h50 (300 min menos 10 de folga) · chave e por gateway, sem esquema nem barra final · token com menos de 10 min restantes ja nao serve … |
| `tests/contracts/travamento-otimista.spec.ts` | 11 | travamento otimista nos formulários de registro inteiro · pede a contagem de linhas afetadas · filtra pela versão lida, e só quando existe versão · confere a contagem antes de dar o salvamento como feito … |
| `src/components/coletas/PickupDetailsDialog.custo.test.tsx` | 10 | PickupDetailsDialog — conflito na troca de status · zero linhas afetadas avisa o conflito e relê a coleta sem registrar sucesso · PickupDetailsDialog — lançar custo real · aceita vírgula decimal, arredonda a centavos e grava com o filtro de versão … |
| `src/components/coletas/PickupDialog.test.tsx` | 10 | PickupDialog — criar coleta · entrada valida: um insert com os campos obrigatorios e a tela e avisada · Manifesto_ID e · campo obrigatorio ausente: rejeita antes do insert … |
| `src/components/common/ErrorState.test.tsx` | 10 | ErrorState (etapa 112) · mostra o que falhou e oferece tentar de novo · oferece caminho alternativo quando informado · sem retry nem alternativa mostra so a explicacao … |
| `src/components/reports/ScheduledReportsManager.formulario.test.tsx` | 10 | ScheduledReportsManager — criar agendamento · sem destinatario preenchido avisa e nao grava · destinatario so com espacos conta como vazio · cria com os padroes, descarta destinatarios vazios e fecha o dialogo … |
| `src/components/ui/skeleton.test.tsx` | 10 | Skeleton · converte width e height numericos em px e preserva os demais estilos · mantem width e height textuais como vieram · aplica a classe da variante e da animacao escolhidas … |
| `src/hooks/common/useFilters.test.ts` | 10 | useFilters · sem filtro devolve tudo e hasActiveFilters é false · busca ignora maiúscula e varre os campos configurados · busca sem resultado devolve lista vazia, não a lista inteira … |
| `src/hooks/common/useServerPagination.test.ts` | 10 | useServerPagination (etapa 202) · na pagina 1 pede a faixa 0..pageSize-1 · setPage vira a faixa da pagina pedida · total e totalPages vem do count do servidor, nao de rows.length … |
| `src/hooks/logistics/logisticaReversaForm.test.ts` | 10 | parseValorEstorno · vazio vira null (sem estorno) · aceita %s · rejeita %s … |
| `src/hooks/logistics/useLalamoveTrackingFlag.test.tsx` | 10 | useLalamoveTracking — flag realtime-tracking-lalamove · com a flag ligada, o rastreio consulta a Lalamove · com a flag desligada, o rastreio conta como inativo · com a flag desligada, nenhuma consulta sai e nada é gravado … |
| `src/hooks/ui/useQRScanner.frames.cobertura.test.tsx` | 10 | useQRScanner - leitura de frames · lê um código, chama onScan, guarda o resultado e para (modo simples) · frame sem código reagenda o próximo quadro sem chamar onScan · vídeo ainda sem dados suficientes só reagenda … |
| `src/lib/alertaCustoValidacao.test.ts` | 10 | alertaParaForm · converte o alerta em texto editável, com nulos viram vazio · validarAlertaCusto · aceita alerta global e grava nulo no que o tipo não usa … |
| `src/lib/formatters.robustez.test.ts` | 10 | entrada nao numerica nao vaza para a tela · NaN e Infinity viram o mesmo traco do vazio em moeda, numero e percentual · NaN em duracao nao cai mais no ramo de horas · duracao fracionaria arredonda em vez de escrever ponto decimal … |
| `src/lib/storageUrl.test.ts` | 10 | extrairCaminhoStorage · separa bucket e caminho de URL assinada · decodifica o caminho (espaços e acentos) · devolve null para vazio ou URL que não é do storage … |
| `src/pages/Transportadoras.editar.cobertura.test.tsx` | 10 | Transportadoras — editar · carrega o cadastro no formulario com padroes para campos nulos · carrega valores existentes como texto · salvar atualiza pelo id com travamento por versao e estampa a data ao homologar … |
| `tests/contracts/carrier-idempotency.spec.ts` | 10 | chaveDeEscrita (etapa 029) · payload igual em ordem diferente de chaves gera a mesma chave · payload diferente gera chave diferente · chave informada pelo chamador vence o hash do corpo … |
| `tests/contracts/link-rastreio-entrega.spec.ts` | 10 | modal de despachos grava o rastreio · valida pelo lib compartilhado antes de escrever no banco · o campo tem rótulo acessível e botão de abrir o link gravado · o texto digitado é derivado da entrega aberta, sem useEffect … |
| `tests/contracts/notificacao-status-cliente.spec.ts` | 10 | trigger entregas_notify_client_status · dispara so quando o status muda · chama a function por pg_net com secret interno · falha de enfileiramento nao derruba o UPDATE da entrega … |
| `tests/contracts/rodonaves-prazo-cotacao.spec.ts` | 10 | prazo derivado da cotacao · conta dias uteis a partir do dia seguinte · pula o fim de semana no meio do prazo · prazo invalido nao inventa data … |
| `tests/security/integrations-access.spec.ts` | 10 | pré-condição · o Supabase está alcançável (obrigatório na CI) · Integração: freight_webhooks — RLS · SELECT anônimo é vazio (secret_key protegido) … |
| `src/components/alertas/EditarAlertaCustoDialog.test.tsx` | 9 | EditarAlertaCustoDialog · não renderiza nada com alerta nulo · abre preenchido com os valores atuais do alerta · envia o payload validado com o id do alerta … |
| `src/components/automation/RuleExecutionLogs.test.tsx` | 9 | RuleExecutionLogs · abre pedindo somente as falhas · mostra estado de carregando · mostra vazio proprio do filtro de falhas … |
| `src/components/coletas/PickupReceiptUpload.test.tsx` | 9 | PickupReceiptUpload · sobe o arquivo na pasta coletas/ e grava a URL assinada na ficha · recusa arquivo que nao e imagem nem PDF, sem tocar no storage · nao grava nada na ficha quando o upload falha … |
| `src/components/map/TacticalTerminal.cobertura.test.tsx` | 9 | TacticalTerminal · começa fechado, só com o botão do terminal · busca os 50 logs mais recentes de nexus_tactical_logs · abre o terminal e lista as entradas em ordem cronológica … |
| `src/components/reports/ScheduledReportsManager.cobertura.test.tsx` | 9 | ScheduledReportsManager — estados da lista · carregando mostra esqueletos e nao mostra o estado vazio · sem agendamentos mostra o vazio e o botao abre o dialogo de criacao · cartao mostra nome, frequencia, horario, destinatarios e status ativo … |
| `src/components/shipping/DeliveryReceiptUploadOcrFlag.test.tsx` | 9 | DeliveryReceiptUpload — flag ocr_comprovante_enabled · com a flag ligada, chama o OCR · com a flag desligada, salva o comprovante e NÃO chama o OCR · flag ausente não desliga o OCR … |
| `src/components/shipping/RecebedorBaixaDialog.test.tsx` | 9 | RecebedorBaixaDialog · não confirma com o nome vazio e mostra o erro · não confirma só com espaços · confirma com o nome aparado … |
| `src/components/ui/command.cobertura.test.tsx` | 9 | Command · renderiza input, grupos, itens e atalho · filtra itens ao digitar e mostra o vazio sem resultado · clicar em um item chama onSelect com o valor dele … |
| `src/hooks/auth/useDeviceSessions.test.ts` | 9 | useDeviceSessions — contrato de revogação · desconectar outras usa signOut({ scope:  · a sessão deste navegador é identificada por id guardado localmente · o insert devolve o id da linha (select/single) para poder guardá-lo … |
| `src/hooks/common/useSorting.test.ts` | 9 | useSorting · sem ordenação devolve a lista original · toggleSort cicla asc → desc → sem ordenação · trocar de coluna começa em asc … |
| `src/hooks/logistics/useBoxManagement.acoes.cobertura.test.tsx` | 9 | useBoxManagement.toggleCrossDocking · liga o cross-docking com contagem exata e avisa · count 0 (RLS) vira erro explicito · erro do banco e repassado … |
| `src/hooks/logistics/useMapIntelligence.cobertura.test.tsx` | 9 | useMapIntelligence · consulta entregas ativas dos ultimos 30 dias · sem linhas: SLA nulo, contadores zerados e 10 pontos de tendencia · calcula SLA so com finalizadas que tem previsao e data efetiva … |
| `src/hooks/rodonaves/useGatewayHealth.test.ts` | 9 | aggregateUptime · retorna vazio para histórico vazio · calcula uptime percentual corretamente · separa métricas por gateway … |
| `src/lib/ocrComprovante.test.ts` | 9 | estadoOcrDaResposta · erro da invocação vira failed · resposta da edge com implemented=false vira not_implemented · sucesso sem implemented=false vira processed … |
| `src/lib/requestId.test.ts` | 9 | requestId: correlação das chamadas de edge function · gera um id diferente a cada chamada · reconhece só a URL de edge function · manda x-request-id em toda chamada de edge function … |
| `src/lib/predictions/whatIfCompare.test.ts` | 9 | compareScenarios — base · calcula deltas simples e vencedor por OTIF · empate em OTIF → desempata por confiança · empate total → tie … |
| `src/lib/predictions/whatIfSimulator.test.ts` | 9 | simulateWhatIf — comportamento base · retorna projeção neutra sem seleção · usa Δ histórico quando measured>0 · usa estimativa conservadora quando sem histórico … |
| `src/pages/FretesInternos.escritaSilenciosa.test.tsx` | 9 | FretesInternos: escrita que o RLS filtra · excluir com count 0 avisa falha e nao diz que excluiu · excluir com count 1 segue o caminho feliz · editar com count 0 avisa falha e nao diz que atualizou … |
| `supabase/functions/_shared/requestId.test.ts` | 9 | gerarRequestId devolve uuid distinto a cada chamada · requestIdDe reaproveita o id recebido do cliente · requestIdDe gera um id quando o header não vem · requestIdDe recusa id fora do formato (JSON falso na linha de log) … |
| `tests/contracts/ci-secdef.spec.ts` | 9 | gate de justificativa em SECURITY DEFINER (07-15) · reprova migration nova com SECURITY DEFINER sem justificativa · aprova migration com o marcador de justificativa · isenta migration listada no baseline, mas so quando ela existe … |
| `tests/contracts/event-key.spec.ts` | 9 | buildEventKey (etapa 138, achado B-02) · o mesmo evento gera sempre a mesma chave · descarta partes vazias e devolve null quando nada identifica o evento · sem identificador, entra o hash do corpo - deterministico, nunca aleatorio … |
| `tests/contracts/flag-importacao-massa.spec.ts` | 9 | flag bulk_import_enabled: estado da tela · bloqueia e avisa quando a flag esta desligada · libera quando a flag esta ligada · flag ausente nao desliga a importacao … |
| `tests/contracts/flag-rastreio-publico.spec.ts` | 9 | flag public_tracking_enabled: aviso da tela · avisa que a consulta esta desativada quando a flag esta desligada · mantem o aviso de codigo nao encontrado quando a consulta esta ligada · trata estado desconhecido como consulta ligada … |
| `tests/contracts/ingest-biosync-input.spec.ts` | 9 | ingest-biosync: heart_rate validado (etapa 148 / B-04) · aceita leitura válida e preserva os campos do contrato · aceita os limites fisiológicos 20 e 300 · recusa texto no batimento em vez de decidir o alerta por coerção … |
| `tests/contracts/invoke-function-timeout.spec.ts` | 9 | invokeFunction · chama o gateway do projeto com o token de serviço e devolve o corpo · não repete a barra quando a URL já termina em / · devolve ok:false com status quando a função responde erro … |
| `tests/contracts/kpi-benchmark-consulta-unica.spec.ts` | 9 | useKPIBenchmark: uma consulta por tabela (etapa 220 / P-03) · faz exatamente 3 consultas — uma por tabela — e nao 18 · as tres consultas cobrem os seis meses de uma vez, com teto proporcional · a consulta de ocorrencias tambem ganhou teto (achado A-01) … |
| `tests/contracts/lalamove-api-route.spec.ts` | 9 | lalamove-api: path/method por lista fechada (etapa 149 / B-04) · aceita as quatro rotas que o app usa e monta o caminho da Lalamove · tolera barra final, espaços e o prefixo /v3 sem aceitar caminho novo · recusa verbo que não é o da rota, mesmo com caminho válido … |
| `tests/contracts/rodonaves-webhook-erro-generico.spec.ts` | 9 | rodonaves-webhook: erro generico na resposta ao webhook · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 para a Rodonaves reenviar · nao engole o evento: o catch nao responde 2xx nem finge sucesso … |
| `tests/contracts/smart-carrier-selection-input.spec.ts` | 9 | smart-carrier-selection: entrada validada (etapa 146 / B-04) · normaliza a UF para maiúscula e mantém o peso numérico · aceita peso 0 (limite inferior válido) sem confundir com ausente · rejeita peso não numérico em vez de calcular com NaN/0 … |
| `tests/contracts/tags-entrega.spec.ts` | 9 | editor de etiquetas no modal de despachos · usa o vocabulário e a regra do lib, não lista própria · grava o array na entrega aberta · o botão informa estado ligado/desligado para leitor de tela … |
| `src/components/common/FilterBar.test.tsx` | 8 | FilterBar · chama onSearchChange com o texto digitado · só mostra o botão de limpar busca quando há texto · renderiza o select de status só quando statusOptions e onStatusChange existem … |
| `src/components/freight/FreightTableManager.csv.cobertura.test.tsx` | 8 | FreightTableManager - exportar e importar CSV · exporta o CSV na ordem exibida, com cabeçalho e nome do arquivo · Importar CSV abre o seletor de arquivo · importar arquivo vazio avisa e não cria nada … |
| `src/components/layout/MobileQuickActions.cobertura.test.tsx` | 8 | MobileQuickActions · fechado mostra so o botao flutuante, sem as acoes · clicar no botao abre as 4 acoes e clicar de novo fecha · clicar no fundo escurecido fecha o menu … |
| `src/components/security/GeoBlockingRulesList.test.tsx` | 8 | GeoBlockingRulesList · mostra carregando, erro e vazio · lista a regra e alterna o status · cria nova regra pelo formulário e valida o código … |
| `src/components/ui/dropdown-menu.cobertura.test.tsx` | 8 | DropdownMenu · nao mostra o conteudo enquanto fechado · aberto mostra rotulo, grupo, itens, separador e atalho · clicar em um item dispara onSelect … |
| `src/features/telemetria/calcularIndicadores.test.ts` | 8 | calcularIndicadores · agrupa o Voltar por tela e controle, do maior para o menor · mede abandono e conclusao de cada fluxo pelas telas visitadas · conta repeticao de clique e erro por campo … |
| `src/features/telemetria/comparacaoEtapas.test.ts` | 8 | variacao · calcula o percentual e assume sem base quando antes e zero · eventosNaJanela · inclui o inicio e exclui o fim … |
| `src/features/telemetria/marcos.test.ts` | 8 | resumirLinhaDeBase · fecha os numeros da semana em um retrato · nao inventa numero quando nao ha evento · paraMarco … |
| `src/hooks/analytics/useDashboardWidgets.test.tsx` | 8 | useDashboardWidgets · comeca no layout padrao, com os mesmos widgets ativos · adicionar widget grava no layout, abaixo do ultimo, e some da lista de disponiveis · widget ja ativo ou id desconhecido nao mexem no layout … |
| `src/hooks/common/usePagination.test.ts` | 8 | usePagination · recorta a primeira página com o tamanho pedido · última página devolve só o resto · não passa dos limites com next/prev … |
| `src/hooks/gamification/useRewardDeliveries.test.tsx` | 8 | useRewardDeliveries · separa pendentes (purchased/pending) de entregues e resolve nomes · não consulta nada quando desabilitado (não admin) · marca como entregue com count exact, autor e observação aparada … |
| `src/hooks/logistics/useClimaAtual.test.ts` | 8 | useClimaAtual · chama get-weather-data com lat/lon e devolve o clima · nao consulta sem coordenada (vazio) · nao consulta coordenada fora da faixa (seguranca) … |
| `src/hooks/logistics/useDelayPredictionFlag.test.tsx` | 8 | useDelayPrediction — flag ai_predictions_enabled · com a flag ligada, a análise chama a edge function · com a flag desligada, nenhuma chamada de IA sai · enquanto as flags carregam, nenhuma chamada de IA sai … |
| `src/hooks/logistics/useSLANotifications.navegador.cobertura.test.tsx` | 8 | useSLANotifications notificacao do navegador e limpeza · clicar na notificacao foca a janela, fecha e vai ao painel de SLA · fecha a notificacao sozinha apos 30 segundos · ao desmontar fecha notificacao e contexto de audio pendentes … |
| `src/hooks/notifications/useWhatsAppNotification.test.tsx` | 8 | useWhatsAppNotification · alerta de coleta manda coleta_id para a edge function · mensagem avulsa leva template e variaveis · erro de transporte volta como falha e avisa na tela … |
| `src/lib/bitrixFieldMapping.test.ts` | 8 | bitrixFieldMapping · owner_id vira numero (a edge ignora texto) · rejeita owner_id %s · rejeita chave invalida e valor vazio … |
| `src/lib/entregaRecebedor.test.ts` | 8 | validarRecebedor · aplica trim · recusa vazio e só espaços · aceita exatamente o máximo e recusa acima dele … |
| `src/lib/mapFallback.test.ts` | 8 | deslocamentoEstavel · devolve sempre o mesmo ponto para a mesma entrega · separa entregas diferentes no mesmo estado · mantem o marcador dentro do raio de dispersao … |
| `src/lib/queryConfig.test.ts` | 8 | QUERY_STALE_TIME · vai do mais volátil ao mais estável, sem inversão · todos os valores são milissegundos positivos · nenhum staleTime passa de 5 minutos (dado logístico envelhece) … |
| `src/lib/predictions/mitigationROI.test.ts` | 8 | mitigationROI · retorna relatório vazio sem registros · ignora ações não concluídas · calcula avg/best/worst e taxa de sucesso … |
| `src/lib/predictions/whatIfScenarios.test.ts` | 8 | whatIfScenarios · retorna lista vazia quando storage está vazio ou corrompido · salva um cenário e recupera na lista · rejeita salvar sem nome ou sem seleção … |
| `src/pages/Clientes.escritaSilenciosa.test.tsx` | 8 | Clientes: escrita que o RLS filtra · excluir com count 0 avisa falha e nao diz que foi para a lixeira · excluir com count 1 segue o caminho feliz · editar com count 0 avisa falha e nao diz que atualizou … |
| `src/pages/Fornecedores.escritaSilenciosa.test.tsx` | 8 | Fornecedores: escrita que o RLS filtra · excluir com count 0 avisa falha e nao diz que foi para a lixeira · excluir com count 1 segue o caminho feliz · editar com count 0 avisa falha e nao diz que atualizou … |
| `src/pages/LojaRecompensas.resgate.cobertura.test.tsx` | 8 | LojaRecompensas — dialogo e resgate (ramos adicionais) · o dialogo mostra item e preco e Cancelar fecha sem resgatar · resgate com sucesso invalida saldo, catalogo e historico e fecha o dialogo · usuario nao autenticado recebe erro e nada e chamado no banco … |
| `src/pages/Transportadoras.cadastrar.cobertura.test.tsx` | 8 | Transportadoras — cadastrar · abrir pelo botao poe ?nova-transportadora na URL e Cadastrar exige razao e fantasia · grava o cadastro com nota e prazo normalizados, avisa e fecha o modal · nota ausente vira 0 e prazo ausente vira nulo; negativos viram 0 … |
| `tests/contracts/carrier-webhook-entrada-persistente.spec.ts` | 8 | etapa 288: a falha do webhook de entrada tem destino persistente · o catch grava uma linha identificando o receptor · a gravacao tem try/catch proprio e nao derruba o webhook · nao engole o evento: a resposta continua 500 e sem fingir sucesso … |
| `tests/contracts/db-health-weekly-report-erro-provedor.spec.ts` | 8 | db-health-weekly-report: erro do provedor nao sai no relatorio · a resposta do provedor nao vira mensagem da excecao · o corpo do provedor vai para o log, com o status e corte de tamanho · o texto do provedor nao entra na mensagem nem no log do catch … |
| `tests/contracts/executive-metrics-consulta-unica.spec.ts` | 8 | useExecutiveMetrics: uma consulta por tabela (etapa 221 / P-03) · faz exatamente 3 consultas — uma por tabela — e nao 18 · as tres consultas cobrem os seis meses de uma vez, com teto proporcional · repete os seis meses do codigo anterior, campo por campo, com as bordas do mes … |
| `tests/contracts/ingest-biosync-dedupe.spec.ts` | 8 | ingest-biosync: dedupe da telemetria (etapa 199, B-08) · usa o helper compartilhado em vez de dedupe proprio · a chave vem de identificadores estaveis e do horario DO EVENTO · sem horario de evento a identidade e o hash do corpo, nao o fallback do helper … |
| `tests/contracts/lalamove-webhook-erro-generico.spec.ts` | 8 | lalamove-webhook: erro generico na resposta ao webhook · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 para a Lalamove reenviar · nao engole o evento: o catch nao responde 2xx nem finge sucesso … |
| `tests/contracts/nexus-webhook-receiver-erro-generico.spec.ts` | 8 | nexus-webhook-receiver: erro generico na resposta ao webhook · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 para haver reenvio · nao engole o evento: o catch nao responde 2xx nem finge sucesso … |
| `tests/contracts/push-send-timeout.spec.ts` | 8 | push-send: tempo limite no envio ao provedor de push (etapa 200, B-09) · passa tempo limite explicito em cada envio · usa o mesmo valor do helper compartilhado de tempo limite · o estouro vira falha da inscricao, nao do lote … |
| `tests/contracts/push-service-worker.spec.ts` | 8 | service worker de push sobrevive ao build · os handlers de push moram em public/push-sw.js, não em public/sw.js · push-sw.js trata push e notificationclick · o importScripts do push mora DENTRO do bloco workbox do VitePWA … |
| `tests/contracts/resend-email-contrato.spec.ts` | 8 | resend-email: contrato antes de gastar envio (etapa 150 / B-04) · aceita os três campos como os chamadores reais enviam · preserva lista de destinatários, validando cada endereço · recusa destinatário malformado em vez de deixar o Resend cobrar o erro … |
| `tests/contracts/rodonaves-api-erro-generico.spec.ts` | 8 | rodonaves-api: detalhe do parceiro so no log · apiGet nao repassa o corpo nem o status do parceiro na mensagem · apiGet registra gateway, caminho e status no log, com corte de tamanho · apiMutate faz o mesmo, identificando o metodo HTTP … |
| `tests/contracts/saude-servicos.spec.ts` | 8 | hook da saúde dos serviços · chama a edge function health · lê o corpo do 503 em vez de descartar como erro genérico · não insiste em retry: a tela tem botão de verificar … |
| `tests/contracts/scheduled-reports-fields.spec.ts` | 8 | scheduled-reports: allowlist do corpo (etapas 143-145) · descarta campos fora da allowlist e recusa user_id/id/timestamps vindos do corpo · update parcial só inclui o que o cliente enviou · normaliza os campos opcionais válidos e aceita null para limpar dia … |
| `tests/contracts/smart-carrier-selection-erro-generico.spec.ts` | 8 | smart-carrier-selection: erro generico na resposta da cotacao · a resposta de erro nao carrega a mensagem interna · o catch usa o helper da etapa 164, mantendo 500 · erro de validacao continua respondendo 400 com o campo, antes do 500 … |
| `tests/contracts/tracking-janela-obrigatoria.spec.ts` | 8 | useTrackingAnalytics: janela de datas obrigatoria (etapa 206, P-01) · recebe um objeto com from e to, sem parametros opcionais · aplica os dois filtros sem if · monta a queryKey com a janela em ISO … |
| `tests/security/rls-access.spec.ts` | 8 | pré-condição · o Supabase está alcançável (obrigatório na CI) · RLS · leitura anônima bloqueada em tabelas sensíveis · SELECT em ${table} retorna [] ou 401/403 … |
| `src/components/common/Pagination.test.tsx` | 7 | Pagination · não renderiza nada quando a lista está vazia · mostra o intervalo e a página atual · desabilita primeira/anterior quando não há página anterior … |
| `src/components/common/RedirecionarAntigo.test.tsx` | 7 | RedirecionarAntigo · leva o parametro da rota antiga para a rota nova · sem parametro na rota, nao inventa valor · REDIRECIONAMENTOS_ANTIGOS … |
| `src/components/logistics/ClimaAtualCard.test.tsx` | 7 | ClimaAtualCard · mostra estado vazio e nao chama a function sem coordenada exata · mostra carregando enquanto consulta · mostra o clima no sucesso … |
| `src/components/transportadoras/RotaFormDialog.test.tsx` | 7 | RotaFormDialog · edita os campos e envia os valores alterados · limpa campo opcional para undefined quando esvaziado · sem controle externo abre pelo gatilho proprio e fecha no cancelar … |
| `src/features/preferences/densidadeShell.test.ts` | 7 | densidade no shell (etapa 190) · padrão preserva exatamente o espaçamento anterior do shell · cada densidade produz um espaçamento distinto para o shell · escreve as variáveis do shell junto das variáveis de tabela … |
| `src/features/preferences/densityTokens.test.ts` | 7 | densityTokens · compacta aperta o padding e diminui a fonte · confortavel folga o padding e aumenta a fonte · padrao e valor desconhecido caem no standard … |
| `src/hooks/common/useCopiarLinkDaVisao.test.ts` | 7 | montarLinkDaVisao (etapa 185) · junta a origem com o caminho e os filtros · nao duplica barra na origem nem falta com o caminho · preserva localhost com porta … |
| `src/hooks/common/useDirtyDialogGuard.test.tsx` | 7 | useDirtyDialogGuard · Esc com formul\u00e1rio sujo pede confirma\u00e7\u00e3o em vez de fechar · Esc impede o fechamento nativo do modal · ao confirmar o descarte, o modal fecha … |
| `src/hooks/common/useGlobalSearch.test.tsx` | 7 | useGlobalSearch — etapa 135 · entrega aponta para o registro, não para a lista · coleta aponta para o registro · useGlobalSearch — telas do registro (etapa 136) … |
| `src/hooks/common/useLocalStorage.test.ts` | 7 | useLocalStorage · usa o valor inicial quando não há nada guardado · lê o que já está guardado · grava no localStorage ao setar … |
| `src/hooks/common/useSelection.test.ts` | 7 | useSelection · começa sem nada selecionado · toggle adiciona e remove · selectAll marca todos e isAllSelected vira true … |
| `src/hooks/data/usePrefetch.cobertura.test.tsx` | 7 | usePrefetch · prefetch de $rota consulta $tabela (limit $limite) e guarda em [$chave] · prefetch de $rota aplica staleTime $stale · ordena /envios e /coletas por created_at desc e /clientes por razao_social … |
| `src/hooks/gamification/useGamificationFlag.test.tsx` | 7 | useGamification — flag gamification_enabled · com a flag ligada, o XP continua sendo pago · com a flag desligada, a gamificação conta como inativa · com a flag desligada, nenhum XP ou moeda é pago … |
| `src/hooks/logistics/useConciliacaoFlag.test.tsx` | 7 | useConciliacao — flag financial_reconciliation_enabled · com a flag ligada, criar conciliação continua gravando · flag ausente no banco não desliga o módulo · com a flag desligada, o módulo conta como inativo … |
| `src/hooks/logistics/useMelhorEnvio.cobertura.test.tsx` | 7 | useMelhorEnvio consultas automaticas · dispara o health check e carrega as listas quando disponivel · falha no health check marca a integracao como indisponivel e persiste na sessao · token nao configurado no servidor desliga a integracao com mensagem clara … |
| `src/hooks/logistics/useMelhorEnvioFlag.test.tsx` | 7 | useMelhorEnvio — flag melhor_envio_enabled · com a flag desligada, a integração conta como indisponível · com a flag desligada, nenhuma chamada sai para a API · com a flag ligada, a integração segue ativa … |
| `src/hooks/logistics/useUnifiedTrackingFlag.test.tsx` | 7 | useUnifiedTracking — flag realtime_tracking_enabled · com a flag ligada, as duas assinaturas ficam ativas · com a flag desligada, nenhuma assinatura fica ativa · desligada, o dado continua aparecendo e o refetch manual funciona … |
| `src/lib/centroDistribuicao.test.ts` | 7 | resolverCentroDistribuicao · usa o CD padrao quando o ambiente nao define nada · usa as coordenadas configuradas quando sao validas · ignora configuracao pela metade … |
| `src/lib/formatters.parse.test.ts` | 7 | parseLocaleNumber · parses Brazilian format with thousands separator · parses US format when both separators are present · treats a lone comma as the decimal separator (BR-first) … |
| `src/lib/storagePath.test.ts` | 7 | pathDoStorage · le o caminho de uma URL assinada e descarta o token · le caminho com subpasta · aceita URL publica antiga … |
| `src/lib/tagsEntrega.test.ts` | 7 | normalizarTags · limpa nulo, vazio, espaço e repetido · alternarTag · liga e desliga etiqueta do vocabulário … |
| `src/lib/predictions/mitigationRerank.test.ts` | 7 | rerankByROI — comportamento base · retorna score original quando ROI é null · aplica boost para categorias com Δ OTIF positivo · penaliza categorias com Δ OTIF negativo … |
| `src/lib/rodonaves/trackingTypes.test.ts` | 7 | eventosDoRastreio · le events[] do spec v3 em camelCase · mantem compatibilidade com Events[] e Tracking[] antigos · trata 204, corpo nulo e payload vazio como estado vazio … |
| `src/pages/ConfiguracoesFrete.escritaSilenciosa.test.tsx` | 7 | ConfiguracoesFrete: escrita que o RLS filtra · atualizar transportadora com count 0 avisa falha e nao diz que atualizou · atualizar transportadora com count 1 segue o caminho feliz · excluir regra com count 0 avisa falha e nao diz que excluiu … |
| `src/pages/__tests__/AlertasCusto.test.tsx` | 7 | AlertasCusto - visibilidade por papel · nao-admin com leitura vazia ve a explicacao e nenhuma acao de escrita · nao-admin enquanto carrega nao ve a mensagem de restricao · erro de leitura mantem o estado de erro, sem dizer que falta permissao … |
| `src/pages/cotacao-multicanal/CotacaoResultsTable.test.tsx` | 7 | CotacaoResultsTable · mostra o nome fantasia do join e o valor_cotado da linha · registra a resposta pelo id da cotacao, nao pelo transportadora_id · nao oferece Registrar para cotacao ja respondida … |
| `src/test/testInfra.smoke.test.ts` | 7 | renderWithQuery · renderHookWithQuery executa hook com QueryClientProvider · supabaseMock · from().select() resolve com data e error controlados … |
| `tests/contracts/calendar-filtro-mes.spec.ts` | 7 | useLogisticsCalendar: recorte pelo mes exibido (etapa 209, P-01) · exige from e to no tipo CalendarFilters · recorta o periodo no servidor nas duas consultas · o recorte de mes vem antes do teto, que segue como rede … |
| `tests/contracts/calendar-teto-entregas.spec.ts` | 7 | useLogisticsCalendar: teto na leitura de entregas (etapa 208, P-01) · limita a consulta de entregas no servidor · ordena pela previsao antes de cortar · usa o teto operacional ja adotado no repositorio … |
| `tests/contracts/carrier-credentials.spec.ts` | 7 | etapa 031 - credenciais so no servidor · cada transportadora com API declara as chaves de segredo que a edge le · transportadora sem integracao nao pede segredo nenhum · tudo configurado conta como configurado e nao revela o valor … |
| `tests/contracts/cors-onda5.spec.ts` | 7 | onda 5 de CORS: nenhuma funcao escreve mais o curinga a mao · nao tem mais cabecalho de CORS escrito a mao · usa o helper compartilhado, nao a constante estatica · resolve a origem antes do preflight, senao o OPTIONS sai sem CORS … |
| `tests/contracts/cors-restantes.spec.ts` | 7 | B-07 fechado: as cinco ultimas funcoes tampouco escrevem o curinga · nao tem mais cabecalho de CORS escrito a mao · usa o helper compartilhado, nao a constante estatica · resolve a origem antes do preflight, senao o OPTIONS sai sem CORS … |
| `tests/contracts/cotacoes-multicanal-teto.spec.ts` | 7 | useCotacoesMulticanal: teto e colunas explicitas (etapa 210, P-01/P-04) · limita a listagem no servidor, depois de ordenar · nao usa select( · traz exatamente as colunas que a tela le, nem mais nem menos … |
| `tests/contracts/ingest-biosync-erro-interno.spec.ts` | 7 | ingest-biosync: erro do banco não vaza para o chamador · a resposta de erro passa pelo helper, sem montar o corpo à mão · não sobra ramo de validação duplicado no catch · falha do insert não lança o erro cru do PostgREST … |
| `tests/contracts/lgpd-erase-user-erro-interno.spec.ts` | 7 | lgpd-erase-user: erro do banco nao vaza para o chamador · o catch delega para o helper e nao devolve a mensagem do Postgres · cada passo do apagamento registra em qual passo a rotina parou · o detalhe do Postgres vai para o log, so codigo e mensagem … |
| `tests/contracts/resend-email-erro-provedor.spec.ts` | 7 | resend-email: erro do provedor de e-mail nao chega ao chamador · a resposta do Resend nao vira mensagem da excecao · o corpo do provedor vai para o log, com o status e corte de tamanho · o catch usa o helper da etapa 164, sem ecoar mensagem interna … |
| `tests/contracts/scheduled-reports-erro-interno.spec.ts` | 7 | scheduled-reports: erro do banco não vaza para o chamador · o catch delega para o helper e não monta corpo de erro à mão · o 422 do payload inválido continua saindo do helper, sem ramo duplicado · o insert do relatório não lança o erro cru do PostgREST … |
| `tests/contracts/transportadoras-score-prazo-api.spec.ts` | 7 | Transportadoras: nota, prazo e API própria · os três campos existem no estado do formulário · o formulário tem os campos na aba Geral · o cadastro grava os três valores … |
| `tests/load/backend-stress.spec.ts` | 7 | mapWithLimit — limitador de concorrência da rodonaves-api · nunca passa do limite, mesmo com 100 tarefas · preserva a ordem da entrada, não a de conclusão · processa todos os itens uma única vez … |
| `src/components/ai/AIAssistantFlag.test.tsx` | 6 | AIAssistant — flag ai-assistant-v2 · com a flag ligada, a pergunta é enviada à IA · com a flag desligada, nenhuma chamada de IA é feita · enquanto as flags carregam, nenhuma chamada de IA sai … |
| `src/components/alertas/NotificacoesCustoPanel.test.tsx` | 6 | NotificacoesCustoPanel · mostra estado vazio e esconde o botao de marcar todas · lista a notificacao com severidade, valores e percentual · marcar uma manda o id da notificacao … |
| `src/components/audit/ReceiptAuditPanel.test.tsx` | 6 | ReceiptAuditPanel · mostra estado vazio e troca para falhas · mostra erro com botão de tentar de novo · lista as linhas com rótulos em PT-BR … |
| `src/components/common/DocumentoLinkRenovavel.test.tsx` | 6 | DocumentoLinkRenovavel · link válido abre direto, sem renovar · link expirado: avisa, renova ao abrir, grava e abre o novo · botão Renovar link regenera mesmo com link ainda válido … |
| `src/components/common/PageHeader.test.tsx` | 6 | PageHeader · Etapa 054: emite h1 por padrao, para o foco na troca de rota achar o titulo · respeita as=\ · mostra descricao, icone e acoes no mesmo cabecalho … |
| `src/components/common/ScrollRestoration.test.tsx` | 6 | ScrollRestoration — foco (etapa 121) · foca o titulo mesmo quando ele aparece depois (tela lazy) · desmontado nao foca mais o titulo que aparece depois · ScrollRestoration — volta ao topo (etapa 122) … |
| `src/components/dashboard/LogisticsMapWidget.selecao.cobertura.test.tsx` | 6 | LogisticsMapWidget - seleção e foco · clicar numa remessa da lista centraliza o mapa, desenha a rota e mostra o card · clicar num marcador seleciona a remessa · Limpar Foco remove seleção e rota … |
| `src/components/integrations/BitrixFieldMapping.test.tsx` | 6 | BitrixFieldMapping · avisa que falta owner_id quando o mapa esta vazio · cria owner_id como numero · rejeita owner_id nao numerico sem gravar … |
| `src/components/logistics/LogisticaReversaFormDialog.test.tsx` | 6 | LogisticaReversaFormDialog · edição envia cliente, entrega e o novo valor de estorno · valor inválido bloqueia o envio e avisa · nova solicitação sem vínculo envia nulls … |
| `src/components/security/IPAccessControl.test.tsx` | 6 | IPAccessControl - desativar regra · count 1 pede count exact e nao mostra erro · count 0 (RLS filtrou) mostra erro de atualizacao · IPAccessControl - remover regra … |
| `src/components/shipping/ExpeditionDetailsDialog.test.tsx` | 6 | ExpeditionDetailsDialog: escrita sem efeito · salva o link de rastreio e avisa sucesso quando gravou · link de rastreio: count 0 vira erro, nao sucesso · etiqueta: count 0 vira erro, nao sucesso … |
| `src/features/db-observability/services-health.test.ts` | 6 | interpretarHealth · lê o corpo de uma resposta saudável · mostra qual serviço caiu quando a function responde 503 · reconhece a falha crítica, que vem sem a lista de serviços … |
| `src/features/telemetria/indicadores.test.ts` | 6 | indicadores de navegacao (etapa 195) · define os seis indicadores pedidos, sem repetir id · cada consulta le telemetry_logs e so faz leitura · mapeia os oito fluxos da etapa 085, todos com mais de uma etapa … |
| `src/hooks/common/routeParents.test.ts` | 6 | getDeclaredParent (etapa 032) · leva a pagina de detalhe para a lista, nao para o segmento da URL · so vale para sub-rotas: a propria pagina nao e filha de si mesma · admin/* com varios segmentos cai no pai declarado … |
| `src/hooks/common/useConfirmExit.test.tsx` | 6 | useConfirmExit · renderiza com BrowserRouter, sem roteador de dados · marca o beforeunload quando ha dados nao salvos · nao bloqueia a saida quando o formulario esta limpo … |
| `src/hooks/common/useOrdenacaoNaUrl.test.tsx` | 6 | useOrdenacaoNaUrl (etapa 174) · sem parametro usa a ordem padrao · link colado abre a lista na ordem do endereco · clicar no cabecalho alterna a ordem e grava na URL … |
| `src/hooks/common/usePaginacaoNaUrl.test.tsx` | 6 | usePaginacaoNaUrl (etapa 174) · sem parametro abre na primeira pagina com o endereco limpo · link colado abre na pagina do endereco · trocar de pagina grava na URL e voltar para a primeira limpa … |
| `src/hooks/common/useTabNaUrl.test.tsx` | 6 | useTabNaUrl (etapa 175) · sem parametro abre na aba padrao com o endereco limpo · link colado abre direto na aba do endereco · trocar de aba grava na URL e voltar a padrao limpa … |
| `src/hooks/common/useUrlState.test.tsx` | 6 | useUrlState (etapa 170) · sem parametro devolve o padrao e mantem o endereco limpo · grava o valor sem derrubar os outros parametros · valor igual ao padrao sai da URL … |
| `src/hooks/data/useMultiTableRealtime.cobertura.test.tsx` | 6 | useMultiTableRealtime · abre um canal por tabela com a config de cada uma · encaminha INSERT, UPDATE e DELETE para o callback da tabela certa · evento sem queryKey nao invalida nada … |
| `src/hooks/data/useRenovarLinkDocumento.test.ts` | 6 | useRenovarLinkDocumento · gera URL nova de 1 ano a partir do caminho da URL antiga · URL que não é do storage: erro e nenhuma chamada · bucket diferente de documents não é renovado … |
| `src/hooks/data/useSoftDelete.test.tsx` | 6 | useSoftDelete - softDelete · count 1 pede count exact e avisa sucesso · count 0 (RLS filtrou) vira erro e nao avisa sucesso · useSoftDelete - restore … |
| `src/hooks/integrations/useClientWebhooks.test.tsx` | 6 | useClientWebhooks — escrita sem efeito · toggleWebhook com count 1 pede count exact e avisa sucesso · toggleWebhook com count 0 vira erro e não avisa sucesso · deleteWebhook com count 1 pede count exact e avisa sucesso … |
| `src/hooks/logistics/getTriggerEventsForEntity.test.ts` | 6 | getTriggerEventsForEntity · oferece on_create/on_update para coleta, porque o servidor dispara (tr_regras_coletas) · oferece on_create/on_update para entrega, porque o servidor dispara (tr_regras_entregas) · não oferece on_create/on_update para ocorrencia, sem trigger de servidor … |
| `src/hooks/logistics/useConciliacao.finalizar.cobertura.test.tsx` | 6 | useConciliacao finalizar e excluir · finalizar marca a conciliacao como concluida com contagem exata · finalizar sem efeito (count 0) mostra erro · excluir remove a conciliacao e limpa a selecao … |
| `src/hooks/logistics/useLalamoveOrdersFlag.test.tsx` | 6 | useLalamoveOrders respeita a flag lalamove_enabled · recusa criar pedido quando a flag esta desligada · recusa cotacao quando a flag esta desligada · recusa enquanto as flags ainda carregam … |
| `src/hooks/logistics/useRodonavesFlag.test.tsx` | 6 | useRodonavesTracking — flag rodonaves_enabled · com a flag desligada, a integração conta como inativa · com a flag desligada, nenhuma operação sai para a API da Rodonaves · com a flag ligada, a chamada sai … |
| `src/hooks/logistics/useSLANotifications.config.cobertura.test.tsx` | 6 | useSLANotifications polling e configuracao · ignora entregas e coletas ja concluidas ou sem prazo · nao notifica duas vezes o mesmo registro e volta a notificar apos 1 hora · nao consulta o banco quando as notificacoes estao desligadas … |
| `src/hooks/logistics/useSLANotifications.polling.cobertura.test.tsx` | 6 | useSLANotifications polling de SLA · entrega atrasada gera toast critico, som e notificacao do navegador · o som critico muda de frequencia e fecha o contexto ao terminar · coleta atrasada gera alerta critico de coleta … |
| `src/hooks/rodonaves/useSLOSnapshots.test.ts` | 6 | aggregateSnapshots · retorna vazio sem linhas · agrupa por gateway e conta dias · conta dias violados e pior P95 … |
| `src/hooks/security/useFeatureFlags.test.tsx` | 6 | useFeatureFlagsAdmin - toggleFlag · count 1 pede count exact e avisa sucesso · count 0 (RLS filtrou) vira erro e nao avisa sucesso · useFeatureFlagsAdmin - setMetadataNumber … |
| `src/lib/destinos404.test.ts` | 6 | filtrarDestinos · sem termo mostra so os mais usados · acha pelo rotulo sem acento e em qualquer caixa · acha pelo apelido que a pessoa usa, nao pelo nome da rota … |
| `src/lib/momentoSeguro.test.ts` | 6 | momento seguro para atualizar (etapa 125) · sem nada aberto nem em foco, e momento seguro · com formulario em edicao, nao e momento seguro · com dialogo aberto, nao e momento seguro … |
| `src/lib/telemetriaNavegacao.test.ts` | 6 | telemetria de navegacao (etapa 194) · grava troca de tela em telemetry_logs com a rota · voltar carrega a origem do controle usado · busca carrega termo, quantidade de resultados e escolha … |
| `src/pages/IntegracaoBitrixAlertas.test.tsx` | 6 | IntegracaoBitrix: fila de alertas críticos · mostra quantos alertas estão na fila e envia ao CRM · fila vazia deixa o botão travado e não chama a função · alerta que não saiu continua na fila e a tela avisa … |
| `src/pages/LojaRecompensas.test.tsx` | 6 | LojaRecompensas — resgate · chama purchase_reward sem p_user_id (dono vem de auth.uid() no banco) · explica o erro de permissao em vez de mostrar o erro cru do Postgres · explica a funcao ainda inexistente (PGRST202) sem debitar nada … |
| … +201 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `UPDATE` | `src/components/coletas/PickupDetailsDialog.tsx` |
| `messages.upsert` | `supabase/functions/nexus-webhook-receiver/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `.add("splash-hidden"` | `src/main.tsx` |
| `invoke(` | `src/components/auth/PasswordStrengthIndicator.tsx` |
| `invoke(` | `src/components/common/RealtimeStatus.tsx` |
| `invoke(` | `src/components/dashboard/LogisticsMapWidget.tsx` |
| `invoke(` | `src/components/freight/ResponseConsole.tsx` |
| `invoke(` | `src/components/layout/Header.tsx` |
| `invoke(` | `src/components/predictions/DigestPreviewPanel.tsx` |
| `notify` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `notify_email` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `notify_whatsapp` | `src/components/predictions/PredictionAccuracyTimeline.tsx` |
| `invoke(` | `src/components/rodonaves/RTECustomerManager.tsx` |
| `invoke(` | `src/components/shipping/DeliveryReceiptUpload.tsx` |
| `invoke(` | `src/components/transportadoras/NormalizationMapping.tsx` |
| `invoke(` | `src/features/db-observability/hooks/useServicesHealth.ts` |
| `.add("dark"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("font-dyslexic"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("high-contrast"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `.add("reduced-motion"` | `src/features/preferences/hooks/useUserPreferences.ts` |
| `invoke(` | `src/hooks/analytics/useScheduledReports.tsx` |
| `invoke(` | `src/hooks/auth/useLgpdErase.ts` |
| `invoke(` | `src/hooks/auth/useNewDeviceDetection.tsx` |
| `invoke(` | `src/hooks/integrations/useBitrixEntregaSync.tsx` |
| `invoke(` | `src/hooks/integrations/useCotacaoEmail.tsx` |
| `invoke(` | `src/hooks/integrations/useEvolutionWhatsApp.tsx` |
| `invoke(` | `src/hooks/integrations/useExternalDbBridge.tsx` |
| `invoke(` | `src/hooks/integrations/useGeocoding.tsx` |
| `invoke(` | `src/hooks/logistics/melhorEnvioStore.ts` |
| `invoke(` | `src/hooks/logistics/useBusinessRuleEngine.tsx` |
| `invoke(` | `src/hooks/logistics/useDelayPrediction.tsx` |
| `invoke(` | `src/hooks/logistics/useDeliveryRoutes.tsx` |
| `invoke(` | `src/hooks/logistics/useLalamoveOrders.tsx` |
| `invoke(` | `src/hooks/logistics/useLalamoveTracking.tsx` |
| `notify_email` | `src/hooks/logistics/usePredictionAccuracySettings.ts` |
| `notify_whatsapp` | `src/hooks/logistics/usePredictionAccuracySettings.ts` |
| `invoke(` | `src/hooks/logistics/useRodonavesTracking.tsx` |
| `notify` | `src/hooks/logistics/useSLAAlerts.tsx` |
| `notify` | `src/hooks/logistics/useSLANotifications.tsx` |
| `invoke(` | `src/hooks/logistics/useSaudeTransportadoras.ts` |
| `notifyListeners` | `src/hooks/logistics/useSmartAlerts.tsx` |
| `invoke(` | `src/hooks/logistics/useSmartCarrierSelection.tsx` |
| `invoke(` | `src/hooks/notifications/usePushNotifications.tsx` |
| `sendPush` | `src/hooks/notifications/usePushNotifications.tsx` |
| `invoke(` | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| `notify` | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| `sendNotification` | `src/hooks/notifications/useWhatsAppNotification.tsx` |
| `invoke(` | `src/hooks/rodonaves/useGatewayHealth.ts` |
| `invoke(` | `src/hooks/security/useIntegrationValidation.tsx` |
| `invoke(` | `src/hooks/security/useSecurityEvents.ts` |
| `invoke(` | `src/hooks/system/useNexusHealth.ts` |
| `notify_email` | `src/integrations/supabase/types.ts` |
| `notify_whatsapp` | `src/integrations/supabase/types.ts` |
| `invoke(` | `src/lib/ocrComprovante.ts` |
| `.add("outros"` | `src/lib/predictions/rootCauseAnalyzer.ts` |
| `invoke(` | `src/pages/AprovacaoResetSenha.tsx` |
| `invoke(` | `src/pages/GestaoMelhorEnvio.tsx` |
| `invoke(` | `src/pages/IntegracaoBitrix.tsx` |
| `invoke(` | `src/pages/auth/authUtils.ts` |
| `invoke(` | `src/utils/systemTester.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/index.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| `notify_email` | `supabase/functions/accuracy-meta-monitor/simulator_test.ts` |
| `notify_whatsapp` | `supabase/functions/accuracy-meta-monitor/simulator_test.ts` |
| `notify_email` | `supabase/functions/accuracy-weekly-digest/index.ts` |
| `notify_alert` | `supabase/functions/bitrix24-integration/index.ts` |
| `notify` | `supabase/functions/ingest-biosync/index.ts` |
| `notify_alert` | `supabase/functions/ingest-biosync/index.ts` |
| `invoke(` | `supabase/functions/lalamove-api/index.ts` |
| `notify_whatsapp` | `supabase/functions/normalize-freight-response/index.ts` |
| `notify` | `supabase/functions/notify-client-status/index.ts` |
| `notify_whatsapp` | `supabase/functions/predict-delays/index.ts` |
| `sendNotification` | `supabase/functions/push-send/index.ts` |
| `notify_status_change` | `supabase/functions/webhook-status/index.ts` |
| `notifying` | `supabase/functions/webhook-status/index.ts` |
| `notify_status_change` | `supabase/functions/webhook-status/parse.ts` |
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
| `notify_client_delivery_status` | `supabase/rollbacks/20261203230000_rollback_notificacao_status_cliente.sql` |
| `notify_client_delivery_status` | `supabase/rollbacks/20261204190000_rollback_revoga_execute_anon_funcoes_trigger.sql` |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| O sonarjs instalado nao tem regra para innerHTML. Os dois pontos legitimos | `eslint.config.js` |
| (icones SVG estaticos de MapboxMap) sao literais sem interpolacao: a regra | `eslint.config.js` |
| A regra só protege o fast-refresh do dev server; não se aplica a esta pasta. | `eslint.config.js` |
| entao a regra global de `data-reduce-motion` nao as alcancava — menu da barra | `src/components/accessibility/MotionSeguro.tsx` |
| acima do teto de 400. O padrao do repo para tela grande e desligar a regra | `src/components/ai/AIAssistant.tsx` |
| trilha continua abrindo (a tela não pode quebrar por causa da auditoria). | `src/components/audit/AuditTrailViewer.tsx` |
| envio apenas do prefixo de 5 hex. A senha nunca sai do navegador. | `src/components/auth/PasswordStrengthIndicator.tsx` |
| Cancelar o segundo fator não pode deixar a sessão AAL1 viva. | `src/components/auth/ProtectedRoute.tsx` |
| servidor (ou a consulta estourou o prazo), então nada foi afirmado sobre 2FA | `src/components/auth/ProtectedRoute.tsx` |
| e quem já está autenticado segue — rede ruim não pode virar bloqueio nem | `src/components/auth/ProtectedRoute.tsx` |
| Etapa 019 do plano de UX: antes o sem-permissao era jogado em "/" sem | `src/components/auth/ProtectedRoute.tsx` |
| Voltar para on_status_change evita deixar a regra com um | `src/components/automation/RuleEditor.tsx` |
| nenhuma tela lia a tabela. A visão abre em **"Somente falhas"** porque é o que muda | `src/components/automation/RuleExecutionLogs.tsx` |
| decisão: regra que não dispara (e-mail sem destinatário, ação sem implementação) | `src/components/automation/RuleExecutionLogs.tsx` |
| decimal aceita 1234,56, e a validacao do valor | `src/components/coletas/PickupDetailsDialog.tsx` |
| de regras de negocio quebraria ao ler o numero como inteiro. | `src/components/coletas/PickupDialog.tsx` |
| `watch()` do react-hook-form nao pode ser memoizado pelo React Compiler | `src/components/coletas/PickupDialog.tsx` |
| cada render normalmente; o componente apenas fica fora da otimizacao. | `src/components/coletas/PickupDialog.tsx` |
| handler. Letra isolada: não pode roubar a tecla de quem está digitando. | `src/components/common/KeyboardShortcutsHelp.tsx` |
| Rota antiga que carrega parametro (`/envio/:id`) nao pode usar `<Navigate to>` | `src/components/common/RedirecionarAntigo.tsx` |
| normalmente, apenas fica fora da otimizacao automatica. | `src/components/common/VirtualizedList.tsx` |
| quem nao pode abrir. A sidebar ja fazia isso com `adminItems`. | `src/components/layout/MobileBottomNav.tsx` |
| contraste minimo; 11 px e --nav-foreground legivel. | `src/components/layout/MobileBottomNav.tsx` |
| Helpers de escape/validacao usados pelo MapboxMap e por mapboxMarkers. | `src/components/map/MapboxMap.helpers.ts` |
| Validação de cor para evitar XSS via atributo de estilo (etapa 292) | `src/components/map/mapboxMarkers.ts` |
| componente dentro do limite de 400 linhas (max-lines). | `src/components/predictions/WhatIfPanel.parts.tsx` |
| para respeitar o limite de 400 linhas (max-lines). | `src/components/predictions/whatIfStore.ts` |
| manter o arquivo dentro do limite de 400 linhas do lint (orçamento de | `src/components/reports/ScheduledReportForm.tsx` |
| bloqueio do gateway não pode ser tratado como resultado. | `src/components/rodonaves/RTECustomerManager.tsx` |
| apenas por administradores) e consumo de error budget por gateway. | `src/components/rodonaves/RTEGatewaySLOPanel.tsx` |
| Check single permission | `src/components/security/PermissionGate.tsx` |
| Check if role has permission | `src/components/security/PermissionMatrix.tsx` |
| Toggle permission | `src/components/security/PermissionMatrix.tsx` |
| O id da permissão é UUID e tem hífen: `split("-")` o truncava no | `src/components/security/PermissionMatrix.tsx` |
| Estado derivado em vez de useEffect: trocar de entrega no modal nao pode | `src/components/shipping/ExpeditionDetailsDialog.tsx` |
| Use `false` quando o primeiro controle nao deve receber o foco. | `src/components/ui/dialog.tsx` |
| apenas listar os jobs. Nenhuma RPC nova e nenhum DDL. | `src/features/db-observability/cron-status.ts` |
| Regra do cron: com dia-do-mes e dia-da-semana ambos restritos, vale OR; com um deles em `*`, AND. | `src/features/db-observability/cron-status.ts` |
| Logistics & Business | `src/hooks/index.ts` |
| A validacao marca os campos depois do evento; ler no proximo ciclo. | `src/hooks/analytics/useTelemetriaAcoes.ts` |
| tela cheia para sempre. Esgotado o prazo, o portão trata como | `src/hooks/auth/useMfaGate.tsx` |
| não de acesso a dado (ver o topo de `@/lib/gateMfa`) — mas NÃO pode virar | `src/hooks/auth/useMfaGate.tsx` |
| Sem permissao de area de transferencia (navegador antigo, iframe): o | `src/hooks/common/useCopiarLinkDaVisao.ts` |
| `isOpen` derivado nao pode entrar nas deps de um useCallback como boolean | `src/hooks/common/useDialogQueryParam.ts` |
| * A busca grava com `replace` (cada tecla nao pode virar um registro do | `src/hooks/common/useFiltersNaUrl.ts` |
| historico); status e limpeza usam `push`. Ver etapa 169 para a regra. | `src/hooks/common/useFiltersNaUrl.ts` |
| Etapa 136: as telas vem do registro de rotas (secao + permissao), nao mais | `src/hooks/common/useGlobalSearch.tsx` |
| @description Importação de CSV e Excel com validação Zod | `src/hooks/common/useImportData.ts` |
| (como a sequência G+D) não pode roubar a tecla de quem está escrevendo. | `src/hooks/common/useKeyboardShortcuts.ts` |
| segundo `useIsMobile` em `hooks/ui/use-mobile.tsx` com outro limite e as | `src/hooks/common/useMediaQuery.ts` |
| pagina. Valor igual ao padrao sai do endereco (regra da etapa 169), entao a | `src/hooks/common/usePaginacaoNaUrl.ts` |
| `.range(from, to)` — **nunca** `.range()` junto com `.limit()`. | `src/hooks/common/useServerPagination.ts` |
| Mantem as linhas anteriores durante a troca de pagina (regra 4). | `src/hooks/common/useServerPagination.ts` |
| endereco (regra da etapa 169), entao o caminho puro abre a primeira aba. | `src/hooks/common/useTabNaUrl.ts` |
| puro. Ver a regra completa na etapa 169 do plano. | `src/hooks/common/useUrlState.ts` |
| permissão de restaurar existindo no banco. | `src/hooks/data/useDeletedRecords.ts` |
| guarda credencial de API e não pode ir para o navegador. */ | `src/hooks/data/useDeletedRecords.ts` |
| Includes magic-byte validation for security (Dimension 19). | `src/hooks/data/useDocumentUpload.ts` |
| Magic byte validation for basic types | `src/hooks/data/useDocumentUpload.ts` |
| * Ao voltar, revalida apenas o que esta na tela e ja passou do prazo | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` |
| apenas para `postgres, service_role` — medido no catalogo do banco oficial em | `src/hooks/gamification/useGamification.ts` |
| pague `xp_reward`/`coins_reward` (o unico em user_achievements apenas | `src/hooks/gamification/useGamification.ts` |
| Saúde da validação de contrato das integrações (`contract_test_logs`). | `src/hooks/integrations/useContractHealth.ts` |
| passou na validação (`supabase/functions/_shared/contract-validator.ts:49-61`). | `src/hooks/integrations/useContractHealth.ts` |
| para manter o hook dentro do limite de 400 linhas (max-lines). | `src/hooks/logistics/deliveryStatus.ts` |
| memoria -- um `.or(...)` com um `contains` por transportadora estouraria o limite de URL do | `src/hooks/logistics/useAccuracyMetaCycle.ts` |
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
| render: checkCosts faz setState e nao pode rodar sincrono no efeito. | `src/hooks/logistics/useCostAlerts.tsx` |
| Falha do servidor nao pode deixar a tela sem preco e sem aviso: o | `src/hooks/logistics/useQuotationFlow.tsx` |
| Botao de acao bloqueada nao deve chegar na edge: o motivo vai para o toast. | `src/hooks/logistics/useRodonavesTracking.tsx` |
| Até aqui **nenhuma tela lia a tabela**: regra que falha em produção (e-mail sem | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| * Leitura liberada pela policy `Authenticated users can view rule logs` | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| falhas, como deve: o log antigo descartava o erro e não há como afirmar que falhou. | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| crua das ações da regra, sem distinguir o que rodou — nesse caso só dá para listar | `src/hooks/logistics/useRuleExecutionLogs.ts` |
| * `onStatusChange` deve ser chamado sempre que um registro mudar de status (apos o update | `src/hooks/logistics/useRuleTriggers.ts` |
| Fallback silencioso: falha de automacao nao pode quebrar o fluxo operacional. | `src/hooks/logistics/useRuleTriggers.ts` |
| Request notification permission | `src/hooks/logistics/useSLANotifications.tsx` |
| Request permission | `src/hooks/logistics/useSLANotifications.tsx` |
| Check coletas approaching 48h limit | `src/hooks/logistics/useSmartAlerts.tsx` |
| Request browser notification permission | `src/hooks/notifications/useNotifications.tsx` |
| Request notification permission | `src/hooks/notifications/useSecurityPushNotifications.tsx` |
| O histórico é somente leitura no cliente; a gravação ocorre no backend. | `src/hooks/rodonaves/useGatewayHealth.ts` |
| * Leitura: qualquer autenticado. Escrita: apenas administradores. | `src/hooks/rodonaves/useSLOTargets.ts` |
| Fetch rate limit logs | `src/hooks/security/useRateLimitLogs.ts` |
| Check rate limit status | `src/hooks/security/useSecurityEvents.ts` |
| `useIsMobile` com outro limite (767px). Agora e so o caminho antigo para o | `src/hooks/ui/use-mobile.tsx` |
| Check for camera permission | `src/hooks/ui/useQRScanner.tsx` |
| normalmente, apenas fica fora da otimizacao automatica. | `src/hooks/ui/useVirtualTable.ts` |
| permissão, registro já apagado, ou filtro que não casa mais —, então a mensagem | `src/lib/conflitoVersao.ts` |
| estados previsiveis — carregando, vazio, erro e cheio. A regra fica aqui, uma | `src/lib/estadosDeTela.ts` |
| comentario prometia. A regra agora e a do agrupamento estrito: so e milhar o | `src/lib/formatters.ts` |
| exatamente 3 casas decimais e no maximo 3 digitos inteiros ("0.500") e lido | `src/lib/formatters.ts` |
| entrar com a senha. Não é, e não pode ser vendido como, controle de | `src/lib/gateMfa.ts` |
| quem já está autenticado não pode virar bloqueio de acesso. | `src/lib/gateMfa.ts` |
| router ele lanca `invariant` no render, o que derrubava /configuracoes e | `src/lib/guardaSaida.ts` |
| (mesma regra de `isFlagDisabled`); enquanto as flags carregam, bloqueia sem | `src/lib/importacaoMassa.ts` |
| Mensagem em portugues escrita pela propria regra de negocio: serve como | `src/lib/mensagensErro.ts` |
| `passo` negativo sobe, positivo desce; os extremos param no limite. | `src/lib/menuTeclado.ts` |
| secao do menu e a permissao de cada rota — antes era uma lista fixa de 14 | `src/lib/registroDeTelas.ts` |
| Payload mínimo por operação de teste. Não é payload de negócio: quando a | `src/lib/saudeTransportadoras.ts` |
| * Ate a etapa 031 levar a regra para o trigger do banco, este era um `if` | `src/lib/statusTransitions.ts` |
| * O `ImageUploader` guarda apenas as URLs das fotos, e `useImageUpload.deleteImage` | `src/lib/storagePath.ts` |
| `true` se a URL assinada já expirou (ou expira em até `margemSegundos`). | `src/lib/storageUrl.ts` |
| `Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL` porque o valor | `src/lib/supabaseEnv.ts` |
| * Painel de env nao tem validacao; o codigo precisa ter. | `src/lib/supabaseEnv.ts` |
| normaliza: telefone com mascara ou sem DDI e recusado com erro de validacao. | `src/lib/telefoneWhatsapp.ts` |
| Custom CNPJ validation with digit verification | `src/lib/validations.ts` |
| portanto, não carrega dado nenhum — esse payload não pode virar registro ou | `src/lib/rodonaves/fallbackNotice.ts` |
| * Implementa as três regras de negócio derivadas do mapa de EventCodes: | `src/lib/rodonaves/freightHealth.ts` |
| - ATRASADO: dias úteis decorridos desde a emissão > prazo previsto, | `src/lib/rodonaves/freightHealth.ts` |
| Guarda de segurança: no máximo 10 anos de iteração. | `src/lib/rodonaves/freightHealth.ts` |
| lançar exceção — o painel nunca deve quebrar por dado sujo do banco. | `src/lib/rodonaves/latencyTrend.ts` |
| sem permissao (nao "nenhum alerta"). | `src/pages/AlertasCusto.tsx` |
| Endereco com valor desconhecido abre no padrao (regra da etapa 169). | `src/pages/CentralRastreamento.tsx` |
| mensagem de erro de cada um. `somente` repete só o que falhou. | `src/pages/CotacaoMultiCanal.tsx` |
| numeracao sobrescreve o DEFAULT e as regras de negocio quebram ao ler | `src/pages/Envios.tsx` |
| do insert — string vazia desliga o DEFAULT e quebra as regras de negocio. | `src/pages/ImportacaoMassa.tsx` |
| (ex.: "Key (cnpj)=(123) already exists."). Guardamos apenas `message`, que | `src/pages/ImportacaoMassa.tsx` |
| descreve a regra violada sem expor dado da planilha (LGPD). | `src/pages/ImportacaoMassa.tsx` |
| padrao, e prazo nulo), em vez de inventar numero. | `src/pages/Transportadoras.tsx` |
| Ao ligar, estampa `data_homologacao` apenas nas que ainda nao estavam | `src/pages/Transportadoras.tsx` |
| Os tres campos abaixo decidem negocio e nenhuma tela os gravava: ficavam no | `src/pages/TransportadorasForm.schema.ts` |
| prazo e no corte de SLA da mesma recomendacao (:201 e :211); `api_disponivel` | `src/pages/TransportadorasForm.schema.ts` |
| decide (score 0, prazo nulo). | `src/pages/TransportadorasForm.schema.ts` |
| Limite de idade do retrato. `public/quality-gate-report.json` e um arquivo estatico, regerado | `src/pages/admin/QualityGate.tsx` |
| hook React e nao pode usar `useFeatureFlags`. Le a flag direto: desligada, | `src/services/api/authService.ts` |
| Resume if suspended (required for user interaction policy) | `src/utils/celebrationSounds.ts` |
| Aceita apenas role 'authenticated' (com sub) ou 'service_role' — o anon key é | `supabase/functions/_shared/auth.ts` |
| responder sempre no mesmo formato — um `throw` de biblioteca não pode virar | `supabase/functions/_shared/carrierAdapter.ts` |
| dicionário mistura transportadoras e só deve ser usado em teste. | `supabase/functions/_shared/carrierDicionarioCodigos.ts` |
| * Regra de ouro: **flag ausente não bloqueia**. Assim ligar este módulo não | `supabase/functions/_shared/carrierFlags.ts` |
| etapa 025). Quem chama `Deno.serve`, valida o JWT e aplica rate limit é o | `supabase/functions/_shared/carrierGateway.ts` |
| chamador usa para decidir retentativa, e por isso não pode ser sempre 200. | `supabase/functions/_shared/carrierGateway.ts` |
| normalizado, porque um adaptador que explode não pode trocar o formato da | `supabase/functions/_shared/carrierGateway.ts` |
| requisição) — a validação de verdade acontece em tempo de execução logo | `supabase/functions/_shared/carrierRegistry.ts` |
| - Braspress não documenta limite de taxa (plano Braspress, achado B7): perfil | `supabase/functions/_shared/carrierRetry.ts` |
| Logs validation attempts to the database for auditing and monitoring. | `supabase/functions/_shared/contract-validator.ts` |
| Regra: o mesmo evento tem de gerar sempre a mesma chave. Sem identificador estavel | `supabase/functions/_shared/eventKey.ts` |
| @param fallbackBody corpo do payload - entra como hash (deterministico) apenas | `supabase/functions/_shared/eventKey.ts` |
| (rota, corpo, autenticação) e extrair o dado de negócio da resposta. | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| Resposta HTTP 2xx que na verdade é erro de negócio (ex.: `{ sucesso: | `supabase/functions/_shared/genericRestCarrierAdapter.ts` |
| o cliente recebe apenas um código genérico (sem texto do Postgres/PostgREST, | `supabase/functions/_shared/httpError.ts` |
| Chama outra edge function do mesmo projeto com tempo limite. | `supabase/functions/_shared/invokeFunction.ts` |
| * Mesma regra já aplicada ao Melhor Envio (`melhor-envio-api/ambiente.ts`, etapa 008): | `supabase/functions/_shared/lalamoveAmbiente.ts` |
| Limite inferior da janela: a contagem abaixo so olha o que entrou nos | `supabase/functions/_shared/rateLimiter.ts` |
| Gravar ali o limite inferior (como era antes) fazia o filtro | `supabase/functions/_shared/rateLimiter.ts` |
| "resend-email", ...). `check-rate-limit` grava na MESMA tabela com o | `supabase/functions/_shared/rateLimiter.ts` |
| prefixa a chave dele com "check-rate-limit:" — assim nenhuma linha que | `supabase/functions/_shared/rateLimiter.ts` |
| `window_start` (que recebia o limite inferior da janela) com o proprio limite | `supabase/functions/_shared/rateLimiter_test.ts` |
| logger apenas não recebe o id ambiente — nunca o id de outra requisição, que | `supabase/functions/_shared/requestId.ts` |
| Regra de negócio: transforma o clima real de um ponto (OpenWeather, via | `supabase/functions/_shared/riskZoneFromWeather.ts` |
| produtor (`sync-risk-zones`) e os testes usem exatamente a mesma regra. | `supabase/functions/_shared/riskZoneFromWeather.ts` |
| mensagem em portugues, ou uma mensagem de negocio conhecida. | `supabase/functions/_shared/rodonaves-errors.ts` |
| Data prevista de entrega a partir do prazo em dias úteis devolvido pela | `supabase/functions/_shared/rodonaves-quotation.ts` |
| devolve o prazo já líquido e não publica calendário de feriados por praça). | `supabase/functions/_shared/rodonaves-quotation.ts` |
| expira durante a requisicao. | `supabase/functions/_shared/rodonaves-token.ts` |
| Exceção vence a fase: extravio/avaria não pode aparecer como "em trânsito". | `supabase/functions/_shared/rodonaves-tracking.ts` |
| marcar como entregue um pacote que apenas saiu da coleta. Aqui a traducao | `supabase/functions/_shared/rodonaves-webhook-status.ts` |
| Validação de telefone brasileiro usada antes de disparar WhatsApp ao cliente. | `supabase/functions/_shared/telefone.ts` |
| Etapa 011: o bypass de assinatura em modo de teste nao pode ser ligado por engano | `supabase/functions/_shared/testMode.ts` |
| Lightweight validation helpers for edge functions (no Zod dependency in Deno). | `supabase/functions/_shared/validate.ts` |
| Busca clima de um conjunto de coordenadas únicas (com limite de requisições), | `supabase/functions/_shared/weather.ts` |
| disparo deve escalar para WhatsApp mesmo com toggle desligado. | `supabase/functions/accuracy-meta-monitor/escalation.ts` |
| Decide se o próximo alerta para (user, carrier) deve escalar para WhatsApp | `supabase/functions/accuracy-meta-monitor/escalation.ts` |
| helper com tempo limite — sem ele um provedor lento segurava o cron inteiro. | `supabase/functions/accuracy-meta-monitor/index.ts` |
| - Email exige formato mínimo `x@y.z`. | `supabase/functions/accuracy-meta-monitor/simulator.ts` |
| limite — sem ele um resend-email lento prendia a funcao por destinatario. | `supabase/functions/accuracy-weekly-digest/index.ts` |
| lido, e o prompt dizia "Top Transportadoras (Performance)" mandando apenas os | `supabase/functions/ai-logistics-assistant/index.ts` |
| Validação do texto que vai para o modelo (etapa 153 / achado B-04). | `supabase/functions/ai-logistics-assistant/parse.ts` |
| IDs das SPAs vem da tela de regras do negocio (business_rules_config); o | `supabase/functions/bitrix24-integration/index.ts` |
| Bitrix returns only count, no items, for limit -1 | `supabase/functions/bitrix24-integration/index.ts` |
| Token de segurança do Bitrix. Sem token cadastrado a função não pode | `supabase/functions/bitrix24-integration/index.ts` |
| depende do runtime: CORS, identidade, rate limit e circuit breaker. | `supabase/functions/carrier-gateway/index.ts` |
| de webhook e diz se o evento deve ser recusado. Exportada para que a decisao seja testavel | `supabase/functions/carrier-webhook-receiver/index.ts` |
| Contract Validation | `supabase/functions/carrier-webhook-receiver/index.ts` |
| k-anonymity: o cliente envia apenas o prefixo de 5 hex do SHA-1 (etapa 007). | `supabase/functions/check-password-breach/index.ts` |
| Rate limit por IP (consulta de vazamento de senha: 20/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/check-password-breach/index.ts` |
| de haver sessao), por isso o limite continua antes do recurso caro (a HIBP) | `supabase/functions/check-password-breach/index.ts` |
| — mas DEPOIS da validacao do prefixo: requisicao sem corpo valido nao grava | `supabase/functions/check-password-breach/index.ts` |
| Prova das duas correcoes do grupo 5 em check-rate-limit: | `supabase/functions/check-rate-limit/handler_test.ts` |
| 2) `window_start` recebia o limite inferior da janela (`agora - 60s`) e a | `supabase/functions/check-rate-limit/handler_test.ts` |
| contagem comparava a coluna com esse mesmo limite inferior, o que exige | `supabase/functions/check-rate-limit/handler_test.ts` |
| `check-rate-limit:<endpoint>`; linha sob o slug cru (o que | `supabase/functions/check-rate-limit/handler_test.ts` |
| limite voltar a nao limitar. | `supabase/functions/check-rate-limit/handler_test.ts` |
| Rate limit configuration | `supabase/functions/check-rate-limit/index.ts` |
| Limite inferior da janela: a contagem abaixo so olha o que entrou nos | `supabase/functions/check-rate-limit/index.ts` |
| Gravar ali o limite inferior (como era antes) fazia o filtro | `supabase/functions/check-rate-limit/index.ts` |
| rate limit era inerte pelo mesmo motivo que a de _shared/rateLimiter.ts. | `supabase/functions/check-rate-limit/index.ts` |
| Todo o limite depende desta linha existir: e ela que a chamada seguinte | `supabase/functions/check-rate-limit/index.ts` |
| P15: smoke test — check-rate-limit | `supabase/functions/check-rate-limit/index_test.ts` |
| Persiste quando ?persist=true (cron horário) OU retorna somente snapshot atual (painel admin). | `supabase/functions/db-health-snapshot/index.ts` |
| e apenas para admin/user, que o `requireRole` acima ja exigiu. | `supabase/functions/evolution-whatsapp/index.ts` |
| Validação de `instance`, `phone` e `message` (etapa 154 / achado B-04). | `supabase/functions/evolution-whatsapp/parse.ts` |
| Executar protocolo e acao privilegiada: exige papel admin, nao apenas um | `supabase/functions/execute-protocol/index.ts` |
| Persist to local DB (fire-and-forget) only if not ok | `supabase/functions/external-db-bridge/index.ts` |
| Mesma base de dados (OSM), sem token e sem limite de faturamento. | `supabase/functions/geocode-address/index.ts` |
| A politica de uso do Nominatim pede no maximo 1 consulta por segundo. | `supabase/functions/geocode-address/index.ts` |
| P15: smoke test — health endpoint must always respond and never leak secrets | `supabase/functions/health/index_test.ts` |
| ("Secret API key required") para a anon key — medido em 2026-12-03, com o app | `supabase/functions/health-probe/index.ts` |
| * Regra da casa aqui: **não existe medição inventada**. Cada serviço só gera | `supabase/functions/health-probe/probe.ts` |
| lançar: uma checagem que falha não pode impedir as outras de serem gravadas. | `supabase/functions/health-probe/probe.ts` |
| Validação dos identificadores de rastreio da Lalamove (etapa 152 / achado B-04). | `supabase/functions/lalamove-tracking/parse.ts` |
| P13: rate limit per IP (100 req/min for webhooks) | `supabase/functions/lalamove-webhook/index.ts` |
| Contract Validation | `supabase/functions/lalamove-webhook/index.ts` |
| Evento que nao conhecemos nao pode sair como success:true silencioso | `supabase/functions/lalamove-webhook/index.ts` |
| P15: smoke test — lgpd-erase-user must require auth | `supabase/functions/lgpd-erase-user/index_test.ts` |
| Validacao do corpo ANTES do limitador: o endpoint e legitimamente publico | `supabase/functions/log-login-attempt/index.ts` |
| (o front registra a tentativa antes de existir sessao), por isso o limite | `supabase/functions/log-login-attempt/index.ts` |
| valido nao pode fazer o service_role gravar linha permanente em | `supabase/functions/log-login-attempt/index.ts` |
| Rate limit por IP (registro de tentativa de login: 30/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/log-login-attempt/index.ts` |
| * Regra: producao, sempre, exceto com `MELHOR_ENVIO_SANDBOX=true` **e** fora do projeto de producao - | `supabase/functions/melhor-envio-api/ambiente.ts` |
| Validação do corpo da cotação do Melhor Envio (etapa 151 / achado B-04). | `supabase/functions/melhor-envio-api/parse.ts` |
| Auth antes do rate limit: o limitador escreve em `rate_limit_logs` com o | `supabase/functions/new-device-alert/index.ts` |
| service_role, e quem nem passou pela auth nao pode gravar linha permanente | `supabase/functions/new-device-alert/index.ts` |
| Rate limit por IP (alerta de novo aparelho: 10/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/new-device-alert/index.ts` |
| Esta função grava reparos. Só POST (app e pg_cron); GET não pode disparar | `supabase/functions/nexus-auto-healing/index.ts` |
| Contract Validation | `supabase/functions/nexus-webhook-receiver/index.ts` |
| Idempotency guard - etapa 140 (B-02): a chave nao pode depender do relogio do | `supabase/functions/nexus-webhook-receiver/index.ts` |
| E.164 validation (014) — digits only, no PostgREST interpolation | `supabase/functions/nexus-webhook-receiver/index.ts` |
| P15: Deno test — nexus-webhook-receiver rate limit + HMAC (when secret set) | `supabase/functions/nexus-webhook-receiver/index_test.ts` |
| 400 (contract), 401 (invalid sig if secret set), or 429 (rate limit) — never 5xx | `supabase/functions/nexus-webhook-receiver/index_test.ts` |
| Contract Validation — transportadora_id is optional (omitted for new/unsaved carriers) | `supabase/functions/normalize-freight-response/index.ts` |
| A trilha e consequencia, nao causa: falhar aqui nao pode mudar a resposta. | `supabase/functions/notify-client-status/index.ts` |
| Contract Validation | `supabase/functions/ocr-receipt-processor/index.ts` |
| Update audit record apenas — não altera o status da entrega a partir | `supabase/functions/ocr-receipt-processor/index.ts` |
| Validação da entrada do comprovante (etapa 155 / achado B-04). | `supabase/functions/ocr-receipt-processor/parse.ts` |
| Limit to 10 requests per minute | `supabase/functions/predict-delays/index.ts` |
| O cron roda a cada 30 min e ninguem esta esperando: limite folgado, | `supabase/functions/predict-delays-scheduled/index.ts` |
| por `safeFetch`, entao nao tinha tempo limite nenhum - provedor lento prendia o | `supabase/functions/push-send/index.ts` |
| laco e o lote inteiro morria no limite de execucao da funcao. `options.timeout` | `supabase/functions/push-send/index.ts` |
| Validação se as credenciais VAPID existem sem quebrar import em ambiente sem secret. | `supabase/functions/push-send/index.ts` |
| checkRateLimitSafe: falha de infraestrutura do limitador nao pode derrubar | `supabase/functions/push-send/index.ts` |
| tempo limite nao e inscricao invalida: so o 404/410 do provedor e. | `supabase/functions/push-send/index.ts` |
| não pode passar, e a resposta não pode vazar as chaves VAPID. | `supabase/functions/push-send/index_test.ts` |
| A auth vem ANTES do rate limit de proposito: `verify_jwt = false` aqui | `supabase/functions/resend-email/index.ts` |
| Rate limit por IP (envio de e-mail: 10/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/resend-email/index.ts` |
| P15: smoke test — resend-email must never leak API key | `supabase/functions/resend-email/index_test.ts` |
| "Nome <email>" ou email puro: o `from` vai para o provedor e não pode levar | `supabase/functions/resend-email/parse.ts` |
| cobrança (e risco de bloqueio da conta). Validação aqui, antes da chamada. | `supabase/functions/resend-email/parse.ts` |
| Executa a rota principal e troca APENAS o 403 pela alternativa; qualquer | `supabase/functions/rodonaves-api/fallback.ts` |
| Não existe gateway de prazo na RTE: o SLA vem da simulação de cotação. | `supabase/functions/rodonaves-api/index.ts` |
| O domínio legado de prazo foi aposentado pelo parceiro (404 em todos os paths). | `supabase/functions/rodonaves-api/index.ts` |
| mesmo sem Redis, com limite para nao crescer sem freio. | `supabase/functions/rodonaves-api/index.ts` |
| Malha indisponível não deve impedir a cotação — retorna indeterminado. | `supabase/functions/rodonaves-api/index.ts` |
| derrubar o health-check em si — são apenas logadas. | `supabase/functions/rodonaves-api/index.ts` |
| NEW: Batch by params (no date required) | `supabase/functions/rodonaves-api/index.ts` |
| individualmente no comprovante liberado, com no máximo 5 chamadas paralelas. | `supabase/functions/rodonaves-api/index.ts` |
| Prazo de entrega derivado da simulação de cotação. | `supabase/functions/rodonaves-api/index.ts` |
| * Não existe gateway de prazo na RTE: o SLA é um | `supabase/functions/rodonaves-api/index.ts` |
| campo da própria cotação (`DeliveryTime` em `Data[]`). O prazo depende da | `supabase/functions/rodonaves-api/index.ts` |
| tela de prazo não envia entram com valores neutros e `RegisterSimulation` | `supabase/functions/rodonaves-api/index.ts` |
| variaveis, mas a ausencia do arquivo nao deve derrubar os testes unitarios. | `supabase/functions/rodonaves-api/index_test.ts` |
| P13: rate limit | `supabase/functions/rodonaves-webhook/index.ts` |
| Contract Validation | `supabase/functions/rodonaves-webhook/index.ts` |
| negocio: o UNIQUE (event_id, provider) resolve a corrida com 23505. | `supabase/functions/rodonaves-webhook/index.ts` |
| Cálculo de quando o próximo relatório agendado deve sair (ficha 06-03). | `supabase/functions/scheduled-reports/agenda.ts` |
| Validação do corpo da edge scheduled-reports (etapas 143-145 do plano QA). | `supabase/functions/scheduled-reports/fields.ts` |
| Um usuario logado nao pode disparar o envio dos relatorios dos | `supabase/functions/scheduled-reports/index.ts` |
| Motivo pelo qual este `filters` nao pode valer, ou `null`. | `supabase/functions/scheduled-reports/index.ts` |
| para um cadastro que o cron nunca enviava. A regra e de semantica, nao de | `supabase/functions/scheduled-reports/index.ts` |
| `next_send_at`): no maximo um e-mail por ocorrencia, mesmo se a function cair | `supabase/functions/scheduled-reports/index.ts` |
| Cadastro que nao tem como ser enviado e apenas reagendado, sem envio: sai da | `supabase/functions/scheduled-reports/index.ts` |
| Um relatorio com problema nao pode impedir os outros de sair. | `supabase/functions/scheduled-reports/index.ts` |
| P11: smoke test — secure-store must require auth and never leak the FIELD_ENCRYPTION_KEY | `supabase/functions/secure-store/index_test.ts` |
| pode chamar: é uma ação de negócio comum (pedir cotação), não administrativa. | `supabase/functions/send-cotacao-email/index.ts` |
| Rate limit por IP (pedido de redefinicao de senha: 5/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/send-password-reset/index.ts` |
| o service_role, e quem nao e admin (ou nem tem token) nao pode gravar | `supabase/functions/send-password-reset/index.ts` |
| linha permanente no banco. O que o limite protege e o envio de e-mail, | `supabase/functions/send-password-reset/index.ts` |
| P15: smoke test — send-password-reset must not leak Resend API key | `supabase/functions/send-password-reset/index_test.ts` |
| Use ip-api.com (free, no API key required, 45 req/min limit) | `supabase/functions/validate-login/index.ts` |
| Handles notifying external clients about shipment status changes with HMAC signature validation. | `supabase/functions/webhook-status/index.ts` |
| P15: smoke test — webhook-status must not leak secrets | `supabase/functions/webhook-status/index_test.ts` |
| Autenticacao obrigatoria, e ANTES do rate limit: o limitador escreve em | `supabase/functions/whatsapp-notification/index.ts` |
| `rate_limit_logs` com o service_role, e quem nem passou pela auth nao pode | `supabase/functions/whatsapp-notification/index.ts` |
| Rate limit por IP (envio de WhatsApp: 20/min por IP). Esta funcao nao tinha limite nenhum, apesar de | `supabase/functions/whatsapp-notification/index.ts` |
| Espaco no lugar do comentario: `Enums: /* x */ {` nao pode virar `Enums:{` | `tests/contracts/_fonte.ts` |
| `limit` de verdade e projeta apenas as colunas que o `select` pediu. Projetar importa: se o hook | `tests/contracts/executive-metrics-fixtures.ts` |
| mes corrente: 5 linhas, 3 entregues/finalizadas, 2 no prazo, frete 100/200/300/40/20 | `tests/contracts/executive-metrics-fixtures.ts` |
| `limit` de verdade e projeta apenas as colunas que o `select` pediu. Projetar importa: se o hook | `tests/contracts/kpi-benchmark-fixtures.ts` |
| mes corrente: 3 entregas, 2 no prazo, frete 100/200/300 | `tests/contracts/kpi-benchmark-fixtures.ts` |
