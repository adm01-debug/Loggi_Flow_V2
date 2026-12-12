import { describe, expect, it } from "vitest";
import { recomendarOrigem } from "./origemDeDespacho";

const sp = { id: "207", nome: "Sao Paulo", custo: 120, prazoDias: 2 };
const go = { id: "goias", nome: "Goias", custo: 95, prazoDias: 4 };

describe("recomendarOrigem", () => {
  it("escolhe o menor custo quando o prazo esta livre", () => {
    const r = recomendarOrigem([sp, go]);
    expect(r.melhor?.id).toBe("goias");
    expect(r.melhor?.motivo).toBe("menor custo pelo prazo");
  });

  it("respeita o prazo maximo mesmo custando mais", () => {
    const r = recomendarOrigem([sp, go], { prazoMaxDias: 3 });
    expect(r.melhor?.id).toBe("207");
    expect(r.melhor?.motivo).toBe("melhor preco dentro do prazo limite");
  });

  it("origem sem estoque fica de fora", () => {
    const r = recomendarOrigem(
      [{ ...sp, estoque: { unidades: 1 } }, { ...go, estoque: { unidades: 10 } }],
      { unidadesPedidas: 5 },
    );
    expect(r.melhor?.id).toBe("goias");
    expect(r.origens[0].motivo).toBe("sem estoque para 5 unidade(s)");
  });

  it("origem que nao controla estoque nao e penalizada", () => {
    const r = recomendarOrigem(
      [{ ...sp, estoque: { unidades: 0, controlaEstoque: false } }],
      { unidadesPedidas: 5 },
    );
    expect(r.melhor?.id).toBe("207");
  });

  it("origem com erro nao vence", () => {
    const r = recomendarOrigem([{ ...sp, erro: "API fora" }, go]);
    expect(r.melhor?.id).toBe("goias");
    expect(r.origens[0].motivo).toBe("API fora");
    expect(r.origens[0].indisponivel).toBe(true);
  });

  it("cotacao incompleta sai da disputa", () => {
    const r = recomendarOrigem([{ ...sp, custo: null }, go]);
    expect(r.melhor?.id).toBe("goias");
  });

  it("empate no custo usa o prazo; empate total usa a origem preferida", () => {
    const a = { id: "a", nome: "A", custo: 100, prazoDias: 5 };
    const b = { id: "b", nome: "B", custo: 100, prazoDias: 3 };
    expect(recomendarOrigem([a, b]).melhor?.id).toBe("b");
    const c = { id: "c", nome: "C", custo: 80, prazoDias: 4 };
    const d = { id: "d", nome: "D", custo: 80, prazoDias: 4 };
    expect(
      recomendarOrigem([c, d], { origemPreferidaId: "d" }).melhor?.id,
    ).toBe("d");
  });

  it("sem nenhuma origem viavel devolve melhor nulo", () => {
    const r = recomendarOrigem([{ ...sp, erro: "fora" }]);
    expect(r.melhor).toBeNull();
    expect(r.origens).toHaveLength(1);
  });

  it("prazo acima do limite continua como ultimo recurso quando nada cabe", () => {
    const r = recomendarOrigem([{ ...go, prazoDias: 9 }], { prazoMaxDias: 3 });
    expect(r.melhor?.id).toBe("goias");
  });
});
