import { beforeEach, describe, expect, it } from "vitest";
import {
  cadastroAusente,
  pesoDosVolumes,
  sugerirCaixa,
  validarCaixa,
  validarOrigem,
  type CaixaPadrao,
} from "./cadastrosCotacao";
import { origemDaCotacao } from "./braspress/cotacaoBraspress";
import { CHAVE_ORIGEM_PADRAO, origemPadraoDe } from "./rodonaves/origens";

const caixa = (
  id: string,
  itens: number | null,
  lado: number,
): CaixaPadrao => ({
  id,
  nome: `Caixa ${id}`,
  comprimento_cm: lado,
  largura_cm: lado,
  altura_cm: lado,
  peso_kg: null,
  itens_por_caixa: itens,
});

const CAIXAS = [
  caixa("G", 100, 60),
  caixa("P", 10, 20),
  caixa("M", 40, 40),
  caixa("SEM", null, 5),
];

describe("sugerirCaixa", () => {
  it("escolhe a menor caixa em que os itens cabem", () => {
    expect(sugerirCaixa(CAIXAS, 10)).toEqual({ caixa: CAIXAS[1], volumes: 1 });
    expect(sugerirCaixa(CAIXAS, 11)).toEqual({ caixa: CAIXAS[2], volumes: 1 });
  });

  it("usa várias da maior quando não cabe em uma", () => {
    expect(sugerirCaixa(CAIXAS, 250)).toEqual({ caixa: CAIXAS[0], volumes: 3 });
  });

  it("não sugere sem quantidade inteira ou sem capacidade cadastrada", () => {
    expect(sugerirCaixa(CAIXAS, 0)).toBeNull();
    expect(sugerirCaixa(CAIXAS, 1.5)).toBeNull();
    expect(sugerirCaixa([CAIXAS[3]], 5)).toBeNull();
  });

  it("multiplica o peso sem ruído de ponto flutuante", () => {
    expect(pesoDosVolumes(0.1, 3)).toBe(0.3);
  });
});

describe("validarOrigem", () => {
  const boa = {
    nome: " São Paulo ",
    uf: "sp",
    cep: "01310-100",
    cnpj: "11.222.333/0001-81",
  };

  it("entrega só dígitos e UF em maiúsculas", () => {
    expect(validarOrigem(boa)).toEqual({
      ok: true,
      dados: {
        nome: "São Paulo",
        uf: "SP",
        cep: "01310100",
        cnpj: "11222333000181",
      },
    });
  });

  it("aponta cada campo errado, inclusive CNPJ com dígito verificador errado", () => {
    const r = validarOrigem({ cep: "123", cnpj: "11.222.333/0001-82" });
    expect(r.ok).toBe(false);
    if (r.ok === false) {
      expect(Object.keys(r.erros).sort()).toEqual([
        "cep",
        "cnpj",
        "nome",
        "uf",
      ]);
    }
  });
});

describe("validarCaixa", () => {
  const boa = {
    nome: "P",
    comprimento_cm: "20,5",
    largura_cm: "15",
    altura_cm: "10",
  };

  it("aceita vírgula e deixa peso e itens vazios como null", () => {
    expect(validarCaixa(boa)).toEqual({
      ok: true,
      dados: {
        nome: "P",
        comprimento_cm: 20.5,
        largura_cm: 15,
        altura_cm: 10,
        peso_kg: null,
        itens_por_caixa: null,
      },
    });
  });

  it("recusa medida zerada, peso inválido e itens quebrados", () => {
    const r = validarCaixa({
      ...boa,
      altura_cm: "0",
      peso_kg: "abc",
      itens_por_caixa: "2,5",
    });
    expect(r.ok).toBe(false);
    if (r.ok === false) {
      expect(Object.keys(r.erros).sort()).toEqual([
        "altura_cm",
        "itens_por_caixa",
        "peso_kg",
      ]);
    }
  });
});

describe("cadastroAusente", () => {
  it("reconhece tabela que ainda não existe e só ela", () => {
    expect(cadastroAusente({ code: "PGRST205" })).toBe(true);
    expect(cadastroAusente({ code: "42P01" })).toBe(true);
    expect(cadastroAusente({ code: "42501" })).toBe(false);
    expect(cadastroAusente(new Error("rede"))).toBe(false);
  });
});

describe("origens do cadastro da empresa", () => {
  const origens = [
    { id: "a", uf: "SP", cep: "01310100", cnpj: "12345678000191", nome: "A" },
    { id: "b", uf: "SP", cep: "08000000", cnpj: "12345678000192", nome: "B" },
    { id: "c", uf: "SC", cep: "88000000", cnpj: "12345678000193", nome: "C" },
  ];
  beforeEach(() => localStorage.clear());

  it("acha pela UF cadastrada e desempata pelo CEP digitado", () => {
    expect(origemDaCotacao("sc", origens)?.id).toBe("c");
    expect(origemDaCotacao("SP", origens)?.id).toBe("a");
    expect(origemDaCotacao("SP", origens, "08000-000")?.id).toBe("b");
    expect(origemDaCotacao("RJ", origens)).toBeNull();
  });

  it("respeita a origem preferida do navegador na lista recebida", () => {
    expect(origemPadraoDe(origens)?.id).toBe("a");
    localStorage.setItem(CHAVE_ORIGEM_PADRAO, "b");
    expect(origemPadraoDe(origens)?.id).toBe("b");
  });
});
