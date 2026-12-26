/**
 * Assinatura HMAC-SHA256 do corpo, no mesmo formato que
 * `_shared/webhookSignature.ts` confere (hex minusculo do digest do corpo cru).
 *
 * O teste de contrato de entrada precisa passar pela guarda de assinatura para
 * chegar na validacao do schema: com corpo diferente a cada caso negativo, a
 * assinatura tem de ser recalculada por caso. Sem isso todo caso pararia em 401
 * e o teste nunca tocaria no schema — era assim que a recusa de payload ficava
 * sem cobertura.
 */
export async function assinarCorpo(
  corpo: string,
  segredo: string,
): Promise<string> {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey(
    "raw",
    enc.encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign("HMAC", chave, enc.encode(corpo));
  return Array.from(new Uint8Array(assinatura))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
