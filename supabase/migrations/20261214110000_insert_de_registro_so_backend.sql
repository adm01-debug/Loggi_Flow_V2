-- SEG-05: INSERT de tabelas de registro volta a ser do backend
--
-- CAUSA
-- A migration 20260513190513 (mesmo dia da varredura "Strict insert") trocou,
-- em 15 tabelas, as policies de INSERT restritas a service_role por
-- "FOR INSERT TO authenticated WITH CHECK (true)". A 20260513192139 depois
-- reescreveu parte delas como WITH CHECK (auth.uid() IS NOT NULL) — que, para
-- o role authenticated, e sempre verdadeiro.
--
-- EXPLORACAO
-- Qualquer usuario logado pode, pelo PostgREST direto, forjar linhas em
-- login_attempts, rate_limit_logs, geo_blocked_attempts e webhook_deliveries.
-- Isso permite apagar a propria trilha de forca bruta (registros falsos
-- intercalados), fabricar bloqueios de IP inexistentes e marcar entregas de
-- webhook como bem-sucedidas sem que nenhum webhook tenha sido enviado.
--
-- CONSERTO
-- As quatro tabelas sao escritas apenas por edge functions que usam o cliente
-- service_role (validate-login, log-login-attempt, webhook-status). Volta o
-- INSERT para service_role com os nomes originais das policies.
--
-- NAO QUEBRA NADA
-- - login_attempts: cliente so faz SELECT (LoginAttemptsLog.tsx:34,
--   SecurityOverviewPanel.tsx:94). Escrita: validate-login:107/150/241/308 e
--   log-login-attempt:92, ambas com supabaseAdmin.
-- - rate_limit_logs: cliente faz SELECT (useRateLimitLogs.ts:34, :80 e
--   SecurityOverviewPanel.tsx:104) e DELETE por janela de tempo — policy de
--   DELETE nao e tocada aqui.
-- - geo_blocked_attempts: cliente so faz SELECT
--   (GeoBlockingPanel.tsx:158). Escrita: validate-login:233 com supabaseAdmin.
-- - webhook_deliveries: cliente so faz SELECT
--   (useClientWebhooks.tsx:62). Escrita: webhook-status:166/187 com o cliente
--   admin da edge.
-- - Funcoes que rodam como dono e triggers nao passam por RLS.

DROP POLICY IF EXISTS "Authenticated can log login attempts" ON public.login_attempts;
CREATE POLICY "System can insert login attempts" ON public.login_attempts
  FOR INSERT TO service_role WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can insert rate limit logs" ON public.rate_limit_logs;
CREATE POLICY "System can insert rate limit logs" ON public.rate_limit_logs
  FOR INSERT TO service_role WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can log geo blocked attempts" ON public.geo_blocked_attempts;
CREATE POLICY "System can insert geo blocked attempts" ON public.geo_blocked_attempts
  FOR INSERT TO service_role WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can insert webhook deliveries" ON public.webhook_deliveries;
CREATE POLICY "Service can insert webhook deliveries" ON public.webhook_deliveries
  FOR INSERT TO service_role WITH CHECK (true);