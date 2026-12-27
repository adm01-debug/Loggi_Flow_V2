import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { getWeatherForRoutes } from "../_shared/weather.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { isFlagDisabled } from "../_shared/featureFlags.ts";
import { requireUser } from "../_shared/auth.ts";
import { atrasoEmDiasUteis } from "../_shared/diasUteis.ts";
import { VERSAO_PADRAO } from "../_shared/contracts/version.ts";
import { requestIdDe } from "../_shared/requestId.ts";

const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY")!;

/**
 * Corpo aceito: `{}`, ausente ou `{ "force": boolean }`. Qualquer outra chave
 * e recusada — o painel que chamar com nome errado passa a ver o erro em vez
 * de receber previsao em cache e achar que forcou.
 */
export function interpretarCorpo(
  corpo: unknown,
): { force: boolean; erroCorpo: string | null } {
  if (corpo === null || corpo === undefined) {
    return { force: false, erroCorpo: null };
  }
  if (typeof corpo !== "object" || Array.isArray(corpo)) {
    return { force: false, erroCorpo: "corpo precisa ser um objeto JSON" };
  }
  const chaves = Object.keys(corpo as Record<string, unknown>);
  const desconhecidas = chaves.filter((k) => k !== "force");
  if (desconhecidas.length > 0) {
    return {
      force: false,
      erroCorpo: `campo desconhecido: ${desconhecidas.join(", ")}`,
    };
  }
  const bruto = (corpo as Record<string, unknown>).force;
  if (bruto === undefined) return { force: false, erroCorpo: null };
  if (typeof bruto !== "boolean") {
    return { force: false, erroCorpo: "force precisa ser booleano" };
  }
  return { force: bruto, erroCorpo: null };
}

