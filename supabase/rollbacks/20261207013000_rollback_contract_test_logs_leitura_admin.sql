-- Reverte 20261207013000: `public.contract_test_logs` volta a nao ter policy de
-- SELECT.
-- Consequencia esperada: o painel "Saude dos contratos de integracao" em
-- /gestao-webhooks volta a mostrar zero linha para todo mundo, inclusive admin,
-- sem erro na tela. As edge functions continuam gravando (service_role nao
-- passa por RLS).
DROP POLICY IF EXISTS "Contract logs: leitura admin" ON public.contract_test_logs;
