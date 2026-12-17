// Suíte comum de adaptadores — etapa 036 do PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// Os mesmos casos rodam para todo adaptador registrado, sem rede: o `fetch` é
// stubado e as respostas são fixtures escritas à mão. Um adaptador novo passa
// por aqui antes do merge; se o formato do envelope, a tradução de erro ou a
// recusa de operação mudarem, o teste quebra aqui e não em produção.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CARRIER_OPERATIONS,
  type CarrierAdapter,
  type CarrierOperation,
} from "../../supabase/functions/_shared/carrierAdapter";
import { DEFAULT_CARRIER_ADAPTERS } from "../../supabase/functions/_shared/carrierRegistry";

const OPERACOES_ESCRITA: readonly CarrierOperation[] = ["book", "pickup", "cancel", "proof"];

/** Payload plausível para qualquer adaptador: cobre id de pedido e protocolo. */
const PAYLOAD = {
  orderId: "ORDEM123",
  protocolo: "PROT123",
  cep: "01310100",
  zipCode: "01310100",
  destinationZipCode: "20040020",
  nf: "12345",
  // Campos exclusivos do adaptador Braspress (createRestCarrierAdapter): os
  // demais adaptadores de repasse ignoram chaves extras, então acrescentar
  // aqui não muda o comportamento deles.
  notaFiscal: "12345",
  cnpjRemetente: "36835552000167",
  cnpjDestinatario: "11222333000181",
  cepOrigem: "01310100",
  cepDestino: "20040020",
  tipoFrete: 1,
  vlrMercadoria: 1500,
  peso: 50,
  volumes: 10,
  cubagem: [{ comprimento: 0.67, largura: 0.67, altura: 0.46, volumes: 10 }],
};

const denoStub = {
  env: {
    get: (chave: string) => {
      if (chave === "SUPABASE_URL") return "https://projeto.supabase.co";
      if (chave === "SUPABASE_SERVICE_ROLE_KEY") return "service-role-de-teste";
      if (chave === "BRASPRESS_BASE_URL") return "https://api.braspress.test";
      if (chave === "BRASPRESS_USER") return "usuario-teste";
      if (chave === "BRASPRESS_PASS") return "senha-teste";
      return undefined;
    },
  },
};

interface RespostaFake {
  status?: number;
  body?: unknown;
}

