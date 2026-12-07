import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const assinada = vi.fn();
vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: (...args: unknown[]) => assinada(...args),
}));
const upload = vi.fn();
const remove = vi.fn();
vi.mock("@/hooks/data/useDocumentUpload", () => ({
  useDocumentUpload: () => ({
    upload,
    remove,
    isUploading: false,
    progress: 0,
  }),
}));
const erro = vi.fn();
const sucesso = vi.fn();
vi.mock("sonner", () => ({ toast: { error: erro, success: sucesso } }));

const { DocumentUploadField } =
  await import("@/components/common/DocumentUploadField");
const { assertGravou } = await import("@/lib/conflitoVersao");

function urlExpirada(): string {
  const exp = Math.floor(Date.now() / 1000) - 3600;
  const payload = btoa(JSON.stringify({ exp }))
    .replaceAll("=", "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `https://x.supabase.co/storage/v1/object/sign/documents/entregas/1/a.pdf?token=h.${payload}.s`;
}

beforeEach(() => {
  vi.clearAllMocks();
  assinada.mockResolvedValue("https://novo/link");
  vi.spyOn(window, "open").mockImplementation(() => null);
});

describe("DocumentUploadField - gravação da URL renovada", () => {
  it("RLS filtrou a linha (count 0): avisa o erro, não mostra sucesso nem abre o link", async () => {
    const onChange = vi.fn(async () => {
      assertGravou(0, "Salvar o comprovante de entrega");
    });
    render(
      <DocumentUploadField
        value={urlExpirada()}
        onChange={onChange}
        folder="entregas/1/comprovantes"
      />,
    );
    fireEvent.click(screen.getByText("Ver documento"));
    await waitFor(() => expect(erro).toHaveBeenCalledTimes(1));
    expect(onChange).toHaveBeenCalledWith("https://novo/link");
    expect(sucesso).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
  });

  it("gravação com sucesso (count 1) mostra sucesso e abre o link novo", async () => {
    const onChange = vi.fn(async () => {
      assertGravou(1, "Salvar o comprovante de entrega");
    });
    render(
      <DocumentUploadField
        value={urlExpirada()}
        onChange={onChange}
        folder="entregas/1/comprovantes"
      />,
    );
    fireEvent.click(screen.getByText("Ver documento"));
    await waitFor(() => expect(window.open).toHaveBeenCalled());
    expect(sucesso).toHaveBeenCalledWith("Link renovado.");
    expect(erro).not.toHaveBeenCalled();
  });

  it("falha ao gravar após upload é avisada sem rejeição não tratada", async () => {
    upload.mockResolvedValue("https://novo/arquivo");
    const onChange = vi
      .fn()
      .mockRejectedValue(new Error("Nenhum registro foi alterado"));
    const { container } = render(
      <DocumentUploadField value={null} onChange={onChange} folder="f" />,
    );
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["x"], "a.pdf")] },
    });
    await waitFor(() =>
      expect(erro).toHaveBeenCalledWith("Nenhum registro foi alterado"),
    );
  });
});
