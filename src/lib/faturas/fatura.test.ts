import { describe, expect, it } from "vitest";
import {
  alertaDeVencimento,
  classificarItem,
  itensDaPlanilha,
  montarEmailDeContestacao,
  paraNumero,
  pesoConhecido,
  resumoDaConferencia,
  vencimentoDaPlanilha,
} from "./fatura";
import { emReais } from "./planilhaImport";

describe("classificarItem", () => {
  it("considera conciliado quando a diferenca cabe na tolerancia", () => {
    const resultado = classificarItem({
      valor_cobrado: 100,
      valor_cotado: 99.4,
    });
    expect(resultado.status).toBe("conciliado");
    expect(resultado.diferenca).toBeCloseTo(0.6, 2);
    expect(resultado.motivo).toBeNull();
  });

  it("marca divergente quando cobrado acima do cotado", () => {
    const resultado = classificarItem({
      valor_cobrado: 187.45,
      valor_cotado: 165.9,
    });
    expect(resultado.status).toBe("divergente");
    expect(resultado.motivo).toBe("cobrado acima do cotado");
    expect(resultado.diferenca).toBeCloseTo(21.55, 2);
  });

  it("marca divergente quando cobrado abaixo do cotado", () => {
    const resultado = classificarItem({ valor_cobrado: 10, valor_cotado: 30 });
    expect(resultado.status).toBe("divergente");
    expect(resultado.motivo).toBe("cobrado abaixo do cotado");
    expect(resultado.diferenca).toBe(-20);
  });

  it("deixa pendente o item sem cotacao vinculada", () => {
    const resultado = classificarItem({
      valor_cobrado: 50,
      valor_cotado: null,
    });
    expect(resultado.status).toBe("pendente");
    expect(resultado.motivo).toBe("sem cotacao vinculada");
    expect(resultado.diferenca).toBe(0);
  });

  it("preserva aceite e contestacao manuais", () => {
    expect(
      classificarItem({
        valor_cobrado: 200,
        valor_cotado: 100,
        status: "aceito",
      }).status,
    ).toBe("aceito");
    expect(
      classificarItem({
        valor_cobrado: 200,
        valor_cotado: 100,
        status: "contestado",
      }).status,
    ).toBe("contestado");
  });
});

describe("conferencia de peso", () => {
  it("usa o maior entre o peso real e o cubado como referencia", () => {
    expect(pesoConhecido(10, 14)).toBe(14);
    expect(pesoConhecido(10, null)).toBe(10);
    expect(pesoConhecido(null, undefined)).toBeNull();
    expect(pesoConhecido(0, 0)).toBeNull();
  });

  it("marca divergente o peso cobrado a mais mesmo com o valor batendo", () => {
    const resultado = classificarItem({
      valor_cobrado: 100,
      valor_cotado: 100,
      peso_cobrado_kg: 20,
      peso_conhecido_kg: 12.5,
    });
    expect(resultado.status).toBe("divergente");
    expect(resultado.motivo).toBe("peso cobrado acima do conhecido");
  });

  it("junta os dois motivos e alerta o peso sem cotacao", () => {
    expect(
      classificarItem({
        valor_cobrado: 150,
        valor_cotado: 100,
        peso_cobrado_kg: 20,
        peso_conhecido_kg: 12.5,
      }).motivo,
    ).toBe("cobrado acima do cotado; peso cobrado acima do conhecido");
    expect(
      classificarItem({
        valor_cobrado: 150,
        valor_cotado: null,
        peso_cobrado_kg: 20,
        peso_conhecido_kg: 12.5,
      }).status,
    ).toBe("divergente");
  });

  it("nao alerta dentro da tolerancia, a menor ou sem peso conhecido", () => {
    const base = { valor_cobrado: 100, valor_cotado: 100 };
    for (const [cobrado, conhecido] of [
      [13.5, 12.5],
      [2.2, 1.2],
      [8, 12.5],
      [20, null],
      [null, 12.5],
    ]) {
      expect(
        classificarItem({
          ...base,
          peso_cobrado_kg: cobrado,
          peso_conhecido_kg: conhecido,
        }).status,
      ).toBe("conciliado");
    }
  });

  it("conta o peso a mais no resumo mesmo depois do aceite", () => {
    const resumo = resumoDaConferencia([
      {
        valor_cobrado: 100,
        valor_cotado: 100,
        peso_cobrado_kg: 20,
        peso_conhecido_kg: 12,
        status: "aceito",
      },
    ]);
    expect(resumo.pesoAcima).toBe(1);
    expect(resumo.aceitos).toBe(1);
    expect(resumo.divergentes).toBe(0);
  });

  it("leva os dois pesos para o e-mail de contestacao", () => {
    const email = montarEmailDeContestacao({
      numero: "FAT-901",
      transportadora: "Braspress",
      itens: [
        {
          numero_cte: "1",
          valor_cobrado: 100,
          valor_cotado: 100,
          peso_cobrado_kg: 20,
          peso_conhecido_kg: 12.5,
        },
      ],
    });
    expect(email.corpo).toContain("divergencia de valor ou de peso");
    expect(email.corpo).toContain(
      "peso cobrado 20 kg | peso conhecido 12,5 kg",
    );
  });
});

