// Sprint P #3 — Cron proativo: dispara predict-delays e cria notificações para novos riscos
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { isFlagEnabled } from "../_shared/featureFlags.ts";

/** Liga o refresh forcado a cada execucao do cron (custa chamada de IA). */
const FLAG_FORCE_REFRESH = "predict_delays_force_refresh";

// O cron roda a cada 30 min e ninguem esta esperando: limite folgado,
// mas finito — sem ele a execucao agendada morria sem deixar rastro.
const PREDICT_TIMEOUT_MS = 30_000;

interface PredictionItem {
  id: string;
  numero: string;
  tipo: "entrega" | "coleta";
  risco: "baixo" | "medio" | "alto" | "critico";
  probabilidade_atraso: number;
  horas_estimadas_atraso: number;
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    // Só o cron interno (x-internal-secret) ou Bearer service_role.
    if (!requireInternalSecret(req)) {
      const auth = await requireUser(req);
      if (!auth.ok || auth.claims.role !== "service_role") {
        return new Response(
          JSON.stringify({
            success: false,
            error: "UNAUTHORIZED",
            message: "Unauthorized",
          }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    // Etapa 074/075: esta funcao nao le corpo. Body com chave (typo, campo de
    // versao antiga) era ignorado em silencio. Depois da auth: corpo invalido
    // nao vira 422 antes de o chamador provar quem e. O cron manda `{}`, que
    // continua passando.
    const corpoRecusado = await recusarCorpoInesperado(req, corsHeaders);
    if (corpoRecusado) return corpoRecusado;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Idempotência: se rodou nos últimos 2 minutos, aborta
    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recent } = await supabase
      .from("delay_predictions_history")
      .select("id")
      .gte("predicted_at", twoMinAgo)
      .limit(1);

    if (recent && recent.length > 0) {
      log(
        LogLevel.INFO,
        "Scheduled prediction skipped — recent run within 2min window",
      );
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "recent_run" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Snapshot da última rodada antes de invocar
    const { data: previousHigh } = await supabase
      .from("delay_predictions_history")
      .select("entity_id, risco")
      .in("risco", ["critico", "alto"])
      .gte("predicted_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());

    const prevKeys = new Set(
      (previousHigh ?? []).map((p) => `${p.entity_id}:${p.risco}`),
    );

    // Previsao nova custa chamada de IA, entao forcar e opt-in: a flag
    // `predict_delays_force_refresh` precisa existir E estar ligada. Ausente ou
    // desligada, o cron de 30 min continua devolvendo o cache de 6 h — mesmo
    // comportamento (e mesmo custo) de antes desta mudanca. Ficha 06-08.
    const { data: flags } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .eq("key", FLAG_FORCE_REFRESH);
    const force = isFlagEnabled(flags, FLAG_FORCE_REFRESH);

    // Invoca a função principal
    const predResp = await invokeFunction(
      "predict-delays",
      force ? { force: true } : {},
      { timeoutMs: PREDICT_TIMEOUT_MS },
    );

    if (!predResp.ok) {
      log(LogLevel.ERROR, "Scheduled invocation of predict-delays failed", {
        reason: predResp.reason,
        status: predResp.status,
        falhas: 1,
      });
      return new Response(
        JSON.stringify({ success: false, reason: predResp.reason }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const predictions: PredictionItem[] =
      (predResp.data as { predictions?: PredictionItem[] } | null)
        ?.predictions ?? [];
    const highRisk = predictions.filter(
      (p) => p.risco === "critico" || p.risco === "alto",
    );

    // Novos alertas = risco alto/critico que não existia na rodada anterior
    const newAlerts = highRisk.filter(
      (p) => !prevKeys.has(`${p.id}:${p.risco}`),
    );

    if (newAlerts.length === 0) {
      log(
        LogLevel.INFO,
        "Scheduled prediction complete — no new high-risk alerts",
        {
          total: predictions.length,
        },
      );
      return new Response(
        JSON.stringify({
          success: true,
          total: predictions.length,
          new_alerts: 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Notifica admins de novos riscos altos/críticos
    const { data: admins } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    const adminIds = (admins ?? []).map((a) => a.user_id);
    const notifRows = adminIds.flatMap((uid) =>
      newAlerts.map((p) => ({
        user_id: uid,
        title: `Risco ${p.risco} de atraso detectado`,
        message: `${p.tipo === "entrega" ? "Entrega" : "Coleta"} ${p.numero} — ${p.probabilidade_atraso}% de probabilidade (+${p.horas_estimadas_atraso}h)`,
        type: p.risco === "critico" ? "error" : "warning",
        action_url: `/central-rastreamento?${p.tipo}=${p.id}`,
        metadata: {
          source: "predict-delays-scheduled",
          entity_id: p.id,
          entity_type: p.tipo,
          risco: p.risco,
        },
      })),
    );

    if (notifRows.length > 0) {
      const { error: notifErr } = await supabase
        .from("notifications")
        .insert(notifRows);
      if (notifErr)
        log(LogLevel.ERROR, "Failed to insert notifications", notifErr);
    }

    log(LogLevel.INFO, "Scheduled prediction complete", {
      total: predictions.length,
      new_alerts: newAlerts.length,
      notifications_created: notifRows.length,
    });

    return new Response(
      JSON.stringify({
        success: true,
        total: predictions.length,
        new_alerts: newAlerts.length,
        notifications_created: notifRows.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // `message` fica no log; o corpo devolve so o codigo, para nao expor
    // detalhe interno ao chamador.
    const erroId = crypto.randomUUID();
    log(LogLevel.ERROR, "predict-delays-scheduled failure", {
      error: message,
      erroId,
    });
    return new Response(
      JSON.stringify({ success: false, message: "INTERNAL_ERROR", erroId }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

handler;

if (import.meta.main) Deno.serve(handler);
