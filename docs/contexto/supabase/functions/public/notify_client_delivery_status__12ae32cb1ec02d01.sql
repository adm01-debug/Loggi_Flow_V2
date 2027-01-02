CREATE OR REPLACE FUNCTION public.notify_client_delivery_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.status::text NOT IN ('despachado', 'em_transito', 'saiu_entrega', 'entregue', 'ocorrencia') THEN
    RETURN NEW;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
             || '/functions/v1/notify-client-status',
      headers := json_build_object(
        'Content-Type', 'application/json',
        'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
        'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
      )::jsonb,
      body := json_build_object('entrega_id', NEW.id)::jsonb
    );
  EXCEPTION WHEN OTHERS THEN
    -- Aviso ao cliente e conveniencia: falha de enfileiramento nunca derruba a
    -- atualizacao de status da entrega.
    RAISE WARNING 'notify_client_delivery_status: falha ao enfileirar notificacao da entrega %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$function$