describe("resumoDaConferencia", () => {
  it("soma cobrado, cotado e diferenca e conta cada status", () => {
    const resumo = resumoDaConferencia([
      { valor_cobrado: 100, valor_cotado: 100 },
      { valor_cobrado: 150, valor_cotado: 100 },
      { valor_cobrado: 80, valor_cotado: null },
      { valor_cobrado: 90, valor_cotado: null, status: "aceito" },
      { valor_cobrado: 70, valor_cotado: 10, status: "contestado" },
    ]);

    expect(resumo.total).toBe(5);
    expect(resumo.cotados).toBe(3);
    expect(resumo.semCotacao).toBe(2);
    expect(resumo.conciliados).toBe(1);
    expect(resumo.divergentes).toBe(1);
    expect(resumo.aceitos).toBe(1);
    expect(resumo.contestados).toBe(1);
    expect(resumo.totalCobrado).toBeCloseTo(490, 2);
    expect(resumo.totalCotado).toBeCloseTo(210, 2);
    expect(resumo.diferencaTotal).toBeCloseTo(50 + 60, 2);
  });
});

describe("alertaDeVencimento", () => {
  const hoje = "2026-12-15";

  it("aponta atraso com os dias vencidos", () => {
    expect(alertaDeVencimento({ vencimento: "2026-12-10" }, hoje)).toEqual({
      nivel: "vencida",
      dias: 5,
    });
  });

  it("aponta vencimento no dia", () => {
    expect(alertaDeVencimento({ vencimento: "2026-12-15" }, hoje)).toEqual({
      nivel: "vence_hoje",
      dias: 0,
    });
  });

  it("aponta proxima ate sete dias", () => {
    expect(alertaDeVencimento({ vencimento: "2026-12-22" }, hoje)).toEqual({
      nivel: "proxima",
      dias: 7,
    });
    expect(alertaDeVencimento({ vencimento: "2026-12-23" }, hoje).nivel).toBe(
      "futura",
    );
  });

  it("nao alerta fatura paga ou cancelada", () => {
    expect(
      alertaDeVencimento({ vencimento: "2026-01-01", status: "paga" }, hoje),
    ).toEqual({
      nivel: "encerrada",
      dias: 0,
    });
    expect(
      alertaDeVencimento(
        { vencimento: "2026-01-01", status: "cancelada" },
        hoje,
      ).nivel,
    ).toBe("encerrada");
  });

  it("trata fatura sem vencimento", () => {
    expect(alertaDeVencimento({ vencimento: null }, hoje).nivel).toBe(
      "sem_vencimento",
    );
  });

  it("aceita Date como referencia", () => {
    expect(
      alertaDeVencimento(
        { vencimento: "2026-12-16" },
        new Date("2026-12-15T12:00:00"),
      ).nivel,
    ).toBe("proxima");
  });
});

