-- Reverte 20261207013500: remove o resumo por integracao.
-- Consequencia esperada: o painel "Saude dos contratos de integracao" passa a
-- mostrar o estado de erro ("nao foi possivel ler"), porque a RPC deixa de
-- existir. A tabela `contract_test_logs` e a policy de leitura nao mudam.
DROP FUNCTION IF EXISTS public.contract_health_summary(integer);
