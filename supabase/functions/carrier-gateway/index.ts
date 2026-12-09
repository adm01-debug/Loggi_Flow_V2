// `carrier-gateway` — etapa 026 do PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// Uma porta só para as transportadoras: o front manda
// `{ carrier, operation, payload }` e recebe o envelope do contrato (etapa 025),
// qualquer que seja a transportadora. A lógica de roteamento vive em
// `_shared/carrierGateway.ts` (pura, testada no vitest); aqui fica só o que
// depende do runtime: CORS, identidade, rate limit e circuit breaker.
//
// O circuit breaker é aberto por transportadora (`carrier:<slug>`), que é o que
// garante o critério do plano: derrubar uma não afeta as outras.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { log } from "../_shared/logger.ts";
import { registrarRequestId, REQUEST_ID_HEADER } from "../_shared/requestId.ts";
import {
  gatewayCatalog,
  routeCarrierRequest,
  type GatewayResult,
} from "../_shared/carrierGateway.ts";
import { DEFAULT_CARRIER_ADAPTERS } from "../_shared/carrierRegistry.ts";
import { claimIdempotencyKey } from "../_shared/idempotency.ts";
import type { CarrierSlug } from "../_shared/carrierAdapter.ts";

/** Cotação/tracking são interativos: 120/min por IP cobre a tela e o lote. */
const RATE_LIMIT = { maxRequests: 120, windowMs: 60_000 };

/** Header padr?o de idempot?ncia; o corpo (`idempotencyKey`) serve de alternativa. */
const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** Mesmo par usado pelas outras edges; o adapter da etapa 025 não faz sozinho. */
const CIRCUIT = { failureThreshold: 5, resetTimeoutMs: 30_000 };

function jsonResponse(req: Request, resultado: GatewayResult): Response {
  const headers = getCorsHeaders(req);
  return new Response(JSON.stringify(resultado.body), {
    status: resultado.status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export async function handler(req: Request): Promise<Response> {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Identidade obrigatória: a anon key é pública e passa pelo `verify_jwt`
  // default da plataforma, então quem decide é o `requireUser`.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "nao_autenticado",
        message: "Sessão inválida ou ausente",
      }),
      {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const requestId = registrarRequestId(req);

  if (req.method === "GET") {
    return new Response(
      JSON.stringify({ ok: true, carriers: gatewayCatalog(DEFAULT_CARRIER_ADAPTERS) }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          [REQUEST_ID_HEADER]: requestId,
        },
      },
    );
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ ok: false, code: "metodo_invalido", message: "Use GET ou POST" }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          Allow: "GET, POST, OPTIONS",
        },
      },
    );
  }

  const limite = await checkRateLimit(req, "carrier-gateway", RATE_LIMIT);
  if (!limite.allowed) {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "limite_de_requisicoes",
        message: limite.message || "Muitas chamadas em pouco tempo",
      }),
      {
        status: 429,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, code: "corpo_invalido", message: "Corpo não é JSON" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const pedido = (body ?? {}) as Record<string, unknown>;
  // Etapa 029: `Idempotency-Key` no header tem preced?ncia sobre o campo do
  // corpo ? o front pode usar o header sem poluir o payload da transportadora.
  const chaveInformada = req.headers.get(IDEMPOTENCY_HEADER) ?? pedido.idempotencyKey;

  const resultado = await routeCarrierRequest({
    adapters: DEFAULT_CARRIER_ADAPTERS,
    body: { ...pedido, idempotencyKey: chaveInformada },
    context: { requestId, userId: auth.claims.sub },
    breaker: (slug: CarrierSlug, call) =>
      withCircuitBreaker(`carrier:${slug}`, call, CIRCUIT),
    // A tabela `idempotency_keys` s? guarda a chave (provider + event_id), n?o a
    // resposta: a repeti??o devolve 409 em vez do envelope anterior. Guardar a
    // resposta exige coluna nova (`[DDL]`, etapa 029 item 3).
    idempotency: async (chave) => {
      const claim = await claimIdempotencyKey("carrier-gateway", chave);
      return claim.duplicate ? { repetida: true } : { repetida: false };
    },
  });

  log.info("carrier-gateway", {
    requestId,
    status: resultado.status,
    carrier: pedido.carrier,
    operation: pedido.operation,
  });

  const resposta = jsonResponse(req, resultado);
  resposta.headers.set(REQUEST_ID_HEADER, requestId);
  return resposta;
}

serve(handler);
