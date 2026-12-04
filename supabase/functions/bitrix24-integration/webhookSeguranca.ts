/**
 * Seguranca da entrada do Bitrix24 (ficha 05-01 itens 2 e 4).
 *
 * O Bitrix manda o webhook de entrada como `application/x-www-form-urlencoded`
 * (nao JSON), assinado com HMAC-SHA256 sobre o corpo cru usando o
 * application_token. E os IDs de usuario do CRM (dono do card, responsavel pela
 * atividade) sao da conta do cliente, nao podem ser 1 fixo.
 *
 * Arquivo separado de index.ts para poder ser testado: index.ts importa o
 * runtime do Deno por URL https, que o vitest nao carrega.
 */

export interface BitrixConfigOperacional {
  applicationToken?: string;
  ownerId?: number;
  responsibleId?: number;
}

export function lerConfigOperacional(
  fieldMapping: unknown,
): BitrixConfigOperacional {
  const m = (fieldMapping ?? {}) as Record<string, unknown>;
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
  const token =
    typeof m.application_token === "string" && m.application_token.trim()
      ? m.application_token.trim()
      : undefined;
  return {
    applicationToken: token,
    ownerId: num(m.owner_id),
    responsibleId: num(m.responsible_id),
  };
}

/** Converte o corpo form-urlencoded do Bitrix em objeto plano. */
export function parseFormUrlEncoded(
  raw: string,
): Record<string, unknown> | null {
  if (!raw || !raw.includes("=")) return null;
  const out: Record<string, unknown> = {};
  for (const [chave, valor] of new URLSearchParams(raw)) {
    out[chave] = valor;
  }
  return Object.keys(out).length ? out : null;
}

/** HMAC-SHA256 hex do corpo cru — mesmo esquema que o Bitrix usa em x-bitrix-signature. */
export async function assinaturaBitrix(
  corpo: string,
  segredo: string,
): Promise<string> {
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    chave,
    new TextEncoder().encode(corpo),
  );
  return Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Comparação em tempo constante: não vaza o token por diferença de tempo. */
export function assinaturaConfere(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
