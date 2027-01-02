CREATE OR REPLACE FUNCTION public.exigir_motivo_cancelamento_fatura()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
BEGIN
  IF NEW.status = 'cancelada' AND NEW.deleted_at IS NULL THEN
    IF nullif(btrim(coalesce(NEW.motivo_cancelamento, '')), '') IS NULL THEN
      RAISE EXCEPTION 'fatura cancelada sem motivo'
        USING ERRCODE = '22023',
              HINT = 'Informe motivo_cancelamento ao cancelar a fatura.';
    END IF;
  END IF;

  -- Fatura reaberta: o motivo antigo explicaria um cancelamento que nao vale mais.
  IF TG_OP = 'UPDATE'
     AND OLD.status = 'cancelada'
     AND NEW.status <> 'cancelada' THEN
    NEW.motivo_cancelamento := NULL;
  END IF;

  RETURN NEW;
END;
$function$
