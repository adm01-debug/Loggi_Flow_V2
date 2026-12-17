// Contrato do `carrier-gateway` (etapa 026 do plano de transportadoras).
//
// O que se mede aqui é o que o plano exige: um corpo só para toda
// transportadora, recusa antes de chamar quem não atende, e a queda de uma
// transportadora não contaminando as outras.
import { describe, expect, it, vi } from "vitest";
import {
  gatewayCatalog,
  routeCarrierRequest,
  statusForEnvelope,
} from "../../supabase/functions/_shared/carrierGateway";
import {
  defineCarrierAdapter,
  type CarrierAdapter,
} from "../../supabase/functions/_shared/carrierAdapter";
import {
  DEFAULT_CARRIER_ADAPTERS,
  frotaAdapter,
  lalamoveAdapter,
  melhorEnvioAdapter,
  rodonavesAdapter,
  totalExpressAdapter,
} from "../../supabase/functions/_shared/carrierRegistry";

function adaptadorFake(args: {
  slug: "rodonaves" | "lalamove";
  operacoes: readonly ("quote" | "track")[];
  handler?: (input: unknown, context: unknown) => Promise<unknown>;
}): CarrierAdapter {
  const handlers: Record<string, (input: unknown, context: unknown) => Promise<unknown>> = {};
  for (const operacao of args.operacoes) {
    handlers[operacao] = args.handler ??
      (async () => ({ data: { eco: operacao } }));
  }
  return defineCarrierAdapter({
    slug: args.slug,
    label: args.slug,
    operations: args.operacoes,
    handlers: handlers as never,
  });
}

describe("carrier-gateway: catálogo", () => {
  it("anuncia as seis transportadoras do plano com as operações de cada uma", () => {
    const catalogo = gatewayCatalog(DEFAULT_CARRIER_ADAPTERS);
    expect(catalogo.map((c) => c.slug)).toEqual([
      "rodonaves",
      "lalamove",
      "melhor-envio",
      "braspress",
      "total-express",
      "frota",
    ]);
    expect(catalogo[0].operations).toContain("quote");
    expect(catalogo[0].operations).toContain("proof");
    // Fatura não existe como ação em `rodonaves-api`: declarar aqui seria mentir
    // para a tela da etapa 035.
    expect(catalogo[0].operations).not.toContain("invoices");
  });

  it("transportadora sem integração instalada aparece no catálogo, mas sem operação", () => {
    expect(totalExpressAdapter.operations).toEqual([]);
    expect(frotaAdapter.operations).toEqual([]);
  });
});

describe("carrier-gateway: recusa antes de chamar", () => {
  it("recusa transportadora desconhecida e devolve quais são atendidas", async () => {
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"] })],
      body: { carrier: "correios", operation: "quote" },
    });

    expect(resultado.status).toBe(400);
    expect(resultado.body).toMatchObject({
      ok: false,
      code: "carrier_desconhecido",
      detail: { conhecidas: ["rodonaves"] },
    });
  });

  it("recusa operação fora do contrato", async () => {
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"] })],
      body: { carrier: "rodonaves", operation: "teleportar" },
    });

    expect(resultado.status).toBe(400);
    expect(resultado.body).toMatchObject({ code: "operacao_invalida" });
  });

  it("não chama handler de operação que o adaptador não declarou", async () => {
    const handler = vi.fn(async () => ({ data: { nunca: true } }));
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"], handler })],
      body: { carrier: "rodonaves", operation: "proof", payload: {} },
    });

    expect(handler).not.toHaveBeenCalled();
    expect(resultado.status).toBe(422);
    expect(resultado.body).toMatchObject({
      ok: false,
      carrier: "rodonaves",
      operation: "proof",
      error: { code: "operacao_nao_suportada", retryable: false },
    });
  });
});

