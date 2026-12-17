import { describe, expect, it } from "vitest";
import { verifyWebhookHmac } from "../../../../supabase/functions/_shared/webhookSignature.ts";

async function assinar(segredo: string, corpo: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const buf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(corpo));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

describe("verifyWebhookHmac (etapa 027)", () => {
  it("aceita a assinatura correta e recusa corpo alterado", async () => {
    Deno.env.set("SEGREDO_TESTE_HMAC", "chave-compartilhada");
    const corpo = JSON.stringify({ event_id: "evt-1" });
    const assinatura = await assinar("chave-compartilhada", corpo);
    await expect(verifyWebhookHmac(corpo, assinatura, "SEGREDO_TESTE_HMAC")).resolves.toBe(true);
    await expect(verifyWebhookHmac(corpo + " ", assinatura, "SEGREDO_TESTE_HMAC")).resolves.toBe(false);
  });

  it("recusa tudo quando o segredo nao esta configurado", async () => {
    await expect(verifyWebhookHmac("{}", "abc", "SEGREDO_QUE_NAO_EXISTE")).resolves.toBe(false);
  });
});
