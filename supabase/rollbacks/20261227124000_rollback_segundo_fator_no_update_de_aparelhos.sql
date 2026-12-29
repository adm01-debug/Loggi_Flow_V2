-- Desfaz 20261227124000: aparelhos voltam a aceitar UPDATE sem o segundo fator.
DROP POLICY IF EXISTS "Segundo fator no update" ON public.known_devices;
