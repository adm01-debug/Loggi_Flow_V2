import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import autoTable from "jspdf-autotable";

const pdfMock = vi.hoisted(() => {
  const doc = {
    internal: {
      pageSize: { getWidth: () => 297, getHeight: () => 210 },
    },
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    text: vi.fn(),
    getNumberOfPages: vi.fn(() => 3),
    save: vi.fn(),
    lastAutoTable: { finalY: 100 } as { finalY: number } | undefined,
  };
  const ctor = vi.fn();
  return { doc, ctor };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("jspdf", () => ({
  default: function JsPdfMock(opts: unknown) {
    pdfMock.ctor(opts);
    return pdfMock.doc;
  },
}));

vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

vi.mock("xlsx", async () => {
  const actual = await vi.importActual<
    typeof import("xlsx") & { default?: typeof import("xlsx") }
  >("xlsx");
  const real = actual.default ?? actual;
  return { ...real, writeFile: vi.fn() };
});

import { exportConfigs, useExport } from "./useExport";

const TODAY = "2026-12-07";

/** Lê o Blob como bytes UTF-8 sem descartar o BOM (readAsText o remove). */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(
        new TextDecoder("utf-8", { ignoreBOM: true }).decode(
          reader.result as ArrayBuffer,
        ),
      );
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

let createdBlobs: Blob[] = [];
let clickedDownloads: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  pdfMock.doc.lastAutoTable = { finalY: 100 };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
  createdBlobs = [];
  clickedDownloads = [];
  URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
    createdBlobs.push(blob as Blob);
    return "blob:fake";
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clickedDownloads.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useExport - CSV", () => {
  it("gera CSV com BOM, cabeçalhos, escapes e valores nulos", async () => {
    const { result } = renderHook(() => useExport());
    result.current.exportToCSV(
      [
        { nome: "Ana, Silva", obs: 'diz "oi"', n: 5, vazio: null },
        { nome: "Linha\nQuebra", obs: "simples", n: 0, vazio: undefined },
      ],
      { filename: "clientes" },
    );

    expect(createdBlobs).toHaveLength(1);
    const text = await readBlob(createdBlobs[0]);
    expect(text.startsWith("﻿")).toBe(true);
    expect(text.slice(1)).toBe(
      [
        "nome,obs,n,vazio",
        '"Ana, Silva","diz ""oi""",5,',
        '"Linha\nQuebra",simples,0,',
      ].join("\n"),
    );
    expect(clickedDownloads).toEqual([`clientes_${TODAY}.csv`]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:fake");
    expect(toast.success).toHaveBeenCalledWith(
      "Exportado para CSV com sucesso!",
    );
    // link temporário removido do DOM
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("usa o nome 'export' por padrão e aceita lista vazia (CSV vazio)", async () => {
    const { result } = renderHook(() => useExport());
    result.current.exportToCSV([]);
    expect(await readBlob(createdBlobs[0])).toBe("﻿");
    expect(clickedDownloads).toEqual([`export_${TODAY}.csv`]);
  });

  it("informa o erro quando algo lança", () => {
    vi.mocked(URL.createObjectURL).mockImplementation(() => {
      throw new Error("sem memória");
    });
    const { result } = renderHook(() => useExport());
    result.current.exportToCSV([{ a: 1 }]);
    expect(toast.error).toHaveBeenCalledWith("Erro ao exportar: sem memória");
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("useExport - JSON", () => {
  it("gera JSON indentado com 2 espaços e baixa o arquivo", async () => {
    const data = [{ id: 1, nome: "A" }];
    const { result } = renderHook(() => useExport());
    result.current.exportToJSON(data, { filename: "dados" });

    expect(createdBlobs[0].type).toBe("application/json");
    expect(await readBlob(createdBlobs[0])).toBe(JSON.stringify(data, null, 2));
    expect(clickedDownloads).toEqual([`dados_${TODAY}.json`]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:fake");
    expect(toast.success).toHaveBeenCalledWith("Exportado para JSON!");
  });

  it("informa o erro quando a serialização falha", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const { result } = renderHook(() => useExport());
    result.current.exportToJSON([circular]);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(
      /^Erro ao exportar: /,
    );
    expect(clickedDownloads).toEqual([]);
  });
});

describe("useExport - Excel", () => {
  it("rejeita lista vazia sem gerar arquivo", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToExcel([]);
    expect(toast.error).toHaveBeenCalledWith("Nenhum dado para exportar");
    expect(XLSX.writeFile).not.toHaveBeenCalled();
  });

  it("formata valores, nomeia a aba e grava o .xlsx do dia", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToExcel(
      [
        {
          ativo: true,
          inativo: false,
          qtd: 1234.5,
          tags: ["a", "b"],
          nada: null,
          texto: "abc",
        },
      ],
      { filename: "rel", sheetName: "Minha Aba" },
    );

    expect(XLSX.writeFile).toHaveBeenCalledTimes(1);
    const [workbook, fileName] = vi.mocked(XLSX.writeFile).mock.calls[0];
    expect(fileName).toBe(`rel_${TODAY}.xlsx`);
    expect(workbook.SheetNames).toEqual(["Minha Aba"]);
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(
      workbook.Sheets["Minha Aba"],
    );
    expect(rows[0]).toMatchObject({
      ativo: "Sim",
      inativo: "Não",
      qtd: "1.234,5",
      tags: "a, b",
      texto: "abc",
    });
    expect(workbook.Sheets["Minha Aba"]["!cols"]).toHaveLength(6);
    expect(toast.success).toHaveBeenCalledWith(
      "Exportado para Excel com sucesso!",
    );
  });

  it("limita a largura das colunas a 50 e usa a aba 'Dados' por padrão", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToExcel([{ longo: "x".repeat(200), c: "y" }]);
    const [workbook, fileName] = vi.mocked(XLSX.writeFile).mock.calls[0];
    expect(fileName).toBe(`export_${TODAY}.xlsx`);
    expect(workbook.SheetNames).toEqual(["Dados"]);
    const cols = workbook.Sheets["Dados"]["!cols"] as { wch: number }[];
    expect(cols[0].wch).toBe(50);
    expect(cols[1].wch).toBe(3);
  });

  it("converte datas ISO para dd/mm/aaaa", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToExcel([{ criado: "2026-03-15T10:00:00" }]);
    const [workbook] = vi.mocked(XLSX.writeFile).mock.calls[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(
      workbook.Sheets["Dados"],
    );
    expect(rows[0].criado).toBe("15/03/2026");
  });

  it("informa o erro quando writeFile falha", async () => {
    vi.mocked(XLSX.writeFile).mockImplementationOnce(() => {
      throw new Error("disco cheio");
    });
    const { result } = renderHook(() => useExport());
    await result.current.exportToExcel([{ a: 1 }]);
    expect(toast.error).toHaveBeenCalledWith("Erro ao exportar: disco cheio");
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("useExport - PDF", () => {
  it("rejeita lista vazia sem criar o documento", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF([]);
    expect(toast.error).toHaveBeenCalledWith("Nenhum dado para exportar");
    expect(pdfMock.ctor).not.toHaveBeenCalled();
  });

  it("monta documento A4 paisagem com título, subtítulo e tabela", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF(
      [
        { numero_coleta: 10, ativo: true },
        { numero_coleta: 20, ativo: false },
      ],
      { filename: "coletas", title: "Minhas Coletas", subtitle: "Sub" },
    );

    expect(pdfMock.ctor).toHaveBeenCalledWith({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });
    expect(pdfMock.doc.text).toHaveBeenCalledWith("Minhas Coletas", 148.5, 20, {
      align: "center",
    });
    expect(pdfMock.doc.text).toHaveBeenCalledWith("Sub", 148.5, 28, {
      align: "center",
    });

    const [, tableOptions] = vi.mocked(autoTable).mock.calls[0] as unknown as [
      unknown,
      {
        head: string[][];
        body: string[][];
        startY: number;
        didDrawPage: (d: { pageNumber: number }) => void;
      },
    ];
    expect(tableOptions.head).toEqual([["NUMERO COLETA", "ATIVO"]]);
    expect(tableOptions.body).toEqual([
      ["10", "Sim"],
      ["20", "Não"],
    ]);
    expect(tableOptions.startY).toBe(35);

    tableOptions.didDrawPage({ pageNumber: 2 });
    expect(pdfMock.doc.text).toHaveBeenCalledWith("Página 2 de 3", 148.5, 200, {
      align: "center",
    });

    expect(pdfMock.doc.text).toHaveBeenCalledWith(
      "Total de registros: 2",
      10,
      110,
    );
    expect(pdfMock.doc.save).toHaveBeenCalledWith(`coletas_${TODAY}.pdf`);
    expect(toast.success).toHaveBeenCalledWith(
      "Exportado para PDF com sucesso!",
    );
  });

  it("usa título e subtítulo padrão com data de geração", async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF([{ a: 1 }]);
    const textos = pdfMock.doc.text.mock.calls.map((c) => c[0]);
    expect(textos).toContain("Relatório");
    expect(textos.some((t) => String(t).startsWith("Gerado em: "))).toBe(true);
    expect(pdfMock.doc.save).toHaveBeenCalledWith(`export_${TODAY}.pdf`);
  });

  it("não escreve o total quando a tabela termina no rodapé da página", async () => {
    pdfMock.doc.lastAutoTable = { finalY: 190 };
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF([{ a: 1 }]);
    const textos = pdfMock.doc.text.mock.calls.map((c) => String(c[0]));
    expect(textos.some((t) => t.startsWith("Total de registros"))).toBe(false);
    expect(pdfMock.doc.save).toHaveBeenCalled();
  });

  it("sem lastAutoTable assume finalY=35 e escreve o total em y=45", async () => {
    pdfMock.doc.lastAutoTable = undefined;
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF([{ a: 1 }]);
    expect(pdfMock.doc.text).toHaveBeenCalledWith(
      "Total de registros: 1",
      10,
      45,
    );
  });

  it("informa o erro quando o salvamento falha", async () => {
    pdfMock.doc.save.mockImplementationOnce(() => {
      throw new Error("pdf quebrou");
    });
    const { result } = renderHook(() => useExport());
    await result.current.exportToPDF([{ a: 1 }]);
    expect(toast.error).toHaveBeenCalledWith("Erro ao exportar: pdf quebrou");
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("exportConfigs", () => {
  it("todas as colunas de cada entidade têm rótulo", () => {
    for (const cfg of Object.values(exportConfigs)) {
      const labels = cfg.labels as Record<string, string>;
      for (const col of cfg.columns) {
        expect(labels[col]).toBeTruthy();
      }
    }
  });
});
