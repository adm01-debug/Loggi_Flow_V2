/**
 * Etapa 176 — avisa os webhooks de cliente (`public.client_webhooks`) quando uma
 * entrega ou coleta muda de status.
 *
 * A entrega da notificacao (assinatura HMAC + historico em `webhook_deliveries`)
 * continua sendo a edge `webhook-status`; ela existia desde antes mas nunca era
 * chamada pelo fluxo real — so pelo proprio teste —, entao cliente nenhum recebia
 * nada. Aqui fica o unico ponto que as edges de webhook de transportadora usam.
 *
 * Fail-open por contrato: falha de notificacao nao pode derrubar o recebimento do
 * webhook da transportadora (a RTE reenvia o evento; o `carrier-webhook-receiver`
 * nao). Por isso a funcao devolve o motivo em vez de lancar.
 */
import { log } from "./logger.ts";

export interface MudancaDeStatus {
  entity: "entrega" | "coleta";
  /** Id da entrega (ou da coleta, quando `entity` e coleta). */
  id: string;
  newStatus: string;
  oldStatus?: string | null;
  numeroEntrega?: string | null;
  numeroColeta?: string | null;
  codigoRastreamento?: string | null;
}

export type ResultadoNotificacao = "enviado" | "sem_secret" | "falhou";

/** Corpo aceito por `webhook-status` (`parseWebhookStatusInput`). */
export function montarCorpoMudancaStatus(
  mudanca: MudancaDeStatus,
): Record<string, unknown> {
  const data: Record<string, unknown> = {
    entity: mudanca.entity,
    [mudanca.entity === "coleta" ? "coleta_id" : "entrega_id"]: mudanca.id,
    new_status: mudanca.newStatus,
  };
  if (mudanca.oldStatus) data.old_status = mudanca.oldStatus;
  if (mudanca.numeroEntrega) data.numero_entrega = mudanca.numeroEntrega;
  if (mudanca.numeroColeta) data.numero_coleta = mudanca.numeroColeta;
  if (mudanca.codigoRastreamento) {
    data.codigo_rastreamento = mudanca.codigoRastreamento;
  }
  return { action: "notify_status_change", data };
}

export async function notificarClientesDeStatus(
  supabaseUrl: string,
  mudanca: MudancaDeStatus,
  opcoes: {
    fetchImpl?: typeof fetch;
    secret?: string | null;
  } = {},
): Promise<ResultadoNotificacao> {
  const secret = opcoes.secret ?? Deno.env.get("INTERNAL_FN_SECRET") ?? "";
  if (!secret || !supabaseUrl) {
    // Sem secret a chamada interna seria recusada com 401; nao insistir.
    log.warn("[client-webhooks] sem INTERNAL_FN_SECRET, notificacao nao enviada");
    return "sem_secret";
  }
  const fetchImpl = opcoes.fetchImpl ?? fetch;
  try {
    const resposta = await fetchImpl(`${supabaseUrl}/functions/v1/webhook-status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": secret,
      },
      body: JSON.stringify(montarCorpoMudancaStatus(mudanca)),
      signal: AbortSignal.timeout(10000),
    });
    if (!resposta.ok) {
      log.warn("[client-webhooks] webhook-status recusou a notificacao", {
        status: resposta.status,
        entrega_id: mudanca.id,
      });
      return "falhou";
    }
    return "enviado";
  } catch (erro) {
    log.warn("[client-webhooks] falha ao notificar clientes", {
      entrega_id: mudanca.id,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return "falhou";
  }
}
