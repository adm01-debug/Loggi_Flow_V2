CREATE OR REPLACE FUNCTION public.registrar_mudanca_status_fatura()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  _de     text;
  _para   text;
  _motivo_de   text;
  _motivo_para text;
  _acao   text;
BEGIN
  _de   := to_jsonb(OLD) ->> 'status';
  _para := to_jsonb(NEW) ->> 'status';
  _motivo_de   := OLD.motivo_cancelamento;
  _motivo_para := NEW.motivo_cancelamento;

  -- Nada mudou de fato: sem registro.
  IF _de IS NOT DISTINCT FROM _para
     AND _motivo_de IS NOT DISTINCT FROM _motivo_para THEN
    RETURN NEW;
  END IF;

  -- O motivo faz parte do antes/depois: reabrir a fatura apaga a coluna no
  -- registro, mas o texto continua aqui; trocar o motivo deixa o anterior.
  _acao := CASE
    WHEN _de IS DISTINCT FROM _para THEN 'status_alterado'
    ELSE 'motivo_alterado'
  END;

  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    _acao,
    TG_TABLE_NAME,
    (to_jsonb(NEW) ->> 'id')::uuid,
    jsonb_build_object('status', _de, 'motivo_cancelamento', _motivo_de),
    jsonb_build_object('status', _para, 'motivo_cancelamento', _motivo_para)
  );

  RETURN NEW;
END;
$function$
