import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { semEspaco } from "./_fonte";

const EDGE = join(
  process.cwd(),
  "supabase/functions/nexus-webhook-receiver/index.ts",
);
const src = readFileSync(EDGE, "utf8");

// `fim` string = indice puro; `fim` RegExp = inicio da linha que casa (o bloco
// termina em `\n});` na main, mas o handler exportado fecha com `\n};`).
function entre(inicio: string, fim: string | RegExp): string {
  const i = src.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  let j = -1;
  if (typeof fim === "string") {
    j = src.indexOf(fim, i);
  } else {
    const re = new RegExp(fim.source, "gm");
    re.lastIndex = i;
    j = re.exec(src)?.index ?? -1;
  }
  expect(j).toBeGreaterThan(i);
  return src.slice(i, j);
}

const blocoCatch = entre("  } catch (error: any) {", /^\};?$/m);

describe("nexus-webhook-receiver: erro generico na resposta ao webhook", () => {
  it("a resposta de erro nao carrega a mensagem interna", () => {
    expect(src).not.toContain("error: error.message");
    expect(blocoCatch).not.toContain("success: false");
    expect(blocoCatch).not.toContain("error.message })");
  });

  it("o catch usa o helper da etapa 164, mantendo 500 para haver reenvio", () => {
    expect(blocoCatch).toContain(
      'return internalErrorResponse(error, headers, "nexus-webhook-receiver");',
    );
  });

  it("nao engole o evento: o catch nao responde 2xx nem finge sucesso", () => {
    expect(blocoCatch).not.toMatch(/status:\s*2\d\d/);
    expect(blocoCatch).not.toContain("success: true");
  });

  it("o detalhe vai para o log como texto, nao como objeto do erro", () => {
    // `semEspaco` porque o prettier do pre-commit troca aspa simples por dupla e
    // reparte a chamada em varias linhas: a asseracao literal ficava vermelha por
    // reformatacao, sem o comportamento ter mudado.
    expect(semEspaco(blocoCatch)).toContain(
      semEspaco(
        "log.error('[nexus-webhook-receiver] Webhook processing error:',{",
      ),
    );
    expect(blocoCatch).toContain(
      "message: error instanceof Error ? error.message : String(error),",
    );
    expect(src).not.toContain("log.error('Webhook processing error:', error)");
  });

  it("a assinatura HMAC e o 401 continuam antes de qualquer processamento", () => {
    expect(src).toContain(
      'await verifyWebhookHmac(raw, signature, "NEXUS_WEBHOOK_SECRET")',
    );
    expect(src).toContain('JSON.stringify({ error: "Invalid signature" })');
    expect(src.indexOf("await verifyWebhookHmac(")).toBeLessThan(
      src.indexOf("claimIdempotencyKey("),
    );
  });

  it("a chave de idempotencia (etapa 140) segue deterministica e antes do invoke", () => {
    expect(src).toContain("buildEventKey(");
    expect(src).toContain(
      "claimIdempotencyKey(eventKey.provider, eventKey.id)",
    );
    expect(src.indexOf("claimIdempotencyKey(")).toBeLessThan(
      src.indexOf("await invokeFunction("),
    );
  });

  it("o limite de taxa (429) continua no inicio do handler", () => {
    // Idem: o prettier reparte o objeto de opcoes em varias linhas e acrescenta a
    // virgula final. O que este contrato trava e a chamada com 200/60s antes do HMAC.
    expect(semEspaco(src)).toMatch(
      /checkRateLimitSafe\(req,"nexus-webhook-receiver",\{maxRequests:200,windowMs:60_000,?\}\)/,
    );
    expect(semEspaco(src)).toContain(
      semEspaco('JSON.stringify({ error: "rate_limited" })'),
    );
    expect(src.indexOf("checkRateLimitSafe(req,")).toBeLessThan(
      src.indexOf("await verifyWebhookHmac("),
    );
  });
});

describe("nexus-webhook-receiver: falhas de negocio no envelope de erro (etapa 044)", () => {
  // Antes desta etapa as quatro saidas devolviam 200 com `success:false`, e o
  // gateway do outro lado lia "entregue" e parava de reenviar.
  it("nao responde nenhuma falha de negocio com success:false", () => {
    expect(src).not.toContain("success: false");
  });

  it.each([
    ['"No text or remoteJid"', "VALIDATION_FAILED"],
    ['"Invalid phone"', "VALIDATION_FAILED"],
    ['"Carrier not found"', "NOT_FOUND"],
    ['"No pending quote"', "CONFLICT"],
  ])("a falha %s vira ContractFailure %s pelo fail()", (mensagem, codigo) => {
    expect(semEspaco(src)).toContain(
      semEspaco(`new ContractFailure("${codigo}", ${mensagem}`),
    );
    expect(semEspaco(src)).toContain(
      semEspaco("return fail(new ContractFailure("),
    );
  });

  it("o catalogo de codigos conhece 404 e 409", () => {
    const catalogo = readFileSync(
      join(process.cwd(), "supabase/functions/_shared/contracts/errorCodes.ts"),
      "utf8",
    );
    expect(catalogo).toMatch(/NOT_FOUND:\s*404/);
    expect(catalogo).toMatch(/CONFLICT:\s*409/);
  });

  it("libera a chave de idempotencia nas 4 falhas e nos 2 caminhos do gateway (6 no total)", () => {
    expect(
      src.match(/liberarChaveIdempotencia\(supabaseClient, idem\.key\)/g) ?? [],
    ).toHaveLength(6);
  });
});
