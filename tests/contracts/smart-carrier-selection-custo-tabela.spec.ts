import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  custoDaTabela,
  tabelaCobrePeso,
} from "../../supabase/functions/smart-carrier-selection/custoTabela";

const EDGE = join(
  process.cwd(),
  "supabase/functions/smart-carrier-selection/index.ts",
);

// Linhas reais de tabelas_frete (jvfhclubfpxrtrrazrgr, lidas em 2026-12-13).
// Os numeros chegam do PostgREST como numeric -> number.
const melhorEnvioSp1a5 = {
  peso_min_kg: 1,
  peso_max_kg: 5,
  preco_por_kg: 3.8,
  taxa_fixa: 10,
};
const correiosSp1a5 = {
  peso_min_kg: 1,
  peso_max_kg: 5,
  preco_por_kg: 2.8,
  taxa_fixa: 16,
};
const melhorEnvioSp5a30 = {
  peso_min_kg: 5,
  peso_max_kg: 30,
  preco_por_kg: 3,
  taxa_fixa: 10,
};

describe("smart-carrier-selection: preco de tabela", () => {
  it("custo = taxa_fixa + preco_por_kg x peso", () => {
    expect(custoDaTabela(melhorEnvioSp1a5, 3)).toBe(21.4);
    expect(custoDaTabela(correiosSp1a5, 3)).toBe(24.4);
  });

  it("arredonda ao centavo", () => {
    expect(custoDaTabela(melhorEnvioSp1a5, 1.333)).toBe(15.07);
  });

  it("aceita numeric vindo como texto", () => {
    expect(
      custoDaTabela(
        {
          peso_min_kg: "0",
          peso_max_kg: "5",
          preco_por_kg: "3.10",
          taxa_fixa: "14.00",
        },
        2,
      ),
    ).toBe(20.2);
  });

  it("faixa de peso: minimo incluso, maximo excluso", () => {
    expect(tabelaCobrePeso(melhorEnvioSp1a5, 1)).toBe(true);
    expect(tabelaCobrePeso(melhorEnvioSp1a5, 5)).toBe(false);
    expect(tabelaCobrePeso(melhorEnvioSp5a30, 5)).toBe(true);
    expect(custoDaTabela(melhorEnvioSp1a5, 5)).toBeNull();
    expect(custoDaTabela(melhorEnvioSp5a30, 5)).toBe(25);
  });

  it("sem valor minimo na tabela: nao inventa piso", () => {
    // tabelas_frete nao tem coluna de minimo; o valor e so a soma.
    expect(
      custoDaTabela(
        { peso_min_kg: 0, peso_max_kg: 1, preco_por_kg: 4.5, taxa_fixa: 10 },
        0.1,
      ),
    ).toBe(10.45);
  });

  it("linha ausente ou sem preco nunca vira R$ 0", () => {
    expect(custoDaTabela({}, 3)).toBeNull();
    expect(
      custoDaTabela(
        { peso_min_kg: 0, peso_max_kg: 5, preco_por_kg: null, taxa_fixa: 10 },
        3,
      ),
    ).toBeNull();
    expect(
      custoDaTabela(
        { peso_min_kg: 0, peso_max_kg: 5, preco_por_kg: 0, taxa_fixa: 0 },
        3,
      ),
    ).toBeNull();
    expect(
      custoDaTabela(
        { peso_min_kg: 0, peso_max_kg: 5, preco_por_kg: -1, taxa_fixa: 10 },
        3,
      ),
    ).toBeNull();
    expect(custoDaTabela(melhorEnvioSp1a5, 0)).toBeNull();
    expect(custoDaTabela(melhorEnvioSp1a5, Number.NaN)).toBeNull();
  });

  it("a edge usa a regra e nao le mais a coluna inexistente valor_total", () => {
    const fonte = readFileSync(EDGE, "utf8");
    expect(fonte).not.toMatch(/table\.valor_total/);
    expect(fonte).toMatch(/custo: custoDaTabela\(table, peso_kg\)/);
    expect(fonte).toMatch(/custoDaTabela\(t, peso_kg\) !== null/);
  });
});
