CREATE OR REPLACE FUNCTION public.fn_tr_regras_entregas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.fn_regras_executar('entrega', NEW.id, 'on_create', to_jsonb(NEW));
  ELSE
    PERFORM public.fn_regras_executar('entrega', NEW.id, 'on_update', to_jsonb(NEW));
  END IF;
  RETURN NEW;
END;
$function$
