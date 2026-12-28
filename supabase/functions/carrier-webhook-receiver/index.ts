import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { registrarContratoLog } from "../_shared/registrarContratoLog.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { envelopeV2 } from "../_shared/contracts/envelopeV2.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { verifyWebhookHmac } from "../_shared/webhookSignature.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import {
  bodyHash,
  buildEventKey,
  claimIdempotencyKey,
} from "../_shared/idempotency.ts";
import { log, redact } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  resolverVersao,
  versaoPedida,
} from "../_shared/contracts/versaoNoWebhook.ts";
import { UUID_V4 } from "../_shared/uuid.ts";
import { camposDaEntregaConfirmada } from "../_shared/dataEntregaReal.ts";
import { paraEntregaStatus } from "../_shared/carrierStatusCanonico.ts";
import { notificarClientesDeStatus } from "../_shared/notificarClientesDeStatus.ts";

/**
 * Mapeia status/evento livre de um webhook genérico para o enum entrega_status.
 * Retorna null quando não reconhece — nesse caso a entrega não é tocada.
 *
 * Etapa 028: a tradução é a mesma das telas (`carrierStatusCanonico`), então o
 * webhook passa a reconhecer devolução, extravio e cancelamento — antes esses
 * eventos caíam em null e o frete ficava parado na fase anterior.
 */
export function mapCarrierStatus(raw: string): string | null {
  return paraEntregaStatus("generico", raw);
}

/**
 * Nome de transportadora aceito na resolucao por nome: sem `%` e sem `_`, que no
 * `ilike` do PostgREST seriam curinga e casariam com a transportadora errada.
 */
const NOME_TRANSPORTADORA_SEGURO = /^[A-Za-z0-9 .\-&]{2,60}$/;

/**
 * Codigo com que a transportadora se identifica no webhook (ex. "RTE"), como a tela
 * /configuracoes-frete grava em `freight_integration_mappings.mapping_config.codigo_externo`.
 * Sem `%` e sem `_`, que no `ilike` do PostgREST seriam curinga e casariam com o gateway
 * da transportadora errada.
 */
const CODIGO_GATEWAY_SEGURO = /^[A-Za-z0-9.-]{2,40}$/;

/**
 * Ficha 09-10: decide se o gateway de webhook esta DESLIGADO para a transportadora.
 *
 * Recebe as linhas de `freight_integration_mappings` (source_type = 'webhook').
 * - Sem mapeamento -> false: quem nunca cadastrou gateway continua aceito como antes.
 * - Com mapeamento -> desligado so quando TODAS as linhas estao `is_active = false`
 *   (a tabela nao tinha UNIQUE por transportadora, logo pode vir mais de uma linha;
 *   `.maybeSingle()` devolvia PGRST116 e o evento passava — falha aberta em silencio).
 * - `is_active = null` conta como ligado, porque o default da coluna e true.
 */
export function gatewayDesligado(
  mapeamentos: Array<{ is_active: boolean | null }>,
): boolean {
  if (!mapeamentos || mapeamentos.length === 0) return false;
  return mapeamentos.every((m) => m.is_active === false);
}

/**
 * Resolve o identificador externo da transportadora para id(s) de `public.transportadoras`.
 *
 * Transportadora real manda CODIGO (ex. "RTE"), nao o uuid interno, e `public.transportadoras`
 * **nao tem coluna de codigo** (medido por SELECT no banco oficial em 2026-12-02). Por isso o
 * codigo e resolvido direto no gateway (ver `lerMapeamentosWebhook`); esta funcao cobre os casos
 * em que da para chegar ao uuid, nesta ordem:
 *   1. o proprio `carrier_id`, quando ja e uuid;
 *   2. a entrega citada no evento (`entregas.transportadora_id`);
 *   3. o `nome_fantasia`, quando o codigo recebido e o proprio nome da transportadora.
 * Nao resolver nada e normal e NAO libera o evento: o interruptor tambem e lido pelo codigo.
 * Erro de consulta sobe: processar sem saber de quem e o evento foi o bug original.
 */
