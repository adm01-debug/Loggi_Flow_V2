import { act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Ficha 01-10: o hook de upload de comprovante/NF não tinha teste — só a função
// pura de magic bytes tinha. O que se cobra aqui é o que protege o storage:
// tamanho, MIME, assinatura real do arquivo e URL assinada (os buckets são
// privados, então `getPublicUrl` devolveria 400 "Bucket not found").
const upload = vi.fn();
const createSignedUrl = vi.fn();
const remove = vi.fn();
const getPublicUrl = vi.fn();
const erro = vi.fn();
const sucesso = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ upload, createSignedUrl, remove, getPublicUrl }),
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { error: erro, success: sucesso },
}));

const { useDocumentUpload } = await import("@/hooks/data/useDocumentUpload");

/** PDF de verdade: `%PDF` = 25 50 44 46 (o que o hook confere nos 4 bytes). */
const pdfValido = () =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "nf.pdf", {
    type: "application/pdf",
  });

/** Arquivo que se diz PDF mas começa com texto: cabeçalho falsificado. */
const pdfFalso = () =>
  new File([new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f])], "nf.pdf", {
    type: "application/pdf",
  });

beforeEach(() => {
  vi.clearAllMocks();
  upload.mockResolvedValue({
    data: { path: "comprovantes/x.pdf" },
    error: null,
  });
  createSignedUrl.mockResolvedValue({
    data: {
      signedUrl:
        "https://exemplo/storage/v1/object/sign/documents/x.pdf?token=t",
    },
    error: null,
  });
  remove.mockResolvedValue({ error: null, data: [{ name: "x.pdf" }] });
});

describe("useDocumentUpload — guardas antes de tocar o storage", () => {
  it("recusa arquivo maior que o limite sem chamar o storage", async () => {
    const { result } = renderHook(() => useDocumentUpload({ maxSizeMB: 1 }));
    const grande = new File([new Uint8Array(2 * 1024 * 1024)], "g.pdf", {
      type: "application/pdf",
    });

    let retorno: string | null = "x";
    await act(async () => {
      retorno = await result.current.upload(grande, "comprovantes");
    });

    expect(retorno).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(erro).toHaveBeenCalledWith(expect.stringContaining("Máximo: 1MB"));
  });

  it("recusa MIME fora da lista sem chamar o storage", async () => {
    const { result } = renderHook(() => useDocumentUpload());
    const exe = new File([new Uint8Array([0x4d, 0x5a])], "a.exe", {
      type: "application/x-msdownload",
    });

    let retorno: string | null = "x";
    await act(async () => {
      retorno = await result.current.upload(exe, "comprovantes");
    });

    expect(retorno).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it("recusa cabeçalho que não corresponde ao MIME declarado", async () => {
    const { result } = renderHook(() => useDocumentUpload());

    let retorno: string | null = "x";
    await act(async () => {
      retorno = await result.current.upload(pdfFalso(), "comprovantes");
    });

    expect(retorno).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(erro).toHaveBeenCalledWith(
      expect.stringContaining("Assinatura de arquivo inválida"),
    );
  });
});

describe("useDocumentUpload — caminho bom", () => {
  it("sobe o arquivo e devolve URL assinada, nunca a pública", async () => {
    const { result } = renderHook(() => useDocumentUpload());

    let retorno: string | null = null;
    await act(async () => {
      retorno = await result.current.upload(pdfValido(), "comprovantes");
    });

    expect(upload).toHaveBeenCalledTimes(1);
    expect(createSignedUrl).toHaveBeenCalledWith(
      "comprovantes/x.pdf",
      60 * 60 * 24 * 365,
    );
    expect(getPublicUrl).not.toHaveBeenCalled();
    expect(retorno).toContain("/object/sign/");
  });

  it("o nome gravado fica na pasta pedida e mantém a extensão", async () => {
    const { result } = renderHook(() => useDocumentUpload());
    await act(async () => {
      await result.current.upload(pdfValido(), "comprovantes");
    });

    const nome = upload.mock.calls[0][0] as string;
    expect(nome.startsWith("comprovantes/")).toBe(true);
    expect(nome.endsWith(".pdf")).toBe(true);
  });

  it("falha do storage devolve null e não vaza a mensagem do erro", async () => {
    upload.mockResolvedValue({
      data: null,
      error: { message: "bucket xyz off" },
    });
    const { result } = renderHook(() => useDocumentUpload());

    let retorno: string | null = "x";
    await act(async () => {
      retorno = await result.current.upload(pdfValido(), "comprovantes");
    });

    expect(retorno).toBeNull();
    expect(erro).toHaveBeenCalledWith("Erro ao enviar arquivo.");
    expect(erro).not.toHaveBeenCalledWith(
      expect.stringContaining("bucket xyz"),
    );
  });
});

describe("useDocumentUpload — remoção", () => {
  it("extrai o caminho do storage a partir da URL assinada", async () => {
    const { result } = renderHook(() => useDocumentUpload());
    await act(async () => {
      await result.current.remove(
        "https://exemplo/storage/v1/object/sign/documents/comprovantes/x.pdf?token=t",
      );
    });

    expect(remove).toHaveBeenCalledWith(["comprovantes/x.pdf"]);
  });

  it("aceita caminho cru, sem URL", async () => {
    const { result } = renderHook(() => useDocumentUpload());
    await act(async () => {
      await result.current.remove("comprovantes/x.pdf");
    });

    expect(remove).toHaveBeenCalledWith(["comprovantes/x.pdf"]);
  });

  it("avisa e devolve false quando o storage não removeu nada (RLS)", async () => {
    remove.mockResolvedValueOnce({ error: null, data: [] });
    const { result } = renderHook(() => useDocumentUpload());
    let ok = true;
    await act(async () => {
      ok = await result.current.remove("comprovantes/x.pdf");
    });

    expect(ok).toBe(false);
    expect(sucesso).not.toHaveBeenCalled();
    expect(erro).toHaveBeenCalledWith(expect.stringContaining("só quem enviou"));
  });
});
