import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { registrarContratoLog } from "../_shared/registrarContratoLog.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { envelopeV2 } from "../_shared/contracts/envelopeV2.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { verifyWebhookHmac } from "../_shared/webhookSignature.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { buildEventKey, claimIdempotencyKey } from "../_shared/idempotency.ts";
import { log, redact } from "../_shared/logger.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  resolverVersao,
  versaoPedida,
} from "../_shared/contracts/versaoNoWebhook.ts";
import { fail, type ContextoDeResposta } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { REQUEST_ID_HEADER } from "../_shared/requestId.ts";
import { UUID_V4 } from "../_shared/uuid.ts";

const NORMALIZE_TIMEOUT_MS = 5_000;

/**
 * Codigo com que a transportadora se identifica no webhook (ex. "RTE"), como a tela
 * /configuracoes-frete grava em `freight_integration_mappings.mapping_config.codigo_externo`.
 * Sem `%` e sem `_`, que no `ilike` do PostgREST seriam curinga e casariam com o gateway
 * da transportadora errada.
 */
const CODIGO_GATEWAY_SEGURO = /^[A-Za-z0-9.-]{2,40}$/;

/**
 * Ficha 09-10: a tela /configuracoes-frete grava e EXIBE
 * `/functions/v1/nexus-webhook-receiver` como endereco do gateway
 * (`src/pages/ConfiguracoesFrete.tsx`), mas este receptor nao lia
 * `freight_integration_mappings`: o dono desligava na tela e os eventos continuavam
 * entrando pelo endereco que a propria tela mandou usar.
 *
 * Desligado = existe mapeamento de webhook para a transportadora e TODOS estao
 * `is_active = false` (a tabela aceita mais de uma linha por transportadora;
 * `is_active = null` conta como ligado, porque o default da coluna e true).
 *
 * A transportadora e localizada por uuid (telefone/`carrier_id` uuid) E/OU pelo codigo
 * gravado no proprio gateway: `public.transportadoras` nao tem coluna de codigo (medido por
 * SELECT no banco oficial em 2026-12-02), entao quem manda codigo livre so e reconhecido
 * por `mapping_config.codigo_externo`.
 * Erro de consulta sobe: nao processar e melhor que processar sem saber.
 */
async function gatewayDesligado(
  // deno-lint-ignore no-explicit-any
  client: any,
  transportadoraId: string | null,
  codigo?: string | null,
): Promise<boolean> {
  const linhas: Array<{ is_active: boolean | null }> = [];

  if (transportadoraId && UUID_V4.test(transportadoraId)) {
    const { data, error } = await client
      .from("freight_integration_mappings")
      .select("is_active")
      .eq("transportadora_id", transportadoraId)
      .eq("source_type", "webhook");
    if (error) throw error;
    linhas.push(...((data ?? []) as Array<{ is_active: boolean | null }>));
  }

  // uuid tambem casa com o regex do codigo, mas uuid ja foi consultado pela coluna acima.
  if (codigo && !UUID_V4.test(codigo) && CODIGO_GATEWAY_SEGURO.test(codigo)) {
    // `ilike` sem curinga = igualdade sem diferenciar maiuscula/minuscula.
    const { data, error } = await client
      .from("freight_integration_mappings")
      .select("is_active")
      .eq("source_type", "webhook")
      .ilike("mapping_config->>codigo_externo", codigo);
    if (error) throw error;
    linhas.push(...((data ?? []) as Array<{ is_active: boolean | null }>));
  }

  return linhas.length > 0 && linhas.every((m) => m.is_active === false);
}

/**
 * Devolve a chave de idempotencia ja reivindicada, para que a recusa por gateway desligado
 * nao queime o evento: sem isto a 1a tentativa recebia 403 e a retentativa da transportadora
 * caia na duplicata e recebia `200 {success:true}` com o gateway DESLIGADO, alem de so deixar
 * rastro em `webhook_inbound_failures` na primeira tentativa. O carrier-webhook-receiver nao
 * tem o problema porque la a checagem vem antes do claim.
 * try/catch proprio: falha ao liberar nao muda a resposta 403.
 */
