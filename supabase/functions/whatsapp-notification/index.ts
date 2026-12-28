import {
  configuracaoZapp,
  enviarPeloZapp,
  telefoneEntregavel,
  type Destino,
} from "../_shared/zappMensagens.ts";
import { destinosInternos } from "../_shared/zappAvisoInterno.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { linkDoComprovanteVencido } from "../_shared/linkComprovante.ts";
import {
  cepDoEndereco,
  localDeRetirada,
  mensagemDeRetirada,
  unidadeDeRetirada,
} from "../_shared/unidadeRetirada.ts";
import {
  mensagemDeReagendamento,
  podeAvisarReagendamento,
} from "../_shared/avisoReagendamento.ts";
import {
  coletasNaoRealizadas,
  mensagemParaTransportadora,
} from "../_shared/coletasNaoRealizadas.ts";
import {
  mensagemDoMarco,
  type MarcoDoCliente,
} from "../_shared/marcosDoCliente.ts";
import {
  destinatarioDaAcao,
  janelaDoDia,
  requestIdEstavel,
} from "../_shared/avisoAoCliente.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

const MARCOS_VALIDOS: readonly MarcoDoCliente[] = [
  "coletado",
  "chegou_cidade",
  "saiu_entrega",
  "entregue",
];

interface WhatsAppRequest {
  action:
    | "send_status_update"
    | "send_delivery_notification"
    | "send_delivery_receipt"
    | "send_pickup_instructions"
    | "send_reschedule_notice"
    | "send_carrier_pickup_alert"
    | "send_collection_alert"
    | "send_delay_alert"
    | "send_normalization_alert"
    | "send_status_marco"
    | "send_custom"
    | "send_internal_alert";
  /**
   * Telefone do destinatario. So vale para quem a porta unica ainda nao
   * endereca por identificador (cliente e transportadora, fechados por flag).
   * Aviso interno (colaborador e grupo de trabalho) vem de secret, por id/e-mail
   * no DP e por chave de grupo — nunca por telefone.
   */
  phone?: string;
  /**
   * Quem a acao endereca, para o unico nome ambiguo do canal: `send_custom`
   * serve ao prazo do cliente e ao alerta interno do gestor. Sem declaracao, a
   * acao e tratada como cliente (falha fechado).
   */
  destinatario?: "interno" | "cliente" | "transportadora";
  entrega_id?: string;
  coleta_id?: string;
  /** Etapa 165: marco do cliente (`send_status_marco`). */
  marco?: MarcoDoCliente;
  template?: string;
  variables?: Record<string, string>;
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Autenticacao obrigatoria, e ANTES do rate limit: o limitador escreve em
  // `rate_limit_logs` com o service_role, e quem nem passou pela auth nao pode
  // gravar linha permanente no banco. Chamadores reais: o front (usuario
  // autenticado) e outras edge functions por invokeFunction, que manda Bearer do
  // service_role — requireUser aceita os dois e recusa a anon key, que e publica
  // (esta funcao nao esta em supabase/config.toml, logo o verify_jwt da
  // plataforma aceitaria).
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  // Rate limit por IP (envio de WhatsApp: 20/min por IP). Esta funcao nao tinha limite nenhum, apesar de
  // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
  // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
  // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
  // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
  const rateLimit = await checkRateLimitSafe(req, "whatsapp-notification", {
    maxRequests: 20,
    windowMs: 60000,
  });
  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({
        error: "rate_limited",
        message: "Muitas requisicoes. Tente novamente em alguns instantes.",
      }),
      {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      },
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (configuracaoZapp() === null) {
      // A porta unica do ecossistema (`external-send-message`) nao esta
      // configurada. Falha fechado: nao existe caminho alternativo para a
      // Evolution — a instancia e do Zapp.
      return new Response(
        JSON.stringify({
          success: false,
          error: "canal_zapp_nao_configurado",
          detalhe: "Configure ZAPP_MENSAGENS_URL e ZAPP_MENSAGENS_SECRET.",
        }),
        {
          status: 503,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const body: WhatsAppRequest = await req.json();

    // O schema Zod de `contract.ts` existia desde a etapa 048 mas nenhum handler
    // o importava: a recusa era feita por `if (!body.entrega_id)` soltos dentro
    // do switch, cada um com um 400 de corpo proprio (`{ success, error }`).
    // Ligado aqui, essa recusa sai no envelope unico (422 `VALIDATION_FAILED`
    // com `fields[].path`), o mesmo que o front le. Acao fora da lista ja era
    // 422 com `fields: [{ path: "action" }]` desde a etapa 048, no `default` do
    // switch (`index.ts:728-740`): para ela muda so o corpo, nao o status.
    // Roda sobre o corpo cru e DEPOIS de `requireUser` e do rate limit: quem
    // nao prova identidade continua recebendo 401, nao um 422 que confirmaria o
    // formato aceito. Medido: acao fora da lista sai com `path: "action"`
    // (`invalid_union_discriminator`), nao na raiz.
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

    // Normalize phone number to Brazilian format. A acao de alerta a
    // transportadora (etapa 085) resolve o numero operacional no servidor, por
    // isso a exigencia de `phone` e feita depois do switch.
    let normalizedPhone = body.phone ? normalizeDestino(body.phone) : "";

    let message = "";
    let templateName = "";

    switch (body.action) {
      case "send_status_update": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "entrega_id required for status updates",
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entrega, error } = await supabase
          .from("entregas")
          .select(
            "numero_entrega, status, previsao_entrega, codigo_rastreamento, endereco_entrega",
          )
          .eq("id", body.entrega_id)
          .single();

        if (error || !entrega) {
          return new Response(
            JSON.stringify({ success: false, error: "Delivery not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const statusLabels: Record<string, string> = {
          aguardando_producao: "Aguardando Produção",
          pronto_despacho: "Pronto para Despacho",
          cotacao_frete: "Cotando Frete",
          nf_emitida: "NF Emitida",
          despachado: "Despachado",
          em_transito: "Em Trânsito",
          saiu_entrega: "Saiu para Entrega",
          entregue: "Entregue",
          ocorrencia: "Ocorrência",
          finalizado: "Finalizado",
        };

        const statusLabel = statusLabels[entrega.status] || entrega.status;
        templateName = "status_update";
        message =
          `🚚 *Loggi Flow - Atualização de Entrega*\n\n` +
          `Pedido: *${entrega.numero_entrega}*\n` +
          `Status: *${statusLabel}*\n` +
          (entrega.codigo_rastreamento
            ? `Rastreamento: ${entrega.codigo_rastreamento}\n`
            : "") +
          (entrega.previsao_entrega
            ? `Previsão: ${formatDate(entrega.previsao_entrega)}\n`
            : "") +
          `\nAcompanhe em tempo real pelo nosso portal de rastreamento.`;
        break;
      }

      case "send_status_marco": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "entrega_id required for status marca",
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
        const marco = body.marco;
        if (!marco || !MARCOS_VALIDOS.includes(marco)) {
          return new Response(
            JSON.stringify({
              success: false,
              error:
                "marco required (coletado|chegou_cidade|saiu_entrega|entregue)",
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entregaMarco, error: erroMarco } = await supabase
          .from("entregas")
          .select(
            "numero_entrega, previsao_entrega, codigo_rastreamento, link_rastreamento, nf_remessa, cliente:clientes(nome_fantasia, razao_social)",
          )
          .eq("id", body.entrega_id)
          .single();

        if (erroMarco || !entregaMarco) {
          return new Response(
            JSON.stringify({ success: false, error: "Delivery not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const clienteRaw = (entregaMarco as { cliente?: unknown }).cliente;
        const cliente = Array.isArray(clienteRaw) ? clienteRaw[0] : clienteRaw;
        const mensagem = mensagemDoMarco(marco, {
          numero_entrega: entregaMarco.numero_entrega,
          fase: marco,
          codigo_rastreamento: entregaMarco.codigo_rastreamento,
          previsao_entrega: entregaMarco.previsao_entrega,
          link_rastreamento: entregaMarco.link_rastreamento,
          cliente_nome:
            (
              cliente as
                | {
                    nome_fantasia?: string | null;
                    razao_social?: string | null;
                  }
                | undefined
            )?.nome_fantasia ??
            (cliente as { razao_social?: string | null } | undefined)
              ?.razao_social ??
            null,
          app_url: Deno.env.get("APP_URL") ?? Deno.env.get("SITE_URL") ?? null,
        });
        templateName = `status_marco_${mensagem.template}`;
        message = mensagem.message;
        break;
      }

      case "send_delivery_notification": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({ success: false, error: "entrega_id required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entrega } = await supabase
          .from("entregas")
          .select(
            "numero_entrega, recebedor, data_entrega_efetiva, endereco_entrega",
          )
          .eq("id", body.entrega_id)
          .single();

        if (!entrega) {
          return new Response(
            JSON.stringify({ success: false, error: "Delivery not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        templateName = "delivery_confirmed";
        message =
          `✅ *Loggi Flow - Entrega Confirmada*\n\n` +
          `Pedido: *${entrega.numero_entrega}*\n` +
          (entrega.data_entrega_efetiva
            ? `Entregue em: *${formatDate(entrega.data_entrega_efetiva)}*\n`
            : "") +
          (entrega.recebedor ? `Recebedor: ${entrega.recebedor}\n` : "") +
          `\nObrigado pela confiança!`;
        break;
      }

      case "send_delivery_receipt": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({ success: false, error: "entrega_id required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entrega } = await supabase
          .from("entregas")
          .select(
            "numero_entrega, recebedor, data_entrega_efetiva, comprovante_entrega_url",
          )
          .eq("id", body.entrega_id)
          .single();

        // Etapa 068: o comprovante so vai sob pedido e so existe se o webhook
        // conseguiu baixar — sem ele a mensagem nao pode sair.
        if (!entrega?.comprovante_entrega_url) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "Comprovante indisponivel para esta entrega",
            }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        if (linkDoComprovanteVencido(entrega.comprovante_entrega_url)) {
          return new Response(
            JSON.stringify({
              success: false,
              error:
                "Link do comprovante vencido — gere um novo antes de enviar",
            }),
            {
              status: 409,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        templateName = "delivery_receipt";
        message =
          `📄 *Loggi Flow - Comprovante de Entrega*\n\n` +
          `Pedido: *${entrega.numero_entrega}*\n` +
          (entrega.recebedor ? `Recebedor: ${entrega.recebedor}\n` : "") +
          (entrega.data_entrega_efetiva
            ? `Entregue em: *${formatDate(entrega.data_entrega_efetiva)}*\n`
            : "") +
          `\nBaixe o comprovante: ${entrega.comprovante_entrega_url}`;
        break;
      }

      case "send_pickup_instructions": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({ success: false, error: "entrega_id required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entrega } = await supabase
          .from("entregas")
          .select(
            "numero_entrega, endereco_entrega, previsao_entrega, transportadora_id",
          )
          .eq("id", body.entrega_id)
          .single();

        if (!entrega) {
          return new Response(
            JSON.stringify({ success: false, error: "Delivery not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // Etapa 096: o endereco da filial vive em `unidades_transportadora`, e a
        // unidade que atende o CEP vem de `malha_cep`. Sem essa ligacao a
        // mensagem nao sai — cliente sem endereco vai para o lugar errado.
        const cep = cepDoEndereco(entrega.endereco_entrega);
        let unidade: ReturnType<typeof unidadeDeRetirada> | null = null;
        if (cep) {
          let consulta = supabase
            .from("malha_cep")
            .select(
              "cep_inicial, unidades_transportadora(codigo, nome, cidade, uf, logradouro, numero, complemento, bairro, cep, telefone, horario_funcionamento)",
            )
            .eq("cep_inicial", cep)
            .eq("atendido", true)
            .order("consultado_em", { ascending: false })
            .limit(1);
          if (entrega.transportadora_id) {
            consulta = consulta.eq(
              "transportadora_id",
              entrega.transportadora_id,
            );
          }
          const { data: malha } = await consulta;
          const linha = malha?.[0]?.unidades_transportadora as unknown;
          if (linha && typeof linha === "object") {
            unidade = unidadeDeRetirada(linha as Record<string, unknown>);
          }
        }

        const local = unidade ? localDeRetirada(unidade) : null;
        const texto = mensagemDeRetirada({
          numeroEntrega: entrega.numero_entrega,
          local: local ?? localDeRetirada(unidadeDeRetirada({})),
          previsaoEntrega: entrega.previsao_entrega,
        });

        if (!local?.disponivel || !texto) {
          return new Response(
            JSON.stringify({
              success: false,
              error: cep
                ? "Endereco da unidade de retirada nao cadastrado — complete o cadastro da unidade"
                : "CEP do destino nao encontrado no endereco da entrega",
            }),
            {
              status: 409,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        templateName = "pickup_instructions";
        message = texto;
        break;
      }

      case "send_reschedule_notice": {
        if (!body.entrega_id) {
          return new Response(
            JSON.stringify({ success: false, error: "entrega_id required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: entrega } = await supabase
          .from("entregas")
          .select("numero_entrega, previsao_entrega")
          .eq("id", body.entrega_id)
          .maybeSingle();

        if (!entrega) {
          return new Response(
            JSON.stringify({ success: false, error: "Delivery not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // Etapa 166 (item 2): teto de avisos por envio. A contagem sai de
        // `notificacoes_envio`, que e onde a operacao ja enxerga o que saiu —
        // sem isso cada evento de reagendamento viraria uma mensagem nova.
        const { count } = await supabase
          .from("notificacoes_envio")
          .select("id", { count: "exact", head: true })
          .eq("entrega_id", body.entrega_id)
          .eq("gatilho", "reagendamento");

        if (!podeAvisarReagendamento({ jaEnviados: count ?? 0 })) {
          return new Response(
            JSON.stringify({ success: true, skipped: "limite_de_avisos" }),
            { headers: { ...headers, "Content-Type": "application/json" } },
          );
        }

        const texto = mensagemDeReagendamento({
          numeroEntrega: entrega.numero_entrega,
          // O sync manda a data que veio no evento; o pedido e so o fallback.
          previsaoNova:
            body.variables?.previsao_nova ?? entrega.previsao_entrega,
          previsaoAnterior: body.variables?.previsao_anterior ?? null,
          motivo: body.variables?.motivo ?? null,
        });

        if (!texto) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "Sem data nova valida para avisar o cliente",
            }),
            {
              status: 409,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        templateName = "reschedule_notice";
        message = texto;
        break;
      }

      case "send_carrier_pickup_alert": {
        // Etapa 085 item 2: coleta do dia sem baixa de recebimento avisa o
        // WhatsApp operacional da transportadora. O numero nao vai no bundle:
        // sai da flag `whatsapp_expedicao_operacional` (metadata.telefone) ou,
        // como fallback, do secret WHATSAPP_OPERACIONAL_EXPEDICAO. Sem numero
        // configurado a acao responde 503 — nada de alerta para o vazio.
        let numero = "";
        if (body.phone) {
          numero = body.phone;
        } else {
          const { data: flag } = await supabase
            .from("feature_flags")
            .select("metadata")
            .eq("key", "whatsapp_expedicao_operacional")
            .maybeSingle();
          const metadata = flag?.metadata;
          if (metadata && typeof metadata === "object") {
            const doFlag = (metadata as Record<string, unknown>).telefone;
            if (typeof doFlag === "string" && doFlag.trim() !== "") {
              numero = doFlag.trim();
            }
          }
          if (!numero) {
            numero = (
              Deno.env.get("WHATSAPP_OPERACIONAL_EXPEDICAO") ?? ""
            ).trim();
          }
        }

        if (!numero) {
          return new Response(
            JSON.stringify({
              success: false,
              error:
                "Numero operacional nao configurado (flag whatsapp_expedicao_operacional ou WHATSAPP_OPERACIONAL_EXPEDICAO)",
            }),
            {
              status: 503,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
        normalizedPhone = normalizeDestino(numero);

        const agora = new Date();
        const hoje = `${agora.getFullYear()}-${String(
          agora.getMonth() + 1,
        ).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
        const { data: coletasDoDia } = await supabase
          .from("coletas")
          .select("id, numero_coleta, status, data_prevista_coleta")
          .eq("data_prevista_coleta", hoje)
          .is("deleted_at", null);

        const alertas = coletasNaoRealizadas(coletasDoDia ?? [], agora);
        const texto = mensagemParaTransportadora(alertas);
        if (!texto) {
          return new Response(
            JSON.stringify({ success: true, skipped: "sem_coletas_pendentes" }),
            { headers: { ...headers, "Content-Type": "application/json" } },
          );
        }

        // Um aviso por dia: o operador pode clicar de novo, mas a
        // transportadora nao recebe a mesma lista varias vezes.
        const inicioDoDia = new Date(
          agora.getFullYear(),
          agora.getMonth(),
          agora.getDate(),
        ).toISOString();
        const { data: jaAvisado } = await supabase
          .from("notificacoes_envio")
          .select("id")
          .eq("gatilho", "coleta-nao-realizada")
          .gte("created_at", inicioDoDia)
          .limit(1)
          .maybeSingle();
        if (jaAvisado) {
          return new Response(
            JSON.stringify({ success: true, skipped: "ja_avisado_hoje" }),
            { headers: { ...headers, "Content-Type": "application/json" } },
          );
        }

        templateName = "carrier_pickup_alert";
        message = texto;
        break;
      }

      case "send_collection_alert": {
        if (!body.coleta_id) {
          return new Response(
            JSON.stringify({ success: false, error: "coleta_id required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const { data: coleta } = await supabase
          .from("coletas")
          .select(
            "numero_coleta, data_prevista_coleta, endereco_coleta, status",
          )
          .eq("id", body.coleta_id)
          .single();

        if (!coleta) {
          return new Response(
            JSON.stringify({ success: false, error: "Collection not found" }),
            {
              status: 404,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        templateName = "collection_alert";
        message =
          `📦 *Loggi Flow - Coleta Agendada*\n\n` +
          `Coleta: *${coleta.numero_coleta}*\n` +
          `Data prevista: *${formatDate(coleta.data_prevista_coleta)}*\n` +
          `Endereço: ${coleta.endereco_coleta}\n` +
          `\nPor favor, tenha o material pronto para retirada.`;
        break;
      }

      case "send_delay_alert": {
        templateName = "delay_alert";
        message =
          `⚠️ *Loggi Flow - Alerta de Atraso*\n\n` +
          `A remessa *${body.variables?.numero || "N/A"}* está com atraso detectado.\n` +
          `Ação recomendada: Contatar transportadora *${body.variables?.transportadora || "N/A"}*.\n` +
          `Link: https://loggi.gift.app.br/rastrear?code=${body.entrega_id || ""}`;
        break;
      }

      case "send_normalization_alert": {
        templateName = "normalization_fail";
        message =
          `❌ *Loggi Flow - Falha de Normalização*\n\n` +
          `Ocorreu uma falha ao processar a resposta da transportadora *${body.variables?.transportadora || "N/A"}*.\n` +
          `Cotação ID: *${body.variables?.cotacao_id || "N/A"}*\n` +
          `Necessário intervenção manual no painel Nexus.`;
        break;
      }

      case "send_custom": {
        if (!body.template) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "template required for custom messages",
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }
        templateName = body.template;
        message = body.variables?.message || "Mensagem do Loggi Flow";
        break;
      }

      case "send_internal_alert": {
        // Canal unico de aviso aos colaboradores da Promo Brindes, operado pelo
        // WhatsApp da empresa (o mesmo numero do Zapp Web V2). Vai para os
        // colaboradores e para todos os grupos de trabalho configurados, sem
        // exigir `phone`: o destino e identificador do DP/chave de grupo.
        templateName = body.template || "alerta_interno";
        message = body.variables?.message || "Alerta do Loggi Flow";
        break;
      }

      // Etapa 048: acao fora da lista e erro do cliente no campo `action`,
      // entao 422 — o front usa `fields` para levar o foco ao campo errado.
      // O corpo era um terceiro formato (`{ success, error, fields[].path }`,
      // sem `code`, `version` nem `requestId`): agora sai pelo `fail`, o mesmo
      // envelope unico da recusa do schema acima (`index.ts:177`). Status 422
      // e o `path: "action"` seguem iguais.
      default:
        return fail(
          new ContractFailure(
            "VALIDATION_FAILED",
            `Unknown action: ${body.action}`,
            [
              {
                path: "action",
                code: "invalid_union_discriminator",
                message: "acao nao suportada",
              },
            ],
          ),
          req,
          { version: "v1", requestId: requestIdDe(req) },
        );
    }

    // A porta unica do Zapp endereca colaborador (id/e-mail no DP) e grupo de
    // trabalho (chave cadastrada). Cliente final e transportadora ainda nao tem
    // contrato de mensagem la: os dois RECUSAM sempre, sem depender de flag —
    // com a flag ligada o codigo antigo mandava `audience:"client"` com telefone
    // para a mesma porta de colaborador, que nao endereca esse destinatario
    // (CORRIGIR do coordenador em 15/12). Ligar so quando o contrato existir.
    const destinatario = destinatarioDaAcao(body.action, body.destinatario);
    if (destinatario === "cliente" || destinatario === "transportadora") {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            destinatario === "cliente"
              ? "mensagem_ao_cliente_desligada"
              : "mensagem_a_transportadora_desligada",
          detalhe:
            `A porta unica do Zapp nao endereca ${destinatario}: falta o ` +
            `contrato de mensagem. O canal de colaborador nao pode ser usado.`,
        }),
        {
          status: 409,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const telefone = telefoneEntregavel(normalizedPhone);
    if (destinatario !== "interno" && !telefone) {
      return new Response(
        JSON.stringify({ success: false, error: "Phone number is required" }),
        {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Destino interno vem por identificador (colaborador do DP, grupo do Zapp),
    // nunca por numero guardado aqui; cliente e transportadora seguem por
    // telefone operacional enquanto nao houver contrato.
    const destinos: Destino[] =
      destinatario === "interno"
        ? destinosInternos((nome) => Deno.env.get(nome))
        : telefone
          ? [{ telefone }]
          : [];
    if (destinos.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            destinatario === "interno"
              ? "Nenhum destino interno configurado (WHATSAPP_INTERNO_COLABORADORES ou ZAPP_GRUPOS_INTERNOS)"
              : "Numero do destinatario nao configurado",
        }),
        {
          status: 503,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Envio pela porta unica do Zapp: registro, idempotencia e auditoria do
    // envio ficam la. Nome do destino e motivo da falha entram no log; telefone
    // completo nao.
    //
    // Aviso recorrente (alerta de atraso, normalizacao, interno) muda de texto a
    // cada ciclo: o id estavel leva a janela do dia para o alerta de hoje nao ser
    // suprimido como duplicata do de ontem.
    const janela = destinatario === "interno" ? janelaDoDia() : null;
    let entregues = 0;
    let duplicados = 0;
    const falhas: {
      alvo: "colaborador" | "grupo" | "telefone";
      indice: number;
      motivo: string;
    }[] = [];
    for (let indice = 0; indice < destinos.length; indice++) {
      const destino = destinos[indice];
      const alvo =
        "grupoKey" in destino
          ? "grupo"
          : "telefone" in destino
            ? "telefone"
            : "colaborador";
      // `request_id` estavel pelo fato: retentativa do cron nao duplica, mas
      // situacao nova (risco -> atraso) vira id novo e nao e suprimida.
      const resultado = await enviarPeloZapp(destino, message, {
        requestId: requestIdEstavel({
          acao: body.action,
          referencia: body.entrega_id ?? body.coleta_id ?? null,
          template: templateName,
          texto: message,
          indice,
          janela,
        }),
      });
      if (resultado.ok) {
        // Duplicata nao e falha: a porta ja tem a mensagem, o que evita o cron
        // repetir o mesmo alerta a cada rodada.
        if (resultado.duplicado) duplicados += 1;
        else entregues += resultado.entregues ?? 1;
        continue;
      }
      const motivo = resultado.motivo ?? resultado.aguardando ?? "falha";
      falhas.push({ alvo, indice, motivo });
      log.warn("whatsapp-notification: destino recusou o aviso", {
        alvo,
        indice,
        motivo,
      });
    }

    if (entregues === 0 && duplicados === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to send WhatsApp message",
          canal: "zapp",
          falhas,
        }),
        {
          status: 502,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Etapa 085: trilha do aviso enviado a transportadora (sem numero).
    if (body.action === "send_carrier_pickup_alert") {
      const { error: filaErro } = await supabase
        .from("notificacoes_envio")
        .insert({
          canal: "whatsapp",
          gatilho: "coleta-nao-realizada",
          destinatario: "transportadora",
          destinatario_tipo: "transportadora",
          status: "enviado",
          enviado_em: new Date().toISOString(),
          payload: { template: templateName },
        });
      if (filaErro) {
        log.warn(
          "whatsapp-notification: fila de coleta nao realizada nao gravada",
          {
            error: filaErro.message,
          },
        );
      }
    }

    // Etapa 166: o aviso de reagendamento entra na fila de auditoria para o
    // teto por envio conseguir contar (destinatario sem telefone — dado pessoal
    // nao precisa estar na trilha).
    if (body.action === "send_reschedule_notice" && body.entrega_id) {
      const { error: filaErro } = await supabase
        .from("notificacoes_envio")
        .insert({
          entrega_id: body.entrega_id,
          canal: "whatsapp",
          gatilho: "reagendamento",
          destinatario: "cliente",
          destinatario_tipo: "cliente",
          status: "enviado",
          enviado_em: new Date().toISOString(),
          payload: {
            previsao_nova: body.variables?.previsao_nova ?? null,
            previsao_anterior: body.variables?.previsao_anterior ?? null,
            motivo: body.variables?.motivo ?? null,
          },
        });
      // A fila e consequencia do envio: falhar aqui nao desfaz a mensagem.
      if (filaErro) {
        log.warn("whatsapp-notification: fila de reagendamento nao gravada", {
          entregaId: body.entrega_id,
          error: filaErro.message,
        });
      }
    }

    // Etapa 165: o marco do cliente entra na fila de auditoria — e a marca de
    // "ja avisado" que `notify-client-status` consulta antes do proximo marco.
    if (body.action === "send_status_marco" && body.entrega_id && body.marco) {
      const { error: filaErro } = await supabase
        .from("notificacoes_envio")
        .insert({
          entrega_id: body.entrega_id,
          canal: "whatsapp",
          gatilho: `marco-${body.marco}`,
          destinatario: "cliente",
          destinatario_tipo: "cliente",
          status: "enviado",
          enviado_em: new Date().toISOString(),
          payload: { template: templateName },
        });
      if (filaErro) {
        log.warn("whatsapp-notification: fila do marco nao gravada", {
          entregaId: body.entrega_id,
          marco: body.marco,
          error: filaErro.message,
        });
      }
    }

    // Log the notification
    await supabase.from("audit_logs").insert({
      table_name: "whatsapp_notification",
      record_id: body.entrega_id || body.coleta_id || "custom",
      action: "SEND",
      new_data: {
        destinatario,
        telefone_informado: telefone !== null,
        template: templateName,
        action: body.action,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        canal: "zapp",
        destinatario,
        destinos: destinos.length,
        entregues,
        duplicados,
        falhas,
      }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );
  } catch (error) {
    log.error("WhatsApp notification error:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(
      JSON.stringify({ success: false, error: "INTERNAL_ERROR" }),
      {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      },
    );
  }
};

if (import.meta.main) Deno.serve(handler);

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("55")) return digits;
  if (digits.length === 11) return `55${digits}`;
  if (digits.length === 10) return `55${digits}`;
  return `55${digits}`;
}

/**
 * Destino do Evolution. Grupo chega como JID (`1203...@g.us`) e precisa passar
 * intacto — `normalizePhone` transformaria o JID em `551203...`. Numero segue
 * a regra brasileira antiga.
 */
export function normalizeDestino(destino: string): string {
  const limpo = destino.trim();
  if (limpo.includes("@")) return limpo;
  return normalizePhone(limpo);
}

/** Lista separada por virgula, ponto-e-virgula ou espaco, sem vazios. */
function formatDate(dateStr: string | null): string {
  if (!dateStr) return "N/A";
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}