export async function resolverTransportadoraIds(
  // deno-lint-ignore no-explicit-any
  client: any,
  carrierId: string,
  rastreio?: string | null,
  numeroEntrega?: string | null,
): Promise<string[]> {
  if (UUID_V4.test(carrierId)) return [carrierId];

  if (rastreio || numeroEntrega) {
    // `codigo_rastreamento` nao e unico (so indice simples; `numero_entrega` sim e unico),
    // entao sem `order` a transportadora escolhida era arbitraria. Entrega apagada
    // logicamente nao vale (docs/SOFT_DELETE_POLICY.md).
    const consulta = client
      .from("entregas")
      .select("transportadora_id")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1);
    const { data, error } = await (rastreio
      ? consulta.eq("codigo_rastreamento", rastreio)
      : consulta.eq("numero_entrega", numeroEntrega));
    if (error) throw error;
    const id = data?.[0]?.transportadora_id;
    if (id) return [id];
  }

  if (NOME_TRANSPORTADORA_SEGURO.test(carrierId)) {
    // `ilike` sem curinga = igualdade sem diferenciar maiuscula/minuscula.
    const { data, error } = await client
      .from("transportadoras")
      .select("id")
      .ilike("nome_fantasia", carrierId)
      .is("deleted_at", null)
      .limit(5);
    if (error) throw error;
    const ids = (data ?? [])
      .map((t: { id: string }) => t.id)
      .filter(Boolean) as string[];
    if (ids.length > 0) return ids;
  }

  return [];
}

/** Linha de `freight_integration_mappings` que interessa ao interruptor. */
type MapeamentoWebhook = { is_active: boolean | null };

/**
 * Le em `freight_integration_mappings` TODAS as linhas de webhook que valem para o evento.
 *
 * Onde mora o codigo da transportadora: em `mapping_config.codigo_externo`, no proprio
 * gateway. Medido no banco oficial em 2026-12-02: `public.transportadoras` nao tem nenhuma
 * coluna de codigo (22 colunas) e `freight_integration_mappings` tem exatamente
 * (id, transportadora_id, source_type, mapping_config jsonb NOT NULL, is_active, created_at).
 * O codigo e, portanto, dado do gateway — a mesma tabela do interruptor e o mesmo jsonb que a
 * tela /configuracoes-frete ja gravava com `endpoint_url` —, e nao precisa de DDL em producao.
 *
 * Duas consultas, unidas:
 *   1. pelo codigo do gateway: o unico caminho que funciona no trafego real, onde chega "RTE";
 *   2. pelo(s) uuid(s) resolvidos, para nao perder o gateway de quem ainda nao cadastrou codigo.
 * Erro de consulta sobe: processar sem saber se o interruptor esta ligado foi o bug original.
 */
export async function lerMapeamentosWebhook(
  // deno-lint-ignore no-explicit-any
  client: any,
  carrierId: string,
  idsTransportadora: string[],
): Promise<MapeamentoWebhook[]> {
  const linhas: MapeamentoWebhook[] = [];

  // uuid tambem casa com o regex do codigo, mas quem manda uuid ja foi resolvido acima.
  if (!UUID_V4.test(carrierId) && CODIGO_GATEWAY_SEGURO.test(carrierId)) {
    // `ilike` sem curinga = igualdade sem diferenciar maiuscula/minuscula.
    const { data, error } = await client
      .from("freight_integration_mappings")
      .select("is_active")
      .eq("source_type", "webhook")
      .ilike("mapping_config->>codigo_externo", carrierId);
    if (error) throw error;
    linhas.push(...((data ?? []) as MapeamentoWebhook[]));
  }

  if (idsTransportadora.length > 0) {
    const { data, error } = await client
      .from("freight_integration_mappings")
      .select("is_active")
      .eq("source_type", "webhook")
      .in("transportadora_id", idsTransportadora);
    if (error) throw error;
    linhas.push(...((data ?? []) as MapeamentoWebhook[]));
  }

  return linhas;
}

/**
 * Decisao completa do interruptor para um evento: resolve a transportadora, le os mapeamentos
 * de webhook e diz se o evento deve ser recusado. Exportada para que a decisao seja testavel
 * inteira, nao em pedacos.
 *
 * Regressao que esta funcao fecha: antes a leitura do mapeamento estava dentro de
 * `if (idsTransportadora.length > 0)`. Um evento real com `carrier_id = "RTE"` nao resolvia
 * uuid algum (`entregas` vazia; `nome_fantasia` = Rodonaves/Lalamove/... nunca igual ao codigo)
 * e o bloco inteiro era pulado: desligado na tela, aceito na pratica.
 */
