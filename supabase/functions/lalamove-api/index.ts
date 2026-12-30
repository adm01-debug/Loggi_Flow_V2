import { safeFetch } from "../_shared/safeFetch.ts";
import { getCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getRedisClient } from "../_shared/redis.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { parseLalamoveRoute } from "./parse.ts";
import { requireUser } from "../_shared/auth.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

const LALAMOVE_API_KEY = Deno.env.get("LALAMOVE_API_KEY") || "";
const LALAMOVE_API_SECRET = Deno.env.get("LALAMOVE_API_SECRET") || "";
const LALAMOVE_BASE_URL =
  Deno.env.get("LALAMOVE_BASE_URL") || "https://rest.lalamove.com";

const lalamoveBreaker = getCircuitBreaker("lalamove", {
  failureThreshold: 5,
  resetTimeoutMs: 30000,
});

/**
 * E106: alcada financeira conferida no servidor, pela RPC `tem_alcada_financeira`
 * (mesma regra das policies do banco). `requireUser` sozinho deixa qualquer conta
 * comum abrir corrida paga; aqui, nao.
 */
async function conferirAlcadaFinanceira(
  userId: string | undefined,
): Promise<{ ok: true } | { ok: false; status: 401 | 403 }> {
  if (!userId) return { ok: false, status: 401 };
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data, error } = await supabase.rpc("tem_alcada_financeira", {
    _user_id: userId,
  });
  if (error) {
    log({
      level: LogLevel.ERROR,
      message: "lalamove-api: falha ao conferir alcada financeira",
      meta: { erro: error.message },
    });
    // Fail-closed: erro de leitura nunca vira permissao para gastar.
    return { ok: false, status: 403 };
  }
  return data === true ? { ok: true } : { ok: false, status: 403 };
}