async function liberarChaveIdempotencia(
  // deno-lint-ignore no-explicit-any
  client: any,
  chave: string,
): Promise<void> {
  try {
    const { error } = await client
      .from("idempotency_keys")
      .delete()
      .eq("idempotency_key", chave);
    if (error) throw error;
  } catch (e) {
    log.warn(
      "[nexus-webhook-receiver] Falha ao liberar chave de idempotencia:",
      {
        error: e instanceof Error ? e.message : String(e),
      },
    );
  }
}

/**
 * Deixa rastro do evento recusado em `webhook_inbound_failures` com o status REAL, para
 * o dono ver o que foi barrado enquanto o gateway estava desligado. try/catch proprio:
 * falha na gravacao nao muda a resposta. Nada do corpo do webhook entra na tabela (LGPD).
 */
async function registrarRecusa(
  // deno-lint-ignore no-explicit-any
  client: any,
  provider: string | null,
  eventId: string | null,
  responseStatus: number,
  mensagem: string,
): Promise<void> {
  try {
    await client.from("webhook_inbound_failures").insert({
      receiver: "nexus-webhook-receiver",
      provider,
      event_id: eventId,
      response_status: responseStatus,
      error_message: String(redact(mensagem)).slice(0, 2000),
    });
  } catch (persistError) {
    log.error(
      "[nexus-webhook-receiver] Falha ao registrar webhook_inbound_failures:",
      {
        error:
          persistError instanceof Error
            ? persistError.message
            : String(persistError),
      },
    );
  }
}