export async function deveRecusarEvento(
  // deno-lint-ignore no-explicit-any
  client: any,
  carrierId: string,
  rastreio?: string | null,
  numeroEntrega?: string | null,
): Promise<{ recusar: boolean; alvo: string }> {
  const ids = await resolverTransportadoraIds(
    client,
    carrierId,
    rastreio,
    numeroEntrega,
  );
  const mapeamentos = await lerMapeamentosWebhook(client, carrierId, ids);
  return {
    recusar: gatewayDesligado(mapeamentos),
    alvo:
      ids.length > 0
        ? `transportadora=${ids.join(",")}`
        : `codigo=${carrierId}`,
  };
}

/**
 * Ficha 09-10: o evento RECUSADO tambem deixa rastro em `webhook_inbound_failures`, com o
 * status REAL da resposta (403), para o dono saber o que foi barrado enquanto o gateway
 * estava desligado e poder reprocessar. Antes, o unico vestigio era um `log.warn`.
 * Cliente proprio e try/catch proprio: se a gravacao falhar, a resposta original e preservada.
 * Nada do corpo do webhook entra na tabela (LGPD).
 *
 * O catch do 500 repete este insert em vez de chamar esta funcao: o contrato
 * `tests/contracts/carrier-webhook-entrada-persistente.spec.ts:28-82` exige que a gravacao
 * esteja escrita DENTRO do bloco catch, e aquele arquivo esta fora do escopo desta tarefa.
 */
