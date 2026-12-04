-- Rollback: desliga a notificacao automatica de status ao cliente final.
DROP TRIGGER IF EXISTS entregas_notify_client_status ON public.entregas;
DROP FUNCTION IF EXISTS public.notify_client_delivery_status();