/** Resposta unica da recusa por interruptor desligado (os dois caminhos usam esta). */
function respostaGatewayInativo(headers: Record<string, string>): Response {
  return new Response(JSON.stringify({ error: "gateway_inativo" }), {
    status: 403,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  const ctx: ContextoDeResposta = {
    version: "v1",
    requestId: req.headers.get(REQUEST_ID_HEADER),
  };

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const rl = await checkRateLimitSafe(req, "nexus-webhook-receiver", {
      maxRequests: 200,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": String(rl.retryAfter ?? 60),
        },
      });
    }

    const raw = await req.text();
    const signature = req.headers.get("x-webhook-signature") || "";
    // HMAC is always enforced; verifyWebhookHmac returns false when secret is absent (fail-closed)
    if (!(await verifyWebhookHmac(raw, signature, "NEXUS_WEBHOOK_SECRET"))) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const corpoCru = JSON.parse(raw);
    log.info("Nexus Webhook received");

    // Contract Validation: quem recusa agora e o schema Zod de `./contract.ts`,
    // que existia no repo sem nenhum handler importa-lo (codigo morto). Ele
    // descreve o corpo do PARCEIRO (`event`/`source`/`carrier_id`/`text` na
    // raiz), entao a validacao vem ANTES do adaptador v1->v2 — os quatro
    // `requireString` que faziam a recusa rodavam DEPOIS, sobre o envelope v2,
    // onde esses campos nao existem na raiz: todo evento, valido ou nao, caia
    // no ramo "Unsupported event source or type" e era recusado. A resposta sai
    // no envelope unico dos contratos (422 `VALIDATION_FAILED` com
    // `fields[].path`) em vez do 400 `Contract Violation` com texto livre.
    //
    // `validarCom<unknown>`: o `v1` daqui termina em `transform`, entao entrada
    // e saida tem tipos diferentes e o generico nao casa sozinho.
    let erroDeContrato: Error | undefined;
    try {
      // Corpo que ja chega no envelope v2 nao e descrito pelo schema v1 (ali
      // `event`/`source` ficam na raiz): quem recusa nesse caso e `envelopeV2`.
      // Mesmo criterio de `paraV2` (`webhookV2.ts:174`); o efeito sobre corpo em
      // forma v1 que mande a chave `version` esta documentado em
      // `envelopeV2.ts`.
      validarCom<unknown>(
        corpoCru?.version === "v2" ? envelopeV2 : contratoDeEntrada,
        corpoCru,
      );
    } catch (err) {
      erroDeContrato = err as Error;
    }
    await registrarContratoLog(
      supabaseClient,
      "nexus-webhook-receiver",
      corpoCru,
      erroDeContrato,
    );

    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, {
        version: versaoPedida(req) ?? "v1",
        requestId: ctx.requestId,
      });
    }

    // Etapas 116-119: versao negociada depois da validacao de contrato.
    const versaoNexus = resolverVersao(req, "nexus", corpoCru);
    if (!versaoNexus.negociacao.aceita) {
      return new Response(
        JSON.stringify({
          error: versaoNexus.negociacao.aposentada
            ? "version_retired"
            : "UNSUPPORTED_VERSION",
          contract_version: versaoNexus.versao,
        }),
        {
          status: versaoNexus.negociacao.aposentada ? 410 : 400,
          headers: {
            ...headers,
            ...versaoNexus.negociacao.headers,
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Versao viva mas com data de corte: `Deprecation`/`Sunset`/`Link` so eram
    // devolvidos quando a negociacao RECUSAVA, entao o parceiro que ainda manda
    // v1 nunca era avisado de que a versao morre. Fundir aqui faz toda resposta
    // seguinte carregar o aviso.
    Object.assign(headers, versaoNexus.negociacao.headers);

    // Etapas 116-119: daqui para baixo tudo le o formato v2 — o corpo que o
    // parceiro mandou mora em `payload` e o tipo em `event_type`.
    const body = versaoNexus.payload as Record<string, any> & {
      event?: string;
      source?: string;
      event_id?: string;
      id?: unknown;
      carrier_id?: string;
      cotacao_id?: string;
      text?: string;
      data?: any;
    };

    // Idempotency guard - etapa 140 (B-02): a chave nao pode depender do relogio do
    // servidor, que muda a cada reenvio. Identificadores reais do evento, na ordem,
    // e o hash do corpo como ultimo recurso (deterministico).
    const eventKey = await buildEventKey(
      `nexus:${body.event ?? body.source ?? "unknown"}`,
      [
        body.data?.key?.id,
        body.event_id,
        body.id,
        body.carrier_id,
        body.cotacao_id,
        body.data?.key?.remoteJid,
        body.text,
      ],
      body,
    );

    if (!eventKey) {
      log.error("Nexus webhook sem identificador estavel, recusando", {
        payload: redact(body),
      });
      return new Response(
        JSON.stringify({ error: "Event without stable identifier" }),
        {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const idem = await claimIdempotencyKey(eventKey.provider, eventKey.id);
    if (idem.duplicate) {
      return new Response(JSON.stringify({ success: true, duplicate: true }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // 1. Identify source (WhatsApp Evolution API usually sends 'messages-upsert')
    if (body.event === "messages.upsert") {
      const message = body.data?.message;
      const remoteJid = body.data?.key?.remoteJid; // e.g. "5511999999999@s.whatsapp.net"
      const text = message?.conversation || message?.extendedTextMessage?.text;

      // Etapa 044: falha de negocio sai no envelope de erro do contrato, com o
      // status do codigo, nunca 200 com `success:false`. A chave de idempotencia e
      // devolvida para que um reenvio corrigido do mesmo evento seja aceito.
      if (!text || !remoteJid) {
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return fail(
          new ContractFailure("VALIDATION_FAILED", "No text or remoteJid"),
          req,
          ctx,
        );
      }

      const phone = remoteJid.split("@")[0];

      // E.164 validation (014) — digits only, no PostgREST interpolation
      if (!/^\+?\d{6,15}$/.test(phone)) {
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return fail(
          new ContractFailure("VALIDATION_FAILED", "Invalid phone", [
            {
              path: "remoteJid",
              code: "INVALID_FORMAT",
              message: "telefone fora de E.164",
            },
          ]),
          req,
          ctx,
        );
      }

      // 2. Find transportadora by phone — jsonb EXACT eq; no .or() interpolation (014)
      let { data: carrier } = await supabaseClient
        .from("transportadoras")
        .select("id, nome_fantasia")
        .filter("non_api_config->>phone", "eq", phone)
        .maybeSingle();

      // fallback: contato_whatsapp ilike (safe — phone is digits-only)
      if (!carrier) {
        ({ data: carrier } = await supabaseClient
          .from("transportadoras")
          .select("id, nome_fantasia")
          .ilike("contato_whatsapp", `%${phone}%`)
          .maybeSingle());
      }

      if (!carrier) {
        log.info("No carrier found for phone:", { phone: redact(phone) });
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return fail(
          new ContractFailure("NOT_FOUND", "Carrier not found"),
          req,
          ctx,
        );
      }

      // Ficha 09-10: interruptor da tela honrado aqui — a transportadora ja esta resolvida
      // em uuid pelo telefone, entao a consulta e direta.
      if (await gatewayDesligado(supabaseClient, carrier.id)) {
        log.warn("gateway de frete desligado para a transportadora", {
          transportadora_id: carrier.id,
        });
        await registrarRecusa(
          supabaseClient,
          carrier.id,
          typeof body.data?.key?.id === "string" ? body.data.key.id : null,
          403,
          `gateway_inativo transportadora=${carrier.id}`,
        );
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return respostaGatewayInativo(headers);
      }

      // 3. Find latest pending quote for this carrier
      const { data: cotacao } = await supabaseClient
        .from("cotacoes_multicanal")
        .select("id")
        .eq("transportadora_id", carrier.id)
        .eq("status", "pendente")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (!cotacao) {
        log.info("No pending quote for carrier:", carrier.nome_fantasia);
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return fail(
          new ContractFailure("CONFLICT", "No pending quote"),
          req,
          ctx,
        );
      }

      // 4. Normalize response
      log.info("Normalizing text:", text);
      const normalizacao = await invokeFunction(
        "normalize-freight-response",
        { text, transportadora_id: carrier.id, cotacao_id: cotacao.id },
        { timeoutMs: NORMALIZE_TIMEOUT_MS },
      );

      if (!normalizacao.ok) {
        log.warn("Normalization unavailable; event already claimed:", {
          reason: normalizacao.reason,
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          carrier: carrier.nome_fantasia,
          normalization: normalizacao.ok ? normalizacao.data : null,
        }),
        { headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    // Handle generic incoming webhooks (e.g. from generic API)
    if (body.source === "generic_api") {
      // Ficha 09-10: no caminho generic_api o `carrier_id` chega como uuid (segue para o
      // normalize-freight-response como `transportadora_id`) OU como codigo livre da
      // transportadora. `gatewayDesligado` trata os dois: uuid vai para a coluna
      // `transportadora_id` (o guarda UUID_V4 evita o 22P02 do PostgREST) e codigo vai para
      // `mapping_config->>codigo_externo`. Antes, codigo livre pulava a checagem inteira.
      const identificadorFrete = String(body.carrier_id ?? "");
      if (
        await gatewayDesligado(
          supabaseClient,
          identificadorFrete,
          identificadorFrete,
        )
      ) {
        log.warn("gateway de frete desligado para a transportadora", {
          transportadora: identificadorFrete,
        });
        await registrarRecusa(
          supabaseClient,
          identificadorFrete,
          typeof body.event_id === "string" ? body.event_id : null,
          403,
          `gateway_inativo transportadora=${identificadorFrete}`,
        );
        await liberarChaveIdempotencia(supabaseClient, idem.key);
        return respostaGatewayInativo(headers);
      }

      const { carrier_id, text, cotacao_id } = body;
      const normalizacao = await invokeFunction(
        "normalize-freight-response",
        { text, transportadora_id: carrier_id, cotacao_id },
        { timeoutMs: NORMALIZE_TIMEOUT_MS },
      );

      if (!normalizacao.ok) {
        log.warn("Normalization unavailable; event already claimed:", {
          reason: normalizacao.reason,
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: normalizacao.ok ? normalizacao.data : null,
        }),
        { headers },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Webhook ignored or not handled",
      }),
      { headers },
    );
  } catch (error: any) {
    log.error("[nexus-webhook-receiver] Webhook processing error:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return internalErrorResponse(error, headers, "nexus-webhook-receiver");
  }
};

if (import.meta.main) Deno.serve(handler);
