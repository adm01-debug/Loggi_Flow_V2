import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { log } from "../_shared/logger.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { parseEmailRequest } from "./parse.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    // Só functions internas: exige Bearer service_role ou x-internal-secret.
    // A auth vem ANTES do rate limit de proposito: `verify_jwt = false` aqui
    // (supabase/config.toml:37-38), logo um anonimo sem token nenhum chegava ao
    // limitador e fazia o service_role rodar 2 SELECT + 1 INSERT permanente em
    // `rate_limit_logs` antes de levar o 401. Quem nao passa pela auth nao
    // escreve no banco.
    if (!requireInternalSecret(req)) {
      const auth = await requireUser(req);
      if (!auth.ok || auth.claims.role !== "service_role") {
        return new Response(
          JSON.stringify({ success: false, error: "Unauthorized" }),
          {
            status: 401,
            headers: { ...headers, "Content-Type": "application/json" },
          },
        );
      }
    }

    // Rate limit por IP (envio de e-mail: 10/min por IP). Esta funcao nao tinha limite nenhum, apesar de
    // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
    // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
    // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
    // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
    const rateLimit = await checkRateLimitSafe(req, "resend-email", {
      maxRequests: 10,
      windowMs: 60000,
    });
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({
          error: "rate_limited",
          message: "Muitas requisicoes. Tente novamente em alguns instantes.",
        }),
        {
          status: 429,
          headers: {
            ...headers,
            "Content-Type": "application/json",
            "Retry-After": "60",
          },
        },
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const { to, subject, html, from } = parseEmailRequest(
      (await req.json()) as Record<string, unknown>,
    );

    const response = await safeFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: from || "Loggi Flow <notificacoes@promobrindes.com.br>",
        to,
        subject,
        html,
      }),
    });

    const data = await response.json();
    if (data.error) {
      // A resposta do Resend carrega destino, dominio e id da chave: fica no log.
      log.error("[resend-email] Provedor recusou o envio:", {
        status: response.status,
        body: JSON.stringify(data).slice(0, 500),
      });
      throw new Error("Falha ao enviar o e-mail pelo provedor");
    }

    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, headers);
    }

    return internalErrorResponse(error, headers, "resend-email");
  }
};

if (import.meta.main) Deno.serve(handler);
