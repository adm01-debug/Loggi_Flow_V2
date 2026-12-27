import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { log } from "../_shared/logger.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { parseEmailRequest } from "./parse.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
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

    // Quem recusa corpo invalido agora e o schema Zod de `./contract.ts`,
    // rodando sobre o corpo CRU e DEPOIS da auth e do rate limit acima — quem
    // nao prova identidade recebe 401, nao um 422 que confirmaria o formato
    // esperado. A recusa sai no envelope unico de `_shared/contracts` (422
    // `VALIDATION_FAILED` com `fields[].path`), no lugar do antigo
    // `{error, field, message}` de `validationErrorResponse`.
    //
    // `parseEmailRequest` segue depois porque e ele quem monta o objeto tipado
    // (`to` sempre lista, campos ja aparados) que a chamada ao provedor consome.
    // Ele recusa o MESMO conjunto que o schema, nao um conjunto maior: por isso
    // nenhum corpo que o schema aprova chega nele e sai com `ValidationError`.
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
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    const { to, subject, html, from } = parseEmailRequest(corpo);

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
    // Inalcancavel desde que o schema passou a recusar antes o mesmo conjunto
    // que `parseEmailRequest` recusa, mas NECESSARIO: `parseEmailRequest`
    // continua declarando `ValidationError` no seu tipo de erro e segue no
    // caminho (e dele que sai o objeto tipado). Sem este ramo, uma divergencia
    // futura entre o schema e `parse.ts` viraria 500 em vez de 422.
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, headers);
    }

    return internalErrorResponse(error, headers, "resend-email");
  }
};

if (import.meta.main) Deno.serve(handler);
