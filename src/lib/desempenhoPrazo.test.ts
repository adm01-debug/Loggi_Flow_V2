import { describe, expect, it } from "vitest";
import {
  contaParaPrazo,
  desempenhoGeral,
  desempenhoPorMes,
  desempenhoPorTransportadora,
  desempenhoPorUf,
  entregouAtrasada,
  mesDaEntrega,
  type EntregaParaPrazo,
} from "./desempenhoPrazo";

// Etapa 092: a nota so pode olhar entrega que fechou e tinha prazo prometido.
// Contar entrega em transito como "fora do prazo" faria o mes corrente parecer
// pior do que e; contar entrega sem previsao inventaria um prazo que ninguem
// prometeu.

const base: EntregaParaPrazo = {
  uf: "SP",
  previsao: "2026-12-10T18:00:00Z",
  entregueEm: "2026-12-09T10:00:00Z",
  transportadora: "Braspress",
};

describe("desempenhoPrazo — o que entra na conta", () => {
  it("entrega em trânsito não entra", () => {
    expect(contaParaPrazo({ ...base, entregueEm: null })).toBe(false);
  });

  it("entrega sem previsão não entra", () => {
    expect(contaParaPrazo({ ...base, previsao: null })).toBe(false);
  });

  it("data inválida não entra", () => {
    expect(contaParaPrazo({ ...base, entregueEm: "nao-e-data" })).toBe(false);
  });

  it("entrega fechada com previsão entra", () => {
    expect(contaParaPrazo(base)).toBe(true);
  });
});

describe("desempenhoPrazo — no prazo x atrasada", () => {
  it("entregue antes da previsão está no prazo", () => {
    expect(entregouAtrasada(base)).toBe(false);
  });

  it("entregue depois da previsão está atrasada", () => {
    expect(
      entregouAtrasada({ ...base, entregueEm: "2026-12-11T10:00:00Z" }),
    ).toBe(true);
  });

  it("entregue no instante da previsão ainda é no prazo", () => {
    expect(
      entregouAtrasada({ ...base, entregueEm: "2026-12-10T18:00:00Z" }),
    ).toBe(false);
  });

  it("sem dado não vira atraso", () => {
    expect(entregouAtrasada({ ...base, entregueEm: null })).toBe(false);
  });
});

describe("desempenhoPrazo — recortes", () => {
  const entregas: EntregaParaPrazo[] = [
    base, // SP, no prazo, 2026-12
    { ...base, entregueEm: "2026-12-11T10:00:00Z" }, // SP, atrasada, 2026-12
    { ...base, uf: "rj", entregueEm: "2026-12-09T10:00:00Z" }, // RJ, no prazo
    { ...base, entregueEm: null }, // em trânsito: fora da conta
    { ...base, previsao: null }, // sem prazo: fora da conta
    { ...base, uf: null }, // sem UF: fora do recorte de UF
  ];

  it("por UF normaliza caixa e ignora quem não tem UF", () => {
    const porUf = desempenhoPorUf(entregas);
    expect(porUf.map((f) => f.chave)).toEqual(["RJ", "SP"]);
    const sp = porUf.find((f) => f.chave === "SP");
    // SP tem 3 fechadas: `base`, a atrasada e a de uf null? Nao — a de uf null
    // sai do recorte. Sobram 2: uma no prazo e uma atrasada.
    expect(sp).toMatchObject({ noPrazo: 1, atrasadas: 1, total: 2 });
    expect(sp?.percentualNoPrazo).toBe(50);
    expect(porUf.find((f) => f.chave === "RJ")?.percentualNoPrazo).toBe(100);
  });

  it("por mês usa a data de entrega no fuso da operação", () => {
    const porMes = desempenhoPorMes(entregas);
    expect(porMes).toHaveLength(1);
    expect(porMes[0].chave).toBe("2026-12");
    // 4 fechadas: as 3 com UF e a sem UF (que só sai do recorte por UF).
    expect(porMes[0].total).toBe(4);
  });

  it("vira dezembro em São Paulo mesmo quando o UTC já virou janeiro", () => {
    expect(mesDaEntrega({ ...base, entregueEm: "2027-01-01T01:00:00Z" })).toBe(
      "2026-12",
    );
  });

  it("por transportadora agrupa pelo nome", () => {
    const porTransp = desempenhoPorTransportadora(entregas);
    expect(porTransp).toHaveLength(1);
    expect(porTransp[0]).toMatchObject({ chave: "Braspress", total: 4 });
  });

  it("geral conta só o que fechou", () => {
    const geral = desempenhoGeral(entregas);
    // Fecharam 4 (as 2 em trânsito/sem prazo ficam fora); 1 atrasou.
    expect(geral.total).toBe(4);
    expect(geral.noPrazo).toBe(3);
    expect(geral.atrasadas).toBe(1);
    expect(geral.percentualNoPrazo).toBe(75);
  });

  it("sem nenhuma entrega fechada o percentual é null, não zero", () => {
    const geral = desempenhoGeral([{ ...base, entregueEm: null }]);
    expect(geral.total).toBe(0);
    expect(geral.percentualNoPrazo).toBeNull();
  });
});