export const handler = async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para chamar, inclusive
  // com force:true (gasta IA). Cliente manda sessao do usuario; o cron manda
  // Bearer service_role via predict-delays-scheduled.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { allowed, message } = await checkRateLimit(req, "predict-delays", {
      maxRequests: 10, // Limit to 10 requests per minute
      windowMs: 60 * 1000,
    });

    if (!allowed) {
      log(LogLevel.WARN, "Rate limit exceeded for predict-delays", { message });
      return new Response(
        JSON.stringify({ error: message || "Rate limit exceeded" }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // `force: true` pula o cache de 6 h. O cron 99 roda a cada 30 min e, sem
    // isto, 11 de 12 execucoes so devolviam o cache — a previsao era, na
    // pratica, de 6 em 6 horas. Quem decide forcar e o predict-delays-scheduled,
    // por feature flag, porque gerar previsao nova custa chamada de IA.
    // Etapa 062: o corpo nunca foi validado. `force` so vale quando e booleano
    // de verdade (`"false"` virava `false` por coincidencia; `"true"` virava
    // `false` sem aviso) e um campo desconhecido — erro de digitacao do painel —
    // era ignorado em silencio. Corpo vazio continua valido: o hook chama sem
    // corpo (`useDelayPrediction.tsx:93`).
    const corpo = await req.json().catch(() => null);
    const { force, erroCorpo } = interpretarCorpo(corpo);
    if (erroCorpo) {
      return new Response(
        JSON.stringify({
          code: "VALIDATION_FAILED",
          message: erroCorpo,
          fields: [{ path: "force", code: "invalid_type" }],
          version: VERSAO_PADRAO,
          requestId: requestIdDe(req),
        }),
        {
          status: 422,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8",
            "X-Contract-Version": VERSAO_PADRAO,
          },
        },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // `ai_predictions_enabled` esta no banco e nenhum lado a lia: o front ja
    // respeita a flag, mas o cron `predict-delays-scheduled` chama esta funcao
    // direto a cada 30 min, entao desligar no painel nao parava o custo de IA.
    // Desligada, nenhuma previsao nova e gerada; a resposta e vazia e explicita
    // (`disabled: true`), sem `error`, para nao virar toast em quem chamou.
    // Flag ausente ou erro de leitura nao desliga nada.
    const { data: flagLinhas } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .eq("key", "ai_predictions_enabled");

    if (isFlagDisabled(flagLinhas, "ai_predictions_enabled")) {
      log(LogLevel.INFO, "Delay prediction skipped — ai_predictions_enabled is off");
      return new Response(
        JSON.stringify({
          predictions: [],
          summary: null,
          analyzed_at: null,
          cached: false,
          disabled: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 1. Check for recent cached predictions (last 6 hours)
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    const { data: cachedPredictions } = await supabase
      .from("ai_delay_predictions")
      .select("*")
      .gte("analyzed_at", sixHoursAgo);

    if (!force && cachedPredictions && cachedPredictions.length > 0) {
      log(LogLevel.INFO, "Returning cached predictions", {
        count: cachedPredictions.length,
      });

      const predictions = cachedPredictions.map((p) => ({
        ...p.prediction_data,
        risco: p.risco,
        probabilidade_atraso: p.probabilidade_atraso,
        analyzed_at: p.analyzed_at,
      }));

      const summary = {
        total_analisados: predictions.length,
        criticos: predictions.filter((p: any) => p.risco === "critico").length,
        altos: predictions.filter((p: any) => p.risco === "alto").length,
        medios: predictions.filter((p: any) => p.risco === "medio").length,
        baixos: predictions.filter((p: any) => p.risco === "baixo").length,
      };

      return new Response(
        JSON.stringify({
          success: true,
          predictions,
          summary,
          analyzed_at: cachedPredictions[0].analyzed_at,
          cached: true,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    log(LogLevel.INFO, "Starting new delay prediction analysis");

    // Fetch active deliveries
    const { data: entregas, error: entregasError } = await supabase
      .from("entregas")
      .select(
        `
        id,
        numero_entrega,
        endereco_entrega,
        previsao_entrega,
        status,
        created_at,
        data_despacho,
        latitude,
        longitude,
        transportadoras (nome_fantasia)
      `,
      )
      .in("status", ["despachado", "em_transito", "saiu_entrega"])
      .order("previsao_entrega", { ascending: true });

    if (entregasError) throw entregasError;

    // Fetch active pickups
    const { data: coletas, error: coletasError } = await supabase
      .from("coletas")
      .select(
        `
        id,
        numero_coleta,
        endereco_coleta,
        data_prevista_coleta,
        status,
        created_at,
        transportadoras (nome_fantasia)
      `,
      )
      .in("status", ["solicitada", "em_transito"])
      .order("data_prevista_coleta", { ascending: true });

    if (coletasError) throw coletasError;

    // Fetch historical data for pattern analysis
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: historicalDeliveries } = await supabase
      .from("entregas")
      .select(
        "status, previsao_entrega, data_entrega_efetiva, endereco_entrega",
      )
      .eq("status", "entregue")
      .gte("created_at", thirtyDaysAgo.toISOString())
      .limit(100);

    const { data: occurrences } = await supabase
      .from("ocorrencias")
      .select("tipo_ocorrencia, entrega_id, coleta_id")
      .gte("created_at", thirtyDaysAgo.toISOString());

    let delayRate = 0;
    if (historicalDeliveries && historicalDeliveries.length > 0) {
      const delayed = historicalDeliveries.filter(
        (d) =>
          d.previsao_entrega &&
          d.data_entrega_efetiva &&
          new Date(d.data_entrega_efetiva) > new Date(d.previsao_entrega),
      ).length;
      delayRate = (delayed / historicalDeliveries.length) * 100;
    }

    // Etapa 060 item 3: o critério da RTE é prazo em dias úteis. Só
    // `dias_em_transito` (corrido) fazia um frete parado no fim de semana
    // parecer mais atrasado do que é, e a IA errava o risco para cima.
    const referencia = new Date();
    const entregasForAnalysis = (entregas || []).map((e: any) => ({
      id: e.id,
      numero: e.numero_entrega,
      endereco: e.endereco_entrega,
      previsao: e.previsao_entrega,
      status: e.status,
      transportadora: e.transportadoras?.nome_fantasia || "N/A",
      latitude: e.latitude ?? null,
      longitude: e.longitude ?? null,
      dias_em_transito: e.data_despacho
        ? Math.floor(
            (Date.now() - new Date(e.data_despacho).getTime()) /
              (1000 * 60 * 60 * 24),
          )
        : 0,
      dias_uteis_em_atraso: atrasoEmDiasUteis(e.previsao_entrega, referencia),
    }));

    const coletasForAnalysis = (coletas || []).map((c: any) => ({
      id: c.id,
      numero: c.numero_coleta,
      endereco: c.endereco_coleta,
      previsao: c.data_prevista_coleta,
      status: c.status,
      transportadora: c.transportadoras?.nome_fantasia || "N/A",
      dias_uteis_em_atraso: atrasoEmDiasUteis(c.data_prevista_coleta, referencia),
    }));

    // Sem nada em transito nao ha o que prever, e a analise custa uma chamada
    // de IA: medido em 2026-12-06, `entregas` em despachado/em_transito/
    // saiu_entrega e `coletas` em solicitada/em_transito estavam zeradas, e o
    // cron de 30 min seguia montando prompt com arrays vazios e pagando a
    // chamada. Resposta vazia e explicita, sem `error`, para nao virar toast.
    if (entregasForAnalysis.length === 0 && coletasForAnalysis.length === 0) {
      log(LogLevel.INFO, "Delay prediction skipped — nothing in transit");
      return new Response(
        JSON.stringify({
          success: true,
          predictions: [],
          summary: {
            total_analisados: 0,
            criticos: 0,
            altos: 0,
            medios: 0,
            baixos: 0,
            taxa_atraso_historica: Number(delayRate.toFixed(1)),
          },
          analyzed_at: new Date().toISOString(),
          cached: false,
          skipped: "sem_itens_em_aberto",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const occurrenceStats = {
      total: occurrences?.length || 0,
      tipos:
        occurrences?.reduce((acc: Record<string, number>, o) => {
          acc[o.tipo_ocorrencia] = (acc[o.tipo_ocorrencia] || 0) + 1;
          return acc;
        }, {}) || {},
    };

    // 3.24/3.25 — clima real (OpenWeather) para entregas com coordenadas
    const coords = entregasForAnalysis
      .filter((e: any) => e.latitude && e.longitude)
      .map((e: any) => ({ lat: Number(e.latitude), lon: Number(e.longitude) }));
    const weather = await getWeatherForRoutes(coords);

    const now = new Date();
    const prompt = `Analise os dados logísticos e preveja riscos de atraso:
    DADOS: ${JSON.stringify({
      entregas: entregasForAnalysis,
      coletas: coletasForAnalysis,
      stats: { delayRate: delayRate.toFixed(1), occurrences: occurrenceStats },
      clima: weather.summary,
    })}
    Em "dias_uteis_em_atraso" está o atraso em dias úteis (0 = no prazo, critério da transportadora; ignore "dias_em_transito" para julgar atraso).
    Retorne um JSON array (max 10 itens críticos). Para "fatores", use APENAS estes nomes: "clima", "historico_transportadora", "distancia", "horario", "sazonalidade", "ocorrencias_recentes", "tempo_transito". Peso 0-100, impacto "positivo"|"negativo"|"neutro":
    [{
      "id": "uuid",
      "numero": "string",
      "tipo": "entrega"|"coleta",
      "risco": "baixo"|"medio"|"alto"|"critico",
      "probabilidade_atraso": 0-100,
      "motivos": ["string"],
      "recomendacoes": ["string"],
      "horas_estimadas_atraso": number,
      "fatores": [{"nome": "string", "peso": 0-100, "impacto": "positivo"|"negativo"|"neutro", "descricao": "string"}]
    }]`;

    const aiResponse = await withCircuitBreaker("ai-gateway", async () => {
      const response = await safeFetch(
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        {
          circuitBreakerName: null, // breaker "ai-gateway" ja aplicado no withCircuitBreaker externo
          method: "POST",
          headers: {
            Authorization: `Bearer ${GOOGLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gemini-3.6-flash",
            messages: [
              {
                role: "system",
                content:
                  "Especialista em logística preditiva. Retorne APENAS JSON.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.2,
          }),
        },
      );

      if (!response.ok) throw new Error(`AI Gateway Error: ${response.status}`);
      return await response.json();
    });

    const content = aiResponse.choices?.[0]?.message?.content || "[]";
    const cleanContent = content.replace(/```json\n?|```/g, "").trim();
    let predictions: any[] = [];
    try {
      const parsed = JSON.parse(cleanContent);
      predictions = Array.isArray(parsed) ? parsed : [];
    } catch {
      log(LogLevel.WARN, "AI returned non-JSON content for predictions", {
        sample: cleanContent.slice(0, 120),
      });
    }

    // 2. Cache new predictions
    if (predictions.length > 0) {
      const cacheData = predictions.map((p: any) => ({
        entity_id: p.id,
        entity_type: p.tipo,
        risco: p.risco,
        probabilidade_atraso: p.probabilidade_atraso,
        prediction_data: p,
        analyzed_at: now.toISOString(),
      }));

      // Clear predictions older than 6 hours
      const sixHoursAgo = new Date(
        Date.now() - 6 * 60 * 60 * 1000,
      ).toISOString();
      await supabase
        .from("ai_delay_predictions")
        .delete()
        .lt("analyzed_at", sixHoursAgo);

      const { error: cacheError } = await supabase
        .from("ai_delay_predictions")
        .insert(cacheData);
      if (cacheError) log(LogLevel.ERROR, "Failed to cache predictions", cacheError);

      // Sprint P #1: Persist full history for auditability + Sprint P #2 feedback loop
      const historyRows = predictions.map((p: any) => {
        const original =
          p.tipo === "entrega"
            ? entregasForAnalysis.find((e: any) => e.id === p.id)
            : coletasForAnalysis.find((c: any) => c.id === p.id);
        return {
          entity_id: p.id,
          entity_type: p.tipo,
          entity_numero: p.numero,
          transportadora: original?.transportadora ?? null,
          risco: p.risco,
          probabilidade_atraso: Math.max(
            0,
            Math.min(100, Number(p.probabilidade_atraso) || 0),
          ),
          horas_estimadas_atraso: Number(p.horas_estimadas_atraso) || 0,
          motivos: Array.isArray(p.motivos) ? p.motivos : [],
          recomendacoes: Array.isArray(p.recomendacoes) ? p.recomendacoes : [],
          fatores: Array.isArray(p.fatores) ? p.fatores : [],
          predicted_at: now.toISOString(),
        };
      });
      const { error: histError } = await supabase
        .from("delay_predictions_history")
        .insert(historyRows);
      if (histError)
        log(LogLevel.ERROR, "Failed to persist prediction history", histError);
    }

    const summary = {
      total_analisados: entregasForAnalysis.length + coletasForAnalysis.length,
      criticos: predictions.filter((p: any) => p.risco === "critico").length,
      altos: predictions.filter((p: any) => p.risco === "alto").length,
      medios: predictions.filter((p: any) => p.risco === "medio").length,
      baixos: predictions.filter((p: any) => p.risco === "baixo").length,
      taxa_atraso_historica: delayRate,
    };

    // 3. Trigger WhatsApp alerts for Critical risks
    const criticals = predictions.filter((p: any) => p.risco === "critico");
    if (criticals.length > 0) {
      log(LogLevel.INFO, "Triggering WhatsApp alerts for critical delays", {
        count: criticals.length,
      });

      // Fetch users with WhatsApp notifications enabled for SLA
      const { data: usersToNotify } = await supabase
        .from("user_notification_preferences")
        .select("user_id")
        .eq("notifications_whatsapp", true)
        .eq("notifications_sla", true);

      if (usersToNotify && usersToNotify.length > 0) {
        const userIds = usersToNotify.map((u: any) => u.user_id);
        const { data: settings } = await supabase
          .from("prediction_accuracy_settings")
          .select("user_id, whatsapp_phone")
          .in("user_id", userIds)
          .eq("notify_whatsapp", true);
        const phoneByUser = new Map<string, string>();
        for (const s of settings ?? []) {
          if (s.whatsapp_phone) phoneByUser.set(s.user_id, s.whatsapp_phone);
        }

        let falhasAlerta = 0;

        for (const prediction of criticals) {
          const originalItem =
            prediction.tipo === "entrega"
              ? entregasForAnalysis.find((e) => e.id === prediction.id)
              : coletasForAnalysis.find((c) => c.id === prediction.id);

          for (const user of usersToNotify) {
            const phone = phoneByUser.get(user.user_id);
            if (phone) {
              const envio = await invokeFunction("whatsapp-notification", {
                action: "send_delay_alert",
                phone,
                entrega_id:
                  prediction.tipo === "entrega" ? prediction.id : undefined,
                coleta_id:
                  prediction.tipo === "coleta" ? prediction.id : undefined,
                variables: {
                  numero: prediction.numero,
                  transportadora: originalItem?.transportadora || "N/A",
                },
              });

              if (!envio.ok) falhasAlerta += 1;
            }
          }
        }

        if (falhasAlerta > 0) {
          log(LogLevel.WARN, "Delay alerts not delivered", { falhas: falhasAlerta });
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        predictions,
        summary,
        analyzed_at: now.toISOString(),
        cached: false,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    log(LogLevel.ERROR, "Predict-delays failure", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(
      JSON.stringify({ success: false, message: "INTERNAL_ERROR" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

handler;

if (import.meta.main) Deno.serve(handler);
