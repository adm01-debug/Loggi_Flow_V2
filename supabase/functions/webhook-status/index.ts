import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { log } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { requireInternalSecret, requireRole } from "../_shared/auth.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { parseWebhookStatusInput } from "./parse.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { assinarPayload, montarPayloadStatusChange } from "./payload.ts";

/**
 * Webhook Status Edge Function
 * Handles notifying external clients about shipment status changes with HMAC signature validation.
 */
export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    )!;
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Aceita chamadas internas (x-internal-secret) ou usuários admin
    const isInternal = requireInternalSecret(req);
    const roleAuth = isInternal ? null : await requireRole(req, ["admin"]);
    if (!isInternal && (!roleAuth || !roleAuth.ok)) {
      const status = roleAuth && !roleAuth.ok ? roleAuth.status : 401;
      return new Response(
        JSON.stringify({
          error: status === 403 ? "Forbidden" : "Unauthorized",
        }),
        {
          status,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }
    // sub do usuário autenticado (nulo para chamadas internas)
    const callerSub =
      !isInternal && roleAuth?.ok ? roleAuth.claims.sub : undefined;

    // Contract Validation: quem recusa agora e o schema Zod de `./contract.ts`,
    // rodando sobre o corpo CRU e DEPOIS da auth acima — quem nao prova
    // identidade recebe 401, nao um 422 que confirmaria o formato esperado. Ate
    // aqui o schema nao existia e a recusa era so a de `parse.ts`
    // (`requireEnum`/`requireString`), que responde `validationErrorResponse`
    // — 422 tambem (`_shared/validate.ts:118`), mas no envelope antigo
    // `{error, field, message}`. A recusa sai agora no envelope unico de
    // `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
    // `parse.ts` segue no caminho porque e ele quem monta o objeto tipado que o
    // `switch` abaixo consome.
    const corpo = (await req.json()) as Record<string, unknown>;

    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, corpo);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, {
        version: "v1",
        requestId: requestIdDe(req),
      });
    }

    const parsed = parseWebhookStatusInput(corpo);

    switch (parsed.action) {
      case "notify_status_change": {
        const {
          entity,
          entrega_id,
          coleta_id,
          old_status,
          new_status,
          numero_entrega,
          numero_coleta,
          codigo_rastreamento,
        } = parsed.data;

        // Get active webhooks configured for this specific event (status)
        const { data: webhooks, error: whError } = await supabase
          .from("client_webhooks")
          .select("*")
          .eq("active", true);

        if (whError) throw whError;

        // Ficha 06-02 item 4: coleta ganhou o mesmo canal da entrega. Webhook
        // cadastrado com `<entidade>.<status>` só recebe aquela entidade; sem
        // prefixo vale para as duas, para não silenciar cadastro antigo.
        const eventName = `${entity}.status_changed`;
        const matchesEvent = (events: string[] | null) =>
          (events || []).some(
            (e) =>
              e === "*" ||
              e === new_status ||
              e === `${entity}.*` ||
              e === eventName ||
              (entity === "coleta" && e === new_status),
          );

        // Filter webhooks that match the event
        const relevantWebhooks = (webhooks || []).filter((wh) =>
          matchesEvent(wh.events),
        );

        // Etapa 047: `version` e `occurred_at` fecham o payload que vai para o
        // parceiro. `timestamp` fica porque e o nome que a integracao ja le.
        const occurredAt = new Date().toISOString();
        const payload = montarPayloadStatusChange({
          entity,
          entregaId: entrega_id,
          coletaId: coleta_id,
          oldStatus: old_status,
          newStatus: new_status,
          numeroEntrega: numero_entrega,
          numeroColeta: numero_coleta,
          codigoRastreamento: codigo_rastreamento,
          occurredAt,
        });
        const results = [];

        for (const webhook of relevantWebhooks) {
          try {
            // Generate HMAC-SHA256 signature for security
            const signatureHex = await assinarPayload(
              webhook.secret,
              payload,
              occurredAt,
            );

            // Send notification to external endpoint
            const response = await safeFetch(webhook.url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Webhook-Signature": signatureHex,
                "X-Webhook-Signature-256": `sha256=${signatureHex}`,
                "X-Webhook-Timestamp": occurredAt,
                "X-Webhook-Event": eventName,
                "User-Agent": "Loggi Flow-Webhook-Dispatcher/1.0",
              },
              body: JSON.stringify(payload),
              // Timeout after 10 seconds
              signal: AbortSignal.timeout(10000),
            });

            results.push({
              webhook_id: webhook.id,
              status: response.status,
              success: response.ok,
            });

            // Log delivery attempt with details for auditing
            await supabase.from("webhook_deliveries").insert({
              webhook_id: webhook.id,
              event_type: eventName,
              payload,
              response_status: response.status,
              success: response.ok,
              error_message: response.ok ? null : `HTTP ${response.status}`,
            });
          } catch (err) {
            log.error(`Failed to deliver webhook ${webhook.id}:`, {
              erro: String(err),
            });
            results.push({
              webhook_id: webhook.id,
              status: 0,
              success: false,
              error:
                err instanceof Error ? err.message : "Unknown delivery error",
            });

            // Log failed delivery
            await supabase.from("webhook_deliveries").insert({
              webhook_id: webhook.id,
              event_type: eventName,
              payload,
              response_status: 0,
              success: false,
              error_message:
                err instanceof Error
                  ? err.message
                  : "Delivery Timeout or Connection Error",
            });
          }
        }

        // Auditoria: registrar quem disparou notificação e para quantos webhooks
        await supabase
          .from("audit_logs")
          .insert({
            action: "webhook_notify_status_change",
            table_name: "client_webhooks",
            record_id:
              entity === "coleta" ? (coleta_id ?? entrega_id) : entrega_id,
            user_id: callerSub ?? null,
            new_data: { processed: relevantWebhooks.length, new_status },
          })
          .then(() => {
            /* best-effort */
          });

        return new Response(
          JSON.stringify({
            success: true,
            processed: relevantWebhooks.length,
            results,
          }),
          {
            status: 200,
            headers: { ...headers, "Content-Type": "application/json" },
          },
        );
      }

      case "redeliver": {
        // Etapa 176 — reenvio: pega o payload ja gravado em `webhook_deliveries`,
        // busca o webhook de destino e reenvia assinado, registrando a nova
        // tentativa como uma entrega propria (historico completo preservado).
        const { delivery_id } = parsed.data;
        const { data: delivery, error: deliveryError } = await supabase
          .from("webhook_deliveries")
          .select("id, webhook_id, event_type, payload")
          .eq("id", delivery_id)
          .maybeSingle();
        if (deliveryError) throw deliveryError;
        if (!delivery) {
          return new Response(
            JSON.stringify({ success: false, error: "delivery_not_found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
        const { data: webhook, error: webhookError } = await supabase
          .from("client_webhooks")
          .select("id, url, secret, active")
          .eq("id", delivery.webhook_id)
          .maybeSingle();
        if (webhookError) throw webhookError;
        if (!webhook) {
          return new Response(
            JSON.stringify({ success: false, error: "webhook_not_found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
        if (!webhook.active) {
          return new Response(
            JSON.stringify({ success: false, error: "webhook_inactive" }),
            {
              status: 409,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const payloadRedelivery = delivery.payload ?? {};
        const ocorridoEm = new Date().toISOString();
        const signatureRedelivery = await assinarPayload(
          webhook.secret,
          payloadRedelivery,
          ocorridoEm,
        );
        let redeliveryStatus = 0;
        let redeliveryError: string | null = null;
        try {
          const response = await safeFetch(webhook.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Webhook-Signature": signatureRedelivery,
              "X-Webhook-Signature-256": `sha256=${signatureRedelivery}`,
              "X-Webhook-Timestamp": ocorridoEm,
              "X-Webhook-Event": delivery.event_type,
              "X-Webhook-Redelivery": delivery_id,
              "User-Agent": "Loggi Flow-Webhook-Dispatcher/1.0",
            },
            body: JSON.stringify(payloadRedelivery),
            signal: AbortSignal.timeout(10000),
          });
          redeliveryStatus = response.status;
          if (!response.ok) redeliveryError = `HTTP ${response.status}`;
        } catch (err) {
          redeliveryError =
            err instanceof Error
              ? err.message
              : "Delivery Timeout or Connection Error";
          log.error(`Redelivery of ${delivery_id} failed:`, {
            erro: String(err),
          });
        }

        const { data: novaEntrega, error: logError } = await supabase
          .from("webhook_deliveries")
          .insert({
            webhook_id: webhook.id,
            event_type: delivery.event_type,
            payload: payloadRedelivery,
            response_status: redeliveryStatus,
            success: redeliveryError === null,
            error_message: redeliveryError,
          })
          .select("id")
          .maybeSingle();
        if (logError) throw logError;

        return new Response(
          JSON.stringify({
            success: redeliveryError === null,
            redelivered_from: delivery_id,
            delivery_id: novaEntrega?.id ?? null,
            status: redeliveryStatus,
            error: redeliveryError,
          }),
          {
            status: 200,
            headers: { ...headers, "Content-Type": "application/json" },
          },
        );
      }

      case "list_webhooks": {
        // Filtrar por dono quando chamado por usuário autenticado (não chamada interna)
        const whQuery = supabase
          .from("client_webhooks")
          .select("id, url, events, active, created_at")
          .order("created_at", { ascending: false });
        const { data: webhooks, error } = callerSub
          ? await whQuery.eq("created_by", callerSub)
          : await whQuery;

        if (error) throw error;
        return new Response(JSON.stringify({ success: true, data: webhooks }), {
          status: 200,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, headers);
    }
    log.error("Webhook dispatcher critical failure:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(
      JSON.stringify({ success: false, error: "INTERNAL_ERROR" }),
      {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
