import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { log } from "../_shared/logger.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import {
  bodyHash,
  buildEventKey,
  claimIdempotencyKey,
} from "../_shared/idempotency.ts";
import { parseBioSyncInput } from "./parse.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalSecret } from "../_shared/auth.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { versaoPedida } from "../_shared/contracts/versaoNoWebhook.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    // Etapa 073: funcao sem chamador no repo e nunca publicada, mas escrita com
    // service role a partir do corpo do request. Sem guard, um deploy futuro a
    // tornaria um escritor de telemetria de biometria aberto para qualquer um.
    // Quem envia telemetria e um dispositivo/integracao, nao um usuario logado:
    // o JWT de qualquer admin/user deixava gravar leitura para qualquer motorista.
    // Agora so quem tem o segredo interno (x-internal-secret = INTERNAL_FN_SECRET,
    // mesmo padrao dos crons) passa; fail-closed se o segredo nao estiver configurado.
    if (!requireInternalSecret(req)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const body = (await req.json()) as Record<string, unknown>;

    // Contrato ligado ao handler: ate aqui `contract.ts` so validava a si mesmo
    // no proprio teste — medido em 2026-12-25, nenhum `index.ts` do repo
    // importava o seu `contract.ts`. Quem recusava era `parse.ts`, e a falha
    // saia como `{ error, field, message }` por `internalErrorResponse`. Agora a
    // recusa sai no envelope unico de `_shared/contracts` (422
    // `VALIDATION_FAILED` com `fields[].path`), o mesmo que o front ja le.
    // Roda DEPOIS do guard de `x-internal-secret` de proposito: quem nao prova
    // identidade recebe 401, nao um 422 que confirmaria o formato aceito.
    try {
      validarCom(contratoDeEntrada, body);
    } catch (err) {
      // So `ContractFailure` e erro de contrato: medido, `validarCom`
      // (`_shared/contracts/parseBody.ts:59-71`) nao lanca outra coisa. Qualquer
      // outro erro e falha interna e sobe para o catch geral, que responde 500
      // por `internalErrorResponse`. Reembrulhar como `VALIDATION_FAILED`
      // rotulava 422 uma causa que nao e do cliente e mandava a mensagem interna
      // crua no `message` do envelope.
      if (!(err instanceof ContractFailure)) throw err;
      return fail(err, req, {
        version: versaoPedida(req) ?? "v1",
        requestId: requestIdDe(req),
      });
    }

    const { driver_id, vehicle_id, heart_rate, fatigue_index } =
      parseBioSyncInput(body);

    // Dedupe (etapa 199, achado B-08): o reenvio do mesmo batimento duplicava a
    // telemetria e repetia o alerta ao motorista. A chave usa identificadores
    // estaveis e o horario DO EVENTO quando o dispositivo manda; sem ele, o hash
    // canonico do corpo. O valor medido nao entra em texto claro (LGPD): so dentro
    // do hash. Relogio do servidor aqui anularia a dedupe (B-02).
    const eventTime =
      typeof body.event_time === "string" && body.event_time.trim()
        ? body.event_time.trim()
        : typeof body.timestamp === "string" && body.timestamp.trim()
          ? body.timestamp.trim()
          : null;
    // Sem horario de evento a identidade do batimento e o proprio conteudo: o
    // hash entra como PARTE da chave. Deixa-lo no fallback do helper nao serviria
    // - com veiculo e motorista sempre presentes, o fallback nunca seria usado e
    // toda leitura daquele motorista viraria duplicata da primeira.
    const identidade = eventTime ?? `sha256-${await bodyHash(body)}`;
    const eventKey = await buildEventKey("biosync", [
      vehicle_id,
      driver_id,
      identidade,
    ]);

    if (!eventKey) {
      log.error(
        "[ingest-biosync] Leitura sem identificador de dispositivo/veiculo",
      );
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
        {
          status: 200,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // 1. Fetch Alert Rules
    const { data: rules } = await supabaseClient
      .from("bio_sync_alert_rules")
      .select("*")
      .limit(1)
      .maybeSingle();

    const warningThreshold = rules?.bpm_warning_threshold || 100;
    const criticalThreshold = rules?.bpm_critical_threshold || 120;

    let severity = "info";
    if (heart_rate >= criticalThreshold) severity = "crit";
    else if (heart_rate >= warningThreshold) severity = "warn";

    // 2. Insert Telemetry
    const { data: telemetry, error } = await supabaseClient
      .from("bio_sync_telemetry")
      .insert({
        driver_id,
        vehicle_id,
        heart_rate, // validado: número na faixa fisiológica (20-300)
        fatigue_index, // validado: "LOW" quando ausente
        severity,
        timestamp: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      // O detalhe do Postgres (tabela, coluna, restrição) fica no log; a resposta ao chamador é genérica.
      log.error("[ingest-biosync] Falha ao gravar telemetria:", {
        code: error.code,
        message: error.message,
      });
      throw new Error("Falha ao gravar telemetria");
    }

    // 3. Proactive Tactical Log
    if (severity !== "info") {
      await supabaseClient.from("nexus_tactical_logs").insert({
        message: `BIO_SYNC: ${severity.toUpperCase()} Alert - BPM: ${heart_rate} for Vehicle ${vehicle_id}`,
        type: severity,
        target_vehicle: vehicle_id,
        event_time: new Date().toISOString(),
      });

      // 4. Aviso interno aos colaboradores (WhatsApp da empresa / Zapp Web V2)
      if (severity === "crit") {
        const aviso = await invokeFunction("whatsapp-notification", {
          action: "send_internal_alert",
          template: "biometria_critica",
          variables: {
            message:
              `🚨 *Loggi Flow — Batimento crítico*\n\n` +
              `BPM: *${heart_rate}*\nVeículo: *${vehicle_id}*\nMotorista: *${driver_id || "N/A"}*`,
          },
        });

        if (!aviso.ok) {
          log.error("Failed to send critical biometry alert:", {
            reason: aviso.reason,
          });
        }
      }
    }

    return new Response(JSON.stringify(telemetry), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return internalErrorResponse(error, headers, "ingest-biosync");
  }
};

if (import.meta.main) Deno.serve(handler);
