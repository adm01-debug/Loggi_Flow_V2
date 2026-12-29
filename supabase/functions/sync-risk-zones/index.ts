// Ficha 05-09 — produtor das zonas de risco do mapa.
// Lê os pontos das rotas AINDA EM ABERTO em `entregas`, consulta o clima real no
// OpenWeather (`_shared/weather.ts`, mesma fonte de get-weather-data/predict-delays)
// e grava/atualiza `risk_zones` com validade (`expires_at`). Sem este produtor a
// tabela fica vazia e a camada de risco do mapa (MapaRotas/MapboxMap) nunca aparece.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";
import { getWeather } from "../_shared/weather.ts";
import { avaliarClima } from "../_shared/riskZoneFromWeather.ts";
import { isFlagDisabled } from "../_shared/featureFlags.ts";

/** Mesmo filtro de rotas abertas usado por `useDeliveryRoutes` no front. */
const STATUS_ENCERRADOS = ["entregue", "finalizado"];
/** Teto de pontos por execução: cada ponto é uma chamada ao OpenWeather. */
const MAX_PONTOS = 20;

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        success: false,
        error: "METHOD_NOT_ALLOWED",
        message: "Method not allowed",
      }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          Allow: "POST, OPTIONS",
        },
      },
    );
  }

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

  // Esta funcao nao le o corpo: o cron manda `{}` e os parametros vem do banco.
  // Sem esta guarda, um body como `{ "force": true }` era ignorado em silencio e
  // o chamador acreditava que a opcao tinha valido.
  const corpoRecusado = await recusarCorpoInesperado(req, corsHeaders);
  if (corpoRecusado) return corpoRecusado;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  try {
    // `weather_risk_enabled` esta no banco e nenhum lado a lia: este produtor e
    // o unico que gasta OpenWeather (ate MAX_PONTOS chamadas por execucao do
    // cron). Desligada, nenhuma consulta de clima sai e nenhuma zona nova e
    // gravada; as zonas ainda validas continuam no mapa e vencem sozinhas.
    // Flag ausente ou erro de leitura nao desliga nada.
    const { data: flagLinhas } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .eq("key", "weather_risk_enabled");

    if (isFlagDisabled(flagLinhas, "weather_risk_enabled")) {
      log(
        LogLevel.INFO,
        "Risk zone sync skipped — weather_risk_enabled is off",
      );
      return new Response(
        JSON.stringify({
          success: true,
          skipped: "weather_risk_desativado",
          zonas: 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: entregas, error } = await supabase
      .from("entregas")
      .select("id, latitude, longitude")
      .not(
        "status",
        "in",
        `(${STATUS_ENCERRADOS.map((s) => `"${s}"`).join(",")})`,
      )
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .limit(MAX_PONTOS);

    if (error) throw error;

    // Arredonda para 3 casas (~110 m): pontos próximos caem na mesma zona e
    // evitam repetir a chamada ao OpenWeather.
    const pontos = new Map<string, { lat: number; lon: number }>();
    for (const e of entregas ?? []) {
      const lat = Number(e.latitude);
      const lon = Number(e.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const k = `${lat.toFixed(3)},${lon.toFixed(3)}`;
      if (!pontos.has(k))
        pontos.set(k, {
          lat: Number(lat.toFixed(3)),
          lon: Number(lon.toFixed(3)),
        });
    }

    const agora = Date.now();
    const zones: Record<string, unknown>[] = [];
    let indisponiveis = 0;

    for (const { lat, lon } of pontos.values()) {
      const clima = await getWeather(lat, lon);
      if (!clima.available) {
        indisponiveis += 1;
        continue;
      }
      const risco = avaliarClima(clima);
      if (!risco) continue;
      zones.push({
        center_lat: lat,
        center_lng: lon,
        radius:
          risco.severity === "critical"
            ? 12000
            : risco.severity === "high"
              ? 8000
              : 4000,
        severity: risco.severity,
        cause: `${risco.cause} — ${clima.summary}`,
        suggested_action: risco.suggested_action,
        expires_at: new Date(agora + risco.ttlHours * 3600_000).toISOString(),
      });
    }

    const agoraIso = new Date(agora).toISOString();
    // Antes de gravar, tira de cena o que já venceu: o front filtra por
    // `expires_at`, mas a tabela não precisa carregar histórico.
    const { error: delError } = await supabase
      .from("risk_zones")
      .delete()
      .lt("expires_at", agoraIso);
    if (delError)
      log.warn("sync-risk-zones: falha ao limpar zonas vencidas", {
        error: delError.message,
      });

    if (zones.length > 0) {
      const { error: upError } = await supabase
        .from("risk_zones")
        .upsert(zones, {
          onConflict: "center_lat,center_lng",
          ignoreDuplicates: false,
        });
      if (upError) throw upError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        pontos_avaliados: pontos.size,
        clima_indisponivel: indisponiveis,
        zonas_risco: zones.length,
        timestamp: agoraIso,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log.error("sync-risk-zones falhou", { error: msg });
    // O texto do erro fica no log; o cliente recebe so um codigo de correlacao,
    // porque a mensagem crua expoe detalhe interno (SQL, caminho, host).
    const erroId = crypto.randomUUID();
    return new Response(
      JSON.stringify({
        success: false,
        message: "INTERNAL_ERROR",
        erroId,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);