describe("carrier-gateway: resposta por transportadora", () => {
  it("sucesso devolve envelope com carrier, raw e fetched_at", async () => {
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"] })],
      body: { carrier: "rodonaves", operation: "quote", payload: { cep: "01001000" } },
    });

    expect(resultado.status).toBe(200);
    expect(resultado.body).toMatchObject({
      carrier: "rodonaves",
      operation: "quote",
      ok: true,
      data: { eco: "quote" },
    });
    expect(resultado.body).toHaveProperty("fetched_at");
  });

  it("exceção do adaptador vira envelope ok:false, não resposta de outro formato", async () => {
    const handler = vi.fn(async () => {
      const erro = new Error("RTE fora do ar") as Error & { status?: number };
      erro.status = 503;
      throw erro;
    });
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"], handler })],
      body: { carrier: "rodonaves", operation: "quote" },
    });

    expect(resultado.status).toBe(502);
    expect(resultado.body).toMatchObject({
      ok: false,
      carrier: "rodonaves",
      data: null,
      error: { message: "RTE fora do ar", retryable: true, httpStatus: 503 },
    });
  });

  it("repassa dryRun ao adaptador", async () => {
    const handler = vi.fn(async (_input: unknown, context: unknown) => ({
      data: { contexto: context },
    }));
    const resultado = await routeCarrierRequest({
      adapters: [adaptadorFake({ slug: "rodonaves", operacoes: ["quote"], handler })],
      body: { carrier: "rodonaves", operation: "quote", dryRun: true },
    });

    expect(resultado.body).toMatchObject({ data: { contexto: { dryRun: true } } });
  });
});

describe("carrier-gateway: status por tipo de falha", () => {
  const envelope = (erro: Record<string, unknown>) => ({
    carrier: "rodonaves" as const,
    operation: "quote" as const,
    ok: false,
    data: null,
    error: {
      message: "x",
      retryable: false,
      ...erro,
    } as never,
    raw: null,
    fetched_at: "2026-12-09T00:00:00.000Z",
    latency_ms: 0,
  });

  it("limite da transportadora vira 429 do gateway", () => {
    expect(statusForEnvelope(envelope({ code: "http_429", httpStatus: 429, retryable: true }))).toBe(429);
  });

  it("tempo esgotado vira 504", () => {
    expect(statusForEnvelope(envelope({ code: "tempo_esgotado" }))).toBe(504);
  });

  it("pedido recusado pela transportadora vira 422, nunca 401", () => {
    expect(statusForEnvelope(envelope({ code: "http_400", httpStatus: 400 }))).toBe(422);
    expect(statusForEnvelope(envelope({ code: "http_401", httpStatus: 401 }))).toBe(422);
  });
});

describe("carrier-gateway: queda isolada por transportadora", () => {
  it("circuito aberto de uma não impede a outra", async () => {
    const rodonaves = adaptadorFake({ slug: "rodonaves", operacoes: ["quote"] });
    const lalamove = adaptadorFake({ slug: "lalamove", operacoes: ["quote"] });

    const breaker = async (slug: string, call: () => Promise<never>) => {
      if (slug === "rodonaves") throw new Error("Circuito aberto");
      return call();
    };

    const caiu = await routeCarrierRequest({
      adapters: [rodonaves, lalamove],
      body: { carrier: "rodonaves", operation: "quote" },
      breaker: breaker as never,
    });
    expect(caiu.status).toBe(503);
    expect(caiu.body).toMatchObject({ error: { code: "circuito_aberto", retryable: true } });

    const seguiu = await routeCarrierRequest({
      adapters: [rodonaves, lalamove],
      body: { carrier: "lalamove", operation: "quote" },
      breaker: breaker as never,
    });
    expect(seguiu.status).toBe(200);
    expect(seguiu.body).toMatchObject({ carrier: "lalamove", ok: true });
  });
});

describe("carrier-gateway: registro de repasse", () => {
  it("Lalamove exige orderId no rastreio antes de chamar a edge", async () => {
    const resultado = await lalamoveAdapter.execute("track", {});
    expect(resultado.ok).toBe(false);
    expect(resultado.error).toMatchObject({ code: "pedido_sem_id" });
  });

  it("Melhor Envio declara as operações que têm ação na edge", () => {
    expect(melhorEnvioAdapter.operations).toEqual(["quote", "book", "track", "cancel"]);
  });

  it("Rodonaves declara coleta e comprovante", () => {
    expect(rodonavesAdapter.operations).toContain("pickup");
    expect(rodonavesAdapter.operations).toContain("proof");
    expect(rodonavesAdapter.operations).toContain("coverage");
  });
});
