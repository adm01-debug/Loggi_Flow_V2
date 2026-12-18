import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FATOR_CUBAGEM_PADRAO,
  fatorCubagemCadastrado,
  fatorCubagemEfetivo,
  notaDoFatorCubagem,
} from "../../supabase/functions/_shared/rodonaves-cubagem";
import { cubicWeightKg } from "../../src/lib/rodonaves/taxableWeight";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

describe("fator de cubagem cadastrado", () => {
  it("aceita numero e texto (PostgREST devolve NUMERIC como string)", () => {
    expect(fatorCubagemCadastrado(167)).toBe(167);
    expect(fatorCubagemCadastrado("6000.0000")).toBe(6000);
    expect(fatorCubagemCadastrado("166,67")).toBeCloseTo(166.67, 2);
  });

  it("recusa ausente, zero, negativo e lixo", () => {
    for (const bruto of [null, undefined, "", 0, "0", -1, "-5", "abc", {}]) {
      expect(fatorCubagemCadastrado(bruto), String(bruto)).toBeNull();
    }
  });

  // Sem a coluna preenchida o comportamento tem de ser o de antes da etapa 015:
  // fator de mercado. Configuracao errada no banco nao pode virar peso absurdo.
  it("sem fator utilizavel cai no padrao de mercado", () => {
    expect(fatorCubagemEfetivo(null)).toBe(FATOR_CUBAGEM_PADRAO);
    expect(FATOR_CUBAGEM_PADRAO).toBe(300);
  });

  it("com fator cadastrado usa o contratado, nao o de mercado", () => {
    expect(fatorCubagemEfetivo(167)).toBe(167);
  });
});

describe("nota que o operador recebe", () => {
  it("fator de mercado avisa que exige conferencia antes de faturar", () => {
    const nota = notaDoFatorCubagem(null);
    expect(nota).toContain("300 kg/m³");
    expect(nota).toContain("confirme antes de faturar");
  });

  it("fator cadastrado diz que veio do contrato, sem pedir conferencia", () => {
    const nota = notaDoFatorCubagem(167);
    expect(nota).toContain("167 kg/m³");
    expect(nota).toContain("transportadoras.fator_cubagem");
    expect(nota).not.toContain("confirme antes de faturar");
  });
});

describe("o fator muda o peso que a transportadora cobra", () => {
  // 120 x 100 x 80 cm = 0,96 m³. Com 300 kg/m³ da 288 kg; com o fator aereo
  // 6000 da 5760 kg. E por isso que o divisor cadastrado importa: errar a fonte
  // erra a fatura, nao so a tela.
  const caixa = { lengthCm: 120, widthCm: 100, heightCm: 80, quantity: 1 };

  it("peso cubado acompanha o fator", () => {
    expect(cubicWeightKg(caixa, fatorCubagemEfetivo(null))).toBe(288);
    expect(cubicWeightKg(caixa, fatorCubagemEfetivo(6000))).toBe(5760);
  });
});

describe("a edge function usa a coluna, nao mais a constante", () => {
  it("le transportadoras.fator_cubagem para o slug rodonaves", () => {
    expect(EDGE).toContain('.select("fator_cubagem")');
    expect(EDGE).toContain('.eq("codigo_integracao", "rodonaves")');
  });

  it("o fallback de peso-cubado nao devolve mais 300 chumbado", () => {
    expect(EDGE).not.toContain("CubingFactor: 300");
    expect(EDGE).toContain("CubingFactor: fator");
  });
});
