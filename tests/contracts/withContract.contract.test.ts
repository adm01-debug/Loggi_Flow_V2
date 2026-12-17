/**
 * Teste de contrato do `withContract` (etapas 034 e 035).
 *
 * Prova que o codigo de `supabase/functions/_shared/` e importavel fora do Deno
 * (o shim de `Deno.env` cobre `cors.ts` e `logger.ts`) e que `withContract`
 * cumpre os casos de borda: `OPTIONS`, metodo errado, versao desconhecida,
 * `ContractFailure` do handler, 429 com `Retry-After` e excecao inesperada sem a
 * mensagem original no corpo.
 */
import { describe, expect, it, vi } from "vitest";
import { withContract } from "../../../supabase/functions/_shared/contracts/withContract.ts";
import { ContractFailure } from "../../../supabase/functions/_shared/contracts/errors.ts";
import { ok } from "../../../supabase/functions/_shared/contracts/respond.ts";

function req(metodo: string, headers: Record<string, string> = {}): Request {
  return new Request("https://exemplo.test/funcao", { method: metodo, headers });
}

async function hmac(segredo: string, corpo: string): Promise<string> {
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

describe("withContract", () => {
  it("responde o preflight OPTIONS sem chamar o handler", async () => {
    const handler = vi.fn(async () => new Response("nao deveria"));
    const edge = withContract({ name: "teste" }, handler);
    const resposta = await edge(
      req("OPTIONS", { origin: "https://loggi.gift.app.br" }),
    );
    expect(handler).not.toHaveBeenCalled();
    expect([200, 204]).toContain(resposta.status);
  });

  it("devolve 405 com Allow quando o metodo nao esta na lista", async () => {
    const edge = withContract({ name: "teste", methods: ["POST"] }, async () =>
      new Response("ok"),
    );
    const resposta = await edge(req("GET"));
    expect(resposta.status).toBe(405);
    expect(resposta.headers.get("Allow")).toBe("POST");
    const corpo = (await resposta.json()) as { code: string };
    expect(corpo.code).toBe("METHOD_NOT_ALLOWED");
  });

  it("devolve 400 quando a versao pedida nao existe", async () => {
    const edge = withContract({ name: "teste", versions: ["v1"] }, async () =>
      new Response("ok"),
    );
    const resposta = await edge(req("POST", { "x-contract-version": "v9" }));
    expect(resposta.status).toBe(400);
    const corpo = (await resposta.json()) as { code: string };
    expect(corpo.code).toBe("UNSUPPORTED_VERSION");
  });

  it("traduz ContractFailure no status do codigo, com fields", async () => {
    const edge = withContract({ name: "teste" }, async () => {
      throw new ContractFailure("VALIDATION_FAILED", "payload invalido", [
        { path: "peso", code: "too_small", message: "minimo 1" },
      ]);
    });
    const resposta = await edge(req("POST"));
    expect(resposta.status).toBe(422);
    const corpo = (await resposta.json()) as {
      code: string;
      fields: { path: string }[];
    };
    expect(corpo.code).toBe("VALIDATION_FAILED");
    expect(corpo.fields[0].path).toBe("peso");
  });

  it("devolve 429 com Retry-After quando o limiter informa o tempo", async () => {
    const edge = withContract({ name: "teste" }, async () => {
      throw new ContractFailure("RATE_LIMITED", "Muitas requisicoes.", [], 42);
    });
    const resposta = await edge(req("POST"));
    expect(resposta.status).toBe(429);
    expect(resposta.headers.get("Retry-After")).toBe("42");
  });

  it("esconde a mensagem original numa excecao inesperada", async () => {
    const edge = withContract({ name: "teste" }, async () => {
      throw new Error("conexao recusada em 10.0.0.7:5432");
    });
    const resposta = await edge(req("POST"));
    expect(resposta.status).toBe(500);
    const texto = await resposta.text();
    expect(texto).not.toContain("10.0.0.7");
    expect(texto).toContain("INTERNAL_ERROR");
  });

  it("acrescenta version e requestId ao corpo do ok()", async () => {
    const edge = withContract(
      { name: "teste" },
      async ({ req: r, version, requestId }) =>
        ok({ recebido: true }, r, { version, requestId }),
    );
    const resposta = await edge(req("POST"));
    const corpo = (await resposta.json()) as {
      data: { recebido: boolean };
      version: string;
    };
    expect(corpo.data.recebido).toBe(true);
    expect(corpo.version).toBe("v1");
    expect(resposta.headers.get("X-Contract-Version")).toBe("v1");
  });
});
