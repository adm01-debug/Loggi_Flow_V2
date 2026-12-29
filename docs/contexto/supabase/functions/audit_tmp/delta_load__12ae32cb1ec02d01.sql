CREATE OR REPLACE FUNCTION audit_tmp.delta_load()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ begin return 0; end $function$
