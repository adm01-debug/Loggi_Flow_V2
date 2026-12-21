import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { normaliza, semEspaco } from "./_fonte";

const EDGE = join(
  process.cwd(),
  "supabase/functions/lalamove-webhook/index.ts",
);
// Normalizado: o prettier do lint-staged troca aspas e reparte linhas, e este
// contrato é sobre o que a função faz, não sobre a formatação.
const bruto = readFileSync(EDGE, "utf8");
const src = normaliza(bruto);
const compacto = semEspaco(bruto);

function entre(inicio: string, fim: string): string {
  const i = src.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  const j = src.indexOf(fim, i);
  expect(j).toBeGreaterThan(i);
  return src.slice(i, j);
}

// O catch e o ultimo bloco do arquivo: vai do `catch` ate o fim.
const blocoCatch = src.slice(src.indexOf("} catch (error: any) {"));

describe("lalamove-webhook: erro generico na resposta ao webhook", () => {
  it("a resposta de erro nao carrega a mensagem interna", () => {
    expect(src).not.toContain("error: error.message");
    expect(blocoCatch).not.toContain("error.message })");
  });

  it("o catch usa o helper da etapa 164, mantendo 500 para a Lalamove reenviar", () => {
    expect(blocoCatch).toContain(
      'return internalErrorResponse(error, corsHeaders, "lalamove-webhook");',
    );
  });

  it("nao engole o evento: o catch nao responde 2xx nem finge sucesso", () => {
    expect(blocoCatch).not.toMatch(/status:\s*2\d\d/);
    expect(blocoCatch).not.toContain("success: true");
  });

  it("o detalhe vai para o log como texto, nao como objeto do erro", () => {
    expect(blocoCatch).toContain(
      'log.error("[lalamove-webhook] Webhook processing error:", {',
    );
    expect(blocoCatch).toContain(
      "message: error instanceof Error ? error.message : String(error),",
    );
    expect(src).not.toContain(
      'log.error("Webhook processing error", { error: error.message })',
    );
  });

  it("a assinatura HMAC e o 401 continuam antes de qualquer gravacao", () => {
    expect(compacto).toContain(
      'awaitverifyWebhookHmac(payload,signature,"LALAMOVE_API_SECRET"',
    );
    expect(src).toContain('JSON.stringify({ error: "Invalid signature" })');
    expect(src.indexOf("await verifyWebhookHmac(")).toBeLessThan(
      src.indexOf('"webhook_events_processed"'),
    );
  });

  it("a chave de idempotencia (etapa 139) segue deterministica e o marcador vem antes do switch", () => {
    expect(src).toContain('buildEventKey("lalamove", partesEvento)');
    expect(src.indexOf('"webhook_events_processed"')).toBeLessThan(
      src.indexOf("switch (eventType)"),
    );
  });

  it("o limite de taxa (429) continua antes da verificacao de assinatura", () => {
    expect(src).toContain(
      'checkRateLimitSafe(req, "lalamove-webhook", { maxRequests: 100, windowMs: 60_000, })',
    );
    expect(src).toContain("status: 429,");
    expect(src.indexOf("checkRateLimitSafe(req,")).toBeLessThan(
      src.indexOf("await verifyWebhookHmac("),
    );
  });
});
