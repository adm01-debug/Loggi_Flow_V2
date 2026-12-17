// Perfil de tempo e retentativa por transportadora — etapa 030 do
// PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// O que se mede: leitura repete em instabilidade com backoff crescente e
// limitado; escrita nunca repete; o envelope diz quantas tentativas houve; e o
// gateway usa o perfil sem mudar o formato da resposta.
import { describe, expect, it, vi } from "vitest";
import {
  atrasoMs,
  deveRepetir,
  executarComPerfil,
  perfilDe,
  PERFIS_RETENTATIVA,
  podeRepetir,
} from "../../supabase/functions/_shared/carrierRetry";
import {
  createCarrierEnvelope,
  defineCarrierAdapter,
  type CarrierEnvelope,
  type CarrierError,
} from "../../supabase/functions/_shared/carrierAdapter";
import { routeCarrierRequest } from "../../supabase/functions/_shared/carrierGateway";

const instavel: CarrierError = {
  code: "http_503",
  message: "RTE indisponível",
  retryable: true,
  httpStatus: 503,
};

function envelopeComErro(
  erro: CarrierError,
  latencyMs = 100,
): CarrierEnvelope<unknown> {
  return createCarrierEnvelope({
    carrier: "rodonaves",
    operation: "quote",
    error: erro,
    latencyMs,
  });
}

function envelopeOk(latencyMs = 80): CarrierEnvelope<unknown> {
  return createCarrierEnvelope({
    carrier: "rodonaves",
    operation: "quote",
    data: { preco: 42 },
    latencyMs,
  });
}

describe("carrier-retry: perfis", () => {
  it("cada transportadora tem perfil próprio", () => {
    expect(perfilDe("rodonaves").attempts).toBe(3);
    expect(perfilDe("melhor-envio").timeoutMs).toBeGreaterThan(
      perfilDe("lalamove").timeoutMs,
    );
    expect(Object.keys(PERFIS_RETENTATIVA)).toHaveLength(6);
  });

  it("frota não repete (não tem edge externa)", () => {
    expect(perfilDe("frota").attempts).toBe(1);
  });

  it("só leitura pode repetir", () => {
    expect(podeRepetir("quote")).toBe(true);
    expect(podeRepetir("track")).toBe(true);
    expect(podeRepetir("coverage")).toBe(true);
    expect(podeRepetir("invoices")).toBe(true);
    for (const escrita of ["book", "pickup", "cancel", "proof"] as const) {
      expect(podeRepetir(escrita)).toBe(false);
    }
  });
});

describe("carrier-retry: quando repetir", () => {
  const perfil = perfilDe("rodonaves");

  it("repete erro de instabilidade enquanto houver tentativa", () => {
    expect(
      deveRepetir({
        envelope: envelopeComErro(instavel),
        operation: "quote",
        tentativa: 1,
        perfil,
      }),
    ).toBe(true);
  });

  it("para ao esgotar o perfil", () => {
    expect(
      deveRepetir({
        envelope: envelopeComErro(instavel),
        operation: "quote",
        tentativa: perfil.attempts,
        perfil,
      }),
    ).toBe(false);
  });

  it("nunca repete escrita, mesmo com erro de instabilidade", () => {
    expect(
      deveRepetir({
        envelope: envelopeComErro(instavel),
        operation: "pickup",
        tentativa: 1,
        perfil,
      }),
    ).toBe(false);
  });

  it("não repete sucesso, erro de pedido nem circuito aberto", () => {
    expect(
      deveRepetir({ envelope: envelopeOk(), operation: "quote", tentativa: 1, perfil }),
    ).toBe(false);
    expect(
      deveRepetir({
        envelope: envelopeComErro({
          code: "http_400",
          message: "payload inválido",
          retryable: false,
          httpStatus: 400,
        }),
        operation: "quote",
        tentativa: 1,
        perfil,
      }),
    ).toBe(false);
    expect(
      deveRepetir({
        envelope: envelopeComErro({
          code: "circuito_aberto",
          message: "Circuito aberto",
          retryable: true,
        }),
        operation: "quote",
        tentativa: 1,
        perfil,
      }),
    ).toBe(false);
  });
});

describe("carrier-retry: backoff", () => {
  const perfil = perfilDe("rodonaves");

  it("dobra a cada tentativa", () => {
    expect(atrasoMs(1, perfil, 0)).toBe(300);
    expect(atrasoMs(2, perfil, 0)).toBe(600);
    expect(atrasoMs(3, perfil, 0)).toBe(1200);
  });

  it("respeita o teto do perfil", () => {
    expect(atrasoMs(10, perfil, 0)).toBe(perfil.maxDelayMs);
    expect(atrasoMs(10, perfil, 7)).toBeGreaterThanOrEqual(perfil.maxDelayMs);
    expect(atrasoMs(10, perfil, 7)).toBeLessThanOrEqual(perfil.maxDelayMs * 1.25);
  });

  it("perfil sem espera devolve zero", () => {
    expect(atrasoMs(1, perfilDe("frota"), 0)).toBe(0);
  });
});

