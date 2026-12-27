import { safeFetch } from "../_shared/safeFetch.ts";
import { resolveLalamoveAmbiente } from "../_shared/lalamoveAmbiente.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { parseDriverId, parseOrderId } from "./parse.ts";
import { isSecretConfigured } from "../_shared/secretConfig.ts";
import { isFlagDisabled } from "../_shared/featureFlags.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";

const LALAMOVE_SANDBOX_URL = "https://rest.sandbox.lalamove.com";
const LALAMOVE_PRODUCTION_URL = "https://rest.lalamove.com";

/**
 * MAP-14: o texto cru da Lalamove era devolvido ao navegador em `error: message`
 * (a tela so mostra um toast generico, entao nao havia ganho nenhum). Agora o
 * detalhe do parceiro fica no log do servidor e o cliente recebe uma mensagem
 * estavel, sem status HTTP, id interno nem mensagem de validacao deles.
 */
class ErroDeParceiro extends Error {
  constructor(
    message: string,
    readonly detalhe: string,
  ) {
    super(message);
  }
}
// Generate HMAC-SHA256 signature for Lalamove API using Web Crypto API
async function generateSignature(
  secret: string,
  timestamp: string,
  method: string,
  path: string,
  body: string = "",
): Promise<string> {
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`;

  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(rawSignature);

  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", key, messageData);

  // Convert to hex string
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Make authenticated request to Lalamove API
async function lalamoveRequest(
  method: string,
  path: string,
  body?: object,
): Promise<Response> {
  // Ambiente decidido no servidor (ficha 05-02). Antes era o 4o parametro
  // `useSandbox = true`, vindo do corpo da requisicao: producao falava com o
  // sandbox por padrao.
  const useSandbox =
    resolveLalamoveAmbiente({
      sandbox: Deno.env.get("LALAMOVE_SANDBOX"),
      supabaseUrl: Deno.env.get("SUPABASE_URL"),
    }) === "sandbox";
  const apiKey = Deno.env.get("LALAMOVE_API_KEY");
  const apiSecret = Deno.env.get("LALAMOVE_API_SECRET");

  if (!isSecretConfigured(apiKey) || !isSecretConfigured(apiSecret)) {
    throw new Error("Lalamove API credentials not configured");
  }

  const timestamp = Date.now().toString();
  const baseUrl = useSandbox ? LALAMOVE_SANDBOX_URL : LALAMOVE_PRODUCTION_URL;
  const bodyStr = body ? JSON.stringify(body) : "";

  const signature = await generateSignature(
    apiSecret!,
    timestamp,
    method,
    path,
    bodyStr,
  );
  const token = `${apiKey}:${timestamp}:${signature}`;

  log.info(`Making Lalamove request: ${method} ${path}`);

  const response = await safeFetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `hmac ${token}`,
      "Content-Type": "application/json",
      Market: "BR", // Brazil market
      "Request-ID": crypto.randomUUID(),
    },
    body: body ? bodyStr : undefined,
  });

  return response;
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para chamar.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let action: string | undefined;
  try {
    const body = await req.json();
    action = body.action;
    // `useSandbox` do corpo e IGNORADO de proposito: quem decide o ambiente e o
    // servidor (resolveLalamoveAmbiente). Mantido fora do destructuring para que
    // chamador antigo mandando `useSandbox: true` nao mude mais nada.

    log.info(`Lalamove tracking action: ${action}`);

    // `realtime-tracking-lalamove` esta no banco e nenhum lado a lia: a tela
    // consulta a Lalamove a cada 10 s, mas qualquer cliente com JWT chama esta
    // funcao direto, entao o front sozinho nao fecharia a torneira. `test` fica
    // de fora: e o ping de diagnostico, nao gasta chamada de rastreio.
    // Flag ausente ou erro de leitura nao desliga nada.
    if (action !== "test") {
      const supabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        { auth: { autoRefreshToken: false, persistSession: false } },
      );
      const { data: flagLinhas } = await supabase
        .from("feature_flags")
        .select("key, is_enabled, metadata")
        .eq("key", "realtime-tracking-lalamove");

      if (isFlagDisabled(flagLinhas, "realtime-tracking-lalamove")) {
        log.info(
          "Rastreio Lalamove ignorado — realtime-tracking-lalamove esta desligada",
        );
        return new Response(
          JSON.stringify({
            skipped: "realtime_tracking_lalamove_desativado",
            message: "Rastreamento Lalamove desativado nas configurações.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    switch (action) {
      case "test":
        return new Response(JSON.stringify({ status: "ok" }), {
          headers: corsHeaders,
        });

      case "getOrderDetails": {
        const orderId = parseOrderId(body);

        const result = await withCircuitBreaker("lalamove-api", async () => {
          const response = await lalamoveRequest(
            "GET",
            `/v3/orders/${orderId}`,
          );

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new ErroDeParceiro(
              "Nao foi possivel consultar o pedido na Lalamove",
              String(
                (errorData as { message?: unknown }).message ?? response.status,
              ),
            );
          }

          return await response.json();
        });

        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "getDriverLocation": {
        const orderId = parseOrderId(body);
        const driverId = parseDriverId(body);

        const result = await withCircuitBreaker("lalamove-api", async () => {
          const response = await lalamoveRequest(
            "GET",
            `/v3/orders/${orderId}/drivers/${driverId}`,
          );

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new ErroDeParceiro(
              "Nao foi possivel consultar a posicao do motorista na Lalamove",
              String(
                (errorData as { message?: unknown }).message ?? response.status,
              ),
            );
          }

          return await response.json();
        });

        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, corsHeaders);
    }

    // MAP-14: mensagem do parceiro fica no log; o cliente recebe texto estavel.
    if (error instanceof ErroDeParceiro) {
      log(LogLevel.ERROR, "Lalamove recusou a consulta", {
        action,
        detalhe: error.detalhe,
      });
      return new Response(JSON.stringify({ error: error.message }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    const isCircuitOpen = message.includes("Circuit Breaker");

    log(LogLevel.ERROR, "Lalamove tracking error", { error: message, action });

    return new Response(
      JSON.stringify({
        error: message,
        circuitOpen: isCircuitOpen,
      }),
      {
        status: isCircuitOpen ? 503 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
