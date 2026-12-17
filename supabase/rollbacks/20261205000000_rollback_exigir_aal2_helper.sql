-- Rollback: retira a barreira de MFA do servidor (ficha 07-01).
--
-- A funcao so foi ADICIONADA e nao e chamada por nenhuma policy existente, entao
-- o DROP devolve o banco exatamente ao estado anterior. Nao ha dado perdido.
DROP FUNCTION IF EXISTS public.exigir_aal2();
