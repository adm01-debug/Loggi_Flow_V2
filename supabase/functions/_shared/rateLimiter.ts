import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "./logger.ts";

interface RateLimitConfig {
  windowMs?: number;
  maxRequests?: number;
  blockDurationMs?: number;
}

const DEFAULT_CONFIG: Required<RateLimitConfig> = {
  windowMs: 60_000, // 1 minute
  maxRequests: 60, // 60 req/min
  blockDurationMs: 15 * 60_000, // 15 min block
};

/**
 * Lightweight inline rate limiter that checks the rate_limit_logs table.
 * Returns { allowed, remaining } or throws on block.
 */
export async function checkRateLimit(
  req: Request,
  endpoint: string,
  config?: RateLimitConfig,
): Promise<{ allowed: boolean; remaining: number; message?: string }> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const windowStart = new Date(Date.now() - cfg.windowMs).toISOString();

  // Check existing block
  const { data: blocked } = await supabase
    .from("rate_limit_logs")
    .select("id")
    .eq("ip_address", ip)
    .eq("blocked", true)
    .gte("created_at", new Date(Date.now() - cfg.blockDurationMs).toISOString())
    .limit(1);

  if (blocked && blocked.length > 0) {
    return {
      allowed: false,
      remaining: 0,
      message: "IP temporariamente bloqueado por excesso de requisições.",
    };
  }

  // Count recent requests
  const { count } = await supabase
    .from("rate_limit_logs")
    .select("id", { count: "exact", head: true })
    .eq("ip_address", ip)
    .eq("endpoint", endpoint)
    .gte("window_start", windowStart);

  const requestCount = (count || 0) + 1;
  const isBlocked = requestCount > cfg.maxRequests;

  // Log
  await supabase.from("rate_limit_logs").insert([
    {
      ip_address: ip,
      endpoint,
      request_count: requestCount,
      blocked: isBlocked,
      window_start: windowStart,
    },
  ]);

  return {
    allowed: !isBlocked,
    remaining: Math.max(0, cfg.maxRequests - requestCount),
    message: isBlocked
      ? "Limite de requisições excedido. IP bloqueado temporariamente."
      : undefined,
  };
}

/**
 * `checkRateLimit` que **falha permitindo**, com aviso no log.
 *
 * O limitador depende de alcançar `rate_limit_logs`. Quando não alcança, o
 * `checkRateLimit` lança — e quem chamava dentro de um `try` devolvia **500 para
 * toda requisição** (era o caso do `push-send`: nenhuma notificação saía por
 * falha do limitador). Sem alcançar a tabela ele não sabe a contagem; bloquear
 * tudo é pior que seguir e registrar, porque a autenticação continua valendo.
 *
 * Use esta versão em função cuja indisponibilidade machuca mais que o excesso de
 * chamada. Ficha: docs/pendencias/07-09-rate-limiting.md
 */
export async function checkRateLimitSafe(
  req: Request,
  endpoint: string,
  config?: RateLimitConfig,
): Promise<{ allowed: boolean; remaining: number; message?: string }> {
  try {
    return await checkRateLimit(req, endpoint, config);
  } catch (err) {
    log.warn(`${endpoint}: rate limiter indisponivel, seguindo sem limitar`, {
      error: err instanceof Error ? err.message : String(err),
    });
    return { allowed: true, remaining: 0 };
  }
}
