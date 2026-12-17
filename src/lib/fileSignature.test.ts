import { describe, it, expect } from "vitest";
import {
  assertSpreadsheetFile,
  assertTextFile,
  detectContainer,
  matchesMagicBytes,
  readHeaderHex,
} from "./fileSignature";

describe("matchesMagicBytes", () => {
  it("aceita PDF cujo cabecalho casa com a assinatura", () => {
    expect(matchesMagicBytes("25504446", "application/pdf")).toBe(true);
  });

  it("recusa PNG cujo cabecalho e de JPEG", () => {
    expect(matchesMagicBytes("FFD8FFE0", "image/png")).toBe(false);
  });

  it("recusa tipo fora da tabela de assinaturas", () => {
    expect(matchesMagicBytes("25504446", "text/plain")).toBe(false);
  });
});

describe("readHeaderHex", () => {
  it("preenche cada byte com 2 digitos", async () => {
    const file = new File([new Uint8Array([0x0a, 0x50, 0x4b, 0x03])], "x.bin");
    await expect(readHeaderHex(file, 4)).resolves.toBe("0A504B03");
  });
});

describe("detectContainer", () => {
  it("reconhece ZIP, OLE e PDF", () => {
    expect(detectContainer("504B0304140006")).toBe("zip");
    expect(detectContainer("D0CF11E0A1B11AE1")).toBe("ole");
    expect(detectContainer("255044462D312E34")).toBe("pdf");
  });

  it("devolve null para texto", () => {
    expect(detectContainer("6E6F6D653B637061")).toBeNull();
  });
});

describe("assertSpreadsheetFile", () => {
  it("aceita .xlsx real (cabecalho ZIP)", async () => {
    const file = new File(
      [new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0])],
      "ok.xlsx",
    );
    await expect(assertSpreadsheetFile(file)).resolves.toBeUndefined();
  });

  it("aceita .xls real (cabecalho OLE2)", async () => {
    const ole = new Uint8Array([
      0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
    ]);
    await expect(
      assertSpreadsheetFile(new File([ole], "ok.xls")),
    ).resolves.toBeUndefined();
  });

  it("recusa CSV de texto renomeado para .xlsx", async () => {
    const file = new File(["nome;cnpj\nACME;1"], "falso.xlsx");
    await expect(assertSpreadsheetFile(file)).rejects.toThrow(
      /cabeçalho desconhecido/,
    );
  });

  it("recusa PDF renomeado para .xlsx", async () => {
    const pdf = new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
    ]);
    await expect(
      assertSpreadsheetFile(new File([pdf], "falso.xlsx")),
    ).rejects.toThrow(/PDF/);
  });
});

describe("assertTextFile", () => {
  it("aceita CSV de texto", async () => {
    await expect(
      assertTextFile(new File(["a,b\n1,2"], "ok.csv")),
    ).resolves.toBeUndefined();
  });

  it("recusa .xlsx renomeado para .csv", async () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
    await expect(assertTextFile(new File([zip], "falso.csv"))).rejects.toThrow(
      /ZIP\/\.xlsx/,
    );
  });
});