// Gerar assinatura HMAC para Lalamove
async function generateSignature(
  method: string,
  path: string,
  timestamp: string,
  body: string = "",
): Promise<string> {
  const rawSignature = `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(LALAMOVE_API_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(rawSignature),
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

// Fazer requisição para API Lalamove
async function lalamoveRequest(method: string, path: string, body?: object) {
  return await lalamoveBreaker.execute(async () => {
    const timestamp = Date.now().toString();
    const bodyStr = body ? JSON.stringify(body) : "";
    const signature = await generateSignature(method, path, timestamp, bodyStr);

    const response = await safeFetch(`${LALAMOVE_BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `hmac ${LALAMOVE_API_KEY}:${timestamp}:${signature}`,
        "X-LLM-Country": "BR",
        "X-LLM-Market": "BR_SAO",
      },
      body: body ? bodyStr : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      // O corpo de erro do parceiro nao e controlado por este repositorio (pode ecoar cabecalho,
      // URL ou credencial): fica so no log, e a resposta devolve o status traduzido.
      log.error("Lalamove upstream error", {
        status: response.status,
        errorText: errorText.slice(0, 500),
      });
      // Only trigger breaker on 5xx or connection issues, handled by the loop if we throw
      if (response.status >= 500) {
        throw new Error(`Lalamove Server Error: ${response.status}`);
      }
      return {
        error: true,
        status: response.status,
        message: "Transportadora recusou a solicitacao",
      };
    }

    return response.json();
  });
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para criar/cancelar
  // pedido pago na Lalamove.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    // Read the body once at the top — the client always sends a JSON body
    // containing `path` and `method` plus the route-specific fields.
    // supabase.functions.invoke() sempre faz a requisição HTTP real como
    // POST (o `method` do corpo é só a intenção de rota do chamador), então
    // o roteamento abaixo usa body.method, não req.method — do contrário
    // GET e PUT nunca casam e toda chamada cai no ramo de criar pedido.
    let body = await req.json().catch(() => ({}) as Record<string, any>);

    // O schema de `contract.ts` recusa aqui: DEPOIS do `requireUser` acima
    // (quem nao prova identidade recebe 401, nao um 422 que confirmaria o
    // formato esperado) e sobre o corpo CRU, antes de qualquer roteamento.
    // O schema chama o proprio `parseLalamoveRoute`, entao o conjunto de
    // recusas e o mesmo de antes; o que muda e o formato: era um 422
    // `{ error, field, message }` de `validationErrorResponse`, agora e o
    // envelope unico `VALIDATION_FAILED` com `fields[].path`.
    try {
      body = validarCom(contratoDeEntrada, body) as Record<string, any>;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    // `path`/`method` do corpo são roteamento: passam por lista fechada e o
    // caminho da Lalamove é montado aqui, nunca concatenado do que veio de fora.
    // Segunda chamada de proposito: o schema ja validou com ela, aqui o que se
    // quer e a rota em si (funcao pura, sem efeito).
    const { route, upstreamPath } = parseLalamoveRoute(body);

    // POST /quotations - Criar cotação
    if (route === "quotation") {
      // Try cache first
      const redis = getRedisClient();
      const cacheKey = `lalamove_quote_${JSON.stringify(body.stops)}`;
      if (redis) {
        try {
          const cached = await redis.get(cacheKey);
          if (cached) {
            return new Response(JSON.stringify(cached), {
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
                "X-Cache": "HIT",
              },
            });
          }
        } catch (e) {
          log({
            level: LogLevel.WARN,
            message: "Redis cache fail",
            meta: { error: e instanceof Error ? e.message : String(e) },
          });
        }
      }

      const result = await lalamoveRequest("POST", "/v3/quotations", {
        serviceType: body.vehicleType || "MOTORCYCLE",
        language: "pt_BR",
        stops: body.stops.map((stop: any) => ({
          coordinates: { lat: stop.lat.toString(), lng: stop.lng.toString() },
          address: stop.address,
        })),
      });

      if (result.error) {
        return new Response(JSON.stringify(result), {
          status: result.status || 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Store in cache
      if (redis) {
        try {
          await redis.set(cacheKey, result, { ex: 600 }); // 10 minutes
        } catch {
          // cache e otimizacao: falha no Redis nao pode derrubar a resposta
        }
      }

      return new Response(JSON.stringify(result), {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "X-Cache": "MISS",
        },
      });
    }

    // E106: cotar e ler pedido e leitura de preco — qualquer pessoa logada.
    // Criar pedido tira dinheiro do caixa (a Lalamove cobra a corrida) e
    // cancelar pode gerar taxa: os dois exigem alcada financeira. Antes desta
    // guarda, `requireUser` acima era a unica barreira e a chave anon + uma
    // conta comum bastavam para abrir corrida paga.
    if (route === "create_order" || route === "cancel_order") {
      const alcada = await conferirAlcadaFinanceira(auth.claims.sub);
      if (!alcada.ok) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "SEM_ALCADA",
            message: "Pedido pago na Lalamove exige alcada financeira.",
          }),
          {
            status: alcada.status,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    // POST /orders - Criar pedido
    if (route === "create_order") {
      const { path: _path, method: _method, ...orderPayload } = body;
      const result = await lalamoveRequest("POST", "/v3/orders", orderPayload);

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // GET /orders/:id - Buscar pedido
    if (route === "get_order") {
      const result = await lalamoveRequest("GET", upstreamPath);

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // PUT /orders/:id/cancel - Cancelar pedido
    if (route === "cancel_order") {
      const result = await lalamoveRequest("PUT", upstreamPath);

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Route not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    // O ramo `instanceof ValidationError` saiu daqui: o unico lancador era
    // `parseLalamoveRoute`, e o schema de `contract.ts` agora o executa antes,
    // devolvendo a mesma recusa no envelope unico — nenhuma requisicao chegava
    // mais a este ponto com `ValidationError`.
    const isBreaker =
      error instanceof Error && error.message.includes("Circuit Breaker");
    log({
      level: LogLevel.ERROR,
      message: `Lalamove function failure`,
      meta: { error: error instanceof Error ? error.message : String(error) },
    });

    return new Response(
      JSON.stringify({
        error: isBreaker
          ? "Transportadora indisponivel"
          : "Falha ao chamar a transportadora",
        circuitOpen: isBreaker,
      }),
      {
        status: isBreaker ? 503 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
