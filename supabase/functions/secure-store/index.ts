// P11: Secure store — AES-GCM encrypt/decrypt endpoint for PII at rest (LGPD).
// Requires admin role (requireRole); never logs plaintext.
import { encryptField, decryptField } from "../_shared/crypto.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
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

    const body = await req.json().catch(() => ({}));
    const { action, value } = body ?? {};
    if (typeof value !== "string" || value.length === 0 || value.length > 8192) {
      return new Response(JSON.stringify({ error: "invalid_value" }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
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
        return new Response(JSON.stringify({ error: "decrypt_failed" }), {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        });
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
