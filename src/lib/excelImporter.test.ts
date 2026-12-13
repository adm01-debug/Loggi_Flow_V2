// Importação de planilha: o arquivo chega do usuário, então o caminho que
// importa é o de linha inválida — ela não entra no resultado e o número da
// linha (contando o cabeçalho) volta junto dos erros para a tela apontar onde
// corrigir. Também se confere a escolha de aba.
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { getSheetNames, importExcel } from "./excelImporter";

const esquema = z.object({
  nome: z.string().min(1),
  quantidade: z.coerce.number().int().positive(),
});

function planilha(
  linhas: Record<string, unknown>[],
  abas: Record<string, Record<string, unknown>[]> = {},
): File {
  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    livro,
    XLSX.utils.json_to_sheet(linhas),
    "Produtos",
  );
  for (const [nome, dados] of Object.entries(abas)) {
    XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet(dados), nome);
  }
  const bytes = XLSX.write(livro, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new File([bytes], "produtos.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

describe("importExcel", () => {
  it("devolve as linhas válidas com o número da linha na planilha", async () => {
    const arquivo = planilha([
      { nome: "Caneca", quantidade: 3 },
      { nome: "Camiseta", quantidade: 10 },
    ]);

    const resultado = await importExcel(arquivo, esquema);

    expect(resultado.total).toBe(2);
    expect(resultado.errors).toEqual([]);
    expect(resultado.success).toEqual([
      { nome: "Caneca", quantidade: 3 },
      { nome: "Camiseta", quantidade: 10 },
    ]);
    // a primeira linha de dados é a 2 da planilha (a 1 é o cabeçalho)
    expect(resultado.successRows).toEqual([2, 3]);
  });

  it("rejeita a linha inválida e aponta campo e linha", async () => {
    const arquivo = planilha([
      { nome: "Caneca", quantidade: 3 },
      { nome: "", quantidade: -1 },
    ]);

    const resultado = await importExcel(arquivo, esquema);

    expect(resultado.success).toHaveLength(1);
    expect(resultado.successRows).toEqual([2]);
    expect(resultado.total).toBe(2);
    const campos = resultado.errors.map((erro) => erro.field).sort();
    expect(campos).toEqual(["nome", "quantidade"]);
    for (const erro of resultado.errors) {
      expect(erro.row).toBe(3);
      expect(erro.error.length).toBeGreaterThan(0);
    }
  });

  it("erro que não é do zod não vira lista de campos, mas não derruba a importação", async () => {
    const esquemaQueExplode = z.custom<{ nome: string }>(() => {
      throw new Error("falha inesperada");
    });
    const arquivo = planilha([{ nome: "Caneca", quantidade: 1 }]);

    const resultado = await importExcel(arquivo, esquemaQueExplode);

    expect(resultado.success).toEqual([]);
    expect(resultado.errors).toEqual([]);
    expect(resultado.total).toBe(1);
  });

  it("lê a aba pedida pelo nome", async () => {
    const arquivo = planilha([{ nome: "Caneca", quantidade: 3 }], {
      Brindes: [{ nome: "Chaveiro", quantidade: 7 }],
    });

    const resultado = await importExcel(arquivo, esquema, "Brindes");

    expect(resultado.success).toEqual([{ nome: "Chaveiro", quantidade: 7 }]);
  });

  it("recusa arquivo que não é planilha", async () => {
    const arquivo = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], "x.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    await expect(importExcel(arquivo, esquema)).rejects.toBeTruthy();
  });
});

describe("getSheetNames", () => {
  it("lista as abas na ordem do arquivo", async () => {
    const arquivo = planilha([{ nome: "Caneca", quantidade: 3 }], {
      Brindes: [{ nome: "Chaveiro", quantidade: 7 }],
    });

    await expect(getSheetNames(arquivo)).resolves.toEqual(["Produtos", "Brindes"]);
  });
});