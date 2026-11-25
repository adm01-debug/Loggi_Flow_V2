CREATE OR REPLACE FUNCTION public.xp_for_level(lvl integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT (lvl - 1) * (lvl - 1) * 100 $function$
