// P11: Secure store — AES-GCM encrypt/decrypt endpoint for PII at rest (LGPD).
// Requires admin role (requireRole); never logs plaintext.
import { encryptField, decryptField } from "../_shared/crypto.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { statusDoCodigo, type ErrorCode } from "../_shared/contracts/errorCodes.ts";
import type { ContractError, ContractFieldError } from "../_shared/contracts/errors.ts";

/** Versão do contrato desta função (etapa 068). */
const CONTRACT_VERSION = "v1";

const ACOES = ["encrypt", "decrypt"] as const;

/** Envelope do catálogo (`_shared/contracts/errors.ts`) para os erros desta função. */
function respostaContrato(
  code: ErrorCode,
  message: string,
  headers: Record<string, string>,
  fields: ContractFieldError[] = [],
): Response {
  return new Response(
    JSON.stringify({
      code,
      message,
      fields,
      version: CONTRACT_VERSION,
      requestId: null,
    } satisfies ContractError),
    {
      status: statusDoCodigo(code),
      headers: { ...headers, "Content-Type": "application/json" },
    },
  );
}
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
        JSON.stringify({ error: auth.status === 403 ? "Forbidden" : "Unauthorized" }),
        {
          status: auth.status,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Etapa 068: antes eram três nomes soltos (`invalid_value`,
    // `decrypt_failed` e nada para ação desconhecida — que caía no 400 final).
    // Agora tudo sai no envelope do catálogo, com `fields` dizendo qual campo.
    const body = await req.json().catch(() => ({}));
    const { action, value } = body ?? {};
    if (
      typeof action !== "string" ||
      !(ACOES as readonly string[]).includes(action)
    ) {
      return respostaContrato(
        "VALIDATION_FAILED",
        `action precisa ser uma de: ${ACOES.join(", ")}`,
        headers,
        [{ path: "action", code: "invalid_enum", message: "ação desconhecida" }],
      );
    }
    if (typeof value !== "string" || value.length === 0 || value.length > 8192) {
      return respostaContrato(
        "VALIDATION_FAILED",
        "value precisa ser texto de 1 a 8192 caracteres",
        headers,
        [{ path: "value", code: "invalid_length", message: "tamanho fora do limite" }],
      );
    }

    if (action === "encrypt") {
      const ciphertext = await encryptField(value);
      return new Response(JSON.stringify({ ciphertext }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    if (action === "decrypt") {
      try {
        const plaintext = await decryptField(value);
        return new Response(JSON.stringify({ plaintext }), {
          headers: { ...headers, "Content-Type": "application/json" },
        });
      } catch {
        // Texto que não é ciphertext desta chave (colado errado, chave
        // rotacionada). É erro do valor enviado, não do provedor.
        return respostaContrato(
          "VALIDATION_FAILED",
          "não foi possível decifrar: o valor não é um texto cifrado desta chave",
          headers,
          [{ path: "value", code: "invalid_ciphertext", message: "decifra falhou" }],
        );
      }
    }
    return new Response(JSON.stringify({ error: "invalid_action" }), {
      status: 400,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (e) {
    log.error("secure-store error", { error: (e as Error).message });
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