describe("montarEmailDeContestacao", () => {
  it("lista so os divergentes e totaliza a diferenca", () => {
    const email = montarEmailDeContestacao({
      numero: "FAT-900",
      transportadora: "Braspress",
      emissao: "2026-12-01",
      vencimento: "2026-12-20",
      itens: [
        {
          numero_cte: "123456",
          valor_cobrado: 187.45,
          valor_cotado: 165.9,
          motivo: "cobrado acima do cotado",
        },
        { numero_cte: "123457", valor_cobrado: 240, valor_cotado: 240 },
        { numero_cte: "123458", valor_cobrado: 80, valor_cotado: null },
      ],
      remetente: "Logistica Promo",
    });

    expect(email.assunto).toBe(
      "Contestacao da fatura FAT-900 - 1 CT-e(s) divergente(s)",
    );
    expect(email.corpo).toContain("CT-e 123456");
    expect(email.corpo).not.toContain("CT-e 123457");
    expect(email.corpo).toContain("01/12/2026");
    expect(email.corpo).toContain("20/12/2026");
    expect(email.corpo).toContain("Diferenca total");
    expect(email.corpo).toContain("5 dias uteis");
    expect(email.corpo).toContain("Logistica Promo");
  });

  it("avisa quando nao ha divergencia", () => {
    const email = montarEmailDeContestacao({
      numero: "FAT-900",
      transportadora: "Braspress",
      itens: [{ numero_cte: "1", valor_cobrado: 10, valor_cotado: 10 }],
    });
    expect(email.assunto).toBe("Fatura FAT-900 - conferencia de frete");
    expect(email.corpo).toContain(
      "Nenhum CT-e desta fatura apresenta diferenca",
    );
  });
});

describe("paraNumero", () => {
  it("converte os formatos que a planilha manda", () => {
    expect(paraNumero("R$ 1.234,56")).toBeCloseTo(1234.56, 2);
    expect(paraNumero("1234.56")).toBeCloseTo(1234.56, 2);
    expect(paraNumero(42)).toBe(42);
    expect(paraNumero("")).toBeNull();
    expect(paraNumero("abc")).toBeNull();
    expect(paraNumero(null)).toBeNull();
  });
});

describe("emReais", () => {
  it("lê milhar sem centavos e recusa texto com letra", () => {
    expect(emReais("1.500")).toBe(1500);
    expect(emReais("R$ 1.500,00")).toBe(1500);
    expect(emReais("1234.56")).toBeCloseTo(1234.56, 2);
    expect(emReais(42)).toBe(42);
    expect(emReais("12 de 30")).toBeNull();
    expect(emReais("")).toBeNull();
  });
});

describe("itensDaPlanilha", () => {
  it("mapeia cabecalhos com acento e variacao de nome", () => {
    const resultado = itensDaPlanilha([
      {
        "Número CT-e": "123456",
        "Chave NF-e": "3526",
        "Valor Cobrado": "R$ 187,45",
        "Valor Cotado": "165,90",
        "Peso (kg)": "12,5",
      },
    ]);

    expect(resultado.ignoradas).toBe(0);
    expect(resultado.ilegiveis).toBe(0);
    expect(resultado.itens).toEqual([
      {
        numero_cte: "123456",
        chave_cte: null,
        chave_nfe: "3526",
        valor_cobrado: 187.45,
        valor_cotado: 165.9,
        peso_cobrado_kg: 12.5,
      },
    ]);
  });

  it("ignora linha sem identificacao e conta valor ilegivel", () => {
    const resultado = itensDaPlanilha([
      { "CT-e": "", "Valor cobrado": 10 },
      { "CT-e": "999", "Valor cobrado": "sem valor" },
      { "CT-e": "1000", "Valor cobrado": "50,00" },
    ]);

    expect(resultado.ignoradas).toBe(1);
    expect(resultado.ilegiveis).toBe(1);
    expect(resultado.itens).toHaveLength(1);
    expect(resultado.itens[0].numero_cte).toBe("1000");
    expect(resultado.itens[0].valor_cotado).toBeNull();
  });
});

describe("vencimentoDaPlanilha", () => {
  it("le dd/MM/yyyy e ISO", () => {
    expect(vencimentoDaPlanilha("20/12/2026")).toBe("2026-12-20");
    expect(vencimentoDaPlanilha("2026-12-20")).toBe("2026-12-20");
    expect(vencimentoDaPlanilha("")).toBeNull();
  });
});
