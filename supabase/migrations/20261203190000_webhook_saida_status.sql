-- =============================================================================
-- Ficha 06-02 itens 1 e 4 — webhooks de SAIDA disparados pelo banco.
--
-- Antes: a tela /webhooks cadastrava client_webhooks, mas nada no banco nem no
-- codigo chamava `webhook-status` com `notify_status_change` (medido: grep no
-- repo inteiro so achava a definicao e os testes). O cliente cadastrava o
-- webhook e nunca recebia nada. Alem disso, so entrega existia; coleta nao.
--
-- Agora: gatilho AFTER UPDATE OF status em `entregas` e `coletas` chama
-- `fn_webhook_status_alterado`, que faz um POST assincrono via pg_net para a
-- edge function `webhook-status` com o segredo interno do Vault (mesmo padrao
-- do job `system-heartbeat-probe-5m`).
--
-- Por que pg_net e nao chamada direta: HTTP dentro da transacao segura o lock
-- da linha pelo tempo da rede e, se o cliente estiver fora do ar, derrubaria o
-- UPDATE do operador. pg_net enfileira e responde na hora; a entrega e
-- registrada em webhook_deliveries pela propria function.
--
-- Pre-requisitos (ja em producao): extensao pg_net, secrets `project_url`,
-- `anon_key` e `internal_fn_secret` no Vault, e o secret INTERNAL_FN_SECRET da
-- function igual ao do Vault.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_webhook_status_alterado(
  p_entidade   text,
  p_id         uuid,
  p_numero     text,
  p_old_status text,
  p_new_status text,
  p_rastreio   text DEFAULT NULL
)
 RETURNS void
 LANGUAGE plpgsql
-- SECURITY DEFINER justificado: le os secrets do Vault e dispara net.http_post;
-- o usuario que atualiza a coleta/entrega nao tem essas permissoes.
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
$function$;

COMMENT ON FUNCTION public.fn_webhook_status_alterado(text, uuid, text, text, text, text) IS
  'Dispara webhook-status/notify_status_change via pg_net quando o status muda (ficha 06-02).';

REVOKE ALL ON FUNCTION public.fn_webhook_status_alterado(text, uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_tr_webhook_entregas()
 RETURNS trigger
 LANGUAGE plpgsql
-- SECURITY DEFINER justificado: chama fn_webhook_status_alterado, que precisa
-- ler o Vault e usar pg_net.
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.fn_webhook_status_alterado(
    'entrega', NEW.id, NEW.numero_entrega,
    OLD.status::text, NEW.status::text, NEW.codigo_rastreamento
  );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_webhook_coletas()
 RETURNS trigger
 LANGUAGE plpgsql
-- SECURITY DEFINER justificado: idem fn_tr_webhook_entregas.
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.fn_webhook_status_alterado(
    'coleta', NEW.id, NEW.numero_coleta,
    OLD.status::text, NEW.status::text, NEW.codigo_rastreamento
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS tr_webhook_entregas ON public.entregas;
CREATE TRIGGER tr_webhook_entregas
  AFTER UPDATE OF status ON public.entregas
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.deleted_at IS NULL)
  EXECUTE FUNCTION public.fn_tr_webhook_entregas();

DROP TRIGGER IF EXISTS tr_webhook_coletas ON public.coletas;
CREATE TRIGGER tr_webhook_coletas
  AFTER UPDATE OF status ON public.coletas
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.deleted_at IS NULL)
  EXECUTE FUNCTION public.fn_tr_webhook_coletas();
