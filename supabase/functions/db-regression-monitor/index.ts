import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { isFlagDisabled, readNumericFlag } from "../_shared/featureFlags.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";

const FLAG_ENABLED = "db_regression_alerts_enabled";
const FLAG_THRESHOLD = "db_regression_threshold_pct";
const DEFAULT_THRESHOLD_PCT = 100;

// Executado a cada 15min via pg_cron. Detecta regressões via get_query_regressions_fast
// e emite notifications + nexus_tactical_logs para admins quando threshold é ultrapassado.
export const handler = async (req: Request): Promise<Response> => {
  // Ficha 07-08: antes vinha de `npm:@supabase/supabase-js@2/cors`, que devolve
  // origem curinga fixa e ignora a allowlist do projeto. Agora a origem e
  // resolvida por `_shared/cors.ts` a partir de ALLOWED_ORIGINS.
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Só o cron interno (x-internal-secret) ou Bearer service_role. Sem isto, a
  // função ficava acessível a qualquer portador da anon key (que é pública) —
  // ela não está em supabase/config.toml, então o verify_jwt da plataforma
  // aceita justamente a anon key. O cron 89 já manda o x-internal-secret.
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
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Kill-switch e threshold vem das feature flags: ambos mudam sem novo deploy.
    const { data: flags } = await admin
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .in("key", [FLAG_ENABLED, FLAG_THRESHOLD]);

    if (isFlagDisabled(flags, FLAG_ENABLED)) {
      return new Response(JSON.stringify({ ok: true, skipped: "disabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // % de regressao a partir do qual alerta. Guardado em
    // feature_flags.metadata.threshold_pct da flag db_regression_threshold_pct.
    const threshold = readNumericFlag(
      flags,
      FLAG_THRESHOLD,
      "threshold_pct",
      DEFAULT_THRESHOLD_PCT,
    );

    const { data: regressions, error } = await admin.rpc(
      "get_query_regressions_fast",
    );
    if (error) throw error;

    type Reg = { queryid: number; query_text: string; regression_pct: number };
    const critical = ((regressions as Reg[] | null) ?? []).filter(
      (r) => Number(r.regression_pct) >= threshold,
    );

    if (critical.length === 0) {
      return new Response(JSON.stringify({ ok: true, critical: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log tático
    await admin.from("nexus_tactical_logs").insert(
      critical.slice(0, 20).map((r) => ({
        module: "DB_REGRESSION",
        level: "crit",
        message: `Regressão ${Number(r.regression_pct).toFixed(1)}% em queryid=${r.queryid}: ${String(r.query_text).slice(0, 200)}`,
      })),
    );

    // Notifica admins
    const { data: admins } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (admins && admins.length > 0) {
      const rows = admins.flatMap((a) =>
        critical.slice(0, 5).map((r) => ({
          user_id: a.user_id,
          title: "Regressão de Query Detectada 🚨",
          message: `Query ${r.queryid} está ${Number(r.regression_pct).toFixed(1)}% mais lenta que o baseline.`,
          type: "error",
          action_url: "/admin/db-health",
          metadata: {
            queryid: r.queryid,
            regression_pct: r.regression_pct,
            event: "db_regression",
          },
        })),
      );
      await admin.from("notifications").insert(rows);
    }

    return new Response(
      JSON.stringify({ ok: true, critical: critical.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    // Ficha 10-09: o catch nao logava nada (falha invisivel no painel) e
    // devolvia a mensagem crua do erro ao chamador. Agora loga estruturado e
    // responde generico.
    log.error(`${"db-regression-monitor"}: falha inesperada`, {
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

Deno.serve(handler);
