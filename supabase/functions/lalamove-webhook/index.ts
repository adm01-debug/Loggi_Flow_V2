import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log, redact } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  resolverVersao,
  versaoPedida,
} from "../_shared/contracts/versaoNoWebhook.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { registrarContratoLog } from "../_shared/registrarContratoLog.ts";
import { verifyWebhookHmac } from "../_shared/webhookSignature.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { envelopeV2 } from "../_shared/contracts/envelopeV2.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { bodyHash, buildEventKey } from "../_shared/idempotency.ts";
import { isTestModeRequest } from "../_shared/testMode.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Map Lalamove status to our internal status
function mapLalamoveStatus(status: string): string {
  const statusMap: Record<string, string> = {
    ASSIGNING_DRIVER: "aguardando_motorista",
    ON_GOING: "em_transito",
    PICKED_UP: "coletado",
    COMPLETED: "entregue",
    CANCELED: "cancelado",
    REJECTED: "rejeitado",
    EXPIRED: "expirado",
  };
  return statusMap[status] || status.toLowerCase();
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        Allow: "POST, OPTIONS",
      },
    });
  }

  try {
    // P13: rate limit per IP (100 req/min for webhooks)
    const rl = await checkRateLimitSafe(req, "lalamove-webhook", {
      maxRequests: 100,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({ error: rl.message ?? "rate limited" }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const payload = await req.text();
    const signature = req.headers.get("x-lalamove-signature") || "";
    // Etapa 011: producao recusa o bypass mesmo com ALLOW_TEST_MODE=true.
    const isTestMode = isTestModeRequest(req);

    log.info("Received Lalamove webhook");

    // Etapa 009 — HMAC antes do contrato: POST sem assinatura recebe 401, não 400.
    // Comparação constante via _shared/webhookSignature.ts.
    if (!isTestMode) {
      const isVerified = await verifyWebhookHmac(
        payload,
        signature,
        "LALAMOVE_API_SECRET",
      );
      if (!isVerified) {
        log.error("Invalid webhook signature");
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Corpo ilegivel vem DEPOIS da assinatura: quem nao prova ser a Lalamove
    // recebe 401, nao um 400 que confirma o formato. Aqui a assinatura ja foi
    // conferida sobre o texto cru, entao um `{` solto e erro de contrato (400).
    // `any` mantem o contrato que o validateContract abaixo confere em runtime.
    let webhookData: any;
    try {
      webhookData = JSON.parse(payload);
    } catch {
      log.warn("[lalamove-webhook] corpo JSON invalido pos-assinatura");
      return new Response(JSON.stringify({ error: "INVALID_JSON" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Cliente so depois da assinatura: banco fora do ar nao pode transformar um
    // POST sem assinatura em 500 — a recusa (401) nao depende de estado.
    // `autoRefreshToken: false`: sem isso o supabase-js liga um setInterval de
    // auto-refresh por request (o service_role nao tem sessao de usuario) e o
    // timer fica pendurado no teste (deno 1.x acusa leak — etapa 108).
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Contract Validation: o schema Zod de `contract.ts` e quem recusa, e ele
    // descreve o corpo do PARCEIRO (`eventType`/`data`) — por isso a validacao
    // vem ANTES do adaptador v1->v2. Ate aqui o schema existia no repo sem
    // nenhum handler importa-lo: a recusa era `requireString(event_type)` +
    // `if (!payload)` rodando sobre o corpo JA adaptado, onde `paraV2` sempre
    // produz `event_type` preenchido e `payload` objeto — ou seja, a recusa era
    // inalcancavel. A resposta agora e o envelope unico de `_shared/contracts`
    // (422 `VALIDATION_FAILED` com `fields[].path`).
    let erroDeContrato: Error | undefined;
    try {
      // Corpo que ja chega no envelope v2 nao e descrito pelo schema v1 (ali
      // `eventType`/`data` ficam na raiz): quem recusa nesse caso e
      // `envelopeV2`. Mesmo criterio de `paraV2` (`webhookV2.ts:174`); o efeito
      // sobre corpo em forma v1 que mande a chave `version` esta documentado em
      // `envelopeV2.ts`.
      validarCom<unknown>(
        webhookData?.version === "v2" ? envelopeV2 : contratoDeEntrada,
        webhookData,
      );
    } catch (err) {
      erroDeContrato = err as Error;
    }
    await registrarContratoLog(
      supabase,
      "lalamove-webhook",
      webhookData,
      erroDeContrato,
    );

    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, {
        version: versaoPedida(req) ?? "v1",
        requestId: requestIdDe(req),
      });
    }

    const normalizado = resolverVersao(req, "lalamove", webhookData);
    if (!normalizado.negociacao.aceita) {
      return new Response(
        JSON.stringify({
          error: normalizado.negociacao.aposentada
            ? "version_retired"
            : "UNSUPPORTED_VERSION",
          contract_version: normalizado.versao,
        }),
        {
          status: normalizado.negociacao.aposentada ? 410 : 400,
          headers: {
            ...corsHeaders,
            ...normalizado.negociacao.headers,
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Versao viva mas com data de corte: `Deprecation`/`Sunset`/`Link` so eram
    // devolvidos quando a negociacao RECUSAVA, entao o parceiro que ainda manda
    // v1 nunca era avisado de que a versao morre (medido: resposta de sucesso da
    // Rodonaves saia sem nenhum dos tres, com `sunset: v1 = 2027-03-31` no
    // registro). Fundir aqui faz toda resposta seguinte carregar o aviso.
    Object.assign(corsHeaders, normalizado.negociacao.headers);
    webhookData = normalizado.payload;

    // v2: `event_type`/`payload` vem do envelope e `event_id` ja e o id do evento.
    const {
      event_type: eventType,
      payload: data,
      event_id: eventId,
    } = webhookData;

    // Etapa 139 (B-02): chave aleatoria anula a dedupe. `eventId` isolado e o
    // identificador forte; sem ele, orderId + status + momento do evento ainda
    // identificam - e o `status` entra porque duas mudancas de status do MESMO
    // pedido sao dois eventos legitimos. `eventType` sozinho nao identifica nada
    // (dois eventos do mesmo tipo colidiriam), entao sem orderId recusamos.
    const partesEvento: Array<string | undefined> = [eventId];
    if (!eventId && data?.orderId) {
      const quando = data?.timestamp || (await bodyHash(data));
      partesEvento.push(`${data.orderId}-${data.status ?? ""}-${quando}`);
    }

    const eventKey = await buildEventKey("lalamove", partesEvento);

    if (!eventKey) {
      // Etapa 108: o contrato ja passou aqui, entao o corpo e invalido de um
      // jeito que o cliente precisa ver — `details` identifica o que faltou em
      // vez de um texto solto.
      log.error("Lalamove webhook sem identificador estavel, recusando", {
        eventType,
        payload: redact(webhookData),
      });
      return new Response(
        JSON.stringify({
          error: "Event without stable identifier",
          details: ["event_id|orderId: identificador do evento ausente"],
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const finalEventId = eventKey.id;

    log.info("Processing Lalamove webhook", {
      eventType,
      eventId: finalEventId,
    });

    // Etapa 133 - grava o marcador ANTES de processar: o UNIQUE
    // (event_id, provider) resolve a corrida entre duas entregas simultaneas
    // do mesmo evento com 23505. Fail-open em erro de infraestrutura, igual a
    // _shared/idempotency.ts.
    const { error: markerError } = await supabase
      .from("webhook_events_processed")
      .insert({
        event_id: finalEventId,
        provider: "lalamove",
        payload: webhookData,
      });

    if (markerError) {
      if (markerError.code === "23505") {
        log.info("Webhook already processed, skipping", {
          eventId: finalEventId,
        });
        return new Response(
          JSON.stringify({
            success: true,
            duplicate: true,
            message: "Already processed",
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      log.warn("Falha ao gravar marcador de idempotencia, seguindo", {
        eventId: finalEventId,
        error: markerError.message,
      });
    }

    switch (eventType) {
      case "ORDER_STATUS_CHANGED": {
        const { orderId, status, timestamp, occurred_at } = data;

        const { error: historyError } = await supabase
          .from("rastreamento_historico")
          .insert({
            lalamove_order_id: orderId,
            order_status: mapLalamoveStatus(status),
            latitude: data.location?.lat || 0,
            longitude: data.location?.lng || 0,
            recorded_at: timestamp || occurred_at || new Date().toISOString(),
          });

        if (historyError)
          log.error("Error saving status history:", historyError);

        if (status === "COMPLETED") {
          await supabase
            .from("coletas")
            .update({ status: "chegou_expedicao" })
            .eq("codigo_rastreamento", orderId);
        }
        break;
      }

      case "DRIVER_LOCATION_UPDATED": {
        const { orderId, driverId, location, timestamp, occurred_at } = data;
        await supabase.from("rastreamento_historico").insert({
          lalamove_order_id: orderId,
          driver_id: driverId,
          latitude: location.lat,
          longitude: location.lng,
          recorded_at: timestamp || occurred_at || new Date().toISOString(),
        });
        break;
      }

      case "DRIVER_ASSIGNED": {
        const { orderId, driver } = data;
        await supabase.from("rastreamento_historico").insert({
          lalamove_order_id: orderId,
          driver_id: driver.driverId,
          driver_name: driver.name,
          driver_phone: driver.phone,
          driver_plate: driver.plateNumber,
          latitude: driver.location?.lat || 0,
          longitude: driver.location?.lng || 0,
          order_status: "motorista_alocado",
          recorded_at: new Date().toISOString(),
        });
        break;
      }

      case "ORDER_CANCELED":
      case "ORDER_EXPIRED": {
        const { orderId, reason } = data;
        await supabase.from("rastreamento_alertas").insert({
          lalamove_order_id: orderId,
          alert_type:
            eventType === "ORDER_CANCELED" ? "order_canceled" : "order_expired",
          severity: "high",
          message: `Pedido ${eventType === "ORDER_CANCELED" ? "cancelado" : "expirado"}: ${reason || "Sem motivo informado"}`,
        });
        break;
      }

      // Evento que nao conhecemos nao pode sair como success:true silencioso
      // (ficha 05-02): o Lalamove para de reenviar e o evento desaparece.
      // Registra o alerta para alguem ver, e responde 202 (recebido, nao tratado).
      default: {
        log.warn("[lalamove-webhook] evento desconhecido", { eventType });
        await supabase.from("rastreamento_alertas").insert({
          lalamove_order_id: data?.orderId ?? null,
          alert_type: "evento_desconhecido",
          severity: "medium",
          message: `Webhook Lalamove com evento nao tratado: ${eventType}`,
        });
        return new Response(
          JSON.stringify({ success: false, eventType, tratado: false }),
          {
            status: 202,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    return new Response(JSON.stringify({ success: true, eventType }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    log.error("[lalamove-webhook] Webhook processing error:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return internalErrorResponse(error, corsHeaders, "lalamove-webhook");
  }
};

if (import.meta.main) Deno.serve(handler);
