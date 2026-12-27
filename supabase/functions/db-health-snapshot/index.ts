import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";
import { erroDeContrato } from "../_shared/contracts/errors.ts";
import { VERSAO_PADRAO } from "../_shared/contracts/version.ts";
import { requestIdDe } from "../_shared/requestId.ts";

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

  // Etapa 074/075: estes endpoints nao leem corpo. Body com chave
  // (typo, campo de versao antiga) era ignorado em silencio.
  const corpoRecusado = await recusarCorpoInesperado(req, corsHeaders);
  if (corpoRecusado) return corpoRecusado;

  try {
    // Etapa 075: `persist` so aceita "true"/"false" (ou ausente). Antes
    // `?persist=1` era aceito em silencio como false — o chamador achava que
    // tinha gravado o snapshot e nada era gravado.
    const brutoPersist = new URL(req.url).searchParams.get("persist");
    if (brutoPersist !== null && brutoPersist !== "true" && brutoPersist !== "false") {
      return new Response(
        JSON.stringify(
          erroDeContrato(
            "VALIDATION_FAILED",
            "persist precisa ser true ou false",
            { version: VERSAO_PADRAO, requestId: requestIdDe(req) },
            [{
              path: "persist",
              code: "invalid_value",
              message: "persist precisa ser true ou false",
            }],
          ),
        ),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8",
            "X-Contract-Version": VERSAO_PADRAO,
          },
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
