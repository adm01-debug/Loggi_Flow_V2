import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log, LogLevel } from "../_shared/logger.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { parseSmartSelectionInput } from "./parse.ts";
import { custoDaTabela, tabelaCobrePeso } from "./custoTabela.ts";
import { requireUser } from "../_shared/auth.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import {
  cotarEmParalelo,
  explicarFalhaDeCotacao,
  mesclarFontes,
  pontuarOpcoes,
  type CandidatoDoFrete,
  type FalhaDeCotacao,
} from "../_shared/motorMulticanal.ts";
import { credenciaisConfiguradas } from "../_shared/carrierCredentials.ts";
import { credenciaisDaTela } from "../_shared/carrierCredentialStore.ts";
import { aplicarRegrasDePreferencia } from "../_shared/regrasPreferencia.ts";

// A selecao segue mesmo sem auditoria, mas a falha precisa aparecer no log.
const registrarFalhaDeAuditoria = (erro: string) =>
  log({
    level: LogLevel.ERROR,
    message: "Error saving freight decision",
    meta: { error: erro },
  });

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Autenticacao obrigatoria: a selecao le transportadoras e grava historico.
  // Antes a identidade era opcional (`if (authHeader)`) e a funcao nao esta em
  // supabase/config.toml, logo a anon key publica bastava.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    let body = (await req.json()) as Record<string, unknown>;

    // Contract Validation: quem recusa agora e o schema Zod de `./contract.ts`,
    // rodando sobre o corpo CRU e DEPOIS do `requireUser` acima — quem nao
    // prova identidade recebe 401, nao um 422 que confirmaria o formato
    // esperado. O conjunto recusado e o mesmo de antes (`parse.ts`); o que muda
    // e o envelope: 422 `VALIDATION_FAILED` com `fields[].path` em vez do
    // `{error, field, message}` de `validationErrorResponse`.
    let erroDeContrato: Error | undefined;
    try {
      body = validarCom(contratoDeEntrada, body) as Record<string, unknown>;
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

    // `parse.ts` segue no caminho porque e ele quem monta o objeto tipado
    // (`regras` normalizada, UF em maiuscula) que o resto do handler consome.
    const { estado_destino, peso_kg, urgencia, tipo_carga, regras } =
      parseSmartSelectionInput(body);

    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });

    let userId: string | undefined = auth.claims.sub;
    if (!userId && authHeader) {
      const {
        data: { user },
      } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
      userId = user?.id;
    }

    log({
      level: LogLevel.INFO,
      message: "Analizing smart carrier selection request",
      meta: { estado_destino, peso_kg, urgencia, tipo_carga },
      userId,
    });

    // Fetch selection rules
    const { data: selectionRules } = await supabase
      .from("freight_selection_rules")
      .select("*")
      .eq("is_active", true);

    const activeRule = selectionRules?.find(
      (r) => r.event_type?.toLowerCase() === urgencia?.toLowerCase(),
    ) ||
      selectionRules?.find((r) => r.is_default) || {
        price_weight: 0.5,
        time_weight: 0.3,
        performance_weight: 0.2,
        max_sla_days: 15,
        event_type: "Default",
      };

    // Fetch freight tables with carrier info
    const { data: tabelasFrete, error: tabelasError } = await supabase
      .from("tabelas_frete")
      .select(
        `
        *,
        transportadora:transportadoras(
          id, 
          nome_fantasia, 
          codigo_integracao,
          score_performance, 
          prazo_medio_dias,
          regioes_atendidas,
          homologada
        )
      `,
      )
      .eq("estado_destino", estado_destino)
      .eq("ativo", true);

    if (tabelasError) {
      log({
        level: LogLevel.ERROR,
        message: "Error fetching freight tables",
        meta: { error: tabelasError.message },
      });
      throw tabelasError;
    }

    // Filter by weight range and homologated carriers
    const naFaixa = (tabelasFrete || []).filter(
      (t: any) => tabelaCobrePeso(t, peso_kg) && t.transportadora?.homologada,
    );
    // Linha sem preco valido fica fora: nunca vira frete a R$ 0.
    const matchingTables = naFaixa.filter(
      (t: any) => custoDaTabela(t, peso_kg) !== null,
    );
    if (matchingTables.length < naFaixa.length) {
      log({
        level: LogLevel.WARN,
        message: "Freight table rows without valid price ignored",
        meta: {
          estado_destino,
          peso_kg,
          ignoradas: naFaixa
            .filter((t: any) => custoDaTabela(t, peso_kg) === null)
            .map((t: any) => t.id),
        },
      });
    }

    if (matchingTables.length === 0) {
      const errorMsg =
        "Nenhuma transportadora disponível para este destino e peso";

      // Log failed decision
      const { error: erroRegistro } = await supabase
        .from("freight_decisions")
        .insert({
          user_id: userId,
          request_params: { estado_destino, peso_kg, urgencia, tipo_carga },
          recommendations: [],
          rule_applied: activeRule,
          status: "no_options",
          error_message: errorMsg,
        });
      if (erroRegistro) registrarFalhaDeAuditoria(erroRegistro.message);

      log({
        level: LogLevel.WARN,
        message: errorMsg,
        meta: { estado_destino, peso_kg },
      });
      return new Response(
        JSON.stringify({
          success: false,
          message: errorMsg,
          recommendations: [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Fetch historical performance data
    const { data: historicoEntregas } = await supabase
      .from("entregas")
      .select(
        "transportadora_id, status, data_entrega_efetiva, previsao_entrega, valor_frete",
      )
      .not("transportadora_id", "is", null)
      .eq("status", "entregue")
      .order("created_at", { ascending: false })
      .limit(500);

    const carrierMetrics: Record<
      string,
      {
        onTime: number;
        total: number;
        totalCost: number;
        desvioSoma: number;
        desvioAmostras: number;
      }
    > = {};
    (historicoEntregas || []).forEach((entrega: any) => {
      if (!carrierMetrics[entrega.transportadora_id]) {
        carrierMetrics[entrega.transportadora_id] = {
          onTime: 0,
          total: 0,
          totalCost: 0,
          desvioSoma: 0,
          desvioAmostras: 0,
        };
      }
      carrierMetrics[entrega.transportadora_id].total++;
      if (
        entrega.data_entrega_efetiva &&
        entrega.previsao_entrega &&
        new Date(entrega.data_entrega_efetiva) <=
          new Date(entrega.previsao_entrega)
      ) {
        carrierMetrics[entrega.transportadora_id].onTime++;
      }
      if (entrega.valor_frete)
        carrierMetrics[entrega.transportadora_id].totalCost +=
          entrega.valor_frete;
      // Etapa 162: desvio medio em dias entre entrega real e previsao.
      if (entrega.data_entrega_efetiva && entrega.previsao_entrega) {
        const desvio =
          (new Date(entrega.data_entrega_efetiva).getTime() -
            new Date(entrega.previsao_entrega).getTime()) /
          86400000;
        if (Number.isFinite(desvio)) {
          carrierMetrics[entrega.transportadora_id].desvioSoma += desvio;
          carrierMetrics[entrega.transportadora_id].desvioAmostras++;
        }
      }
    });

    // Etapa 163: ranking mensal gravado por update_carrier_ranking() serve de
    // fallback quando o historico recente ainda e pequeno.
    const { data: rankings } = await supabase
      .from("carrier_rankings")
      .select("transportadora_id, sla_percentage, total_shipments")
      .eq("period", "all_time");
    const rankingPorCarrier: Record<string, { sla: number; total: number }> =
      {};
    (rankings || []).forEach((linha: any) => {
      rankingPorCarrier[linha.transportadora_id] = {
        sla: Number(linha.sla_percentage) || 0,
        total: Number(linha.total_shipments) || 0,
      };
    });

    // Etapa 153: cada tabela vira um candidato de reserva. A cotacao real, se
    // a transportadora tiver credencial configurada, substitui esse candidato.
    const candidatosDeTabela: CandidatoDoFrete[] = matchingTables.map(
      (table: any) => {
        const carrierId = table.transportadora_id;
        const metrics = carrierMetrics[carrierId] || {
          onTime: 0,
          total: 0,
          totalCost: 0,
          desvioSoma: 0,
          desvioAmostras: 0,
        };
        const ranking = rankingPorCarrier[carrierId];
        const onTimeRate =
          metrics.total > 0
            ? (metrics.onTime / metrics.total) * 100
            : ranking && ranking.total > 0
              ? ranking.sla
              : table.transportadora.score_performance || 80;
        const desvioPrazoDias =
          metrics.desvioAmostras > 0
            ? metrics.desvioSoma / metrics.desvioAmostras
            : undefined;
        return {
          carrierId,
          carrierSlug: table.transportadora.codigo_integracao ?? undefined,
          nome: table.transportadora.nome_fantasia,
          custo: custoDaTabela(table, peso_kg) as number,
          prazoDias:
            Number(table.transportadora.prazo_medio_dias) ||
            Number(table.prazo_dias) ||
            0,
          desempenhoPct: Math.round(onTimeRate),
          desvioPrazoDias,
          fonte: "tabela",
          restricoes: {
            pesoMaxKg: Number(table.peso_max_kg) || undefined,
            prazoMaxDias: activeRule.max_sla_days ?? undefined,
          },
        };
      },
    );

    // Cotacao real em paralelo pelas transportadoras que tem API configurada.
    // Sem credencial nao se tenta: o resultado certo e a tabela, nao um erro.
    // E107: a credencial salva na tela conta como configurada, igual ao ambiente.
    const daTela = await Promise.all(
      [...new Set(candidatosDeTabela.map((c) => c.carrierSlug))].map((slug) =>
        slug ? credenciaisDaTela(supabase, String(slug)) : {}
      ),
    );
    const ambiente = Object.assign(Deno.env.toObject(), ...daTela);
    const comApi = candidatosDeTabela.filter((candidato) =>
      candidato.carrierSlug
        ? credenciaisConfiguradas(String(candidato.carrierSlug), ambiente)
            .configurado
        : false,
    );
    const reais: CandidatoDoFrete[] = [];
    const falhas: FalhaDeCotacao[] = [];
    if (comApi.length > 0) {
      const corpoDaCotacao = {
        cepDestino: body.cep_destino ?? undefined,
        pesoKg: peso_kg,
        valorNf: body.valor_nf ?? undefined,
        tipoDestinatario: body.tipo_destinatario ?? undefined,
      };
      const respostas = await cotarEmParalelo(
        comApi,
        async (candidato, sinal) => {
          const resposta = await fetch(
            `${supabaseUrl}/functions/v1/carrier-gateway`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${supabaseKey}`,
              },
              body: JSON.stringify({
                carrier: candidato.carrierSlug,
                operation: "quote",
                payload: corpoDaCotacao,
              }),
              signal: sinal,
            },
          );
          if (!resposta.ok) throw new Error(`gateway ${resposta.status}`);
          return (await resposta.json()) as {
            ok?: boolean;
            data?: {
              preco?: number;
              valor?: number;
              custo?: number;
              prazoDias?: number;
              prazo?: number;
              prazo_dias?: number;
            } | null;
          };
        },
        { tempoLimiteMs: 6000, concorrencia: 4 },
      );
      respostas.forEach((item, indice) => {
        const candidato = comApi[indice];
        const dados = item.resultado?.data;
        const custo = dados?.preco ?? dados?.valor ?? dados?.custo;
        const prazo = dados?.prazoDias ?? dados?.prazo ?? dados?.prazo_dias;
        if (
          item.erro ||
          item.resultado?.ok === false ||
          typeof custo !== "number" ||
          typeof prazo !== "number"
        ) {
          falhas.push({
            carrierId: candidato.carrierId,
            nome: candidato.nome,
            motivo: item.erro ?? "cotacao_real_sem_valor",
          });
          return;
        }
        reais.push({ ...candidato, custo, prazoDias: prazo, fonte: "real" });
      });
    }

    const candidatos = mesclarFontes(reais, candidatosDeTabela, falhas);
    const motor = pontuarOpcoes(
      candidatos,
      {
        pesoKg: peso_kg,
        valorNf: typeof body.valor_nf === "number" ? body.valor_nf : undefined,
        estadoDestino: estado_destino,
        tipoDestinatario:
          body.tipo_destinatario === "PF" || body.tipo_destinatario === "PJ"
            ? body.tipo_destinatario
            : undefined,
        prazoMaxDias: activeRule.max_sla_days ?? undefined,
      },
      {
        custo: parseFloat(activeRule.price_weight),
        prazo: parseFloat(activeRule.time_weight),
        desempenho: parseFloat(activeRule.performance_weight),
      },
    );

    // Contrato que a tela ja consome (CarrierRecommendation em
    // useSmartCarrierSelection) mais os campos da decisao auditavel. A tabela
    // completa os campos que so ela tem (kg, taxa fixa, regiao, entregas).
    const tabelaDoCarrier = new Map<string, Record<string, unknown>>();
    for (const table of matchingTables as Array<Record<string, unknown>>) {
      const carrierId = String(table["transportadora_id"] ?? "");
      if (carrierId && !tabelaDoCarrier.has(carrierId)) {
        tabelaDoCarrier.set(carrierId, table);
      }
    }
    // Etapa 157: proibida sai, preferida sobe, fragil/volumosa reordena.
    const comRegras = aplicarRegrasDePreferencia(
      motor.opcoes,
      motor.descartadas,
      regras,
    );
    const recommendations = comRegras.opcoes.map((opcao, indice) => ({
      id: opcao.carrierId,
      nome: opcao.nome,
      rank: indice + 1,
      confidence: opcao.nota,
      valorTotal: opcao.custo,
      prazoDias: opcao.prazoDias,
      prazoPrometido: opcao.prazoPrometido,
      prazoRealMedio: opcao.prazoRealMedio ?? null,
      onTimeRate: opcao.desempenhoPct ?? null,
      aiReason: opcao.explicacao.join("; "),
      scorePerformance: opcao.desempenhoPct ?? opcao.nota,
      precoPorKg:
        Number(tabelaDoCarrier.get(opcao.carrierId)?.["preco_por_kg"]) || 0,
      taxaFixa:
        Number(tabelaDoCarrier.get(opcao.carrierId)?.["taxa_fixa"]) || 0,
      regiao: tabelaDoCarrier.get(opcao.carrierId)?.["regiao_destino"] ?? "",
      totalEntregas: carrierMetrics[opcao.carrierId]?.total ?? 0,
      carrier_id: opcao.carrierId,
      carrier_name: opcao.nome,
      score: opcao.nota,
      meets_sla: true,
      estimated_cost: opcao.custo,
      estimated_days: opcao.prazoDias,
      reliability: opcao.desempenhoPct ?? null,
      fonte: opcao.fonte,
      explicacao: opcao.explicacao,
    }));
    const descartadas = comRegras.descartadas.map((opcao) => ({
      id: opcao.carrierId,
      nome: opcao.nome,
      motivo: opcao.motivo,
      estimated_cost: opcao.custo,
      estimated_days: opcao.prazoDias,
    }));
    // Log the decision
    if (recommendations.length > 0) {
      const { error: erroRegistro } = await supabase
        .from("freight_decisions")
        .insert({
          user_id: userId,
          request_params: { estado_destino, peso_kg, urgencia, tipo_carga },
          selected_carrier_id: recommendations[0].carrier_id,
          selected_carrier_name: recommendations[0].carrier_name,
          recommendations: recommendations,
          // A tabela nao tem coluna `descartadas`: vai no jsonb da regra.
          rule_applied: { ...activeRule, descartadas },
          status: "success",
        });
      if (erroRegistro) registrarFalhaDeAuditoria(erroRegistro.message);
    }

    log({
      level: LogLevel.INFO,
      message: "Smart carrier selection completed",
      meta: { carrier_count: recommendations.length },
    });

    return new Response(
      JSON.stringify({
        success: true,
        recommendations,
        descartadas,
        falhasCotacao: falhas.map((falha) => ({
          carrierId: falha.carrierId,
          nome: falha.nome ?? falha.carrierId,
          motivo: explicarFalhaDeCotacao(falha.motivo),
        })),
        regrasAplicadas: comRegras.aplicadas,
        analysisType: "algorithmic",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    // Inalcancavel desde a ligacao do schema: o contrato acima recusa o mesmo
    // conjunto que `parse.ts` recusaria, e antes dele. Fica porque `parse.ts`
    // continua declarando `throw new ValidationError` e a tipagem nao sabe que
    // o caminho morreu; sem o ramo, um erro desses viraria 500.
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, corsHeaders);
    }
    log({
      level: LogLevel.ERROR,
      message: "Smart carrier selection function error",
      meta: { error: error instanceof Error ? error.message : String(error) },
    });
    return internalErrorResponse(error, corsHeaders, "smart-carrier-selection");
  }
};

if (import.meta.main) Deno.serve(handler);