function stubFetch(resposta: RespostaFake): ReturnType<typeof vi.fn> {
  const fn = vi.fn(async () =>
    new Response(JSON.stringify(resposta.body ?? { ok: true, data: {} }), {
      status: resposta.status ?? 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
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

const comOperacoes = DEFAULT_CARRIER_ADAPTERS.filter(
  (adapter) => adapter.operations.length > 0,
);

describe("suíte comum: registro", () => {
  it("todo adaptador registrado tem slug único e rótulo", () => {
    const slugs = DEFAULT_CARRIER_ADAPTERS.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const adapter of DEFAULT_CARRIER_ADAPTERS) {
      expect(adapter.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("nenhum adaptador declara operação fora do contrato", () => {
    for (const adapter of DEFAULT_CARRIER_ADAPTERS) {
      for (const operation of adapter.operations) {
        expect(CARRIER_OPERATIONS).toContain(operation);
      }
    }
  });

  it("os adaptadores com edge instalada declaram ao menos cotação e rastreio", () => {
    for (const adapter of comOperacoes) {
      expect(adapter.operations).toContain("quote");
      expect(adapter.operations).toContain("track");
    }
  });
});

describe.each(comOperacoes.map((adapter) => [adapter.slug, adapter] as const))(
  "suíte comum: %s",
  (slug: string, adapter: CarrierAdapter) => {
    it("cotação OK devolve envelope normalizado", async () => {
      const fetchFake = stubFetch({
        body: { ok: true, data: { preco: 42, prazo: 3 } },
      });

      const envelope = await adapter.execute("quote", PAYLOAD, { timeoutMs: 1_000 });

      expect(fetchFake).toHaveBeenCalledTimes(1);
      expect(envelope).toMatchObject({
        carrier: slug,
        operation: "quote",
        ok: true,
        error: null,
      });
      // O adaptador de repasse devolve o corpo da edge como `data` e `raw`.
      expect(envelope.data).toEqual({ ok: true, data: { preco: 42, prazo: 3 } });
      expect(envelope.raw).toEqual({ ok: true, data: { preco: 42, prazo: 3 } });
      expect(Number.isNaN(Date.parse(envelope.fetched_at))).toBe(false);
      expect(envelope.latency_ms).toBeGreaterThanOrEqual(0);
    });

    it("CEP não atendido vira erro de pedido, não retentativa", async () => {
      stubFetch({
        status: 400,
        body: { ok: false, error: "CEP fora da área de cobertura" },
      });

      const envelope = await adapter.execute("quote", PAYLOAD, { timeoutMs: 1_000 });

      expect(envelope.ok).toBe(false);
      expect(envelope.data).toBeNull();
      expect(envelope.error).toMatchObject({ retryable: false, httpStatus: 400 });
    });

    it("rastreio vazio continua sendo sucesso", async () => {
      stubFetch({ body: { ok: true, data: { eventos: [] } } });

      const envelope = await adapter.execute("track", PAYLOAD, { timeoutMs: 1_000 });

      expect(envelope.ok).toBe(true);
      expect(envelope.error).toBeNull();
      expect(envelope.data).toEqual({ ok: true, data: { eventos: [] } });
    });

    it("falha da edge vira erro retentável", async () => {
      stubFetch({ status: 503, body: { ok: false, error: "indisponível" } });

      const envelope = await adapter.execute("quote", PAYLOAD, { timeoutMs: 1_000 });

      expect(envelope.ok).toBe(false);
      expect(envelope.error).toMatchObject({ retryable: true, httpStatus: 503 });
    });

    it("operação não declarada não chama a rede", async () => {
      const fetchFake = stubFetch({});
      const naoDeclarada = CARRIER_OPERATIONS.find(
        (operation) => !adapter.operations.includes(operation),
      );

      // Todos os adaptadores com edge declaram ao menos uma operação a menos que
      // o contrato inteiro (8 operações); se isso mudar, o caso fica sem alvo.
      expect(naoDeclarada).toBeDefined();

      const envelope = await adapter.execute(naoDeclarada!, PAYLOAD, { timeoutMs: 1_000 });

      expect(fetchFake).not.toHaveBeenCalled();
      expect(envelope.ok).toBe(false);
      expect(envelope.error).toMatchObject({ code: "operacao_nao_suportada" });
    });

    it("escrita declara a operação correspondente no registro", () => {
      for (const escrita of OPERACOES_ESCRITA) {
        if (adapter.operations.includes(escrita)) {
          expect(CARRIER_OPERATIONS).toContain(escrita);
        }
      }
    });
  },
);

describe("suíte comum: transportadora sem edge instalada", () => {
  const semEdge = DEFAULT_CARRIER_ADAPTERS.filter(
    (adapter) => adapter.operations.length === 0,
  );

  it("existem transportadoras no catálogo aguardando edge", () => {
    expect(semEdge.length).toBeGreaterThan(0);
  });

  it.each(semEdge.map((adapter) => adapter.slug))(
    "%s responde operação não suportada sem chamar a rede",
    async (slug) => {
      const adapter = semEdge.find((item) => item.slug === slug)!;
      const fetchFake = stubFetch({});

      const envelope = await adapter.execute("quote", PAYLOAD);

      expect(fetchFake).not.toHaveBeenCalled();
      expect(envelope).toMatchObject({
        carrier: slug,
        ok: false,
        error: { code: "operacao_nao_suportada" },
      });
    },
  );
});