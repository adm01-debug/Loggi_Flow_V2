import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { getWeatherForRoutes } from "../_shared/weather.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { ValidationError } from "../_shared/validate.ts";
import { isFlagDisabled } from "../_shared/featureFlags.ts";
import { parseAssistantRequest } from "./parse.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

// Type definitions for contextual data
interface Transportadora {
  id: string;
  nome_fantasia: string;
  score_performance: number;
  homologada: boolean;
}

interface Entrega {
  id: string;
  status: string;
  previsao_entrega: string | null;
  endereco_entrega: string;
  transportadoras:
    { nome_fantasia: string } | { nome_fantasia: string }[] | null;
  valor_frete?: number;
  created_at?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface Ocorrencia {
  tipo_ocorrencia: string;
  resolvida: boolean | null;
}

/**
 * Linha de `public.get_carrier_performance_stats()`.
 *
 * A RPC já era chamada aqui e **o resultado era descartado**: só `.error` era
 * lido, e o prompt dizia "Top Transportadoras (Performance)" mandando apenas os
 * nomes — o modelo não recebia número de performance nenhum e opinava no vácuo.
 * Ficha: docs/pendencias/09-09-carrier-performance.md
 */
interface CarrierStat {
  transportadora_id: string;
  nome_fantasia: string | null;
  total_entregas: number | null;
  entregas_no_prazo: number | null;
  otif_percent: number | null;
  /** Atraso médio da coleta em horas. `null` = sem coleta medível (não é zero). */
  tempo_medio_coleta_horas: number | null;
}

export const handler = async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const { allowed } = await checkRateLimit(req, "ai-logistics-assistant", {
      maxRequests: 30,
    });
    if (!allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Muitas solicitações. Tente novamente em alguns minutos.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const auth = await requireUser(req);
    if (!auth.ok) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "UNAUTHORIZED",
          message: "Não autorizado.",
        }),
        {
          status: auth.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    // O usuário é identificado pelas claims do JWT, nunca por um campo do body.
    const body = await req.json();

    // Contrato de entrada ligado ao handler: a recusa de payload sai no
    // envelope unico (422 `VALIDATION_FAILED` com `fields[].path`), e nao mais
    // num texto livre por funcao. Fica DEPOIS do limite de taxa e da auth de
    // proposito: quem nao prova identidade recebe 401, nao um 422 que
    // confirmaria o formato esperado do corpo. O resultado e descartado porque
    // `parseAssistantRequest` continua sendo quem normaliza (apara o texto,
    // resolve o alias `prompt`, assume historico vazio e `stream` desligado);
    // o schema recusa o mesmo conjunto que ele, so que antes.
    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, body);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    const { message, conversationHistory, stream } =
      parseAssistantRequest(body);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // `ai-assistant-v2` esta no banco e nenhum lado a lia: cada pergunta e uma
    // chamada paga de IA e, antes dela, 8 consultas de contexto. Desligada,
    // nenhuma chamada sai e o usuario recebe o motivo no proprio chat (no modo
    // stream, no formato que o front ja interpreta). A leitura da flag vem antes
    // da chave de IA: com o assistente desligado nao faz sentido falhar por
    // GOOGLE_API_KEY ausente. Flag ausente ou erro de leitura nao desliga nada.
    const { data: flagLinhas } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .eq("key", "ai-assistant-v2");

    if (isFlagDisabled(flagLinhas, "ai-assistant-v2")) {
      log.info("Assistente IA ignorado — ai-assistant-v2 esta desligada");
      const aviso = "Assistente de IA desativado nas configurações.";
      if (stream) {
        const evento = JSON.stringify({
          choices: [{ delta: { content: aviso } }],
        });
        return new Response(`data: ${evento}\n\ndata: [DONE]\n\n`, {
          headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
        });
      }
      return new Response(
        JSON.stringify({ success: true, message: aviso, disabled: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const googleApiKey = Deno.env.get("GOOGLE_API_KEY");
    if (!googleApiKey) throw new Error("GOOGLE_API_KEY not configured");

    // Fetch rich contextual data for Elite analysis
    const [
      resTransportadoras,
      resEntregasAtivas,
      resCustosRecentes,
      resOcorrenciasAbertas,
      resSlaStats,
    ] = await Promise.all([
      supabase
        .from("transportadoras")
        .select("id, nome_fantasia, score_performance, homologada")
        .eq("homologada", true)
        .order("score_performance", { ascending: false })
        .limit(10),
      supabase
        .from("entregas")
        .select(
          "id, status, previsao_entrega, endereco_entrega, latitude, longitude, transportadoras(nome_fantasia)",
        )
        .in("status", ["despachado", "em_transito", "saiu_entrega"])
        .limit(50),
      supabase
        .from("entregas")
        .select("valor_frete, created_at")
        .gte(
          "created_at",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        ),
      supabase
        .from("ocorrencias")
        .select("tipo_ocorrencia, resolvida")
        .eq("resolvida", false),
      supabase.rpc("get_carrier_performance_stats"),
    ]);

    const transportadoras = (resTransportadoras.data as Transportadora[]) || [];
    const entregasAtivas = (resEntregasAtivas.data as Entrega[]) || [];
    const custosRecentes = (resCustosRecentes.data as Entrega[]) || [];
    const ocorrenciasAbertas =
      (resOcorrenciasAbertas.data as Ocorrencia[]) || [];
    const slaError = resSlaStats.error;
    const slaStats = (resSlaStats.data as CarrierStat[]) || [];

    if (slaError) {
      log.warn("Aviso: Falha ao carregar estatísticas de performance via RPC.");
    }

    // Performance de verdade no prompt, em vez de só a lista de nomes.
    const linhasPerformance = slaStats
      .slice(0, 5)
      .map((s) => {
        const otif =
          s.otif_percent === null
            ? "sem dado"
            : `${Number(s.otif_percent).toFixed(1)}%`;
        const coleta =
          s.tempo_medio_coleta_horas === null
            ? "sem coleta medida"
            : `${Number(s.tempo_medio_coleta_horas).toFixed(1)}h de atraso medio na coleta`;
        return `      • ${s.nome_fantasia ?? "(sem nome)"}: OTIF ${otif} em ${s.total_entregas ?? 0} entregas; ${coleta}`;
      })
      .join("\n");

    // Manual SLA calc fallback
    const totalFrete = custosRecentes.reduce(
      (acc: number, curr: Entrega) => acc + (Number(curr.valor_frete) || 0),
      0,
    );
    const now = new Date();
    const emAtraso = entregasAtivas.filter(
      (e: Entrega) => e.previsao_entrega && new Date(e.previsao_entrega) < now,
    ).length;

    // 3.24 — contexto externo real (clima) via OpenWeather para as entregas ativas.
    // Query inclui latitude/longitude para alimentar rotas com coordenadas.
    let contextAmbiental: {
      clima: string;
      trafego: string;
      data_analise: string;
      pontos_analisados?: number;
    } = {
      clima: "Não avaliado no momento",
      trafego: "Não avaliado no momento",
      data_analise: now.toLocaleString("pt-BR"),
    };

    if (entregasAtivas.length > 0) {
      const coords = entregasAtivas
        .filter((e) => e.latitude && e.longitude)
        .map((e) => ({
          lat: Number(e.latitude),
          lon: Number(e.longitude),
        }));
      const weather = await getWeatherForRoutes(coords);
      contextAmbiental = {
        clima: weather.summary,
        trafego: "Não avaliado no momento",
        data_analise: now.toLocaleString("pt-BR"),
        pontos_analisados: weather.analyzedCount,
      };
    }

    const systemPrompt = `Você é o LOGI-GPT v5.0, o Assistente Logístico de Elite da Loggi Flow. 
    Seu objetivo é fornecer INSIGHTS PROATIVOS e PREVISÕES DE ATRASO com precisão cirúrgica.

    DADOS OPERACIONAIS EM TEMPO REAL:
    - Entregas em Trânsito: ${entregasAtivas.length}
    - Entregas com Risco de Atraso (Previsão Vencida): ${emAtraso}
    - Ocorrências Abertas: ${ocorrenciasAbertas.length}
    - Custo Logístico (30 dias): R$ ${totalFrete.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
    })}
    - Transportadoras cadastradas: ${transportadoras
      .slice(0, 5)
      .map((t: Transportadora) => t.nome_fantasia)
      .join(", ")}
    - Performance medida por transportadora (OTIF e coleta):
${linhasPerformance || "      • sem dado de performance disponivel"}

    CONTEXTO EXTERNO:
    - Clima: ${contextAmbiental.clima}
    - Tráfego: ${contextAmbiental.trafego}

    SUAS DIRETRIZES:
    1. PROATIVIDADE: Não apenas responda, sugira. Se vir muitos atrasos, sugira trocar a transportadora X pela Y para a região Z.
    2. PREVISÃO: Use o contexto climático/tráfego para alertar sobre possíveis atrasos em rotas específicas.
    3. FINANCEIRO: Identifique oportunidades de economia (ex: "O custo médio com a Rodonaves subiu 15%, considere a Lalamove para entregas urbanas").
    4. TOM DE VOZ: Executivo, direto, analítico e confiante. Use emojis estratégicos (🚨, 📊, ⚡, 📉).
    5. FORMATO: Use Markdown rico (tabelas, negrito, listas).

    Analise o contexto e a pergunta do usuário para dar a melhor recomendação logística possível.`;

    const response = await safeFetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${googleApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-3.6-flash",
          messages: [
            { role: "system", content: systemPrompt },
            ...conversationHistory.slice(-10),
            { role: "user", content: message },
          ],
          temperature: 0.2,
          stream,
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Erro no gateway de IA: ${response.status}`);
    }
    if (stream) {
      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    const data = await response.json();
    const assistantMessage =
      data.choices?.[0]?.message?.content ||
      "Erro ao gerar insight estratégico.";

    return new Response(
      JSON.stringify({ success: true, message: assistantMessage }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    // Inalcancavel pelo caminho normal desde que o contrato passou a recusar o
    // mesmo conjunto ANTES de `parseAssistantRequest` (medido em 2026-12-27:
    // todo caso que caia aqui ja sai 422 acima). Fica por duas razoes: e a rede
    // de seguranca caso o schema e o parse divirjam num campo novo — sem ela a
    // divergencia viraria 500 —, e
    // `tests/contracts/ai-logistics-assistant-texto.spec.ts:169` exige este
    // ramo com `status: 400` no fonte, arquivo fora desta pasta.
    if (error instanceof ValidationError) {
      return new Response(
        JSON.stringify({
          success: false,
          message: error.message,
          field: error.field,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    log.error("Erro no Assistente IA:", { error: String(error) });
    return new Response(
      JSON.stringify({
        success: false,
        message: "Erro de processamento na inteligência logística.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};

handler;

if (import.meta.main) Deno.serve(handler);
