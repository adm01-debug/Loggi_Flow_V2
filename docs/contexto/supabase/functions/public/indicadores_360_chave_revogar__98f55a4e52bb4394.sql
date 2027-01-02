CREATE OR REPLACE FUNCTION public.indicadores_360_chave_revogar(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'so o administrador revoga chave de indicadores'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.indicadores_360_chaves
     SET ativo = false, revogado_em = now()
   WHERE id = p_id AND ativo;

  RETURN FOUND;
END
$function$
