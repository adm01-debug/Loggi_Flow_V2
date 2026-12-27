import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log, redact } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { decidirGeobloqueio } from "../_shared/geoBloqueio.ts";
import { ipDoRequest } from "../_shared/ipCliente.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { comoJson, validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

interface GeoLocation {
  country_code: string;
  country_name: string;
}

// Get country from IP using free API
async function getCountryFromIP(ip: string): Promise<GeoLocation | null> {
  try {
    // Skip geolocation for localhost/private IPs
    if (
      ip === "127.0.0.1" ||
      ip === "::1" ||
      ip.startsWith("192.168.") ||
      ip.startsWith("10.") ||
      ip.startsWith("172.")
    ) {
      log.info(`Skipping geolocation for private/local IP: ${ip}`);
      return null;
    }

    // Use ip-api.com (free, no API key required, 45 req/min limit)
    const response = await safeFetch(
      `http://ip-api.com/json/${ip}?fields=status,countryCode,country`,
    );

    if (!response.ok) {
      log.error(`Geolocation API error: ${response.status}`);
      return null;
    }

    const data = await response.json();

    if (data.status === "success") {
      return {
        country_code: data.countryCode,
        country_name: data.country,
      };
    }

    log.info(
      `Geolocation failed for IP ${ip}: ${data.message || "Unknown error"}`,
    );
    return null;
  } catch (error) {
    log.error(`Error getting geolocation for IP ${ip}:`, {
      error: String(error),
    });
    return null;
  }
}

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Ficha 07-06: metodo e corpo vem antes de qualquer cliente. Antes, um PUT
  // caia no `req.json()` vazio e a mensagem do parser ia para o cliente como
  // 500 — vazamento e status errado.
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
    // O schema Zod de `contract.ts` e quem recusa, sobre o corpo CRU e antes de
    // criar o cliente admin. Nao ha auth no codigo para rodar antes: a funcao
    // nao esta em `supabase/config.toml`, logo vale o padrao `verify_jwt = true`
    // e quem nao prova identidade nem chega aqui. O bloqueio por tentativas
    // precisa do `email`, entao tambem nao pode vir antes da validacao.
    //
    // `comoJson(await req.text())` no lugar de `req.json()`: mantem o
    // `INVALID_JSON` (400) que o antigo `catch (SyntaxError)` devolvia, agora no
    // mesmo envelope, e sem teto de bytes — esta funcao nunca teve um.
    let corpo: Record<string, unknown>;
    try {
      corpo = validarCom(
        contratoDeEntrada,
        comoJson(await req.text()),
      ) as Record<string, unknown>;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }
    const email = corpo.email;
    const user_agent = corpo.user_agent;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Create admin client
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // O IP vem dos headers da plataforma, nunca do corpo: o corpo e escrito pelo
    // cliente e escolher o proprio IP furava geobloqueio e listas de acesso.
    const ip_address = ipDoRequest(req);

    log.info(`Validating login for: ${redact(email)} from IP: ${ip_address}`);

    // Check if IP is in blacklist
    if (ip_address) {
      const { data: blacklistRules, error: blacklistError } =
        await supabaseAdmin
          .from("ip_access_rules")
          .select("*")
          .eq("rule_type", "blacklist")
          .eq("is_active", true);

      if (!blacklistError && blacklistRules) {
        for (const rule of blacklistRules) {
          if (matchIP(ip_address, rule.ip_pattern)) {
            // Log the blocked attempt
            await supabaseAdmin.from("login_attempts").insert({
              email,
              ip_address,
              user_agent,
              success: false,
              failure_reason: "IP bloqueado",
            });

            log.info(`IP ${ip_address} is blacklisted`);
            return new Response(
              JSON.stringify({
                allowed: false,
                reason: "Acesso negado: IP bloqueado",
              }),
              {
                status: 403,
                headers: { ...headers, "Content-Type": "application/json" },
              },
            );
          }
        }
      }

      // Check if whitelist is enabled and IP is in it
      const { data: whitelistRules, error: whitelistError } =
        await supabaseAdmin
          .from("ip_access_rules")
          .select("*")
          .eq("rule_type", "whitelist")
          .eq("is_active", true);

      if (!whitelistError && whitelistRules && whitelistRules.length > 0) {
        // Whitelist mode enabled - only allow whitelisted IPs
        let isWhitelisted = false;
        for (const rule of whitelistRules) {
          if (matchIP(ip_address, rule.ip_pattern)) {
            isWhitelisted = true;
            break;
          }
        }

        if (!isWhitelisted) {
          // Log the blocked attempt
          await supabaseAdmin.from("login_attempts").insert({
            email,
            ip_address,
            user_agent,
            success: false,
            failure_reason: "IP não autorizado",
          });

          log.info(`IP ${ip_address} is not whitelisted`);
          return new Response(
            JSON.stringify({
              allowed: false,
              reason: "Acesso negado: IP não autorizado",
            }),
            {
              status: 403,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
      }

      // Geobloqueio em dois modelos:
      // - legado: `geo_access_rules` (whitelist simples de paises);
      // - painel de Seguranca: `geo_blocking_settings` (modo) + `geo_blocking_rules`
      //   (allow/block). Ate aqui o painel gravava regra que nenhum servidor lia.
      const [{ data: geoRules, error: geoError }, { data: geoConfig }] =
        await Promise.all([
          supabaseAdmin
            .from("geo_access_rules")
            .select("country_code")
            .eq("is_active", true),
          supabaseAdmin
            .from("geo_blocking_settings")
            .select("mode, default_action")
            .limit(1)
            .maybeSingle(),
        ]);

      const { data: geoRegrasPainel } = await supabaseAdmin
        .from("geo_blocking_rules")
        .select("country_code, rule_type, is_active");

      const regrasPainel = geoRegrasPainel ?? [];
      const temRegrasLegadas = !geoError && !!geoRules && geoRules.length > 0;
      const temRegrasPainel = regrasPainel.some((r) => r.is_active !== false);

      if (temRegrasLegadas || temRegrasPainel) {
        const geoLocation = await getCountryFromIP(ip_address);

        let motivoUsuario: string | null = null;
        let motivoLog: string | null = null;

        if (!geoLocation) {
          log.info(
            `Could not determine country for IP ${ip_address}, allowing access`,
          );
        } else {
          const allowedCountries = (geoRules ?? []).map((r) => r.country_code);

          if (
            temRegrasLegadas &&
            !allowedCountries.includes(geoLocation.country_code)
          ) {
            motivoUsuario = `País não autorizado (${geoLocation.country_name})`;
            motivoLog = `País bloqueado: ${geoLocation.country_name}`;
          } else {
            const decisao = decidirGeobloqueio({
              configuracao: geoConfig ?? null,
              regras: regrasPainel,
              pais: geoLocation.country_code,
            });
            if (decisao.bloquear) {
              motivoUsuario = `País bloqueado pelo painel de segurança (${geoLocation.country_name})`;
              motivoLog = `País bloqueado pelo painel: ${geoLocation.country_name} (${decisao.motivo})`;
            }
          }
        }

        if (geoLocation && motivoUsuario) {
          await supabaseAdmin.from("geo_blocked_attempts").insert({
            ip_address,
            country_code: geoLocation.country_code,
            country_name: geoLocation.country_name,
            email,
            user_agent,
          });

          await supabaseAdmin.from("login_attempts").insert({
            email,
            ip_address,
            user_agent,
            success: false,
            failure_reason: motivoLog,
          });

          log.info(
            `Access denied for country ${geoLocation.country_name} (${geoLocation.country_code})`,
          );
          return new Response(
            JSON.stringify({
              allowed: false,
              reason: `Acesso negado: ${motivoUsuario}`,
            }),
            {
              status: 403,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        if (geoLocation) {
          log.info(`Country ${geoLocation.country_name} is allowed`);
        }
      }
    }

    // Check for too many failed attempts with exponential backoff
    if (ip_address) {
      // Get all failed attempts from this IP in the last 24 hours
      const twentyFourHoursAgo = new Date(
        Date.now() - 24 * 60 * 60 * 1000,
      ).toISOString();

      const { data: recentFailures, error: failuresError } = await supabaseAdmin
        .from("login_attempts")
        .select("id, created_at")
        .eq("ip_address", ip_address)
        .eq("success", false)
        .gte("created_at", twentyFourHoursAgo)
        .order("created_at", { ascending: false });

      if (!failuresError && recentFailures && recentFailures.length >= 5) {
        // Calculate lockout duration based on number of failed attempts (exponential backoff)
        // 5 attempts: 1 min, 6: 2 min, 7: 4 min, 8: 8 min, 9: 16 min, 10+: 30 min max
        const failureCount = recentFailures.length;
        const baseMinutes = 1;
        const exponent = Math.min(failureCount - 5, 5); // Cap at 5 (32 minutes max)
        const lockoutMinutes = Math.min(
          baseMinutes * Math.pow(2, exponent),
          30,
        );

        // Check if the most recent failure is within the lockout period
        const lastFailure = new Date(recentFailures[0].created_at);
        const lockoutEndsAt = new Date(
          lastFailure.getTime() + lockoutMinutes * 60 * 1000,
        );
        const now = new Date();

        if (now < lockoutEndsAt) {
          const remainingSeconds = Math.ceil(
            (lockoutEndsAt.getTime() - now.getTime()) / 1000,
          );
          const remainingMinutes = Math.ceil(remainingSeconds / 60);

          // Log the blocked attempt
          await supabaseAdmin.from("login_attempts").insert({
            email,
            ip_address,
            user_agent,
            success: false,
            failure_reason: `Bloqueado temporariamente (${failureCount} tentativas falhas)`,
          });

          log.info(
            `IP ${ip_address} is temporarily blocked. ${failureCount} failures, ${remainingMinutes} min remaining`,
          );

          return new Response(
            JSON.stringify({
              allowed: false,
              reason: `Conta temporariamente bloqueada após ${failureCount} tentativas falhas. Tente novamente em ${remainingMinutes} minuto${remainingMinutes > 1 ? "s" : ""}.`,
              lockout_ends_at: lockoutEndsAt.toISOString(),
              remaining_seconds: remainingSeconds,
              failure_count: failureCount,
            }),
            {
              status: 429,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        } else {
          log.info(
            `Lockout period expired for IP ${ip_address}, allowing attempt`,
          );
        }
      }
    }

    log.info(`Login validation passed for: ${redact(email)}`);
    return new Response(JSON.stringify({ allowed: true }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    // Corpo ilegivel sai pelo `comoJson` acima como `INVALID_JSON` (400) no
    // envelope unico, antes deste catch; por isso o antigo ramo
    // `error instanceof SyntaxError` saiu daqui — ficou inalcancavel.
    log.error("Unexpected error:", { error: String(error) });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);

// Helper function to match IP addresses with patterns
function matchIP(ip: string, pattern: string): boolean {
  if (pattern === "*") return true;

  // Exact match
  if (ip === pattern) return true;

  // CIDR notation (simplified check)
  if (pattern.includes("/")) {
    const [network, maskStr] = pattern.split("/");
    const mask = parseInt(maskStr);

    const ipParts = ip.split(".").map(Number);
    const networkParts = network.split(".").map(Number);

    const ipBits =
      (ipParts[0] << 24) | (ipParts[1] << 16) | (ipParts[2] << 8) | ipParts[3];
    const networkBits =
      (networkParts[0] << 24) |
      (networkParts[1] << 16) |
      (networkParts[2] << 8) |
      networkParts[3];

    const maskBits = ~((1 << (32 - mask)) - 1);

    return (ipBits & maskBits) === (networkBits & maskBits);
  }

  return false;
}
