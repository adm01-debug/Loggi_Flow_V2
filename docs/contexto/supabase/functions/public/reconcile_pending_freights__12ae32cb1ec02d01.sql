CREATE OR REPLACE FUNCTION public.reconcile_pending_freights()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    reconciled_count integer := 0;
BEGIN
    -- Simula uma lógica de reconciliação real
    -- Atualiza fretes que estão 'pendentes' há mais de 24h para 'erro_verificado' ou similar se não houver atualização
    UPDATE public.freights
    SET status = 'error_reconciled',
        updated_at = now()
    WHERE status = 'pending' 
      AND created_at < now() - interval '24 hours';
      
    GET DIAGNOSTICS reconciled_count = ROW_COUNT;
    
    RETURN jsonb_build_object(
        'status', 'success',
        'reconciled_count', reconciled_count,
        'timestamp', now()
    );
END;
$function$
