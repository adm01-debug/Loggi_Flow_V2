CREATE OR REPLACE FUNCTION public.marca_cotacoes_vencidas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  afetadas integer;
BEGIN
  UPDATE public.cotacoes_frete
     SET status = 'expirada'
   WHERE deleted_at IS NULL
     AND status = 'gerada'
     AND validade_em IS NOT NULL
     AND validade_em < now();

  GET DIAGNOSTICS afetadas = ROW_COUNT;
  RETURN afetadas;
END;
$function$
