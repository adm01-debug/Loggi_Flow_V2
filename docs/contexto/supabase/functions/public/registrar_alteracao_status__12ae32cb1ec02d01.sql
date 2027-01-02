CREATE OR REPLACE FUNCTION public.registrar_alteracao_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_antes jsonb;
  v_depois jsonb;
BEGIN
  IF TG_TABLE_NAME = 'codigos_rastreio' THEN
    IF NEW.conhecido IS NOT DISTINCT FROM OLD.conhecido THEN
      RETURN NEW;
    END IF;
    v_antes := jsonb_build_object('conhecido', OLD.conhecido);
    v_depois := jsonb_build_object('conhecido', NEW.conhecido);
  ELSE
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;
    v_antes := jsonb_build_object('status', OLD.status);
    v_depois := jsonb_build_object('status', NEW.status);
  END IF;

  -- Colunas reais de `audit_logs` (manifesto 2026-12-09): `table_name`,
  -- `record_id`, `old_data`, `new_data`, `changed_fields`. `action` tem CHECK
  -- para INSERT/UPDATE/DELETE, entao o marco vem em `changed_fields` e
  -- `new_data.origem`, nao em `action`.
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data, changed_fields, created_at)
  VALUES (
    v_uid,
    'UPDATE',
    TG_TABLE_NAME,
    NEW.id::text,
    v_antes,
    v_depois || jsonb_build_object('origem', CASE WHEN v_uid IS NULL THEN 'servico' ELSE 'usuario' END),
    CASE WHEN TG_TABLE_NAME = 'codigos_rastreio' THEN ARRAY['conhecido'] ELSE ARRAY['status'] END,
    now()
  );
  RETURN NEW;
END;
$function$
