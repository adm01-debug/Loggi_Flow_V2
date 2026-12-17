-- Reverte 20261213231652_drop_cleanup_old_telemetry_logs_no_arg_overload.sql:
-- recria public.cleanup_old_telemetry_logs() exatamente como estava (texto lido do
-- banco oficial antes do DROP).
CREATE OR REPLACE FUNCTION public.cleanup_old_telemetry_logs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    DELETE FROM public.telemetry_logs
    WHERE created_at < now() - INTERVAL '30 days';
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.cleanup_old_telemetry_logs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_telemetry_logs() TO service_role;
