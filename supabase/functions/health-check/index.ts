import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";
import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { requireUser } from "../_shared/auth.ts";

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return corsResponse(req);
  // Etapa 071: leitura pura (o front chama com GET em useNexusHealth).
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response(
      JSON.stringify({ error: "METHOD_NOT_ALLOWED" }),
      {
        status: 405,
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json", Allow: "GET, HEAD, OPTIONS" },
      },
    );
  }

  // Etapa 013: health-check expõe métricas internas; exige usuário autenticado
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });

  try {
    const results = await withCircuitBreaker(
      "system-health-check",
      async () => {
        // 1. DB Heartbeat (latencia medida aqui, nao herdada do geral)
        const dbStart = Date.now();
        const { error: dbError } = await supabase
          .from("profiles")
          .select("id")
          .limit(1)
          .maybeSingle();
        const databaseMs = Date.now() - dbStart;

        // 2. Storage Check
        const storageStart = Date.now();
        const { error: storageError } = await supabase.storage.listBuckets();
        const storageMs = Date.now() - storageStart;

        // 3. Auth Service Check via /auth/v1/health (não usa admin API)
        const authHealthUrl = `${supabaseUrl}/auth/v1/health`;
        let authOk = false;
        let authMs: number | null = null;
        try {
          const authStart = Date.now();
          const authRes = await fetch(authHealthUrl, {
            headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
            signal: AbortSignal.timeout(5000),
          });
          authOk = authRes.ok;
          authMs = Date.now() - authStart;
        } catch {
          authOk = false;
        }

        // Motor de IA: so existe se a chave do provedor estiver configurada.
        const iaConfigured = Boolean(Deno.env.get("GOOGLE_API_KEY"));
        const iaStart = Date.now();
        let iaOk = false;
        let iaMs: number | null = null;
        if (iaConfigured) {
          try {
            const iaRes = await fetch(
              `${supabaseUrl}/functions/v1/predict-delays`,
              {
                method: "OPTIONS",
                signal: AbortSignal.timeout(3000),
              },
            );
            iaOk = iaRes.status < 500;
            iaMs = Date.now() - iaStart;
          } catch {
            iaOk = false;
          }
        }
        return {
          checks: {
            database: !dbError,
            storage: !storageError,
            auth: authOk,
            ai: iaOk,
          },
          latency: {
            database: databaseMs,
            storage: storageMs,
            auth: authMs,
            ai: iaMs,
          },
          ia_configured: iaConfigured,
          timestamp: new Date().toISOString(),
        };
      },
    );

    const isHealthy =
      results.checks.database &&
      results.checks.storage &&
      results.checks.auth &&
      (results.checks.ai || !results.ia_configured);

    if (!isHealthy) {
      log({
        level: LogLevel.WARN,
        message: "System health check degraded",
        meta: results,
      });
    }

    return new Response(
      JSON.stringify({
        status: isHealthy ? "healthy" : "degraded",
        checks: results.checks,
        latency: results.latency,
        ia_configured: results.ia_configured,
        version: "1.2.0-nexus-shield",
      }),
      {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: isHealthy ? 200 : 500,
      },
    );
  } catch (error) {
    log({
      level: LogLevel.ERROR,
      message: "System health check critical failure",
      meta: { error: error instanceof Error ? error.message : String(error) },
    });
    return new Response(
      JSON.stringify({ status: "unhealthy", error: "INTERNAL_ERROR" }),
      {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 503,
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
