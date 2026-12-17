import { describe, expect, it, vi } from "vitest";
import {
  CARRIER_OPERATIONS,
  createCarrierEnvelope,
  defineCarrierAdapter,
  isRetryableStatus,
  normalizeCarrierError,
} from "../../supabase/functions/_shared/carrierAdapter";

const cotacao = { valor: 123.45, prazo: 3 };

function adaptadorSimples() {
  return defineCarrierAdapter({
    slug: "rodonaves",
    label: "Rodonaves",
    operations: ["quote", "track"],
    handlers: {
      quote: async () => ({ data: cotacao, raw: { resposta: "crua" } }),
      track: async () => ({ data: { status: "em_transito" } }),
    },
  });
}

describe("contrato CarrierAdapter (etapa 025)", () => {
  it("declara as oito operações do plano", () => {
    expect(CARRIER_OPERATIONS).toEqual([
      "quote",
      "book",
      "pickup",
      "track",
      "proof",
      "cancel",
      "coverage",
      "invoices",
    ]);
  });

  it("recusa adaptador que declara operação sem handler", () => {
    expect(() =>
      defineCarrierAdapter({
        slug: "lalamove",
        label: "Lalamove",
        operations: ["quote", "book"],
        handlers: { quote: async () => ({ data: cotacao }) },
      }),
    ).toThrow(/book/);
  });

  it("recusa handler de operação não declarada", () => {
    expect(() =>
      defineCarrierAdapter({
        slug: "lalamove",
        label: "Lalamove",
        operations: ["quote"],
        handlers: {
          quote: async () => ({ data: cotacao }),
          cancel: async () => ({ data: null }),
        },
      }),
    ).toThrow(/cancel/);
  });

  it("responde com carrier, raw e fetched_at em toda operação", async () => {
    const resposta = await adaptadorSimples().execute("quote", {});

    expect(resposta.ok).toBe(true);
    expect(resposta.data).toEqual(cotacao);
    expect(resposta.carrier).toBe("rodonaves");
    expect(resposta.operation).toBe("quote");
    expect(resposta.raw).toEqual({ resposta: "crua" });
    expect(Number.isNaN(Date.parse(resposta.fetched_at))).toBe(false);
    expect(resposta.latency_ms).toBeGreaterThanOrEqual(0);
    expect(resposta.error).toBeNull();
  });

  it("responde operação não suportada sem chamar handler", async () => {
    const adaptador = adaptadorSimples();
    const resposta = await adaptador.execute("book", {});

    expect(adaptador.supports("book")).toBe(false);
    expect(adaptador.supports("quote")).toBe(true);
    expect(resposta.ok).toBe(false);
    expect(resposta.error?.code).toBe("operacao_nao_suportada");
    expect(resposta.error?.retryable).toBe(false);
    expect(resposta.data).toBeNull();
  });

  it("transforma exceção do handler em erro do contrato", async () => {
    const adaptador = defineCarrierAdapter({
      slug: "melhor-envio",
      label: "Melhor Envio",
      operations: ["quote"],
      handlers: {
        quote: async () => {
          throw Object.assign(new Error("gateway timeout"), { status: 504 });
        },
      },
    });

    const resposta = await adaptador.execute("quote", {});

    expect(resposta.ok).toBe(false);
    expect(resposta.data).toBeNull();
    expect(resposta.error).toMatchObject({
      message: "gateway timeout",
      httpStatus: 504,
      retryable: true,
      code: "http_504",
    });
  });

  it("só marca como repetível o que pode melhorar na repetição", () => {
    expect(isRetryableStatus(429)).toBe(true);
    expect(isRetryableStatus(408)).toBe(true);
    expect(isRetryableStatus(500)).toBe(true);
    expect(isRetryableStatus(400)).toBe(false);
    expect(isRetryableStatus(404)).toBe(false);
    expect(isRetryableStatus(undefined)).toBe(false);

    expect(normalizeCarrierError("sem rede")).toMatchObject({
      code: "erro_desconhecido",
      message: "sem rede",
      retryable: false,
    });
  });

  it("carimba request_id quando o gateway informa", async () => {
    const resposta = await adaptadorSimples().execute("track", {}, {
      requestId: "req-1",
    });

    expect(resposta.request_id).toBe("req-1");
  });

  it("mantém data nula quando há erro mesmo com payload", () => {
    const envelope = createCarrierEnvelope({
      carrier: "frota",
      operation: "track",
      data: { status: "x" },
      error: { code: "falha", message: "falha", retryable: true },
      raw: { resposta: "crua" },
    });

    expect(envelope.ok).toBe(false);
    expect(envelope.data).toBeNull();
    expect(envelope.raw).toEqual({ resposta: "crua" });
  });

  it("abortar a chamada vira erro do contrato, não exceção solta", async () => {
    const adaptador = defineCarrierAdapter({
      slug: "total-express",
      label: "Total Express",
      operations: ["track"],
      handlers: {
        track: vi.fn(async () => {
          throw Object.assign(new Error("abortado"), { status: 499 });
        }),
      },
    });

    const resposta = await adaptador.execute("track", {});

    expect(resposta.ok).toBe(false);
    expect(resposta.error?.code).toBe("http_499");
  });
});
