// Despacho dos webhooks de frete cadastrados em `freight_webhooks`.
//
// Medido antes deste módulo: a aba "Webhooks" do formulário de transportadora
// gravava `endpoint_url` + `event_type` + `secret_key` numa tabela que nenhuma
// edge lia — o operador cadastrava um endpoint e nada acontecia. `last_called_at`
// existia na tabela sem nunca receber valor.
//
// Aqui fica só a decisão (URL segura, assinatura, resultado por endpoint). O
// runtime (banco, CORS, env) está em `functions/freight-webhook-dispatch`.

/** Endpoint cadastrado, já sem os campos que a tela não devolve. */
export interface WebhookDestino {
  id: string;
  endpoint_url: string;
  event_type: string;
  secret_key: string | null;
  transportadora_id: string | null;
}

export interface EventoFrete {
  event_type: string;
  transportadora_id?: string | null;
  payload: Record<string, unknown>;
}

export interface ResultadoWebhook {
  id: string;
  endpoint_url: string;
  ok: boolean;
  status?: number;
  erro?: string;
}

export interface ResumoDespacho {
  enviados: number;
  falhas: number;
  detalhes: ResultadoWebhook[];
}

const EVENTOS_ACEITOS = [
  "entrega.status_alterado",
  "entrega.criada",
  "cotacao.solicitada",
] as const;

export function eventoAceito(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  return (EVENTOS_ACEITOS as readonly string[]).includes(valor) ? valor : null;
}

/**
 * Endpoint utilizável: HTTPS público. A URL vem do cadastro do operador, então
 * recusar host privado/loopback evita que o servidor seja usado para alcançar a
 * rede interna (SSRF) por um usuário logado.
 */
export function urlPermitida(bruta: string): string | null {
  let url: URL;
  try {
    url = new URL(bruta);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "443") return null;

  const host = url.hostname.toLowerCase();
  if (!host) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;
  if (host === "::1" || host === "[::1]") return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return null;
    if (a === 169 && b === 254) return null;
    if (a === 172 && b >= 16 && b <= 31) return null;
    if (a === 192 && b === 168) return null;
  }
  return url.toString();
}

/** Destinos que devem receber o evento: mesma transportadora ou cadastro global. */
export function destinosElegiveis(
  destinos: WebhookDestino[],
  evento: EventoFrete,
): WebhookDestino[] {
  return destinos.filter((destino) => {
    if (destino.event_type !== evento.event_type) return false;
    if (!destino.transportadora_id) return true;
    return destino.transportadora_id === evento.transportadora_id;
  });
}

/** HMAC-SHA256 em hex do corpo exato que vai no POST. */
export async function assinarCorpo(
  segredo: string,
  corpo: string,
): Promise<string> {
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign(
    "HMAC",
    chave,
    new TextEncoder().encode(corpo),
  );
  return Array.from(new Uint8Array(assinatura))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export interface DespacharDeps {
  fetchImpl?: typeof fetch;
  agora?: () => Date;
  timeoutMs?: number;
}

/**
 * Envia o evento para cada destino. Nunca lança: o retorno diz o que passou e o
 * que falhou, porque uma transportadora fora do ar não pode derrubar o fluxo
 * operacional que originou o evento.
 */
export async function despacharEvento(
  destinos: WebhookDestino[],
  evento: EventoFrete,
  deps: DespacharDeps = {},
): Promise<ResumoDespacho> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const agora = deps.agora ?? (() => new Date());
  const timeoutMs = deps.timeoutMs ?? 10_000;

  const corpo = JSON.stringify({
    event: evento.event_type,
    transportadora_id: evento.transportadora_id ?? null,
    occurred_at: agora().toISOString(),
    data: evento.payload,
  });

  const detalhes: ResultadoWebhook[] = [];
  for (const destino of destinos) {
    const url = urlPermitida(destino.endpoint_url);
    if (!url) {
      detalhes.push({
        id: destino.id,
        endpoint_url: destino.endpoint_url,
        ok: false,
        erro: "endpoint inválido (exige HTTPS público)",
      });
      continue;
    }

    const headers: Record<string, string> = {
      "content-type": "application/json",
      "x-loggi-event": evento.event_type,
    };
    if (destino.secret_key) {
      headers["x-loggi-signature"] = `sha256=${await assinarCorpo(
        destino.secret_key,
        corpo,
      )}`;
    }

    let temporizador: ReturnType<typeof setTimeout> | undefined;
    try {
      const controle = new AbortController();
      temporizador = setTimeout(() => controle.abort(), timeoutMs);
      const resposta = await fetchImpl(url, {
        method: "POST",
        headers,
        body: corpo,
        signal: controle.signal,
      });
      detalhes.push({
        id: destino.id,
        endpoint_url: destino.endpoint_url,
        ok: resposta.ok,
        status: resposta.status,
        erro: resposta.ok ? undefined : `HTTP ${resposta.status}`,
      });
    } catch (erro) {
      detalhes.push({
        id: destino.id,
        endpoint_url: destino.endpoint_url,
        ok: false,
        erro: erro instanceof Error ? erro.message : String(erro),
      });
    } finally {
      if (temporizador !== undefined) clearTimeout(temporizador);
    }
  }

  const enviados = detalhes.filter((detalhe) => detalhe.ok).length;
  return { enviados, falhas: detalhes.length - enviados, detalhes };
}
