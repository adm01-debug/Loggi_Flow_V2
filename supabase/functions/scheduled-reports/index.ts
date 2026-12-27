import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { requireString, ValidationError } from "../_shared/validate.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import {
  asRecord,
  buildReportFields,
  isReportTypeSuportado,
  REPORT_TYPES,
} from "./fields.ts";
import { v1 as contratoDeEntrada, type Input } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { proximoEnvio } from "./agenda.ts";
import {
  mensagemDoResumo,
  montarResumoExpedicao,
  type ColetaDoResumo,
  type EntregaDoResumo,
} from "../_shared/resumoExpedicao.ts";

// Lido por requisicao, nao no import: constante de modulo congela o valor no
// momento em que o arquivo e carregado, o que (a) quebra qualquer teste que
// configure o ambiente depois do import — `import` e hoisted — e (b) faz a
// funcao subir com createClient recebendo undefined quando o secret chega
// depois. Custo de ler do ambiente por chamada e irrelevante.
function supabaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export const handler = async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Ficha 06-03: a acao `run_due` e do agendador (cron), nao de um usuario —
  // ela gera e envia relatorio de TODO mundo. Por isso aceita `x-internal-secret`
  // e exige que seja interna; as outras acoes seguem exigindo usuario, com o
  // userId vindo das claims (IDOR, etapa 011).
  let chamadaInterna = requireInternalSecret(req);
  // `string | undefined` de proposito: e o que `auth.claims.sub` devolve, e as
  // acoes de usuario se comportam exatamente como antes desta mudanca.
  let userId: string | undefined;
  if (!chamadaInterna) {
    const auth = await requireUser(req);
    if (!auth.ok) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    userId = auth.claims.sub;
    if (!userId) {
      // Bearer do service_role: `requireUser` aceita e nao ha `sub`. E chamada
      // de servidor, nao de usuario — vale para `run_due` do mesmo jeito que o
      // `x-internal-secret`.
      chamadaInterna = true;
    }
  }

  try {
    const bruto: unknown = await req.json();

    // O schema de `contract.ts` e quem recusa, sobre o corpo CRU e depois das
    // guardas de identidade acima: quem nao prova quem e recebe 401, nao um 422
    // que confirmaria o formato esperado. A recusa sai no envelope unico de
    // `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`), o mesmo
    // que o front ja le nos webhooks — antes cada campo saia num formato: a acao
    // fora da allowlist em 400 `{ success, error }` e o campo invalido em 422
    // `{ error, field, message }`.
    let erroDeContrato: Error | undefined;
    let validado: Input | undefined;
    try {
      validado = validarCom(contratoDeEntrada, bruto);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    if (erroDeContrato || !validado) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure(
              "VALIDATION_FAILED",
              erroDeContrato?.message ?? "Payload invalido.",
            );
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    // Do resultado validado so se aproveita `action` — que e `z.literal`, logo
    // identica ao que veio no corpo. O resto segue lido do corpo CRU: os helpers
    // de `fields.ts` ja aparam e convertem (`requireString`, `requireNumber`), e
    // trocar o corpo pelo dado transformado mudaria o valor gravado.
    const body = asRecord(bruto);
    const { reportData } = body;
    const action = validado.action;
    const supabase = supabaseAdmin();

    log.info(`[Scheduled Reports] Action: ${action}`);

    // Handle different actions
    switch (action) {
      case "create": {
        const campos = buildReportFields(reportData, {
          exigirObrigatorios: true,
        });
        // `next_send_at` nasce NULL (sem default, sem trigger) e o filtro de
        // vencidos leria NULL como "vencido agora": um "diario 08:00" cadastrado
        // as 15h02 sairia as 15h07, 17 horas fora do combinado. O primeiro envio
        // vem da agenda informada. Os defaults abaixo sao os das colunas
        // (frequency 'weekly', time_of_day '08:00').
        campos.next_send_at = proximoEnvio(new Date(), {
          frequency: String(campos.frequency ?? "weekly"),
          time_of_day: (campos.time_of_day as string | null) ?? null,
          day_of_week: (campos.day_of_week as number | null) ?? null,
          day_of_month: (campos.day_of_month as number | null) ?? null,
        }).toISOString();
        const defeitoFiltro = defeitoDeFiltro(campos.filters);
        if (defeitoFiltro) throw new ValidationError("filters", defeitoFiltro);
        // Etapas 143/144: só campos da allowlist; user_id vem das claims.
        const { data, error } = await supabase
          .from("scheduled_reports")
          .insert([{ ...campos, user_id: userId }])
          .select()
          .single();

        if (error) {
          // O texto do PostgREST (tabela, coluna, restrição) fica no log; a resposta é genérica.
          log.error("[Scheduled Reports] Falha ao criar relatório:", {
            code: error.code,
            message: error.message,
          });
          throw new Error("Falha ao criar relatório");
        }
        return new Response(JSON.stringify({ success: true, report: data }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "update": {
        const id = requireString(body, "reportId", { maxLength: 64 });
        const campos = buildReportFields(reportData, {
          exigirObrigatorios: false,
        });
        if (Object.keys(campos).length === 0) {
          throw new ValidationError(
            "reportData",
            "reportData has no updatable field",
          );
        }
        const defeitoFiltroUpdate = defeitoDeFiltro(campos.filters);
        if (defeitoFiltroUpdate) {
          throw new ValidationError("filters", defeitoFiltroUpdate);
        }
        // Mudar frequencia ou horario sem recalcular `next_send_at` mantinha o
        // proximo envio no horario antigo. A agenda e o que o cliente mandou
        // sobre o que esta gravado (update parcial).
        if (
          ["frequency", "time_of_day", "day_of_week", "day_of_month"].some(
            (campo) => campo in campos,
          )
        ) {
          const { data: atual } = await supabase
            .from("scheduled_reports")
            .select("frequency, time_of_day, day_of_week, day_of_month")
            .eq("id", id)
            .eq("user_id", userId)
            .maybeSingle();
          const agenda = { ...(atual ?? {}), ...campos } as Record<
            string,
            unknown
          >;
          campos.next_send_at = proximoEnvio(new Date(), {
            frequency: String(agenda.frequency ?? "weekly"),
            time_of_day: (agenda.time_of_day as string | null) ?? null,
            day_of_week: (agenda.day_of_week as number | null) ?? null,
            day_of_month: (agenda.day_of_month as number | null) ?? null,
          }).toISOString();
        }
        const { data, error } = await supabase
          .from("scheduled_reports")
          .update(campos)
          .eq("id", id)
          .eq("user_id", userId)
          .select()
          .single();

        if (error) throw error;
        return new Response(JSON.stringify({ success: true, report: data }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "delete": {
        const id = requireString(body, "reportId", { maxLength: 64 });
        const { error } = await supabase
          .from("scheduled_reports")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);

        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "list": {
        const { data, error } = await supabase
          .from("scheduled_reports")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        return new Response(JSON.stringify({ success: true, reports: data }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "generate": {
        const geracao = asRecord(reportData);
        // Tipo fora da lista caia no `default` de generateReportData e saia como
        // "Relatorio de <tipo> - undefined", sem resumo, por e-mail.
        const tipo = requireString(geracao, "report_type", { maxLength: 64 });
        if (!isReportTypeSuportado(tipo)) {
          throw new ValidationError(
            "report_type",
            `report_type must be one of: ${REPORT_TYPES.join(", ")}`,
          );
        }
        // Generate report data based on type
        const report = await generateReportData(
          supabase,
          tipo,
          geracao.filters,
        );

        const destinatarios = Array.isArray(geracao.recipients)
          ? geracao.recipients.filter(
              (r): r is string => typeof r === "string" && r.trim().length > 0,
            )
          : [];

        // Send email if recipients are provided
        if (destinatarios.length > 0) {
          const resendApiKey = Deno.env.get("RESEND_API_KEY");
          if (resendApiKey) {
            await withCircuitBreaker("resend-api", async () => {
              await sendReportEmail(destinatarios, report, resendApiKey);
            });
          }
        }
        const whatsappEnviado = await enviarResumoPorWhatsApp(report);

        return new Response(
          JSON.stringify({ success: true, data: report, whatsappEnviado }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      case "run_due": {
        if (!chamadaInterna) {
          // Um usuario logado nao pode disparar o envio dos relatorios dos
          // outros: isso manda e-mail em nome de quem nao pediu.
          return new Response(
            JSON.stringify({ success: false, error: "Forbidden" }),
            {
              status: 403,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
        return await executarVencidos(supabase, corsHeaders);
      }

      // Inalcancavel desde que o schema de `contract.ts` passou a recusar acao
      // fora da allowlist (422, `fields[].path` = "action"): `action` aqui e a
      // uniao dos seis literais, e os seis tem `case`. Fica porque a tipagem
      // exige que todo caminho do `try` devolva uma Response.
      default:
        return new Response(
          JSON.stringify({
            success: false,
            error: `Unknown action: ${String(action)}`,
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
    }
  } catch (error) {
    // 422 do ValidationError segue com o campo culpado; o resto vira 500 genérico.
    return internalErrorResponse(error, corsHeaders, "scheduled-reports");
  }
};

async function generateReportData(
  supabase: any,
  reportType: string,
  _filters: any,
) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  switch (reportType) {
    case "entregas": {
      const { data } = await supabase
        .from("entregas")
        .select(
          "*, transportadora:transportadoras(nome_fantasia), cliente:clientes(nome_fantasia)",
        )
        .gte("created_at", startOfMonth.toISOString())
        .order("created_at", { ascending: false });

      const deliveries = data || [];
      const total = deliveries.length;
      const entregues = deliveries.filter(
        (e: any) => e.status === "entregue",
      ).length;
      const atrasadas = deliveries.filter(
        (e: any) =>
          e.previsao_entrega &&
          new Date(e.previsao_entrega) < now &&
          e.status !== "entregue",
      ).length;

      return {
        type: "entregas",
        period: `${startOfMonth.toLocaleDateString("pt-BR")} - ${now.toLocaleDateString("pt-BR")}`,
        summary: {
          total,
          entregues,
          atrasadas,
          taxaEntrega: total > 0 ? ((entregues / total) * 100).toFixed(1) : "0",
        },
        items: deliveries.slice(0, 20),
      };
    }

    case "coletas": {
      const { data } = await supabase
        .from("coletas")
        .select(
          "*, transportadora:transportadoras(nome_fantasia), fornecedor:fornecedores(nome_fantasia)",
        )
        .gte("created_at", startOfMonth.toISOString())
        .order("created_at", { ascending: false });

      const total = data?.length || 0;
      const finalizadas =
        data?.filter((c: any) => c.status === "finalizada").length || 0;
      const pendentes =
        data?.filter((c: any) =>
          ["aguardando_liberacao", "solicitada"].includes(c.status),
        ).length || 0;

      return {
        type: "coletas",
        period: `${startOfMonth.toLocaleDateString("pt-BR")} - ${now.toLocaleDateString("pt-BR")}`,
        summary: { total, finalizadas, pendentes },
        items: data?.slice(0, 20) || [],
      };
    }

    case "custos": {
      const { data: entregas } = await supabase
        .from("entregas")
        .select("valor_frete, transportadora:transportadoras(nome_fantasia)")
        .gte("created_at", startOfMonth.toISOString())
        .not("valor_frete", "is", null);

      const totalFrete =
        entregas?.reduce(
          (sum: number, e: any) => sum + (e.valor_frete || 0),
          0,
        ) || 0;
      const mediaFrete = entregas?.length ? totalFrete / entregas.length : 0;

      // Group by transportadora
      const porTransportadora: Record<string, number> = {};
      entregas?.forEach((e: any) => {
        const nome = e.transportadora?.nome_fantasia || "Sem transportadora";
        porTransportadora[nome] =
          (porTransportadora[nome] || 0) + (e.valor_frete || 0);
      });

      return {
        type: "custos",
        period: `${startOfMonth.toLocaleDateString("pt-BR")} - ${now.toLocaleDateString("pt-BR")}`,
        summary: { totalFrete, mediaFrete, qtdFretes: entregas?.length || 0 },
        porTransportadora,
      };
    }

    case "sla": {
      const { data: entregas } = await supabase
        .from("entregas")
        .select("status, previsao_entrega, data_entrega_efetiva")
        .gte("created_at", startOfMonth.toISOString());

      const allDeliveries = entregas || [];
      const deliveredOnes = allDeliveries.filter(
        (e: any) => e.status === "entregue",
      );
      const onTime = deliveredOnes.filter(
        (e: any) =>
          e.data_entrega_efetiva &&
          e.previsao_entrega &&
          new Date(e.data_entrega_efetiva) <= new Date(e.previsao_entrega),
      ).length;

      return {
        type: "sla",
        period: `${startOfMonth.toLocaleDateString("pt-BR")} - ${now.toLocaleDateString("pt-BR")}`,
        summary: {
          totalEntregues: deliveredOnes.length,
          noPrazo: onTime,
          taxaSLA:
            deliveredOnes.length > 0
              ? ((onTime / deliveredOnes.length) * 100).toFixed(1)
              : "0",
        },
      };
    }

    case "expedicao_diaria": {
      // Etapa 172: recorte do dia para a expedicao. As entregas abertas dos
      // ultimos 60 dias cobrem atraso e parada sem varrer o historico inteiro.
      const desde = new Date(now.getTime() - 60 * 86_400_000).toISOString();
      const { data: entregas } = await supabase
        .from("entregas")
        .select(
          "id, numero_entrega, status, previsao_entrega, data_entrega_efetiva, cliente:clientes(nome_fantasia), transportadora:transportadoras(nome_fantasia)",
        )
        .gte("created_at", desde)
        .order("previsao_entrega", { ascending: true });

      const abertas = (entregas || []) as EntregaDoResumo[];
      const ids = abertas.map((e) => e.id);

      // Ultimo evento por entrega vem do envio da transportadora: e o unico
      // sinal de vida quando ainda nao ha evento em `eventos_rastreio`.
      const ultimoEventoPorEntrega: Record<string, string | null> = {};
      if (ids.length > 0) {
        const { data: envios } = await supabase
          .from("envios_transportadora")
          .select("entrega_id, ultimo_evento_em")
          .in("entrega_id", ids)
          .is("deleted_at", null);
        for (const envio of (envios || []) as Array<{
          entrega_id: string;
          ultimo_evento_em: string | null;
        }>) {
          const atual = ultimoEventoPorEntrega[envio.entrega_id];
          if (
            !atual ||
            (envio.ultimo_evento_em && envio.ultimo_evento_em > atual)
          ) {
            ultimoEventoPorEntrega[envio.entrega_id] = envio.ultimo_evento_em;
          }
        }
      }

      const { data: coletas } = await supabase
        .from("coletas")
        .select(
          "id, status, data_prevista_coleta, transportadora:transportadoras(nome_fantasia), fornecedor:fornecedores(nome_fantasia)",
        )
        .gte(
          "data_prevista_coleta",
          new Date(now.getTime() - 2 * 86_400_000).toISOString(),
        )
        .order("data_prevista_coleta", { ascending: true });

      const resumo = montarResumoExpedicao(
        abertas,
        (coletas || []) as ColetaDoResumo[],
        now,
        ultimoEventoPorEntrega,
      );

      return {
        type: "expedicao_diaria",
        period: resumo.dia,
        dia: resumo.dia,
        summary: resumo.resumo,
        items: {
          hoje: resumo.hoje,
          atrasadas: resumo.atrasadas,
          paradas: resumo.paradas,
          excecoes: resumo.excecoes,
          coletasDoDia: resumo.coletasDoDia,
        },
        mensagem: mensagemDoResumo(resumo),
      };
    }

    default:
      return { type: reportType, error: "Tipo de relatório não suportado" };
  }
}

async function sendReportEmail(
  recipients: string[],
  report: any,
  apiKey: string,
) {
  const subject = `Loggi Flow: Relatório de ${report.type.charAt(0).toUpperCase() + report.type.slice(1)} - ${report.period}`;

  let html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h1 style="color: #2563eb;">Relatório Logístico Loggi Flow</h1>
      <p>Olá, este é o seu relatório agendado de <strong>${report.type}</strong>.</p>
      <p>Período: ${report.period}</p>
      
      <div style="background: #f3f4f6; padding: 20px; rounded: 8px; margin: 20px 0;">
        <h2 style="margin-top: 0;">Resumo</h2>
        <ul style="list-style: none; padding: 0;">
  `;

  if (report.summary) {
    for (const [key, value] of Object.entries(report.summary)) {
      html += `<li><strong>${key}:</strong> ${value}</li>`;
    }
  }

  html += `
        </ul>
      </div>
      
      <p style="font-size: 12px; color: #666; margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px;">
        Este é um e-mail automático enviado pelo sistema Loggi Flow.
      </p>
    </div>
  `;

  const res = await safeFetch("https://api.resend.com/emails", {
    circuitBreakerName: null, // breaker "resend-api" ja aplicado no withCircuitBreaker (se usado no envio)
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: "Loggi Flow Reports <notificacoes@promobrindes.com.br>",
      to: recipients,
      subject,
      html,
    }),
  });

  if (!res.ok) {
    // Resend recusando o e-mail CONTAVA como enviado: nem este `if` nem o
    // safeFetch lancavam por status non-2xx, entao o circuito nunca abria, a
    // linha era reagendada como enviada e o run_due respondia "enviados: 1"
    // sem ninguem receber, nenhum dia. Falha de envio precisa lancar.
    const detalhe = await res.text().catch(() => "");
    log.error("[Scheduled Reports] Resend recusou o envio:", {
      status: res.status,
      detalhe: detalhe.slice(0, 300),
    });
    throw new Error(`Resend respondeu ${res.status}`);
  }
  log.info("[Scheduled Reports] Email sent successfully to:", {
    recipients: recipients.join(", "),
  });
}

/**
 * Etapa 172: o resumo da expedicao tambem vai por WhatsApp, pelo canal interno
 * do Zapp Web V2 (`WHATSAPP_INTERNO_COLABORADORES` e `ZAPP_GRUPOS_INTERNOS`,
 * resolvidos dentro da `whatsapp-notification`).
 *
 * Sem destino configurado (503), sem mensagem (dia vazio) ou com a porta do
 * Zapp fora, o envio e pulado: o resumo e conveniencia e nunca pode derrubar o
 * e-mail que ja saiu. Devolve `true` so quando a porta aceitou.
 */
async function enviarResumoPorWhatsApp(report: any): Promise<boolean> {
  if (report?.type !== "expedicao_diaria") return false;
  const mensagem =
    typeof report?.mensagem === "string" ? report.mensagem : null;
  // O destino vem do canal interno do Zapp (`WHATSAPP_INTERNO_COLABORADORES`
  // e `ZAPP_GRUPOS_INTERNOS`), resolvido dentro da whatsapp-notification.
  if (!mensagem) return false;

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return false;

  try {
    // Etapa 172 + 14/12/2026: o resumo da expedicao vai pelo canal interno do
    // Zapp Web V2 (contato e grupos de trabalho), o mesmo de todo aviso aos
    // colaboradores da Promo Brindes.
    const res = await safeFetch(
      `${supabaseUrl}/functions/v1/whatsapp-notification`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          action: "send_internal_alert",
          template: "resumo_expedicao_diario",
          variables: { message: mensagem },
        }),
      },
    );
    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      log.warn("[Scheduled Reports] WhatsApp do resumo recusado:", {
        status: res.status,
        detalhe: detalhe.slice(0, 200),
      });
      return false;
    }
    return true;
  } catch (erro) {
    log.warn("[Scheduled Reports] falha ao enviar resumo por WhatsApp:", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return false;
  }
}

handler;

if (import.meta.main) Deno.serve(handler);

/** Destinatarios de fato utilizaveis (a coluna aceita array vazio). */
function destinatariosValidos(valor: unknown): string[] {
  return Array.isArray(valor)
    ? valor.filter(
        (r: unknown): r is string =>
          typeof r === "string" && r.trim().length > 0,
      )
    : [];
}

/**
 * Motivo pelo qual este `filters` nao pode valer, ou `null`.
 *
 * `filters` e gravado pela tela mas NENHUMA consulta de generateReportData o
 * aplica. Enviar "entregas do cliente X" com a base inteira dentro — nome de
 * transportadora e de cliente de terceiros — para os e-mails desse cliente e
 * vazamento. Enquanto a semantica de `filters` nao existir no codigo, nenhuma
 * das duas pontas aceita filtro.
 *
 * Usada na GRAVACAO (create/update) e no ENVIO (run_due) de proposito: recusar
 * so no envio fazia a tela responder 200 e dizer "Relatorio agendado criado!"
 * para um cadastro que o cron nunca enviava. A regra e de semantica, nao de
 * formato, por isso mora aqui e nao na allowlist de fields.ts.
 */
function defeitoDeFiltro(filtros: unknown): string | null {
  if (filtros === null || filtros === undefined) return null;
  if (typeof filtros !== "object" || Array.isArray(filtros)) {
    return "filters deve ser objeto ou null";
  }
  if (Object.keys(filtros as Record<string, unknown>).length > 0) {
    return "filtro nao suportado: nenhuma consulta de relatorio aplica filters";
  }
  return null;
}

/**
 * Motivo pelo qual este cadastro **nao tem como** ser enviado, ou `null`.
 *
 * Nao e falha transitoria: nenhuma rodada futura resolveria sozinha.
 */
function defeitoDeCadastro(relatorio: Record<string, unknown>): string | null {
  if (destinatariosValidos(relatorio.recipients).length === 0) {
    return "sem destinatario";
  }
  if (!isReportTypeSuportado(relatorio.report_type)) {
    return `tipo nao suportado (${String(relatorio.report_type)})`;
  }
  return defeitoDeFiltro(relatorio.filters);
}

/**
 * Gera e envia os relatorios vencidos, e reagenda cada um (ficha 06-03).
 *
 * Vencido = `is_active` e `next_send_at <= now()`. `next_send_at` nulo entra no
 * mesmo lote, mas **nao** e vencido: e linha que nunca foi agendada (criada
 * antes de existir agendamento) — ganha `next_send_at` e espera a hora.
 *
 * Cada linha e **reservada antes do envio** (UPDATE condicional que avanca
 * `next_send_at`): no maximo um e-mail por ocorrencia, mesmo se a function cair
 * no meio ou duas execucoes se cruzarem. Se o envio nem chegou a ser tentado
 * (breaker aberto, falha ao gerar), a reserva **volta atras** e a linha segue
 * vencida — ocorrencia so se perde depois de um request de e-mail de verdade.
 * Cadastro que nao tem como ser enviado e apenas reagendado, sem envio: sai da
 * fila, nao queima consulta a cada 10 minutos e continua ativo para o dono.
 *
 * O lote e pequeno de proposito: o cron roda de novo em seguida e pega o resto,
 * em vez de uma chamada longa correr o risco de estourar o tempo da function.
 */
async function executarVencidos(
  supabase: ReturnType<typeof supabaseAdmin>,
  corsHeaders: Record<string, string>,
) {
  const agora = new Date();
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    // Sem a chave nenhum envio e possivel: varrer a tabela e gerar relatorio
    // para jogar fora, a cada 10 minutos, so gasta banco. A falha e global e
    // precisa aparecer na resposta, nao linha por linha.
    log.error(
      "[Scheduled Reports] run_due abortado: RESEND_API_KEY ausente, nada processado",
    );
    return new Response(
      JSON.stringify({
        success: false,
        error: "RESEND_API_KEY ausente",
        vencidos: 0,
        enviados: 0,
        detalhe: [],
      }),
      {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const { data: vencidos, error } = await supabase
    .from("scheduled_reports")
    .select(
      "id, user_id, name, report_type, frequency, time_of_day, day_of_week, day_of_month, recipients, filters, next_send_at",
    )
    .eq("is_active", true)
    .or(`next_send_at.lte.${agora.toISOString()},next_send_at.is.null`)
    .order("next_send_at", { ascending: true, nullsFirst: true })
    .limit(25);

  if (error) throw error;

  const resultado: Array<{ id: string; enviado: boolean; motivo?: string }> =
    [];

  for (const relatorio of vencidos ?? []) {
    const id = String(relatorio.id);
    try {
      const agenda = {
        frequency: String(relatorio.frequency ?? "daily"),
        time_of_day: relatorio.time_of_day as string | null,
        day_of_week: relatorio.day_of_week as number | null,
        day_of_month: relatorio.day_of_month as number | null,
      };
      const destinatarios = destinatariosValidos(relatorio.recipients);
      const proximo = proximoEnvio(agora, agenda);

      const defeito = defeitoDeCadastro(relatorio as Record<string, unknown>);
      if (defeito) {
        // `nullsFirst` deixava estes registros na cabeca da fila para sempre:
        // com 25 deles, nenhum relatorio valido era processado em rodada
        // nenhuma. Reagendar tira a linha da fila de vencidos sem destruir
        // nada: nao gera consulta nem e-mail, e o lote seguinte anda.
        //
        // Antes isto gravava `is_active = false`. Desativar sozinho e
        // IRREVERSIVEL pela tela — ScheduledReportsManager.tsx so mostra o
        // badge Ativo/Inativo, nao tem botao de religar — e o motivo nao cabe
        // em coluna nenhuma sem DDL (decisao do dono): o dono ficava com o
        // relatorio morto, sem explicacao e sem caminho de volta. O cadastro
        // continua ativo e o motivo vai para o log e para a resposta do
        // run_due; a gravacao agora recusa `filters` na hora (defeitoDeFiltro),
        // que era a unica forma de criar um cadastro assim pela tela.
        const { error: erroReagenda } = await supabase
          .from("scheduled_reports")
          .update({ next_send_at: proximo.toISOString() })
          .eq("id", relatorio.id);
        if (erroReagenda) throw erroReagenda;
        log.error(
          "[Scheduled Reports] cadastro sem envio possivel, reagendado",
          {
            id,
            motivo: defeito,
            proximo: proximo.toISOString(),
          },
        );
        resultado.push({
          id,
          enviado: false,
          motivo: `nao enviado: ${defeito}`,
        });
        continue;
      }

      if (relatorio.next_send_at === null) {
        const { error: erroAgenda } = await supabase
          .from("scheduled_reports")
          .update({ next_send_at: proximo.toISOString() })
          .eq("id", relatorio.id)
          .is("next_send_at", null);
        if (erroAgenda) throw erroAgenda;
        resultado.push({
          id,
          enviado: false,
          motivo: `agendado para ${proximo.toISOString()}`,
        });
        log.info("[Scheduled Reports] relatorio agendado sem envio", {
          id,
          proximo: proximo.toISOString(),
        });
        continue;
      }

      // Reserva ANTES de enviar: o UPDATE so casa se `next_send_at` continuar o
      // que o SELECT leu. Quem reservou envia; quem nao reservou nao envia de
      // novo. O preco e deliberado: falha DEPOIS de o e-mail sair perde a
      // ocorrencia, em vez de reenviar o mesmo e-mail a cada 10 minutos para
      // sempre — e era isso que acontecia quando o UPDATE pos-envio falhava.
      const { data: reservadas, error: erroReserva } = await supabase
        .from("scheduled_reports")
        .update({ next_send_at: proximo.toISOString() })
        .eq("id", relatorio.id)
        .eq("next_send_at", relatorio.next_send_at as string)
        .select("id");
      if (erroReserva) throw erroReserva;
      if (!reservadas || reservadas.length === 0) {
        resultado.push({
          id,
          enviado: false,
          motivo: "ja reservado por outra execucao",
        });
        continue;
      }

      // `false` enquanto nenhum request de e-mail comecou. Sem isto, o breaker
      // "resend-api" aberto (_shared/circuitBreaker.ts:48 recusa sem chamar o
      // Resend depois de 3 falhas) e qualquer erro ao gerar o relatorio
      // consumiam a ocorrencia de uma linha que nunca teve UMA tentativa de
      // envio: o relatorio daquele periodo simplesmente nao saia, sem ninguem
      // ver. Com 25 linhas por tique, uma indisponibilidade do Resend queimava
      // o lote inteiro. Envio ja tentado MANTEM a reserva: reenviar o mesmo
      // e-mail a cada 10 minutos (achado 1) e pior que perder uma ocorrencia.
      let envioTentado = false;
      try {
        const report = await generateReportData(
          supabase,
          String(relatorio.report_type),
          relatorio.filters,
        );
        await withCircuitBreaker("resend-api", async () => {
          envioTentado = true;
          await sendReportEmail(destinatarios, report, resendApiKey);
        });
        await enviarResumoPorWhatsApp(report);
      } catch (erroEnvio) {
        let reservaDesfeita = false;
        if (!envioTentado) {
          // Condicionado ao valor que ESTA reserva gravou: se outra execucao
          // mexeu na linha no meio, nao se desfaz o trabalho dela.
          const { error: erroVolta } = await supabase
            .from("scheduled_reports")
            .update({ next_send_at: relatorio.next_send_at as string })
            .eq("id", relatorio.id)
            .eq("next_send_at", proximo.toISOString());
          reservaDesfeita = !erroVolta;
          if (erroVolta) {
            log.error("[Scheduled Reports] reserva nao desfeita", {
              id,
              code: erroVolta.code,
            });
          }
        }
        log.error("[Scheduled Reports] falha ao gerar ou enviar relatorio", {
          id,
          error:
            erroEnvio instanceof Error ? erroEnvio.message : String(erroEnvio),
          envioTentado,
          reservaDesfeita,
        });
        resultado.push({
          id,
          enviado: false,
          motivo: reservaDesfeita
            ? "nao enviado, ocorrencia mantida"
            : "erro ao gerar ou enviar",
        });
        continue;
      }

      // Depois do envio `last_sent_at` e so registro: se este UPDATE falhar, a
      // reserva ja avancou `next_send_at` e nao ha reenvio.
      const { error: erroUpdate } = await supabase
        .from("scheduled_reports")
        .update({ last_sent_at: agora.toISOString() })
        .eq("id", relatorio.id);
      if (erroUpdate) {
        log.error("[Scheduled Reports] enviado, mas last_sent_at nao gravou", {
          id,
          code: erroUpdate.code,
        });
      }

      resultado.push({ id, enviado: true });
      log.info("[Scheduled Reports] relatorio enviado", {
        id,
        proximo: proximo.toISOString(),
      });
    } catch (erro) {
      // Um relatorio com problema nao pode impedir os outros de sair.
      log.error("[Scheduled Reports] falha ao processar relatorio", {
        id,
        error: erro instanceof Error ? erro.message : String(erro),
      });
      resultado.push({
        id,
        enviado: false,
        motivo: "erro ao gerar ou enviar",
      });
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      vencidos: (vencidos ?? []).length,
      enviados: resultado.filter((r) => r.enviado).length,
      detalhe: resultado,
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}