describe("carrier-retry: execução com perfil", () => {
  it("sucesso na primeira tentativa não espera", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const execute = vi.fn(async () => envelopeOk(90));

    const resultado = await executarComPerfil({
      slug: "rodonaves",
      operation: "quote",
      execute,
      sleep,
    });

    expect(resultado.ok).toBe(true);
    expect(resultado.attempts).toBe(1);
    expect(resultado.latency_ms).toBe(90);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("repete leitura instável e soma a latência das tentativas", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const execute = vi
      .fn<() => Promise<CarrierEnvelope<unknown>>>()
      .mockResolvedValueOnce(envelopeComErro(instavel, 100))
      .mockResolvedValueOnce(envelopeOk(80));

    const resultado = await executarComPerfil({
      slug: "rodonaves",
      operation: "track",
      execute,
      sleep,
      semente: 0,
    });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    // Backoff base do perfil da Rodonaves (300ms) + jitter de até 25%.
    expect(sleep.mock.calls[0]?.[0]).toBeGreaterThanOrEqual(300);
    expect(sleep.mock.calls[0]?.[0]).toBeLessThanOrEqual(375);
    expect(resultado.ok).toBe(true);
    expect(resultado.attempts).toBe(2);
    expect(resultado.latency_ms).toBe(180);
  });

  it("escrita instável devolve a primeira resposta sem repetir", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const execute = vi.fn(async () => envelopeComErro(instavel, 150));

    const resultado = await executarComPerfil({
      slug: "rodonaves",
      operation: "pickup",
      execute,
      sleep,
    });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(resultado.ok).toBe(false);
    expect(resultado.attempts).toBe(1);
  });

  it("esgotado o perfil, devolve o último erro", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const execute = vi.fn(async () => envelopeComErro(instavel, 50));

    const resultado = await executarComPerfil({
      slug: "rodonaves",
      operation: "quote",
      execute,
      sleep,
    });

    expect(execute).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(resultado.ok).toBe(false);
    expect(resultado.attempts).toBe(3);
    expect(resultado.latency_ms).toBe(150);
  });

  it("usa o timeout do perfil, mas respeita o do chamador", async () => {
    const visto: number[] = [];
    const execute = async (timeoutMs: number) => {
      visto.push(timeoutMs);
      return envelopeOk();
    };

    await executarComPerfil({ slug: "melhor-envio", operation: "quote", execute });
    expect(visto).toEqual([perfilDe("melhor-envio").timeoutMs]);

    visto.length = 0;
    await executarComPerfil({
      slug: "melhor-envio",
      operation: "quote",
      timeoutMs: 5_000,
      execute,
    });
    expect(visto).toEqual([5_000]);
  });
});

describe("carrier-retry: gateway usa o perfil", () => {
  it("cotação instável é repetida e a resposta volta 200", async () => {
    let chamadas = 0;
    const adaptador = defineCarrierAdapter({
      slug: "rodonaves",
      label: "Rodonaves",
      operations: ["quote"],
      handlers: {
        quote: async () => {
          chamadas += 1;
          if (chamadas === 1) {
            const erro = new Error("RTE indisponível") as Error & { status?: number };
            erro.status = 503;
            throw erro;
          }
          return { data: { preco: 42 }, raw: { preco: 42 } };
        },
      },
    });

    const resultado = await routeCarrierRequest({
      adapters: [adaptador],
      body: { carrier: "rodonaves", operation: "quote", payload: {} },
      retry: { sleep: async () => {} },
    });

    expect(chamadas).toBe(2);
    expect(resultado.status).toBe(200);
    expect(resultado.body).toMatchObject({ ok: true, carrier: "rodonaves", attempts: 2 });
  });

  it("coleta instável não é repetida no gateway", async () => {
    let chamadas = 0;
    const adaptador = defineCarrierAdapter({
      slug: "rodonaves",
      label: "Rodonaves",
      operations: ["pickup"],
      handlers: {
        pickup: async () => {
          chamadas += 1;
          const erro = new Error("RTE indisponível") as Error & { status?: number };
          erro.status = 503;
          throw erro;
        },
      },
    });

    const resultado = await routeCarrierRequest({
      adapters: [adaptador],
      body: { carrier: "rodonaves", operation: "pickup", payload: {} },
      retry: { sleep: async () => {} },
    });

    expect(chamadas).toBe(1);
    expect(resultado.status).toBe(502);
    expect(resultado.body).toMatchObject({ ok: false, attempts: 1 });
  });
});