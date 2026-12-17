-- Reverte 20261214094500_security_events_insert_restrito_ao_dono.sql:
-- recria a policy generica exatamente como estava em 20260513192139.
DROP POLICY IF EXISTS "Strict insert security events" ON public.security_events;
CREATE POLICY "Strict insert security events" ON public.security_events
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);