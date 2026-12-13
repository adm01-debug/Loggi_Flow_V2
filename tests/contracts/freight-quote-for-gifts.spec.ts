// Contrato da cotação de frete Promo Gifts -> Loggi (docs/frete/contrato-cotacao-loggi.md
// no repo do Gifts). Prova: chave errada -> 401, pedido fora do contrato -> 400,
// sucesso -> exatamente o formato que o `parseUpstreamQuote` do Gifts aceita, e que a
// cotação vem do `smart-carrier-selection` (nada de cálculo novo aqui).
import { describe, expect, it, vi } from "vitest";

import {
  chaveConfere,
  responderCotacao,
  type DependenciasDaCotacao,
  type EntradaDoMotor,
} from "../../supabase/functions/freight-quote-for-gifts/contrato";

const CHAVE = "chave-de-servico-de-teste-0123456789abcdef";

const PEDIDO = {
  origin_cep: "03377-000",
  destination_cep: "01000-000",
  declared_value_brl: 4800.5,
  volumes: [
    { height_cm: 36, width_cm: 36, length_cm: 54, weight_g: 16800 },
    { height_cm: 27, width_cm: 33, length_cm: 33, weight_g: 4800 },
  ],
  ready_date: "2026-12-03",
};

const RESPOSTA_DO_MOTOR = {
  success: true,
  recommendations: [
    { id: "uuid-rodonaves", nome: "Rodonaves", valorTotal: 182.4, prazoDias: 4, fonte: "real" },
    { id: "uuid-correios", nome: "Correios", valorTotal: 341.904, prazoDias: 2.2, fonte: "tabela" },
    // Tabela sem preço: o contrato exige price_brl > 0, a linha sai.
    { id: "uuid-total", nome: "Total Express", valorTotal: 0, prazoDias: 5, fonte: "tabela" },
  ],
};

function pedido(corpo: unknown, chave: string | null = CHAVE, metodo = "POST"): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (chave !== null) headers["x-service-key"] = chave;
  const texto = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  return new Request("https://loggi.test/functions/v1/freight-quote-for-gifts", {
    method: metodo,
    headers,
    body: metodo === "POST" ? texto : undefined,
  });
}

function deps(over: Partial<DependenciasDaCotacao> = {}) {
  const selecionar = vi.fn(
    async (_entrada: EntradaDoMotor, _sinal: AbortSignal) =>
      new Response(JSON.stringify(RESPOSTA_DO_MOTOR), { status: 200 }),
  );
  const limitar = vi.fn(async () => ({ allowed: true }));
  const d: DependenciasDaCotacao = {
    requestId: "req_teste",
    chaveEsperada: CHAVE,
    limitar,
    selecionar,
    agora: () => new Date("2026-12-13T15:00:00.000Z"),
    ...over,
  };
  return { d, selecionar: d.selecionar as typeof selecionar, limitar };
}

async function corpo(res: Response) {
  return (await res.json()) as Record<string, unknown>;
}

describe("freight-quote-for-gifts — autenticação", () => {
  it("chave errada -> 401 unauthorized e o motor não é chamado", async () => {
    const { d, selecionar } = deps();
    const res = await responderCotacao(pedido(PEDIDO, "chave-errada"), d);
    expect(res.status).toBe(401);
    expect(await corpo(res)).toEqual({
      error: "unauthorized",
      message: expect.any(String),
      request_id: "req_teste",
    });
    expect(selecionar).not.toHaveBeenCalled();
  });

  it("sem header -> 401", async () => {
    const { d } = deps();
    expect((await responderCotacao(pedido(PEDIDO, null), d)).status).toBe(401);
  });

  it("secret ausente no ambiente -> 401 até com chave enviada (fail-closed)", async () => {
    const { d } = deps({ chaveEsperada: undefined });
    expect((await responderCotacao(pedido(PEDIDO, ""), d)).status).toBe(401);
    expect((await responderCotacao(pedido(PEDIDO, CHAVE), d)).status).toBe(401);
  });

  it("comparação aceita só a chave idêntica", async () => {
    expect(await chaveConfere(CHAVE, CHAVE)).toBe(true);
    expect(await chaveConfere(`${CHAVE}x`, CHAVE)).toBe(false);
    expect(await chaveConfere(CHAVE.slice(0, -1), CHAVE)).toBe(false);
  });
});

