/**
 * Assinatura de webhook com carimbo de tempo (etapa 027).
 *
 * `verifyWebhookHmac` (o de sempre) confere so o HMAC do corpo: uma assinatura
 * capturada vale para sempre, e quem a interceptar pode reenviar o mesmo evento
 * meses depois. Aqui o carimbo entra no texto assinado (`${timestamp}.${corpo}`)
 * e so vale dentro de uma janela — o replay cai.
 *
 * Formato unico com o resto da malha (`_shared/promo-tarefas/assinatura.ts`,
 * usado pelo `eventos-inbox`): `x-timestamp` em segundos e
 * `x-webhook-signature: sha256=<hex>`. Aceita tambem o hex puro, que e o
 * formato dos receptores antigos, para a migracao nao quebrar provedor nenhum.
 *
 * FAIL-CLOSED: sem segredo configurado, nada e aceito.
 */
import { log } from "./logger.ts";

export const JANELA_ASSINATURA_SEGUNDOS = 300;

export interface OpcoesDeAssinatura {
  toleranciaSegundos?: number;
  /** Relogio injetavel (teste com carimbo velho sem esperar 5 min). */
  agoraMs?: number;
  /** Cabeçalho do carimbo; padrão `x-timestamp`. */
  cabecalhoTimestamp?: string;
}

/** Devolve o carimbo em segundos aceito, ou `null` com o motivo em texto. */
export function carimboDentroDaJanela(
  timestamp: string | null,
  opcoes: OpcoesDeAssinatura = {},
): { ok: true; segundos: number } | { ok: false; motivo: string } {
  if (!timestamp) return { ok: false, motivo: "sem carimbo" };
  const segundos = Number(timestamp);
  if (!Number.isFinite(segundos) || segundos <= 0) {
    return { ok: false, motivo: "carimbo invalido" };
  }
  const agora = Math.floor((opcoes.agoraMs ?? Date.now()) / 1000);
  const janela = opcoes.toleranciaSegundos ?? JANELA_ASSINATURA_SEGUNDOS;
  if (Math.abs(agora - segundos) > janela) {
    return { ok: false, motivo: `carimbo fora da janela de ${janela}s` };
  }
  return { ok: true, segundos };
}

async function hmacHex(segredo: string, mensagem: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const buf = await crypto.subtle.sign("HMAC", key, enc.encode(mensagem));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Comparacao em tempo constante: o tempo de retorno nao entrega o prefixo certo. */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Assinatura de `${timestamp}.${payload}` com a janela conferida.
 * `signature` pode vir como `sha256=<hex>` ou `<hex>`.
 */
export async function verifyWebhookHmacWithTimestamp(
  payload: string,
  signature: string,
  timestamp: string | null,
  secretEnvVar: string,
  opcoes: OpcoesDeAssinatura = {},
): Promise<boolean> {
  const carimbo = carimboDentroDaJanela(timestamp, opcoes);
  if (!carimbo.ok) {
    log.warn(`Webhook recusado: ${carimbo.motivo}`, { secretEnvVar });
    return false;
  }

  const segredo = Deno.env.get(secretEnvVar);
  if (!segredo) {
    log.error(`${secretEnvVar} missing — refusing webhook (fail-closed)`);
    return false;
  }
  if (!signature) {
    log.warn(`Missing signature header for ${secretEnvVar}`);
    return false;
  }

  try {
    const esperado = await hmacHex(segredo, `${carimbo.segundos}.${payload}`);
    const recebido = signature
      .trim()
      .replace(/^sha256=/i, "")
      .toLowerCase();
    return iguais(esperado, recebido);
  } catch (e) {
    log.error("Signature verification error", { error: (e as Error).message });
    return false;
  }
}

/** Carimbo de agora, em segundos, para quem assina do lado de ca (teste/cron). */
export function carimboAgora(agoraMs: number = Date.now()): string {
  return String(Math.floor(agoraMs / 1000));
}
