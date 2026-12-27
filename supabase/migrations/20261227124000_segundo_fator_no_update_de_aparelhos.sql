-- Complemento de 20261226220000 (2FA cobrado no servidor).
--
-- O porteiro libera POST em `/known_devices` antes do código para registrar o
-- aparelho e disparar o aviso de "novo dispositivo". No PostgREST um upsert
-- (`Prefer: resolution=merge-duplicates`) também é POST, e alterava linhas já
-- existentes com apenas a senha. Esta policy exige o segundo fator no UPDATE;
-- o INSERT continua liberado. Quem não tem 2FA não muda (`exigir_aal2()` libera).

DROP POLICY IF EXISTS "Segundo fator no update" ON public.known_devices;

CREATE POLICY "Segundo fator no update" ON public.known_devices
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.exigir_aal2()))
  WITH CHECK ((SELECT public.exigir_aal2()));
