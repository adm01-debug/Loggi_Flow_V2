-- Rollback de 20261214110000_insert_de_registro_so_backend.sql
-- Recria as policies abertas para authenticated como ficaram depois de
-- 20260513190513.

DROP POLICY IF EXISTS "System can insert login attempts" ON public.login_attempts;
CREATE POLICY "Authenticated can log login attempts" ON public.login_attempts
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "System can insert rate limit logs" ON public.rate_limit_logs;
CREATE POLICY "Authenticated can insert rate limit logs" ON public.rate_limit_logs
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "System can insert geo blocked attempts" ON public.geo_blocked_attempts;
CREATE POLICY "Authenticated can log geo blocked attempts" ON public.geo_blocked_attempts
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Service can insert webhook deliveries" ON public.webhook_deliveries;
CREATE POLICY "Authenticated can insert webhook deliveries" ON public.webhook_deliveries
  FOR INSERT TO authenticated WITH CHECK (true);