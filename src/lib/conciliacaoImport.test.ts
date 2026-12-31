import { afterEach, describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { toISODate, parseImportRows, readSheetRows } from "./conciliacaoImport";

const CONC = "conc-1";

// `parseImportRows` passou a devolver { itens, valoresIlegiveis } (item 67 da
// auditoria). Os casos abaixo que so olham as linhas usam este atalho; os
// valores ilegiveis tem grupo proprio no fim do arquivo.
const itensDe = (rows: Record<string, unknown>[], conciliacaoId: string) =>
  parseImportRows(rows, conciliacaoId).itens;
const ACME = "Acme";

describe("toISODate", () => {
  it("formats Date objects", () => {
    expect(toISODate(new Date(Date.UTC(2026, 4, 21)))).toBe("2026-05-21");
  });

  it("parses Brazilian dd/MM/yyyy strings", () => {
    expect(toISODate("21/05/2026")).toBe("2026-05-21");
  });

  it("parses ISO strings", () => {
    expect(toISODate("2026-05-21")).toBe("2026-05-21");
  });

  it("returns null for empty / invalid input", () => {
    expect(toISODate(null)).toBeNull();
    expect(toISODate("")).toBeNull();
    expect(toISODate("not a date")).toBeNull();
  });
});

describe("parseImportRows", () => {
  it("parses BR money values and maps fields", () => {
    const rows = [
      {
        numero: "NF-1",
        valor: "1.250,00",
        transportadora: "Acme",
        data: "21/05/2026",
      },
      { referencia: "NF-2", total: 99.9 },
    ];
    const items = itensDe(rows, "conc-1");

    expect(items[0]).toMatchObject({
      conciliacao_id: "conc-1",
      linha_arquivo: 2,
      referencia_externa: "NF-1",
      valor: 1250,
      transportadora_nome: "Acme",
      data_documento: "2026-05-21",
      status: "pendente",
    });
    expect(items[1]).toMatchObject({
      linha_arquivo: 3,
      referencia_externa: "NF-2",
      valor: 99.9,
      data_documento: null,
    });
  });

  it("defaults unparseable values to 0", () => {
    const items = itensDe([{ numero: "X", valor: "abc" }], "c");
    expect(items[0].valor).toBe(0);
  });
});

// ===== Grupo 2: cobertura da leitura de planilha e dos casos de borda =====
// Importacao de conciliacao mexe em dinheiro: linha aceita em silencio com
// valor zerado ou data nula corrompe o fechamento financeiro.

const FILE_READER_ORIGINAL = globalThis.FileReader;

afterEach(() => {
  globalThis.FileReader = FILE_READER_ORIGINAL;
});

/** Monta um .xlsx de verdade em memoria a partir de uma matriz de celulas. */
function planilha(abas: Record<string, unknown[][]>): File {
  const wb = XLSX.utils.book_new();
  for (const [nome, celulas] of Object.entries(abas)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(celulas), nome);
  }
  const bytes = XLSX.write(wb, {
    bookType: "xlsx",
    type: "array",
  }) as ArrayBuffer;
  return new File([bytes], "conciliacao.xlsx");
}

