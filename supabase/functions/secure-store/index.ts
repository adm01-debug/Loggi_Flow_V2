// P11: Secure store — AES-GCM encrypt/decrypt endpoint for PII at rest (LGPD).
// Requires admin role (requireRole); never logs plaintext.
import { encryptField, decryptField } from "../_shared/crypto.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { v1 as contratoDeEntrada, type Input } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";

/** Versão do contrato desta função (etapa 068). */
const CONTRACT_VERSION = "v1";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  try {
    const rl = await checkRateLimit(req, "secure-store", {
      maxRequests: 60,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": String(rl.retryAfter ?? 60),
        },
      });
    }

    // Cifra/decifra PII arbitraria com a FIELD_ENCRYPTION_KEY: so admin (ou
    // service_role interno) pode usar. Sem sessao = 401; sem papel = 403.
    const auth = await requireRole(req, ["admin"]);
    if (!auth.ok) {
      return new Response(
        JSON.stringify({
          error: auth.status === 403 ? "Forbidden" : "Unauthorized",
        }),
        {
          status: auth.status,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Quem recusa o corpo agora e o schema de `contract.ts`, sobre o corpo CRU e
    // DEPOIS do rate limit e do `requireRole` acima: sem identidade a resposta e
    // 401, nao um 422 que confirmaria o formato esperado. Os dois `if` que
    // faziam essa recusa (`action` fora do enum e `value` fora de 1..8192)
    // ficaram inalcancaveis e sairam, junto com o `respostaContrato` que montava
    // o envelope na mao — o `fail` de `_shared/contracts` acrescenta
    // `X-Contract-Version` e o `requestId` que faltavam.
    //
    // `req.json().catch(() => ({}))` fica como estava: JSON quebrado ja virava
    // `{}` e era recusado pela validacao de campo, nao por um 400 de parse.
    const bruto = await req.json().catch(() => ({}));
    const contexto = {
      version: CONTRACT_VERSION,
      requestId: requestIdDe(req),
    };
    let entrada: Input;
    try {
      entrada = validarCom(contratoDeEntrada, bruto);
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, contexto);
    }

    if (entrada.action === "encrypt") {
      const ciphertext = await encryptField(entrada.value);
      return new Response(JSON.stringify({ ciphertext }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // O enum de `contract.ts` so tem `encrypt` e `decrypt`, entao aqui e
    // decrypt: nao sobra ramo para o antigo 400 `invalid_action`, que ja era
    // inalcancavel e saiu.
    try {
      const plaintext = await decryptField(entrada.value);
      return new Response(JSON.stringify({ plaintext }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    } catch {
      // Texto que não é ciphertext desta chave (colado errado, chave
      // rotacionada). É erro do valor enviado, não do provedor.
      return fail(
        new ContractFailure(
          "VALIDATION_FAILED",
          "não foi possível decifrar: o valor não é um texto cifrado desta chave",
          [
            {
              path: "value",
              code: "invalid_ciphertext",
              message: "decifra falhou",
            },
          ],
        ),
        req,
        contexto,
      );
    }
  } catch (e) {
    log.error("secure-store error", { error: (e as Error).message });
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
