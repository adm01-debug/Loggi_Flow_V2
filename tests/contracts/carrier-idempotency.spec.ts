import { describe, expect, it, vi } from "vitest";
import { chaveDeEscrita, normalizarPayload } from "../../supabase/functions/_shared/carrierIdempotency";
import { routeCarrierRequest } from "../../supabase/functions/_shared/carrierGateway";
import type { CarrierEnvelope } from "../../supabase/functions/_shared/carrierAdapter";
import { DEFAULT_CARRIER_ADAPTERS } from "../../supabase/functions/_shared/carrierRegistry";

const adapters = DEFAULT_CARRIER_ADAPTERS;

function envelopeOk(): CarrierEnvelope<unknown> {
  return { ok: true, carrier: "rodonaves", operation: "book", data: { protocolo: "RTE-1" } } as CarrierEnvelope<unknown>;
}

describe("chaveDeEscrita (etapa 029)", () => {
  it("payload igual em ordem diferente de chaves gera a mesma chave", async () => {
    const a = await chaveDeEscrita({
      carrier: "rodonaves",
      operation: "book",
      payload: { peso: 1, destino: "SP" },
    });
    const b = await chaveDeEscrita({
      carrier: "rodonaves",
      operation: "book",
      payload: { destino: "SP", peso: 1 },
    });
    expect(a).toBe(b);
    expect(a.startsWith("gw:rodonaves:book:h:")).toBe(true);
  });

  it("payload diferente gera chave diferente", async () => {
    const a = await chaveDeEscrita({ carrier: "lalamove", operation: "book", payload: { peso: 1 } });
    const b = await chaveDeEscrita({ carrier: "lalamove", operation: "book", payload: { peso: 2 } });
    expect(a).not.toBe(b);
  });

  it("chave informada pelo chamador vence o hash do corpo", async () => {
    const chave = await chaveDeEscrita({
      carrier: "rodonaves",
      operation: "pickup",
      payload: { qualquer: true },
      informada: " clique-duplo-42 ",
    });
    expect(chave).toBe("gw:rodonaves:pickup:k:clique-duplo-42");
  });

  it("normalizarPayload descarta undefined e preserva null", () => {
    expect(normalizarPayload({ a: undefined, b: null })).toBe('{"b":null}');
    expect(normalizarPayload([1, undefined, 2])).toBe("[1,null,2]");
  });
});

describe("roteador com idempotencia (etapa 029)", () => {
  const pedido = {
    carrier: "rodonaves",
    operation: "book",
    payload: { peso: 1, destino: "SP" },
  };

  it("primeira escrita passa e a repetida com a mesma chave nao chama a transportadora", async () => {
    const usadas = new Set<string>();
    const guarda = vi.fn(async (chave: string) => {
      if (usadas.has(chave)) return { repetida: true as const };
      usadas.add(chave);
      return { repetida: false as const };
    });
    const execute = vi.fn(async () => envelopeOk());
    const adapter = adapters.find((a) => a.slug === "rodonaves")!;
    const comEspiao = [{ ...adapter, execute }];

    const primeira = await routeCarrierRequest({ adapters: comEspiao, body: pedido, idempotency: guarda });
    const segunda = await routeCarrierRequest({ adapters: comEspiao, body: pedido, idempotency: guarda });

    expect(primeira.status).toBe(200);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(segunda.status).toBe(409);
    expect(segunda.body).toMatchObject({ ok: false, code: "escrita_repetida" });
  });

  it("chave repetida com envelope guardado devolve o mesmo resultado (replay)", async () => {
    const guarda = vi.fn(async () => ({ repetida: true as const, envelope: envelopeOk() }));
    const adapter = adapters.find((a) => a.slug === "rodonaves")!;
    const execute = vi.fn(async () => envelopeOk());
    const resultado = await routeCarrierRequest({
      adapters: [{ ...adapter, execute }],
      body: pedido,
      idempotency: guarda,
    });
    expect(execute).not.toHaveBeenCalled();
    expect(resultado.status).toBe(200);
    expect(resultado.body).toMatchObject({ ok: true, idempotent_replay: true });
  });

  it("leitura (track) nunca e bloqueada por chave repetida", async () => {
    const guarda = vi.fn(async () => ({ repetida: true as const }));
    const adapter = adapters.find((a) => a.slug === "rodonaves")!;
    const execute = vi.fn(async () =>
      ({ ok: true, carrier: "rodonaves", operation: "track", data: {} }) as CarrierEnvelope<unknown>);
    const resultado = await routeCarrierRequest({
      adapters: [{ ...adapter, execute }],
      body: { carrier: "rodonaves", operation: "track", payload: { pedido: "1" }, idempotencyKey: "x" },
      idempotency: guarda,
    });
    expect(guarda).not.toHaveBeenCalled();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(resultado.status).toBe(200);
  });

  it("falha da guarda de idempotencia nao derruba a escrita", async () => {
    const guarda = vi.fn(async () => {
      throw new Error("banco fora");
    });
    const adapter = adapters.find((a) => a.slug === "rodonaves")!;
    const execute = vi.fn(async () => envelopeOk());
    const resultado = await routeCarrierRequest({
      adapters: [{ ...adapter, execute }],
      body: pedido,
      idempotency: guarda,
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(resultado.status).toBe(200);
  });
});
