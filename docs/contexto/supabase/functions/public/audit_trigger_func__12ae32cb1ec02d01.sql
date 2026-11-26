CREATE OR REPLACE FUNCTION public.audit_trigger_func()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  old_data JSONB := NULL;
  new_data JSONB := NULL;
  changed_fields TEXT[] := ARRAY[]::TEXT[];
  current_user_id UUID;
  current_user_email TEXT;
  current_user_name TEXT;
  field_name TEXT;
BEGIN
  -- Get current user info from auth context
  current_user_id := auth.uid();
  
  IF current_user_id IS NOT NULL THEN
    SELECT email INTO current_user_email FROM auth.users WHERE id = current_user_id;
    SELECT full_name INTO current_user_name FROM public.profiles WHERE id = current_user_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    old_data := to_jsonb(OLD);
    INSERT INTO public.audit_logs (
      table_name, record_id, action, old_data, new_data, changed_fields,
      user_id, user_email, user_name
    ) VALUES (
      TG_TABLE_NAME, OLD.id, TG_OP, old_data, NULL, NULL,
      current_user_id, current_user_email, current_user_name
    );
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    old_data := to_jsonb(OLD);
    new_data := to_jsonb(NEW);
    
    -- Detect changed fields
    FOR field_name IN SELECT jsonb_object_keys(new_data)
    LOOP
      IF (old_data->field_name) IS DISTINCT FROM (new_data->field_name) THEN
        changed_fields := array_append(changed_fields, field_name);
      END IF;
    END LOOP;
    
    -- Only log if there are actual changes
    IF array_length(changed_fields, 1) > 0 THEN
      INSERT INTO public.audit_logs (
        table_name, record_id, action, old_data, new_data, changed_fields,
        user_id, user_email, user_name
      ) VALUES (
        TG_TABLE_NAME, NEW.id, TG_OP, old_data, new_data, changed_fields,
        current_user_id, current_user_email, current_user_name
      );
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'INSERT' THEN
    new_data := to_jsonb(NEW);
    INSERT INTO public.audit_logs (
      table_name, record_id, action, old_data, new_data, changed_fields,
      user_id, user_email, user_name
    ) VALUES (
      TG_TABLE_NAME, NEW.id, TG_OP, NULL, new_data, NULL,
      current_user_id, current_user_email, current_user_name
    );
    RETURN NEW;
  END IF;
  
  RETURN NULL;
END;
$function$
