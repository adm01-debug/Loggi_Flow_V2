import { describe, expect, it } from "vitest";
import { executarLote, paraCsvLote, parseLoteCsv } from "./loteCotacao";

describe("parseLoteCsv", () => {
  it("le cabecalho com virgula e converte valores BR", () => {
    const { linhas, erros } = parseLoteCsv(
      "entrega,cep_destino,peso,volumes,valor\n1001,01310-100,1250,2,3500",
    );
    expect(erros).toEqual([]);
    expect(linhas).toEqual([
      {
        referencia: "1001",
        cepDestino: "01310100",
        peso: 1250,
        volumes: 2,
        valorMercadoria: 3500,
        documentoDestinatario: undefined,
      },
    ]);
  });

  it("trata ponto como decimal, como o resto do sistema", () => {
    const { linhas } = parseLoteCsv(
      "referencia,cep_destino,peso\nA,01310100,1.250",
    );
    expect(linhas[0].peso).toBe(1.25);
  });

  it("no valor, R$ 1.500 e mil e quinhentos, nao R$ 1,50", () => {
    const valores = ["1.500", "1.500,00", "R$ 1.500", "1500.00", "12.500"].map(
      (valor) =>
        parseLoteCsv(`cep;peso;valor_mercadoria\n01310100;1;${valor}`).linhas[0]
          .valorMercadoria,
    );
    expect(valores).toEqual([1500, 1500, 1500, 1500, 12500]);
  });

  it("aceita ponto e virgula com virgula decimal", () => {
    const { linhas } = parseLoteCsv(
      "referencia;cep;peso;valor_mercadoria;cnpj_destinatario\nA1;01310100;1,5;10,90;12345678000190",
    );
    expect(linhas[0].peso).toBe(1.5);
    expect(linhas[0].valorMercadoria).toBe(10.9);
    expect(linhas[0].documentoDestinatario).toBe("12345678000190");
  });

  it("recusa cabecalho sem coluna obrigatoria", () => {
    expect(parseLoteCsv("referencia,peso\nA,1").erros[0]).toContain("cep_destino");
    expect(parseLoteCsv("referencia,cep_destino\nA,01310100").erros[0]).toContain(
      "peso",
    );
  });

  it("separa linha invalida sem derrubar o lote", () => {
    const { linhas, erros } = parseLoteCsv(
      "referencia,cep_destino,peso\nA,123,1\nB,01310100,0\nC,01310100,2",
    );
    expect(linhas).toHaveLength(1);
    expect(linhas[0].referencia).toBe("C");
    expect(erros).toHaveLength(2);
  });
});

describe("executarLote", () => {
  it("respeita o limite de concorrencia e preserva a ordem", async () => {
    let ativos = 0;
    let pico = 0;
    const saida = await executarLote([1, 2, 3, 4, 5], async (n) => {
      ativos += 1;
      pico = Math.max(pico, ativos);
      await new Promise((resolve) => setTimeout(resolve, 5));
      ativos -= 1;
      return n * 10;
    }, { concorrencia: 2 });
    expect(pico).toBeLessThanOrEqual(2);
    expect(saida.map((r) => r.resultado)).toEqual([10, 20, 30, 40, 50]);
  });

  it("uma falha nao cancela as outras linhas", async () => {
    const saida = await executarLote([1, 2, 3], async (n) => {
      if (n === 2) throw new Error("RTE recusou");
      return n;
    });
    expect(saida[0].resultado).toBe(1);
    expect(saida[1].erro).toBe("RTE recusou");
    expect(saida[2].resultado).toBe(3);
  });

  it("informa o progresso", async () => {
    const vistos: number[] = [];
    await executarLote([1, 2, 3], async (n) => n, {
      aoProgredir: (feitos) => vistos.push(feitos),
    });
    expect(vistos).toEqual([1, 2, 3]);
  });
});

describe("paraCsvLote", () => {
  it("exporta cabecalho e escapa celula com ponto e virgula", () => {
    const csv = paraCsvLote([
      {
        referencia: "A;1",
        cepDestino: "01310100",
        peso: 2,
        frete: 34.5,
        prazo: 3,
        cubado: true,
        erro: null,
      },
    ]);
    const [cabecalho, linha] = csv.split("\n");
    expect(cabecalho).toBe("referencia;cep_destino;peso;frete;prazo;cubado;erro");
    expect(linha).toContain('"A;1"');
    expect(linha).toContain("sim");
  });
});
