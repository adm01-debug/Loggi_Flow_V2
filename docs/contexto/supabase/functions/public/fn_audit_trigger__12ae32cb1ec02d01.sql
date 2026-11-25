CREATE OR REPLACE FUNCTION public.fn_audit_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  changed_cols text[];
  col text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (
      table_name, record_id, action, old_data, user_id
    ) VALUES (
      TG_TABLE_NAME,
      OLD.id::text,
      'DELETE',
      to_jsonb(OLD),
      auth.uid()
    );
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Compute changed fields
    changed_cols := ARRAY[]::text[];
    FOR col IN SELECT column_name FROM information_schema.columns WHERE table_schema = TG_TABLE_SCHEMA AND table_name = TG_TABLE_NAME LOOP
      IF to_jsonb(NEW) ->> col IS DISTINCT FROM to_jsonb(OLD) ->> col THEN
        changed_cols := changed_cols || col;
      END IF;
    END LOOP;
    
    INSERT INTO public.audit_logs (
      table_name, record_id, action, old_data, new_data, changed_fields, user_id
    ) VALUES (
      TG_TABLE_NAME,
      NEW.id::text,
      'UPDATE',
      to_jsonb(OLD),
      to_jsonb(NEW),
      changed_cols,
      auth.uid()
    );
    RETURN NEW;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (
      table_name, record_id, action, new_data, user_id
    ) VALUES (
      TG_TABLE_NAME,
      NEW.id::text,
      'INSERT',
      to_jsonb(NEW),
      auth.uid()
    );
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$function$
