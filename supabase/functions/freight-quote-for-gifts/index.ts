/**
 * `freight-quote-for-gifts` — endpoint que o Promo Gifts V4 chama para cotar
 * frete (contrato em `docs/frete/contrato-cotacao-loggi.md` no repo do Gifts).
 *
 * Auth: header `x-service-key` comparado em tempo constante com o secret
 * `GIFTS_FREIGHT_SERVICE_KEY` (sem o secret, recusa tudo). Por isso
 * `verify_jwt = false` em `supabase/config.toml`: o Gifts não tem JWT deste
 * projeto. A cotação em si é a do `smart-carrier-selection`, chamado com o
 * service_role (mesmo padrão que ele usa para o `carrier-gateway`).
 */
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { comRequestId } from "../_shared/requestId.ts";
import { log } from "../_shared/logger.ts";
import { erroDoContrato, responderCotacao } from "./contrato.ts";

export const handler = (req: Request) =>
  comRequestId(req, async (requestId) => {
    try {
      return await responderCotacao(req, {
        requestId,
        chaveEsperada: Deno.env.get("GIFTS_FREIGHT_SERVICE_KEY"),
        limitar: (r) =>
          checkRateLimitSafe(r, "freight-quote-for-gifts", {
            maxRequests: 60,
            windowMs: 60_000,
            blockDurationMs: 60_000,
          }),
        selecionar: (entrada, sinal) =>
          fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/smart-carrier-selection`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
              "x-request-id": requestId,
            },
            body: JSON.stringify(entrada),
            signal: sinal,
          }),
      });
    } catch (err) {
      log.error("freight-quote-for-gifts: erro inesperado", {
        requestId,
        erro: err instanceof Error ? err.message : String(err),
      });
      return erroDoContrato(requestId, 502, "carrier_error", "A cotação de frete falhou.");
    }
  });

if (import.meta.main) Deno.serve(handler);
