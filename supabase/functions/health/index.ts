import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";

/**
 * Global Health Check Edge Function
 * Performs deep health inspection of database, auth and external connectivity.
 */
export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  // Etapa 071: leitura pura. Sem isto, `DELETE /health` tambem respondia 200.
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response(
      JSON.stringify({ error: "METHOD_NOT_ALLOWED" }),
      {
        status: 405,
        headers: { ...headers, "Content-Type": "application/json", Allow: "GET, HEAD, OPTIONS" },
      },
    );
  }

  const startTime = Date.now();
  const checks: Record<string, any> = {};

  try {
    // Etapa 012: health é pública (verify_jwt=false); usar anon_key para não expor service_role
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseClient = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });

    // 1. Database Check
    const { error: dbError } = await supabaseClient
      .from("profiles")
      .select("id")
      .limit(1)
      .maybeSingle();

    // Etapa 014: health e publica; devolve estado, nunca a mensagem crua do banco
    checks.database = {
      status: dbError ? "unhealthy" : "healthy",
      latency_ms: Date.now() - startTime,
    };

    // 2. Auth Service Check — sonda o /auth/v1/health de verdade.
    // auth.getSession() dentro da edge function nunca falha (nao ha sessao para
    // buscar), ou seja, dava 'healthy' mesmo com o GoTrue fora do ar.
    const authStart = Date.now();
    try {
      const authRes = await fetch(
        `${Deno.env.get("SUPABASE_URL")}/auth/v1/health`,
        {
          headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
          signal: AbortSignal.timeout(5000),
        },
      );
      checks.auth = authRes.ok
        ? { status: "healthy", latency_ms: Date.now() - authStart }
        : { status: "unhealthy", latency_ms: Date.now() - authStart };
    } catch {
      // Health e publico: devolve estado, nunca a mensagem crua do erro.
      checks.auth = { status: "unhealthy", latency_ms: Date.now() - authStart };
    }

    // 3. Storage Check
    const { data: buckets, error: storageError } =
      await supabaseClient.storage.listBuckets();
    checks.storage = {
      status: storageError ? "unhealthy" : "healthy",
      buckets_count: buckets?.length || 0,
    };

    // Overall Status
    const isHealthy =
      checks.database.status === "healthy" && checks.auth.status === "healthy";
    const statusCode = isHealthy ? 200 : 503;

    return new Response(
      JSON.stringify({
        status: isHealthy ? "healthy" : "unhealthy",
        version: "1.0.0-enterprise",
        timestamp: new Date().toISOString(),
        total_latency_ms: Date.now() - startTime,
        services: checks,
      }),
      {
        headers: { ...headers, "Content-Type": "application/json" },
        status: statusCode,
      },
    );
  } catch (err) {
    // Ficha 10-09: `critical_failure` saia sem nenhum registro de por que.
    log.error("health: falha critica", {
      error: err instanceof Error ? err.message : String(err),
    });
    return new Response(
      JSON.stringify({
        status: "critical_failure",
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...headers, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
