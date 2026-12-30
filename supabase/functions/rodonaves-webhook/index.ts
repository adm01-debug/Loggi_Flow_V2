import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { registrarContratoLog } from "../_shared/registrarContratoLog.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { envelopeV2 } from "../_shared/contracts/envelopeV2.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { log, redact } from "../_shared/logger.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { verifyWebhookHmac } from "../_shared/webhookSignature.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  resolverVersao,
  versaoPedida,
} from "../_shared/contracts/versaoNoWebhook.ts";
import { isTestModeRequest } from "../_shared/testMode.ts";
import { statusDoWebhook } from "../_shared/rodonaves-webhook-status.ts";
import { camposDaEntregaConfirmada } from "../_shared/dataEntregaReal.ts";
import { eventoIndicaEntrega } from "../_shared/comprovanteRodonaves.ts";
import { guardarComprovanteDaEntrega } from "../_shared/comprovanteNoStorage.ts";
import { notificarClientesDeStatus } from "../_shared/notificarClientesDeStatus.ts";

// A traducao do codigo para o status interno mora em
// _shared/rodonaves-webhook-status.ts e passa pelo dicionario canonico:
// 1 = transferencia, 6 = entrega, e a serie 80-85 = extravio/parcial.
// Nenhum codigo de ocorrencia resulta em "entregue".

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    // P13: rate limit
    const rl = await checkRateLimitSafe(req, "rodonaves-webhook", {
      maxRequests: 100,
    });
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({ error: rl.message ?? "rate limited" }),
        {
          status: 429,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const raw = await req.text();

    // HMAC signature verification (fail-closed).
    // Test-mode bypass ONLY when ALLOW_TEST_MODE=true is set server-side —
    // clients cannot bypass by sending a header alone.
    // Etapa 011: producao recusa o bypass mesmo com ALLOW_TEST_MODE=true.
    const isTestMode = isTestModeRequest(req);
    if (!isTestMode) {
      const signature = req.headers.get("x-rodonaves-signature") || "";
      if (
        !(await verifyWebhookHmac(raw, signature, "RODONAVES_WEBHOOK_SECRET"))
      ) {
        log.warn("Rodonaves webhook: invalid signature");
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }
    }

    // Cliente so depois da assinatura: banco fora do ar nao pode transformar um
    // POST sem assinatura em 500 — a recusa (401) nao depende de estado.
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let payload = JSON.parse(raw);

    // Contract Validation: o schema Zod de `contract.ts` e quem recusa, e ele
    // descreve o corpo v1 DO PARCEIRO — por isso a validacao vem ANTES do
    // adaptador v1->v2. Ate aqui o schema existia no repo sem o handler
    // importa-lo: a recusa eram tres `requireString` soltos, rodando sobre o
    // corpo JA adaptado, onde `status_code` e `codigo_rastreamento` nao existem
    // na raiz do envelope v2 — todo evento era recusado com 400. A resposta
    // agora e o envelope unico de `_shared/contracts` (422 `VALIDATION_FAILED`
    // com `fields[].path`).
    let erroDeContrato: Error | undefined;
    try {
      // Corpo que ja chega no envelope v2 nao e descrito pelo schema v1 (ali
      // `status_code`/`codigo_rastreamento` ficam na raiz): quem recusa nesse
      // caso e `envelopeV2`. Mesmo criterio de `paraV2` (`webhookV2.ts:174`); o
      // efeito sobre corpo em forma v1 que mande a chave `version` esta
      // documentado em `envelopeV2.ts`.
      validarCom<unknown>(
        payload?.version === "v2" ? envelopeV2 : contratoDeEntrada,
        payload,
      );
    } catch (err) {
      erroDeContrato = err as Error;
    }
    await registrarContratoLog(
      supabaseAdmin,
      "rodonaves-webhook",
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

    // Etapas 116-119: a versao negociada define o formato processado. Rodonaves
    // ainda manda v1; o adaptador normaliza para v2 e o sunset do v1 esta no
    // registro (etapa 122), que responde 410 quando vencer.
    const normalizado = resolverVersao(req, "rodonaves", payload);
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

    log.info("Rodonaves webhook received:", { payload: redact(payload) });

    const {
      nf_numero,
      status_code,
      status_descricao,
      data_evento,
      codigo_rastreamento,
      recebedor,
    } = payload.payload ?? {};
    const event_id = payload.event_id ?? payload.payload?.event_id;

    // Idempotency: use event_id or create one from unique fields
    const finalEventId =
      event_id ||
      `rodonaves-${nf_numero || codigo_rastreamento}-${status_code}-${data_evento}`;

    // Find the entrega
    let query = supabaseAdmin
      .from("entregas")
      .select("id, status, numero_entrega, nf_remessa, observacoes")
      .limit(1);
    if (codigo_rastreamento) {
      query = query.eq("codigo_rastreamento", codigo_rastreamento);
    } else {
      query = query.eq("nf_remessa", nf_numero);
    }

    const { data: entregas, error: findError } = await query;
    if (findError) throw findError;

    if (!entregas || entregas.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: "Entrega não encontrada" }),
        {
          status: 404,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const entrega = entregas[0];
    const traduzido = statusDoWebhook({
      statusCode: status_code,
      eventCode: payload.event_code,
      procedaCode: payload.proceda_code,
      descricao: status_descricao,
    });
    const newStatus = traduzido.status;

    if (!newStatus) {
      log.info(`Unknown Rodonaves status code: ${status_code}`);
      return new Response(
        JSON.stringify({
          success: true,
          message: "Status code não mapeado, ignorado",
        }),
        { headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    // Etapa 135 - grava o marcador de idempotencia ANTES do primeiro write de
    // negocio: o UNIQUE (event_id, provider) resolve a corrida com 23505.
    // Fica depois das saidas que nao gravam nada ("Entrega nao encontrada" e
    // status nao mapeado), para nao descartar evento que precisa ser
    // reprocessado. Fail-open em erro de infraestrutura, igual a
    // _shared/idempotency.ts.
    const { error: markerError } = await supabaseAdmin
      .from("webhook_events_processed")
      .insert({
        event_id: finalEventId,
        provider: "rodonaves",
        payload: payload,
      });

    if (markerError) {
      if (markerError.code === "23505") {
        log.info(
          `Webhook already processed (eventId: ${finalEventId}), skipping`,
        );
        return new Response(
          JSON.stringify({
            success: true,
            duplicate: true,
            message: "Already processed",
          }),
          {
            headers: { ...headers, "Content-Type": "application/json" },
          },
        );
      }
      log.warn(
        `Falha ao gravar marcador de idempotencia: ${markerError.message}`,
      );
    }

    // Update entrega
    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === "entregue") {
      Object.assign(
        updateData,
        camposDaEntregaConfirmada(data_evento, entrega.observacoes),
      );
      if (recebedor) updateData.recebedor = recebedor;
    }

    const { error: updateError } = await supabaseAdmin
      .from("entregas")
      .update(updateData)
      .eq("id", entrega.id);

    if (updateError) {
      log.error("[rodonaves-webhook] Falha ao atualizar a entrega:", {
        entrega_id: entrega.id,
        code: updateError.code,
        message: updateError.message,
      });
      throw new Error("Falha ao atualizar a entrega");
    }

    // Register ocorrencia if status is ocorrencia
    if (newStatus === "ocorrencia") {
      await supabaseAdmin.from("ocorrencias").insert([
        {
          entrega_id: entrega.id,
          // O tipo vem da categoria de excecao do dicionario; "atraso" fixo
          // fazia extravio e avaria aparecerem como atraso na tela.
          tipo_ocorrencia: traduzido.tipoOcorrencia ?? "outros",
          descricao: `Rodonaves: ${traduzido.rotulo}`,
        },
      ]);
    }

    // Etapa 065: entrega concluida (EventCode 6/1 ou StepCode 1) dispara o
    // download do comprovante. Falha aqui nao derruba o webhook: a RTE
    // reenvia eventos e o comprovante tambem pode ser buscado pela tela.
    let comprovante: { estado: string; caminho?: string } | null = null;
    if (
      newStatus === "entregue" &&
      eventoIndicaEntrega({
        eventCode: payload.event_code,
        stepCode: payload.step_code,
      })
    ) {
      try {
        // O CNPJ do remetente vem do secret, como em rodonaves-api: a tabela
        // `integracoes_config` nunca existiu neste banco, entao a consulta
        // antiga sempre falhava e caia neste mesmo fallback.
        const cnpj = Deno.env.get("RODONAVES_CNPJ_REMETENTE") || "";

        if (cnpj && entrega.nf_remessa) {
          const resultado = await guardarComprovanteDaEntrega(entrega.id, {
            buscarComprovante: async () => {
              const resposta = await fetch(
                `${supabaseUrl}/functions/v1/rodonaves-api`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-internal-secret":
                      Deno.env.get("INTERNAL_FN_SECRET") ?? "",
                  },
                  body: JSON.stringify({
                    action: "delivery-proof",
                    cnpjRemetente: cnpj,
                    nfNumero: entrega.nf_remessa,
                  }),
                },
              );
              if (!resposta.ok) {
                throw new Error(`deliveryreceipt ${resposta.status}`);
              }
              return await resposta.json();
            },
            upload: (caminho, bytes, contentType) =>
              supabaseAdmin.storage
                .from("documents")
                .upload(caminho, bytes, { contentType, upsert: true }),
            urlAssinada: async (caminho) => {
              const { data } = await supabaseAdmin.storage
                .from("documents")
                .createSignedUrl(caminho, 60 * 60 * 24 * 365);
              return data?.signedUrl ?? null;
            },
            registrarAuditoria: async (linha) =>
              await supabaseAdmin.from("delivery_receipt_audit").insert(linha),
            atualizarEntrega: async (url) =>
              await supabaseAdmin
                .from("entregas")
                .update({ comprovante_entrega_url: url })
                .eq("id", entrega.id),
          });
          comprovante = "caminho" in resultado
            ? { estado: resultado.estado, caminho: resultado.caminho }
            : { estado: resultado.estado };
          log.info(`[rodonaves-webhook] comprovante ${resultado.estado}`, {
            entrega_id: entrega.id,
          });
        }
      } catch (erro) {
        log.warn("[rodonaves-webhook] falha ao guardar comprovante", {
          message: erro instanceof Error ? erro.message : String(erro),
        });
      }
    }

    // Etapa 176: cliente externo recebe a mudanca de fase pelo `webhook-status`
    // (HMAC + historico em `webhook_deliveries`). Antes essa edge existia e nunca
    // era chamada, entao nenhum `client_webhooks` disparava. Fail-open: o evento
    // da RTE ja foi processado e nao pode ser recusado por causa disso.
    if (entrega.status !== newStatus) {
      await notificarClientesDeStatus(supabaseUrl, {
        entity: "entrega",
        id: entrega.id,
        oldStatus: entrega.status,
        newStatus,
        numeroEntrega: entrega.numero_entrega,
        codigoRastreamento: codigo_rastreamento ?? null,
      });
    }

    log.info(`Entrega ${entrega.numero_entrega} updated to ${newStatus}`);

    return new Response(
      JSON.stringify({
        success: true,
        entrega_id: entrega.id,
        new_status: newStatus,
        event_id: finalEventId,
        comprovante,
      }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    log.error("[rodonaves-webhook] Webhook error:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return internalErrorResponse(error, headers, "rodonaves-webhook");
  }
};

if (import.meta.main) Deno.serve(handler);
