// `Retry-After` no limite de taxa — etapa 028 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
//
// O que se mede: quando a transportadora responde 429 dizendo quanto esperar, é
// essa espera que vale (não o backoff calculado aqui), ela fica visível na
// mensagem do envelope e uma espera acima do teto do gateway não seguram a
// resposta.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  atrasoDaProxima,
  executarComPerfil,
  perfilDe,
  TETO_RETRY_AFTER_MS,
} from "../../supabase/functions/_shared/carrierRetry";
import {
  createCarrierEnvelope,
  type CarrierEnvelope,
  type CarrierError,
} from "../../supabase/functions/_shared/carrierAdapter";
import { braspressAdapter } from "../../supabase/functions/_shared/carrierRegistry";

const AMBIENTE_BASE: Record<string, string> = {
  BRASPRESS_BASE_URL: "https://api.braspress.test",
  BRASPRESS_USER: "usuario-prd",
  BRASPRESS_PASS: "senha-prd",
};

let ambiente: Record<string, string> = {};

beforeEach(() => {
  ambiente = { ...AMBIENTE_BASE };
  vi.stubGlobal("Deno", { env: { get: (chave: string) => ambiente[chave] } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function comFetch429(headers: Record<string, string>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(JSON.stringify({ statusCode: 429, message: "Limite de requisicoes" }), {
        status: 429,
        headers: { "Content-Type": "application/json", ...headers },
      }),
    ),
  );
}

const COTACAO = {
  cnpjRemetente: "36835552000167",
  cnpjDestinatario: "11222333000181",
  tipoFrete: 1,
  cepOrigem: "01310100",
  cepDestino: "20040020",
  vlrMercadoria: 1500,
  peso: 50,
  volumes: 10,
  cubagem: [{ comprimento: 0.67, largura: 0.67, altura: 0.46, volumes: 10 }],
};

describe("429 com Retry-After (etapa 028)", () => {
  it("header em segundos vira retryAfterMs e aparece na mensagem", async () => {
    comFetch429({ "Retry-After": "3" });

    const envelope = await braspressAdapter.execute("quote", COTACAO, { timeoutMs: 1_000 });

    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe("limite_excedido");
    expect(envelope.error?.retryAfterMs).toBe(3000);
    expect(envelope.error?.message).toContain("3 s");
  });

  it("sem header o envelope nao inventa espera", async () => {
    comFetch429({});

    const envelope = await braspressAdapter.execute("quote", COTACAO, { timeoutMs: 1_000 });

    expect(envelope.error?.code).toBe("limite_excedido");
    expect(envelope.error?.retryAfterMs).toBeUndefined();
  });

  it("header em data HTTP tambem e lido", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    comFetch429({ "Retry-After": "Sun, 13 Dec 2026 12:00:02 GMT" });

    const envelope = await braspressAdapter.execute("quote", COTACAO, { timeoutMs: 1_000 });

    expect(envelope.error?.retryAfterMs).toBe(2000);
  });
});

describe("espera da transportadora no perfil de retentativa (etapa 028)", () => {
  const perfil = perfilDe("braspress");

  it("usa a espera pedida no lugar do backoff", () => {
    expect(
      atrasoDaProxima({ tentativa: 1, perfil, retryAfterMs: 1200 }),
    ).toBe(1200);
  });

  it("espera acima do teto e cortada no teto", () => {
    expect(atrasoDaProxima({ tentativa: 1, perfil, retryAfterMs: 60_000 })).toBe(
      TETO_RETRY_AFTER_MS,
    );
  });

  it("sem espera pedida continua o backoff exponencial", () => {
    const comBackoff = atrasoDaProxima({ tentativa: 1, perfil });
    expect(comBackoff).toBeGreaterThanOrEqual(perfil.baseDelayMs);
    expect(comBackoff).toBeLessThanOrEqual(perfil.baseDelayMs * 1.25);
  });

  function envelope429(retryAfterMs?: number): CarrierEnvelope<unknown> {
    const erro: CarrierError = {
      code: "limite_excedido",
      message: "limite de taxa",
      retryable: true,
      httpStatus: 429,
      ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
    };
    return createCarrierEnvelope({
      carrier: "braspress",
      operation: "quote",
      error: erro,
      latencyMs: 10,
    });
  }

  it("repetiu depois da espera pedida", async () => {
    const sleep = vi.fn(async () => {});
    let chamadas = 0;

    const envelope = await executarComPerfil({
      slug: "braspress",
      operation: "quote",
      execute: async () => {
        chamadas += 1;
        return chamadas === 1 ? envelope429(1200) : envelopeOk();
      },
      sleep,
    });

    expect(sleep).toHaveBeenCalledWith(1200);
    expect(envelope.ok).toBe(true);
    expect(envelope.attempts).toBe(2);
  });

  it("espera acima do teto nao repete: devolve o limite para quem chamou", async () => {
    const sleep = vi.fn(async () => {});

    const envelope = await executarComPerfil({
      slug: "braspress",
      operation: "quote",
      execute: async () => envelope429(60_000),
      sleep,
    });

    expect(sleep).not.toHaveBeenCalled();
    expect(envelope.ok).toBe(false);
    expect(envelope.attempts).toBe(1);
    expect(envelope.error?.retryAfterMs).toBe(60_000);
  });

  function envelopeOk(): CarrierEnvelope<unknown> {
    return createCarrierEnvelope({
      carrier: "braspress",
      operation: "quote",
      data: { idCotacao: 1 },
      latencyMs: 10,
    });
  }
});
