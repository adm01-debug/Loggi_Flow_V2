import { log } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: {
        ...headers,
        "Content-Type": "application/json",
        Allow: "POST, OPTIONS",
      },
    });
  }

  try {
    const corpo: unknown = await req.json();

    // k-anonymity: o cliente envia apenas o prefixo de 5 hex do SHA-1 (etapa 007).
    // A senha completa nunca chega aqui. Devolvemos os sufixos + contagens para
    // o cliente comparar localmente.
    //
    // Quem recusa agora e o schema Zod de `contract.ts`, sobre o corpo cru (esta
    // funcao nao tem adaptador de versao). Antes a recusa era um 400 proprio com
    // texto livre (`"Valid 5-hex prefix is required"`), sem `version` nem
    // `requestId`; agora sai no envelope unico (422 `VALIDATION_FAILED` com
    // `fields[].path` = "prefix"), o mesmo que o front ja le nos webhooks. O
    // conjunto recusado nao mudou: o regex do schema e o mesmo do antigo `if`,
    // aplicado ao mesmo valor cru, por isso aquele bloco saiu em vez de ficar
    // inalcancavel.
    //
    // A validacao continua ANTES do limite de taxa, de proposito (ver o bloco
    // abaixo): depois dele, 20 corpos invalidos por minuto passariam a consumir a
    // cota e um prefixo valido que hoje e atendido viraria 429. Aqui nao ha
    // guarda de identidade para esta ordem atropelar — o endpoint e publico por
    // desenho (chamado no cadastro, antes de haver sessao), entao nao existe 401
    // que o 422 pudesse adiantar.
    let prefix: string;
    try {
      prefix = validarCom(contratoDeEntrada, corpo).prefix;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    // Rate limit por IP (consulta de vazamento de senha: 20/min por IP). Esta funcao nao tinha limite nenhum, apesar de
    // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
    // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
    // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
    // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
    //
    // O endpoint e legitimamente publico (k-anonymity, chamado no cadastro antes
    // de haver sessao), por isso o limite continua antes do recurso caro (a HIBP)
    // — mas DEPOIS da validacao do prefixo: requisicao sem corpo valido nao grava
    // linha permanente em `rate_limit_logs` com o service_role.
    const rateLimit = await checkRateLimitSafe(req, "check-password-breach", {
      maxRequests: 20,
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

    const normalized = prefix.toUpperCase();
    log.info(`Checking password hash prefix: ${normalized}...`);

    // Falha da HIBP tem de ser distinguivel de "senha limpa" (ficha 07-11): antes
    // devolvia 200 com `hashes: []`, e o front mostrava "Senha nao encontrada em
    // vazamentos conhecidos" — uma afirmacao que ninguem checou. Agora e 503 com
    // `unavailable: true`, e o front diz que nao deu para verificar. Continua sem
    // bloquear o cadastro (fail open quanto a decisao, nao quanto a mensagem).
    const response = await safeFetch(
      `https://api.pwnedpasswords.com/range/${normalized}`,
      { headers: { "User-Agent": "Loggi Flow-PasswordCheck" } },
    ).catch((erroRede: unknown) => {
      log.error("HIBP inalcancavel", {
        error: erroRede instanceof Error ? erroRede.message : String(erroRede),
      });
      return null;
    });

    if (!response || !response.ok) {
      log.error(`HIBP API error: ${response?.status ?? "inalcancavel"}`);
      return new Response(
        JSON.stringify({
          error: "breach_check_unavailable",
          unavailable: true,
        }),
        {
          status: 503,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const text = await response.text();
    const hashes = text
      .split("\n")
      .filter((l) => l.includes(":"))
      .map((l) => {
        const [suffix, count] = l.split(":");
        return {
          suffix: suffix.trim(),
          count: parseInt(count.trim(), 10) || 0,
        };
      });

    log.info(
      `HIBP returned ${hashes.length} suffix entries for prefix ${normalized}`,
    );

    return new Response(JSON.stringify({ hashes }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      log.warn("check-password-breach: corpo JSON invalido");
      return new Response(JSON.stringify({ error: "INVALID_JSON" }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    log.error("Unexpected error", { error: String(error) });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
