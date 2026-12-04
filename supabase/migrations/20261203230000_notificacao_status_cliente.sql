-- =============================================================================
-- Notificacao automatica de status ao cliente final (ficha docs/pendencias/05-05)
-- =============================================================================
-- Medido em 2026-12-03: nenhum trigger, cron ou function disparava WhatsApp ao
-- cliente quando a entrega mudava de status. O texto existia (acao
-- `send_status_update` em whatsapp-notification) e a flag
-- `whatsapp_notifications_enabled` estava LIGADA, mas nada chamava.
--
-- Esta migration cria o trigger. Regras (fechadas de proposito):
--   * so quando `status` realmente muda (UPDATE ... OF status);
--   * so nos status que o cliente acompanha: despachado, em_transito,
--     saiu_entrega, entregue, ocorrencia;
--   * a function `notify-client-status` le `clientes.contato_telefone`, confere
--     a flag `whatsapp_notifications_enabled` e delega para
--     `whatsapp-notification` -> Evolution API. Sem telefone, nenhuma mensagem.
--
-- O trigger nao chama HTTP direto: ele enfileira no pg_net, que e assincrono e
-- NUNCA segura nem aborta o UPDATE da entrega (`EXCEPTION` engolido com WARNING).
--
-- Pre-requisitos: Vault com `project_url`, `anon_key` e `internal_fn_secret` e a
-- function `notify-client-status` deployada.
-- =============================================================================

-- SECURITY DEFINER justificado: o trigger roda no UPDATE de `entregas` feito por qualquer usuário
-- (inclusive o app com RLS); a função só pode ler o Vault (secrets do projeto) e enfileirar via pg_net,
-- privilégios que os roles de aplicação não têm. O search_path fixo evita sequestro de objetos e a
-- função não expõe dado algum — só posta um id de entrega para a Edge Function.
CREATE OR REPLACE FUNCTION public.notify_client_delivery_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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
$$;

DROP TRIGGER IF EXISTS entregas_notify_client_status ON public.entregas;

CREATE TRIGGER entregas_notify_client_status
  AFTER UPDATE OF status ON public.entregas
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.notify_client_delivery_status();