describe("freight-quote-for-gifts — pedido fora do contrato -> 400", () => {
  const casos: Array<[string, unknown]> = [
    ["CEP de destino sem hífen", { ...PEDIDO, destination_cep: "01000000" }],
    ["CEP de origem ausente", { ...PEDIDO, origin_cep: undefined }],
    ["valor declarado zero", { ...PEDIDO, declared_value_brl: 0 }],
    ["volumes vazios", { ...PEDIDO, volumes: [] }],
    ["peso fracionário", { ...PEDIDO, volumes: [{ ...PEDIDO.volumes[0], weight_g: 4800.5 }] }],
    ["medida negativa", { ...PEDIDO, volumes: [{ ...PEDIDO.volumes[0], height_cm: -1 }] }],
    ["data que não existe", { ...PEDIDO, ready_date: "2026-02-30" }],
    ["CEP sem estado", { ...PEDIDO, destination_cep: "00000-000" }],
  ];

  for (const [nome, entrada] of casos) {
    it(nome, async () => {
      const { d, selecionar } = deps();
      const res = await responderCotacao(pedido(entrada), d);
      expect(res.status).toBe(400);
      const b = await corpo(res);
      expect(b.error).toBe("invalid_request");
      expect(typeof b.message).toBe("string");
      expect(selecionar).not.toHaveBeenCalled();
    });
  }

  it("corpo que não é JSON", async () => {
    const { d } = deps();
    const res = await responderCotacao(pedido("{nao-json"), d);
    expect(res.status).toBe(400);
  });

  it("método diferente de POST", async () => {
    const { d } = deps();
    expect((await responderCotacao(pedido(null, CHAVE, "GET"), d)).status).toBe(400);
  });
});

describe("freight-quote-for-gifts — sucesso", () => {
  it("chama o smart-carrier-selection com UF, peso total e CEP do pedido", async () => {
    const { d, selecionar } = deps();
    await responderCotacao(pedido(PEDIDO), d);
    expect(selecionar).toHaveBeenCalledTimes(1);
    expect(selecionar.mock.calls[0][0]).toEqual({
      estado_destino: "SP",
      peso_kg: 21.6,
      cep_destino: "01000000",
      valor_nf: 4800.5,
    });
  });

  it("devolve 200 exatamente no formato do contrato", async () => {
    const { d } = deps();
    const res = await responderCotacao(pedido(PEDIDO), d);
    expect(res.status).toBe(200);
    expect(await corpo(res)).toEqual({
      quote_id: "q_req_teste",
      options: [
        {
          carrier: "Rodonaves",
          service: "Cotação na transportadora",
          price_brl: 182.4,
          transit_business_days: 4,
          option_id: "uuid-rodonaves-real",
        },
        {
          carrier: "Correios",
          service: "Tabela de frete",
          price_brl: 341.9,
          transit_business_days: 3,
          option_id: "uuid-correios-tabela",
        },
      ],
      computed_at: "2026-12-13T15:00:00.000Z",
    });
  });
});

describe("freight-quote-for-gifts — falhas do motor", () => {
  it("excesso de pedidos -> 429 rate_limited", async () => {
    const { d } = deps({ limitar: async () => ({ allowed: false }) });
    const res = await responderCotacao(pedido(PEDIDO), d);
    expect(res.status).toBe(429);
    expect((await corpo(res)).error).toBe("rate_limited");
  });

  it("motor sem opção com preço -> 502 carrier_error", async () => {
    const { d } = deps({
      selecionar: async () =>
        new Response(JSON.stringify({ success: false, recommendations: [] }), { status: 200 }),
    });
    const res = await responderCotacao(pedido(PEDIDO), d);
    expect(res.status).toBe(502);
    expect((await corpo(res)).error).toBe("carrier_error");
  });

  it("motor com erro HTTP -> 502 carrier_error", async () => {
    const { d } = deps({ selecionar: async () => new Response("boom", { status: 500 }) });
    expect((await responderCotacao(pedido(PEDIDO), d)).status).toBe(502);
  });

  it("motor que estoura o tempo -> 504 carrier_timeout", async () => {
    const { d } = deps({
      selecionar: async () => {
        throw new DOMException("tempo esgotado", "TimeoutError");
      },
    });
    const res = await responderCotacao(pedido(PEDIDO), d);
    expect(res.status).toBe(504);
    expect((await corpo(res)).error).toBe("carrier_timeout");
  });
});
