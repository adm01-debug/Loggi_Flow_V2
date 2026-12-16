CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limit_logs(retention_days integer DEFAULT 7)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  removidas integer;
BEGIN
  IF retention_days IS NULL OR retention_days < 1 THEN
    RAISE EXCEPTION 'retention_days tem de ser >= 1 (recebido: %)', retention_days;
  END IF;

  DELETE FROM public.rate_limit_logs
   WHERE created_at < now() - (retention_days || ' days')::interval;

  GET DIAGNOSTICS removidas = ROW_COUNT;
  RETURN removidas;
END;
$function$
