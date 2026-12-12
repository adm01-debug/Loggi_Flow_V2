// Adaptador Braspress no contrato comum — etapas 030, 032, 036 e 037 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
//
// Aqui se prova o encaixe: o corpo de erro da Braspress vira mensagem em
// portugues no envelope, o rastreio v3 vira timeline canonica em `data` (com o
// JSON original preservado em `raw`) e `BRASPRESS_ENV` decide a credencial.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { braspressAdapter } from "../../supabase/functions/_shared/carrierRegistry";

const AMBIENTE_BASE: Record<string, string> = {
  BRASPRESS_BASE_URL: "https://api.braspress.test",
  BRASPRESS_USER: "usuario-prd",
  BRASPRESS_PASS: "senha-prd",
};

let ambiente: Record<string, string> = {};

/** `Deno.env` de mentira com o ambiente do teste; lido toda vez, sem cache. */
beforeEach(() => {
  ambiente = { ...AMBIENTE_BASE };
  vi.stubGlobal("Deno", { env: { get: (chave: string) => ambiente[chave] } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface RespostaFake {
  status?: number;
  body?: unknown;
}

function comFetchDe(resposta: RespostaFake) {
  let ultimaRequisicao: Request | null = null;
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    ultimaRequisicao = new Request(input, init);
    return new Response(JSON.stringify(resposta.body ?? {}), {
      status: resposta.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fn);
  return { fn, requisicao: () => ultimaRequisicao };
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

describe("Braspress: erro HTTP traduzido (etapa 030)", () => {
  it("400 com corpo da doc vira mensagem em portugues, nao 'respondeu 400'", async () => {
    comFetchDe({
      status: 400,
      body: {
        statusCode: 400,
        message: "CEP destino sem cobertura",
        dateTime: "2026-12-12T10:00:00",
        errorList: null,
      },
    });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe("payload_invalido");
    expect(envelope.error?.httpStatus).toBe(400);
    expect(envelope.error?.retryable).toBe(false);
    expect(envelope.error?.message).toContain("nao atende o CEP de destino");
  });

  it("401 aponta a credencial e nao convida a repetir", async () => {
    comFetchDe({
      status: 401,
      body: { statusCode: 401, message: "Authentication failed" },
    });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.error?.code).toBe("credencial_recusada");
    expect(envelope.error?.message).toContain("BRASPRESS_USER");
    expect(envelope.error?.retryable).toBe(false);
  });

  it("corpo de erro sem message continua explicando o status", async () => {
    comFetchDe({ status: 503, body: { nada: "aqui" } });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.error?.code).toBe("transportadora_indisponivel");
    expect(envelope.error?.retryable).toBe(true);
    expect(envelope.error?.message).toContain("503");
  });
});

describe("Braspress: rastreio normalizado (etapas 036/037)", () => {
  it("v3 vira timeline canonica em data e mantem o JSON em raw", async () => {
    const conhecimento = {
      statusEntrega: "EM_TRANSITO",
      timeline: [
        { descricao: "Em Transito", data: "12/12/2026 23:30" },
        { descricao: "Encomenda na Origem (Braspress)", data: "11/12/2026 18:00" },
      ],
    };
    comFetchDe({ body: { conhecimentos: [conhecimento] } });

    const envelope = await braspressAdapter.execute(
      "track",
      { cnpj: "36835552000167", notaFiscal: "12345" },
      { timeoutMs: 1_000 },
    );

    expect(envelope.ok).toBe(true);
    expect(envelope.data).toMatchObject({
      temTimeline: true,
      faseAtual: "transferencia",
    });
    const timeline = envelope.data as {
      eventos: Array<{ descricao: string; data: { diaLocal: string } | null }>;
    };
    expect(timeline.eventos.map((evento) => evento.descricao)).toEqual([
      "Encomenda na Origem (Braspress)",
      "Em Transito",
    ]);
    expect(timeline.eventos[1].data?.diaLocal).toBe("2026-12-12");
    expect(envelope.raw).toEqual({ conhecimentos: [conhecimento] });
  });

  it("corpo que nao parece conhecimento Braspress segue cru (sem regressao)", async () => {
    comFetchDe({ body: { ok: true, data: { eventos: [] } } });

    const envelope = await braspressAdapter.execute(
      "track",
      { cnpj: "36835552000167", numeroPedido: "PED123" },
      { timeoutMs: 1_000 },
    );

    expect(envelope.ok).toBe(true);
    expect(envelope.data).toEqual({ ok: true, data: { eventos: [] } });
  });
});

describe("Braspress: ambiente explicito (etapa 032)", () => {
  it("sem BRASPRESS_ENV a chamada e de producao e o envelope diz 'prd'", async () => {
    const { requisicao } = comFetchDe({ body: { prazo: 3, valor: 42.5 } });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.environment).toBe("prd");
    expect(envelope.ok).toBe(true);
    expect(requisicao()?.headers.get("Authorization")).toBe(
      `Basic ${btoa("usuario-prd:senha-prd")}`,
    );
  });

  it("BRASPRESS_ENV=hml usa o par de homologacao e o envelope diz 'hml'", async () => {
    ambiente = {
      ...AMBIENTE_BASE,
      BRASPRESS_ENV: "hml",
      BRASPRESS_USER_HML: "usuario-hml",
      BRASPRESS_PASS_HML: "senha-hml",
    };
    const { requisicao } = comFetchDe({ body: { prazo: 3, valor: 42.5 } });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.environment).toBe("hml");
    expect(requisicao()?.headers.get("Authorization")).toBe(
      `Basic ${btoa("usuario-hml:senha-hml")}`,
    );
  });

  it("hml sem credencial de homologacao falha em vez de usar producao", async () => {
    ambiente = { ...AMBIENTE_BASE, BRASPRESS_ENV: "hml" };
    const { fn } = comFetchDe({ body: { prazo: 3 } });

    const envelope = await braspressAdapter.execute("quote", COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe("credencial_ausente");
    expect(envelope.error?.message).toContain("BRASPRESS_USER_HML");
    expect(fn).not.toHaveBeenCalled();
  });
});