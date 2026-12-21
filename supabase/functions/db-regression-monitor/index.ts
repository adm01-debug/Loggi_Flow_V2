import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { isFlagDisabled, readNumericFlag } from "../_shared/featureFlags.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";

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
    return new Response(null, { status: 204, headers: corsHeaders });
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

  // Etapa 074: estes endpoints nao leem corpo. Body com qualquer chave
  // (typo, campo de versao antiga) era ignorado em silencio e o chamador
  // achava que a opcao tinha valido. Agora recusa, e o `{}` continua aceito.
  const corpoRecusado = await recusarCorpoInesperado(req, corsHeaders);
  if (corpoRecusado) return corpoRecusado;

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
      // Flag ausente conta como desligada. A migration que cria a flag é do
      // dono (regra 8), então sem isto o monitor morreria calado enquanto
      // ela não for aplicada.
      const existe = (flags ?? []).some((f) => f.key === FLAG_ENABLED);
      if (existe) {
        return new Response(JSON.stringify({ ok: true, skipped: "disabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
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

    // Log tático — as colunas reais de nexus_tactical_logs são type/message
    // (antes vinham module/level e o insert era rejeitado, então nada era registrado).
    await admin.from("nexus_tactical_logs").insert(
      critical.slice(0, 20).map((r) => ({
        type: "db_regression",
        message: `Regressão ${
          Number(r.regression_pct).toFixed(1)
        }% em queryid=${r.queryid}: ${String(r.query_text).slice(0, 200)}`,
        metadata: {
          module: "DB_REGRESSION",
          level: "crit",
          queryid: r.queryid,
          regression_pct: r.regression_pct,
        },
      })),
    );

    // Notifica admins
    const { data: admins } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (admins && admins.length > 0) {
      // Deduplica: o cron roda a cada 15min e a mesma regressão continuaria
      // notificando toda vez. Só entra o queid que ainda não foi avisado nas
      // últimas 24h para aquele admin.
      const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: jaAvisados } = await admin
        .from("notifications")
        .select("user_id, metadata")
        .eq("type", "error")
        .gte("created_at", desde)
        .contains("metadata", { event: "db_regression" });

      const chave = (userId: string, queryid: number) => `${userId}:${queryid}`;
      const vistas = new Set(
        ((jaAvisados as
          | { user_id: string; metadata: { queryid?: number } }[]
          | null) ?? [])
          .map((n) => chave(n.user_id, Number(n.metadata?.queryid))),
      );

      const rows = admins.flatMap((a) =>
        critical
          .slice(0, 5)
          .filter((r) => !vistas.has(chave(a.user_id, r.queryid)))
          .map((r) => ({
            user_id: a.user_id,
            title: "Regressão de Query Detectada 🚨",
            message: `Query ${r.queryid} está ${
              Number(r.regression_pct).toFixed(1)
            }% mais lenta que o baseline.`,
            type: "error",
            action_url: "/admin/db-health",
            metadata: {
              queryid: r.queryid,
              regression_pct: r.regression_pct,
              event: "db_regression",
            },
          }))
      );
      if (rows.length > 0) await admin.from("notifications").insert(rows);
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

if (import.meta.main) Deno.serve(handler);
