// Chave de idempotência das escritas do `carrier-gateway` (etapa 029 do
// PLANO_TRANSPORTADORAS_200_ETAPAS).
//
// Puro de propósito (nenhum `Deno.*`): o vitest importa direto. Usa só a Web
// Crypto API, disponível no Deno e no Node, para que a mesma chave seja
// calculada no edge e no teste.
import type { CarrierOperation, CarrierSlug } from "./carrierAdapter.ts";

export interface ChaveDeEscritaArgs {
  carrier: CarrierSlug;
  operation: CarrierOperation;
  payload?: unknown;
  /** Chave que o chamador mandou (header `Idempotency-Key` ou campo do corpo). */
  informada?: unknown;
}

/**
 * JSON canônico: chaves de objeto em ordem alfabética, `undefined` fora,
 * `null` preservado. Sem isso, `{a:1,b:2}` e `{b:2,a:1}` gerariam hashes
 * diferentes e o clique duplo escaparia da guarda.
 */
export function normalizarPayload(valor: unknown): string {
  if (valor === undefined) return "null";
  if (valor === null || typeof valor !== "object") return JSON.stringify(valor) ?? "null";
  if (Array.isArray(valor)) return `[${valor.map(normalizarPayload).join(",")}]`;
  const pares = Object.keys(valor as Record<string, unknown>)
    .filter((chave) => (valor as Record<string, unknown>)[chave] !== undefined)
    .sort()
    .map((chave) => `${JSON.stringify(chave)}:${normalizarPayload((valor as Record<string, unknown>)[chave])}`);
  return `{${pares.join(",")}}`;
}

async function sha256(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Chave da escrita. Quando o chamador informa `Idempotency-Key`, ela é usada
 * como veio (normalizada): repetir a chamada devolve o mesmo resultado. Sem
 * chave informada, sai um SHA-256 do corpo canônico — um clique duplo com o
 * mesmo corpo cai na mesma chave e não cria duas coletas.
 *
 * O prefixo `gw:` é o "provider" para `claimIdempotencyKey`; a chave final é
 * `carrier-gateway:gw:<transportadora>:<operação>:...`.
 */
export async function chaveDeEscrita(args: ChaveDeEscritaArgs): Promise<string> {
  const prefixo = `gw:${args.carrier}:${args.operation}`;
  const informada = typeof args.informada === "string" ? args.informada.trim() : "";
  if (informada) return `${prefixo}:k:${informada.slice(0, 200)}`;
  return `${prefixo}:h:${await sha256(normalizarPayload(args.payload))}`;
}