describe("readSheetRows", () => {
  it("le as linhas usando o cabecalho como chave", async () => {
    // Protege o contrato que `parseImportRows` consome: chave = nome da coluna.
    const arquivo = planilha({
      Pagina1: [
        ["numero", "valor", "transportadora"],
        ["NF-1", "1.250,00", ACME],
        ["NF-2", "80,50", "Rodo"],
      ],
    });

    const linhas = await readSheetRows(arquivo);

    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toMatchObject({ numero: "NF-1", transportadora: ACME });
    expect(linhas[1]).toMatchObject({ numero: "NF-2" });
  });

  it("le sempre a primeira aba, ignorando as demais", async () => {
    // Planilha de transportadora costuma vir com abas de resumo no fim; ler a
    // aba errada importaria totais em vez de documentos.
    const arquivo = planilha({
      Documentos: [["numero"], ["NF-1"]],
      Resumo: [["total"], ["999"]],
    });

    const linhas = await readSheetRows(arquivo);

    expect(linhas).toEqual([{ numero: "NF-1" }]);
  });

  it("planilha com apenas o cabecalho devolve nenhuma linha", async () => {
    // Caso de borda: arquivo "vazio" exportado do ERP. Nao pode virar uma
    // linha fantasma com todos os campos em branco.
    const arquivo = planilha({ Pagina1: [["numero", "valor"]] });

    const linhas = await readSheetRows(arquivo);

    expect(linhas).toEqual([]);
  });

  it("arquivo que nao e planilha e recusado com mensagem, nao importado vazio", async () => {
    // E168: a extensao nao prova o conteudo. Um .txt (ou PDF renomeado para
    // .xlsx) tem de parar aqui com orientacao ao operador — antes o XLSX
    // engolia o conteudo e a conciliacao subia com zero linhas.
    const nota = new File(["isto nao e uma planilha"], "nota.txt");

    await expect(readSheetRows(nota)).rejects.toThrow(/planilha \.xlsx\/\.xls/);
  });

  it("PDF renomeado para .xlsx e recusado", async () => {
    // Caso real: boleto/relatorio do portal salvo com o nome .xlsx.
    const pdf = new File(["%PDF-1.7\n..."], "fatura.xlsx");

    await expect(readSheetRows(pdf)).rejects.toThrow(/PDF, não uma planilha/);
  });

  it("xlsx corrompido/protegido rejeita em vez de importar vazio", async () => {
    // Caso real: planilha com senha ou download truncado. O cabecalho ZIP
    // existe mas o conteudo nao abre — tem de virar erro para o operador,
    // nunca uma conciliacao importada com zero linhas.
    const corrompido = new File(["PK\u0003\u0004lixolixolixolixo"], "x.xlsx");

    await expect(readSheetRows(corrompido)).rejects.toThrow();
  });

  it("falha de leitura do arquivo rejeita a promise", async () => {
    // Caminho do `reader.onerror`: arquivo ilegivel (permissao, disco) precisa
    // virar erro visivel, nao importacao vazia.
    const falha = new Error("falha de leitura");
    class LeitorQueFalha {
      error = falha;
      onload: ((evento: ProgressEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      readAsBinaryString() {
        setTimeout(() => this.onerror?.(), 0);
      }
      // E168: `readSheetRows` agora confere o cabeçalho antes de abrir a
      // planilha, e essa conferência lê por `readAsArrayBuffer`.
      readAsArrayBuffer() {
        setTimeout(() => this.onerror?.(), 0);
      }
    }
    globalThis.FileReader = LeitorQueFalha as unknown as typeof FileReader;

    await expect(readSheetRows(new File(["x"], "x.xlsx"))).rejects.toThrow(
      "falha de leitura",
    );
  });
});

describe("toISODate - casos de borda", () => {
  it("converte serial de data do Excel", () => {
    // Quando a coluna nao esta formatada como data, o XLSX entrega numero.
    // Sem esta conversao a data do documento chegaria nula no banco.
    expect(toISODate(45803)).toBe("2025-05-26");
  });

  it("devolve null para serial negativo", () => {
    // Serial invalido (celula com formula quebrada) nao pode virar data.
    expect(toISODate(-1)).toBeNull();
  });

  it("devolve null para undefined", () => {
    expect(toISODate(undefined)).toBeNull();
  });

  it("devolve null para Date invalido", () => {
    // `new Date("texto")` produz Invalid Date; gravar isso estouraria o insert.
    expect(toISODate(new Date("texto"))).toBeNull();
  });

  it("aceita data ISO com hora e mantem o dia em UTC", () => {
    expect(toISODate("2026-05-21T10:30:00Z")).toBe("2026-05-21");
  });
});

describe("parseImportRows - casos de borda", () => {
  it("planilha sem linhas devolve nenhum item", () => {
    expect(itensDe([], CONC)).toEqual([]);
  });

  it("linha sem nenhuma coluna conhecida vira item neutro, nao quebra", () => {
    // Coluna faltando e o caso mais comum de planilha de terceiro. O item
    // precisa chegar na tela com valor 0 e data nula para ser recusado a mao.
    const [item] = itensDe([{ coluna_estranha: "x" }], CONC);

    expect(item).toMatchObject({
      referencia_externa: "",
      descricao: "",
      transportadora_nome: "",
      valor: 0,
      data_documento: null,
      status: "pendente",
    });
  });

  it("aceita os apelidos de coluna em portugues", () => {
    // documento/observacao/valor_frete/data_documento/fornecedor sao os nomes
    // que vem dos ERPs usados; perder um apelido zera a coluna na importacao.
    const [item] = itensDe(
      [
        {
          documento: "CTE-7",
          observacao: "frete sul",
          valor_frete: "2.000,10",
          data_documento: "01/02/2026",
          fornecedor: ACME,
        },
      ],
      CONC,
    );

    expect(item).toMatchObject({
      referencia_externa: "CTE-7",
      descricao: "frete sul",
      valor: 2000.1,
      data_documento: "2026-02-01",
      transportadora_nome: ACME,
    });
  });

  it("aceita os apelidos de coluna em ingles", () => {
    const [item] = itensDe(
      [
        {
          id: "INV-3",
          historico: "pickup",
          amount: "1,250.75",
          date: "2026-03-10",
          carrier: "DHL",
        },
      ],
      CONC,
    );

    expect(item).toMatchObject({
      referencia_externa: "INV-3",
      descricao: "pickup",
      valor: 1250.75,
      data_documento: "2026-03-10",
      transportadora_nome: "DHL",
    });
  });

  it("converte referencia numerica para texto", () => {
    // Numero de nota vem como number quando a coluna e numerica; o banco
    // espera texto e comparar 123 com "123" quebraria o match da conciliacao.
    const [item] = itensDe([{ numero: 12345 }], CONC);

    expect(item.referencia_externa).toBe("12345");
  });

  it("preserva valor negativo em formato BR (estorno/credito)", () => {
    // Credito lancado como negativo nao pode virar 0 nem positivo: o saldo
    // da conciliacao ficaria errado em dobro.
    const [item] = itensDe([{ numero: "NF-5", valor: "-1.250,50" }], CONC);

    expect(item.valor).toBe(-1250.5);
  });

  it("valor nao numerico cai para 0 e nao para NaN", () => {
    // NaN gravado em coluna numeric estoura o insert; 0 e recusavel na tela.
    const [item] = itensDe([{ numero: "NF-6", valor: "R$ --," }], CONC);

    expect(item.valor).toBe(0);
    expect(Number.isNaN(item.valor)).toBe(false);
  });

  it("numera a linha do arquivo somando o cabecalho", () => {
    // `linha_arquivo` e o que o operador usa para achar a linha na planilha:
    // a primeira linha de dados e a 2 do arquivo.
    const itens = itensDe(
      [{ numero: "A" }, { numero: "B" }, { numero: "C" }],
      CONC,
    );

    expect(itens.map((i) => i.linha_arquivo)).toEqual([2, 3, 4]);
  });

  it("guarda a linha original em dados_originais", () => {
    // Rastreabilidade: o operador precisa ver a linha crua que gerou o item.
    const bruta = { numero: "NF-8", coluna_extra: "mantida" };
    const [item] = itensDe([bruta], CONC);

    expect(item.dados_originais).toEqual(bruta);
    expect(item.conciliacao_id).toBe(CONC);
  });

  it("linhas duplicadas geram dois itens, distinguidos pela linha do arquivo", () => {
    // O parser nao deduplica (a deteccao de duplicata e feita depois); o que
    // ele garante e que as duas ocorrencias nao se perdem nem se sobrescrevem.
    const bruta = { numero: "NF-9", valor: "10,00" };
    const itens = itensDe([{ ...bruta }, { ...bruta }], CONC);

    expect(itens).toHaveLength(2);
    expect(itens[0].referencia_externa).toBe(itens[1].referencia_externa);
    expect(itens[0].linha_arquivo).not.toBe(itens[1].linha_arquivo);
  });
});

describe("parseImportRows - valor ilegivel sai nomeado, nao calado", () => {
  // Antes do conserto o `?? 0` era calado: uma fatura com valor em formato
  // estranho entrava como R$ 0,00, virava divergencia falsa na conciliacao e
  // ninguem ficava sabendo que o numero nem tinha sido lido.
  it("nomeia a linha e o valor bruto que nao foi lido", () => {
    const r = parseImportRows(
      [
        { numero: "NF-1", valor: "1.250,00" },
        { numero: "NF-2", valor: "abc" },
      ],
      CONC,
    );
    expect(r.itens).toHaveLength(2);
    expect(r.valoresIlegiveis).toEqual([
      { linha_arquivo: 3, valor_bruto: "abc" },
    ]);
  });

  it("a linha ilegivel continua importada, com zero, para nao desaparecer", () => {
    const r = parseImportRows([{ numero: "NF-3", valor: "R$ --," }], CONC);
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].valor).toBe(0);
    expect(r.itens[0].referencia_externa).toBe("NF-3");
    // O valor original fica guardado para auditoria.
    expect(r.itens[0].dados_originais).toEqual({
      numero: "NF-3",
      valor: "R$ --,",
    });
  });

  it("planilha toda legivel nao gera aviso", () => {
    const r = parseImportRows(
      [
        { numero: "A", valor: "1.250" },
        { numero: "B", valor: 99.5 },
      ],
      CONC,
    );
    expect(r.valoresIlegiveis).toEqual([]);
    expect(r.itens.map((i) => i.valor)).toEqual([1250, 99.5]);
  });

  it("coluna de valor ausente nao conta como ilegivel (cai em zero por falta de dado)", () => {
    const r = parseImportRows([{ numero: "SEM-VALOR" }], CONC);
    expect(r.valoresIlegiveis).toEqual([]);
    expect(r.itens[0].valor).toBe(0);
  });
});
