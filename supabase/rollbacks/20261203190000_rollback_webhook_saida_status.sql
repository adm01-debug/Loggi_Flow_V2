-- Rollback de 20261203190000_webhook_saida_status.sql
DROP TRIGGER IF EXISTS tr_webhook_coletas ON public.coletas;
DROP TRIGGER IF EXISTS tr_webhook_entregas ON public.entregas;
DROP FUNCTION IF EXISTS public.fn_tr_webhook_coletas();
DROP FUNCTION IF EXISTS public.fn_tr_webhook_entregas();
DROP FUNCTION IF EXISTS public.fn_webhook_status_alterado(text, uuid, text, text, text, text);
