// Etapa 038 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: respostas
// gravadas, para o CI rodar sem rede.
//
// O que este spec acrescenta aos testes que ja existiam: as respostas saem de
// arquivo (`tests/fixtures/braspress/`) e passam pelo ADAPTADOR de verdade, com
// o `fetch` stubado. Se alguem mudar o caminho, o parse ou a normalizacao, a
// fixture para de casar aqui — antes de producao.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { braspressAdapter } from "../../supabase/functions/_shared/carrierRegistry";

const PASTA = join(process.cwd(), "tests/fixtures/braspress");

function lerFixture(nome: string): unknown {
  return JSON.parse(readFileSync(join(PASTA, nome), "utf8")) as unknown;
}

const PAYLOAD_COTACAO = {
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

const PAYLOAD_RASTREIO = {
  cnpjRemetente: "36835552000167",
  notaFiscal: "12345",
};

const denoStub = {
  env: {
    get: (chave: string) => {
      if (chave === "BRASPRESS_BASE_URL") return "https://api.braspress.test";
      if (chave === "BRASPRESS_USER") return "usuario-teste";
      if (chave === "BRASPRESS_PASS") return "senha-teste";
      return undefined;
    },
  },
};

function stubFetch(corpo: unknown, status = 200): ReturnType<typeof vi.fn> {
  const fn = vi.fn(async () =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "Content-Type": "application/json" },
    }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.stubGlobal("Deno", denoStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("braspress: fixtures de homologacao (etapa 038)", () => {
  it("cotação gravada volta no envelope com prazo e valor intactos", async () => {
    const fetchFake = stubFetch(lerFixture("cotacao.json"));

    const envelope = await braspressAdapter.execute("quote", PAYLOAD_COTACAO, {
      timeoutMs: 1_000,
    });

    expect(fetchFake).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFake.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/v1/cotacao/calcular/json");
    expect(init.method).toBe("POST");
    expect(envelope).toMatchObject({
      carrier: "braspress",
      operation: "quote",
      ok: true,
      data: { prazo: 3, valor: 42.5 },
    });
  });

  it("NF sem frete: timeline e fase sao lidas sem valor de frete no corpo", async () => {
    stubFetch(lerFixture("rastreio-nf-sem-frete.json"));

    const envelope = await braspressAdapter.execute("track", PAYLOAD_RASTREIO, {
      timeoutMs: 1_000,
    });

    const dados = envelope.data as {
      temTimeline: boolean;
      faseAtual: string | null;
      eventos: Array<{ descricao: string; data: { diaLocal: string } | null }>;
    };
    expect(envelope.ok).toBe(true);
    expect(dados.temTimeline).toBe(true);
    expect(dados.eventos.map((evento) => evento.descricao)).toEqual([
      "Encomenda na Origem (Braspress)",
      "Em Transito",
    ]);
    // 23:30 de 12/12 em Brasilia continua sendo 12/12 (etapa 037).
    expect(dados.eventos[1].data?.diaLocal).toBe("2026-12-12");
    expect(dados.faseAtual).toBe("transferencia");
  });

  it("NF entregue: fase atual entregue e eventos em ordem cronologica", async () => {
    stubFetch(lerFixture("rastreio-nf-entregue.json"));

    const envelope = await braspressAdapter.execute("track", PAYLOAD_RASTREIO, {
      timeoutMs: 1_000,
    });

    const dados = envelope.data as {
      faseAtual: string | null;
      statusAtual: string | null;
      eventos: Array<{ descricao: string; fase: string | null }>;
    };
    expect(dados.faseAtual).toBe("entregue");
    expect(dados.statusAtual).toBe("entregue");
    expect(dados.eventos.map((evento) => evento.fase)).toEqual([
      "coletado",
      "transferencia",
      "em_rota",
      "entregue",
    ]);
  });

  it("erro gravado vira credencial_recusada com mensagem em portugues", async () => {
    stubFetch(lerFixture("erro-credencial.json"), 401);

    const envelope = await braspressAdapter.execute("quote", PAYLOAD_COTACAO, {
      timeoutMs: 1_000,
    });

    expect(envelope.ok).toBe(false);
    expect(envelope.error).toMatchObject({ code: "credencial_recusada" });
    expect(envelope.error?.message).toContain("BRASPRESS_USER");
    expect(envelope.error?.message).toContain("BRASPRESS_PASS");
  });

  it("as quatro fixtures existem, sao JSON valido e nao apontam para a rede", () => {
    for (const nome of [
      "cotacao.json",
      "rastreio-nf-sem-frete.json",
      "rastreio-nf-entregue.json",
      "erro-credencial.json",
    ]) {
      const bruto = readFileSync(join(PASTA, nome), "utf8");
      expect(() => JSON.parse(bruto)).not.toThrow();
      // Fixture de homologacao e resposta gravada: URL no arquivo significaria
      // que o CI passaria a depender de rede para montar o caso.
      expect(bruto).not.toMatch(/https?:\/\//);
    }
  });
});