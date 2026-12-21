import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";

// Coleta métricas REAIS via RPC internal.collect_db_health() e opcionalmente persiste.
// Persiste quando ?persist=true (cron horário) OU retorna somente snapshot atual (painel admin).
export const handler = async (req: Request): Promise<Response> => {
  // Ficha 07-08: antes vinha de `npm:@supabase/supabase-js@2/cors`, que devolve
  // origem curinga fixa e ignora a allowlist do projeto. Agora a origem e
  // resolvida por `_shared/cors.ts` a partir de ALLOWED_ORIGINS.
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ code: "METHOD_NOT_ALLOWED", message: "Metodo nao permitido. Aceitos: POST." }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json", Allow: "POST" },
      },
    );
  }
  if (Number(req.headers.get("content-length") ?? "") > 256_000) {
    return new Response(
      JSON.stringify({ code: "PAYLOAD_TOO_LARGE", message: "Corpo acima do limite." }),
      {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // Só o cron interno (x-internal-secret) ou Bearer service_role. Sem isto, a
  // função ficava acessível a qualquer portador da anon key (que é pública) —
  // ela não está em supabase/config.toml, então o verify_jwt da plataforma
  // aceita justamente a anon key. O cron 90 já manda o x-internal-secret.
  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    if (!auth.ok || auth.claims.role !== "service_role") {
      return new Response(
        JSON.stringify({ ok: false, error: "Unauthorized" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        },
      );
    }
  }

  try {
    // Etapa 075: `persist` so aceita "true"/"false" (ou ausente). Antes
    // `?persist=1` era aceito em silencio como false — o chamador achava que
    // tinha gravado o snapshot e nada era gravado.
    const brutoPersist = new URL(req.url).searchParams.get("persist");
    if (brutoPersist !== null && brutoPersist !== "true" && brutoPersist !== "false") {
      return new Response(
        JSON.stringify({
          error: "VALIDATION_FAILED",
          field: "persist",
          message: "persist precisa ser true ou false",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 422,
        },
      );
    }
    const persist = brutoPersist === "true";

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    if (persist) {
      const { data: id, error } = await admin.rpc("persist_db_health_snapshot");
      if (error) throw error;

      const { data: snap } = await admin
        .from("db_health_snapshots")
        .select("*")
        .eq("id", id as unknown as string)
        .maybeSingle();

      return new Response(JSON.stringify({ ok: true, id, snapshot: snap }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Modo leitura: retorna último snapshot (rápido, sem escrita)
    const { data: latest, error: rErr } = await admin
      .from("db_health_snapshots")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (rErr) throw rErr;

    return new Response(JSON.stringify({ ok: true, snapshot: latest }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    // Ficha 10-09: o catch nao logava nada (falha invisivel no painel) e
    // devolvia a mensagem crua do erro ao chamador. Agora loga estruturado e
    // responde generico.
    log.error(`${"db-health-snapshot"}: falha inesperada`, {
      error: err instanceof Error ? err.message : String(err),
    });
    return new Response(
      JSON.stringify({ ok: false, error: "INTERNAL_ERROR" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
