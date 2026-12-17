CREATE OR REPLACE FUNCTION public.fn_tr_webhook_coletas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.fn_webhook_status_alterado(
    'coleta', NEW.id, NEW.numero_coleta,
    OLD.status::text, NEW.status::text, NEW.codigo_rastreamento
  );
  RETURN NEW;
END;
$function$
