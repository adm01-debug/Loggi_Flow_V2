import { describe, expect, it } from "vitest";
import { simularReajuste } from "./simuladorReajuste";

const cotacoes = [
  { transportadora_id: "rte", transportadora_nome: "Rodonaves", valor_total: 100, prazo_dias: 5 },
  { transportadora_id: "brs", transportadora_nome: "Braspress", valor_total: 130, prazo_dias: 3 },
  { transportadora_id: "tpx", transportadora_nome: "Total Express", valor_total: 150, prazo_dias: 2 },
];

describe("simularReajuste", () => {
  it("sem reajuste nada muda", () => {
    const r = simularReajuste(cotacoes, {});
    expect(r.custo_antes).toBe(100);
    expect(r.custo_depois).toBe(100);
    expect(r.diferenca_custo).toBe(0);
    expect(r.trocou_transportadora).toBe(false);
    expect(r.escolhida_antes?.transportadora_id).toBe("rte");
  });

  it("reajuste na mais barata troca a escolha e encarece o frete", () => {
    const r = simularReajuste(cotacoes, { rte: 40 });
    expect(r.escolhida_depois?.transportadora_id).toBe("brs");
    expect(r.trocou_transportadora).toBe(true);
    expect(r.custo_depois).toBe(130);
    expect(r.diferenca_custo).toBe(30);
    expect(r.prazo_antes).toBe(5);
    expect(r.prazo_depois).toBe(3);
  });

  it("so a transportadora citada muda de valor", () => {
    const r = simularReajuste(cotacoes, { brs: 10 });
    const brs = r.linhas.find((l) => l.transportadora_id === "brs");
    const tpx = r.linhas.find((l) => l.transportadora_id === "tpx");
    expect(brs?.valor_simulado).toBe(143);
    expect(brs?.percentual_aplicado).toBe(10);
    expect(tpx?.valor_simulado).toBe(150);
  });

  it("reajuste geral mantem a ordem quando todos sobem igual", () => {
    const r = simularReajuste(cotacoes, { rte: 15, brs: 15, tpx: 15 });
    expect(r.trocou_transportadora).toBe(false);
    expect(r.custo_depois).toBe(115);
    expect(r.diferenca_custo).toBe(15);
  });

  it("valor invalido nao vira NaN na conta", () => {
    const r = simularReajuste(
      [
        { transportadora_id: "a", transportadora_nome: "A", valor_total: NaN, prazo_dias: NaN },
        { transportadora_id: "b", transportadora_nome: "B", valor_total: 50, prazo_dias: 4 },
      ],
      { a: NaN },
    );
    expect(r.linhas.find((l) => l.transportadora_id === "a")?.valor_simulado).toBe(0);
    expect(r.linhas.find((l) => l.transportadora_id === "a")?.prazo_dias).toBe(0);
    expect(r.escolhida_depois?.transportadora_id).toBe("a");
    expect(Number.isFinite(r.diferenca_custo)).toBe(true);
  });

  it("arredonda para centavos", () => {
    const r = simularReajuste(
      [{ transportadora_id: "a", transportadora_nome: "A", valor_total: 33.33, prazo_dias: 1 }],
      { a: 10 },
    );
    expect(r.linhas[0].valor_simulado).toBe(36.66);
  });

  it("lista vazia devolve zeros em vez de quebrar", () => {
    const r = simularReajuste([], {});
    expect(r.linhas).toHaveLength(0);
    expect(r.escolhida_antes).toBeNull();
    expect(r.escolhida_depois).toBeNull();
    expect(r.custo_depois).toBe(0);
    expect(r.trocou_transportadora).toBe(false);
  });

  it("desempate de preco usa o prazo", () => {
    const r = simularReajuste(
      [
        { transportadora_id: "lenta", transportadora_nome: "Lenta", valor_total: 90, prazo_dias: 9 },
        { transportadora_id: "rapida", transportadora_nome: "Rapida", valor_total: 90, prazo_dias: 2 },
      ],
      {},
    );
    expect(r.escolhida_antes?.transportadora_id).toBe("rapida");
  });
});