async function registrarFalhaEntrada(
  // deno-lint-ignore no-explicit-any
  payload: any,
  responseStatus: number,
  mensagem: string,
): Promise<void> {
  try {
    const failureClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const origem = payload?.event_id ?? payload?.id;
    await failureClient.from("webhook_inbound_failures").insert({
      receiver: "carrier-webhook-receiver",
      provider:
        typeof payload?.carrier_id === "string" ? payload.carrier_id : null,
      event_id: typeof origem === "string" ? origem : null,
      response_status: responseStatus,
      error_message: String(redact(mensagem)).slice(0, 2000),
    });
  } catch (persistError) {
    log.error(
      "[carrier-webhook-receiver] Falha ao registrar webhook_inbound_failures:",
      {
        error:
          persistError instanceof Error
            ? persistError.message
            : String(persistError),
      },
    );
  }
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Etapa 288 (H-14): declarado fora do try para que o catch consiga identificar a
  // origem da falha (provedor e id do evento) sem registrar o corpo do webhook - LGPD.
  // deno-lint-ignore no-explicit-any
  let payload: any;

  try {
    const rl = await checkRateLimitSafe(req, "carrier-webhook-receiver", {
      maxRequests: 100,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      });
    }

    const raw = await req.text();

    // Verify webhook signature
    const signature = req.headers.get("x-webhook-signature") || "";
    if (!(await verifyWebhookHmac(raw, signature, "CARRIER_WEBHOOK_SECRET"))) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Cliente so depois da assinatura: banco fora do ar nao pode transformar um
    // POST sem assinatura em 500 — a recusa (401) nao depende de estado.
    // `autoRefreshToken: false`: sem isso o supabase-js liga um setInterval de
    // auto-refresh por request (o service_role nao tem sessao de usuario) e o
    // timer fica pendurado no teste (deno 1.x acusa leak — etapa 108).
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    payload = JSON.parse(raw);
    log.info(
      "Carrier Webhook received:",
      redact(payload) as Record<string, unknown>,
    );

    // Contract Validation: o schema Zod de `contract.ts` e quem recusa, e ele
    // descreve o corpo v1 DO PARCEIRO — por isso a validacao vem ANTES do
    // adaptador v1->v2, nao depois. Ate aqui o schema existia no repo mas
    // nenhum handler o importava: a recusa era feita por dois `requireString`
    // soltos, rodando sobre o corpo JA adaptado, onde `carrier_id` nao existe
    // no topo (o adaptador leva os campos do parceiro para dentro de
    // `payload`). A recusa agora sai no envelope unico de `_shared/contracts`
    // (422 `VALIDATION_FAILED` com `fields[].path`), o mesmo que o front le.
    let erroDeContrato: Error | undefined;
    try {
      // Corpo que ja chega no envelope v2 nao e descrito pelo schema v1 (ali
      // `carrier_id` mora dentro de `payload`): quem recusa nesse caso e
      // `envelopeV2`. Mesmo criterio de `paraV2` (`webhookV2.ts:174`); o efeito
      // sobre corpo em forma v1 que mande a chave `version` esta documentado em
      // `envelopeV2.ts`.
      payload = validarCom<unknown>(
        payload?.version === "v2" ? envelopeV2 : contratoDeEntrada,
        payload,
      ) as Record<string, unknown>;
    } catch (err) {
      erroDeContrato = err as Error;
    }
    await registrarContratoLog(
      supabaseClient,
      "carrier-webhook-receiver",
      payload,
      erroDeContrato,
    );

    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, {
        version: versaoPedida(req) ?? "v1",
        requestId: requestIdDe(req),
      });
    }

    // Etapas 116-119: a versao negociada define o formato que o handler processa.
    // v1 (o que as transportadoras mandam hoje) passa pelo adaptador e sai daqui
    // como v2; v9 e recusada; versao aposentada responde 410 com `Link`.
    const normalizado = resolverVersao(req, "carrier", payload);
    if (!normalizado.negociacao.aceita) {
      return new Response(
        JSON.stringify({
          error: normalizado.negociacao.aposentada
            ? "version_retired"
            : "UNSUPPORTED_VERSION",
          contract_version: normalizado.versao,
        }),
        {
          status: normalizado.negociacao.aposentada ? 410 : 400,
          headers: {
            ...headers,
            ...normalizado.negociacao.headers,
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Versao viva mas com data de corte: `Deprecation`/`Sunset`/`Link` so eram
    // devolvidos quando a negociacao RECUSAVA, entao o parceiro que ainda manda
    // v1 nunca era avisado de que a versao morre (medido: resposta de sucesso da
    // Rodonaves saia sem nenhum dos tres, com `sunset: v1 = 2027-03-31` no
    // registro). Fundir aqui faz toda resposta seguinte carregar o aviso.
    Object.assign(headers, normalizado.negociacao.headers);
    payload = normalizado.payload;

    // Ficha 09-10: a tela /configuracoes-frete liga e desliga o "gateway" por
    // transportadora (`freight_integration_mappings.is_active`). A checagem antiga so
    // rodava quando `carrier_id` era uuid (no trafego real vem codigo, ex. "RTE") e usava
    // `.maybeSingle()` com o erro descartado (2+ linhas = PGRST116, data null, evento
    // processado). Agora o interruptor e lido pelo codigo gravado no proprio gateway OU pelo
    // uuid resolvido, roda sempre, e o erro de consulta nao e mais engolido.
    // Etapas 116-119: depois do adaptador o corpo e o envelope v2, e o corpo v1
    // do parceiro mora em `payload`.
    const campos = payload.payload ?? {};
    const idTransportadora = String(
      payload.carrier_id ?? campos.carrier_id ?? "",
    );
    const trackingCode = campos.codigo_rastreamento || campos.tracking_code;
    const numeroEntrega = campos.numero_entrega || campos.delivery_code;

    const { recusar, alvo } = await deveRecusarEvento(
      supabaseClient,
      idTransportadora,
      trackingCode,
      numeroEntrega,
    );

    if (recusar) {
      log.warn("gateway de frete desligado para a transportadora", { alvo });
      await registrarFalhaEntrada(payload, 403, `gateway_inativo ${alvo}`);
      return new Response(JSON.stringify({ error: "gateway_inativo" }), {
        status: 403,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Idempotency guard: dedupe by (carrier_id + event_id|timestamp)
    // Etapa 141 (B-02): sem `timestamp` a chave antiga virava
    // `carrier_id:event_type:` - a MESMA para todos os eventos daquele tipo, e o
    // segundo evento legitimo era descartado como duplicata. O hash do corpo entra
    // no lugar do vazio, entao payloads diferentes voltam a se distinguir.
    const identificador = payload.event_id || payload.id;
    const eventKey = await buildEventKey(
      `carrier:${payload.carrier_id}`,
      identificador
        ? [identificador]
        : [payload.event_type, payload.timestamp || (await bodyHash(payload))],
      payload,
    );

    if (!eventKey) {
      log.error("Carrier webhook sem identificador estavel, recusando", {
        carrier_id: payload.carrier_id,
        event_type: payload.event_type,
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
      return new Response(
        JSON.stringify({
          success: true,
          duplicate: true,
          message: "already processed",
        }),
        { headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    // 1. Audit log
    await supabaseClient.from("automation_audit_logs").insert({
      action_taken: "carrier_webhook_validated",
      payload: payload,
      status: "success",
    });

    // 2. Atualiza a entrega correspondente quando o payload traz identificador de rota
    const applyStatus = mapCarrierStatus(
      payload.status ?? payload.event_type ?? "",
    );
    if (trackingCode || numeroEntrega) {
      const entregaQuery = supabaseClient
        .from("entregas")
        .select("id, status, numero_entrega, observacoes")
        .limit(1);

      if (trackingCode) {
        entregaQuery.eq("codigo_rastreamento", trackingCode);
      } else {
        entregaQuery.eq("numero_entrega", numeroEntrega);
      }

      const { data: entregas, error: findError } = await entregaQuery;
      if (findError) throw findError;

      const entrega = entregas && entregas.length > 0 ? entregas[0] : undefined;
      if (entrega) {
        const updateData: Record<string, unknown> = {};
        if (applyStatus && applyStatus !== entrega.status) {
          updateData.status = applyStatus;
          if (applyStatus === "entregue") {
            Object.assign(
              updateData,
              camposDaEntregaConfirmada(
                payload.entregue_em ?? payload.timestamp,
                entrega.observacoes,
              ),
            );
            if (payload.recebedor) updateData.recebedor = payload.recebedor;
          }
        }

        if (Object.keys(updateData).length > 0) {
          const { error: updateError } = await supabaseClient
            .from("entregas")
            .update(updateData)
            .eq("id", entrega.id);
          if (updateError) throw updateError;

          // Etapa 176: mudanca de fase avisa os `client_webhooks` do cliente.
          await notificarClientesDeStatus(Deno.env.get("SUPABASE_URL") ?? "", {
            entity: "entrega",
            id: entrega.id,
            oldStatus: entrega.status,
            newStatus: String(updateData.status),
            numeroEntrega: entrega.numero_entrega ?? numeroEntrega ?? null,
            codigoRastreamento: trackingCode ?? null,
          });
        }

        if (applyStatus === "ocorrencia") {
          await supabaseClient.from("ocorrencias").insert({
            entrega_id: entrega.id,
            tipo_ocorrencia: `carrier-${payload.carrier_id}`,
            descricao:
              payload.descricao ||
              payload.ocorrencia_descricao ||
              `Ocorrência reportada pela transportadora ${payload.carrier_id}`,
          });
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Carrier Webhook processed via Nexus Shield",
        entrega_atualizada: Boolean(trackingCode || numeroEntrega),
      }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    log.error("[carrier-webhook-receiver] Error:", error.message);

    // Etapa 288 (H-14): a falha passa a ter destino persistente em vez de virar so log.
    // try/catch proprio: se a gravacao falhar, a resposta 500 original e preservada para
    // a transportadora reenviar. Nada do corpo do webhook entra na tabela (LGPD).
    try {
      const failureClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        { auth: { autoRefreshToken: false, persistSession: false } },
      );
      const origem = payload?.event_id ?? payload?.id;
      await failureClient.from("webhook_inbound_failures").insert({
        receiver: "carrier-webhook-receiver",
        provider:
          typeof payload?.carrier_id === "string" ? payload.carrier_id : null,
        event_id: typeof origem === "string" ? origem : null,
        response_status: 500,
        error_message: String(redact(error?.message ?? "unknown")).slice(
          0,
          2000,
        ),
      });
    } catch (persistError) {
      log.error(
        "[carrier-webhook-receiver] Falha ao registrar webhook_inbound_failures:",
        {
          error:
            persistError instanceof Error
              ? persistError.message
              : String(persistError),
        },
      );
    }

    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 500,
    });
  }
};

if (import.meta.main) Deno.serve(handler);
