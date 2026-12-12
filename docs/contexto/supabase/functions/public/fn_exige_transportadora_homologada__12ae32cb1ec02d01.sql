CREATE OR REPLACE FUNCTION public.fn_exige_transportadora_homologada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.transportadora_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.transportadora_id IS DISTINCT FROM OLD.transportadora_id) THEN
    IF NOT EXISTS (
      SELECT 1
        FROM public.transportadoras t
       WHERE t.id = NEW.transportadora_id
         AND t.homologada
         AND t.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Transportadora nao homologada (ou excluida): homologue no Singu antes de usar em %', TG_TABLE_NAME
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
