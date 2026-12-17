import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";

// `coletas.nf_anexo_url` existia desde a migration 20251215123841 sem nenhum
// escritor: nao havia como anexar o arquivo da NF do fornecedor. Este teste
// prova a pasta exigida pelas policies do bucket `documents` e a URL assinada.

const { uploadMock, assinadaMock, toastErroMock, toastOkMock } = vi.hoisted(
  () => ({
    uploadMock: vi.fn(),
    assinadaMock: vi.fn(),
    toastErroMock: vi.fn(),
    toastOkMock: vi.fn(),
  }),
);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: uploadMock }) } },
}));

vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: (...args: unknown[]) => assinadaMock(...args),
}));

vi.mock("sonner", () => ({
  toast: { error: toastErroMock, success: toastOkMock },
}));

import { NfAnexoUpload } from "./NfAnexoUpload";

const COLETA = "11111111-2222-3333-4444-555555555555";

function montar() {
  const onUploaded = vi.fn();
  const { container } = render(
    <NfAnexoUpload coletaId={COLETA} onUploaded={onUploaded} />,
  );
  const input = container.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  return { onUploaded, input };
}

function arquivo(nome: string, tipo: string) {
  return new File(["x"], nome, { type: tipo });
}

describe("NfAnexoUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    uploadMock.mockResolvedValue({ error: null });
    assinadaMock.mockResolvedValue("https://exemplo/assinada");
  });

  it("grava na pasta que as policies do bucket liberam", async () => {
    const { onUploaded, input } = montar();
    fireEvent.change(input, {
      target: { files: [arquivo("nota.pdf", "application/pdf")] },
    });
    await waitFor(() => expect(uploadMock).toHaveBeenCalled());
    const caminho = uploadMock.mock.calls[0][0] as string;
    expect(caminho.startsWith(`entregas/coleta_${COLETA}_`)).toBe(true);
    expect(caminho.endsWith(".pdf")).toBe(true);
    await waitFor(() =>
      expect(onUploaded).toHaveBeenCalledWith("https://exemplo/assinada"),
    );
  });

  it("devolve URL assinada, não pública (bucket é privado)", async () => {
    const { input } = montar();
    fireEvent.change(input, {
      target: { files: [arquivo("nota.jpg", "image/jpeg")] },
    });
    await waitFor(() => expect(assinadaMock).toHaveBeenCalled());
    expect(assinadaMock.mock.calls[0][1]).toBe(60 * 60 * 24 * 365);
  });

  it("recusa arquivo que não é imagem nem PDF", async () => {
    const { onUploaded, input } = montar();
    fireEvent.change(input, {
      target: { files: [arquivo("nota.txt", "text/plain")] },
    });
    await waitFor(() => expect(toastErroMock).toHaveBeenCalled());
    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("falha no upload não chama o callback", async () => {
    uploadMock.mockResolvedValue({ error: new Error("rls") });
    const { onUploaded, input } = montar();
    fireEvent.change(input, {
      target: { files: [arquivo("nota.pdf", "application/pdf")] },
    });
    await waitFor(() => expect(toastErroMock).toHaveBeenCalled());
    expect(onUploaded).not.toHaveBeenCalled();
  });
});
