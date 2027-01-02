CREATE OR REPLACE FUNCTION public.registrar_mudanca_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  _de   text;
  _para text;
BEGIN
  _de   := to_jsonb(OLD) ->> 'status';
  _para := to_jsonb(NEW) ->> 'status';

  IF _de IS NOT DISTINCT FROM _para THEN
    RETURN NEW;
  END IF;

  -- audit_logs nao tem entity_type/entity_id: as colunas reais sao table_name e
  -- record_id (uuid). A versao anterior estourava 42703 ao rodar.
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    'status_alterado',
    TG_TABLE_NAME,
    (to_jsonb(NEW) ->> 'id')::uuid,
    jsonb_build_object('status', _de),
    jsonb_build_object('status', _para)
  );

  RETURN NEW;
END;
$function$
