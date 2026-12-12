CREATE OR REPLACE FUNCTION public.fn_webhook_status_alterado(p_entidade text, p_id uuid, p_numero text, p_old_status text, p_new_status text, p_rastreio text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_url      text;
  v_body     jsonb;
  v_headers  jsonb;
BEGIN
  -- Sem webhook ativo nao ha o que enviar: evita um request por UPDATE.
  IF NOT EXISTS (SELECT 1 FROM public.client_webhooks WHERE active) THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'project_url';
  IF v_url IS NULL THEN
    RETURN;
  END IF;

  SELECT jsonb_object_agg(name, decrypted_secret) INTO v_headers
    FROM vault.decrypted_secrets
   WHERE name IN ('anon_key', 'internal_fn_secret');

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'apikey', v_headers->>'anon_key',
    'Authorization', 'Bearer ' || (v_headers->>'anon_key'),
    'x-internal-secret', v_headers->>'internal_fn_secret'
  );

  v_body := jsonb_build_object(
    'action', 'notify_status_change',
    'data', jsonb_build_object(
      'entity', p_entidade,
      'entrega_id', p_id,
      'coleta_id', CASE WHEN p_entidade = 'coleta' THEN p_id::text END,
      'new_status', p_new_status,
      'old_status', p_old_status,
      'numero_entrega', CASE WHEN p_entidade = 'entrega' THEN p_numero END,
      'numero_coleta', CASE WHEN p_entidade = 'coleta' THEN p_numero END,
      'codigo_rastreamento', p_rastreio
    )
  );

  PERFORM net.http_post(
    url := v_url || '/functions/v1/webhook-status',
    headers := v_headers,
    body := v_body,
    timeout_milliseconds := 10000
  );
EXCEPTION WHEN OTHERS THEN
  -- Webhook quebrado nunca impede o operador de mudar o status.
  RAISE WARNING 'fn_webhook_status_alterado(%): %', p_entidade, SQLERRM;
END;
$function$
