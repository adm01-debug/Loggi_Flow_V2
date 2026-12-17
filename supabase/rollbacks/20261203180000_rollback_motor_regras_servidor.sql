-- Rollback de 20261203180000_motor_regras_servidor.sql
-- Remove o motor de regras do servidor e volta ao estado anterior: so o motor do
-- navegador (useBusinessRuleEngine) avalia regras. Nenhuma regra de business_rules
-- e apagada; nenhum log de execucao e apagado.

DROP TRIGGER IF EXISTS tr_regras_coletas ON public.coletas;
DROP TRIGGER IF EXISTS tr_regras_entregas ON public.entregas;

DROP FUNCTION IF EXISTS public.fn_tr_regras_coletas();
DROP FUNCTION IF EXISTS public.fn_tr_regras_entregas();
DROP FUNCTION IF EXISTS public.fn_regras_executar(text, uuid, text, jsonb);
DROP FUNCTION IF EXISTS public.fn_regra_condicoes_ok(jsonb, jsonb);
DROP FUNCTION IF EXISTS public.fn_regra_condicao_ok(jsonb, jsonb);