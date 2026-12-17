import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// `feature_flags.ocr_comprovante_enabled` existia no banco e nenhum codigo a
// lia: com o OCR desligado nas configuracoes cada comprovante continuava
// gastando uma chamada de IA.

const {
  uploadMock,
  invokeMock,
  insertMock,
  updateMock,
  assinadaMock,
  toastMock,
} = vi.hoisted(() => ({
  uploadMock: vi.fn(),
  invokeMock: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  assinadaMock: vi.fn(),
  toastMock: {
    info: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: { from: () => ({ upload: uploadMock, remove: vi.fn() }) },
    from: () => ({
      insert: insertMock,
      update: (corpo: unknown) => {
        updateMock(corpo);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
    functions: { invoke: invokeMock },
  },
}));

vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: (...args: unknown[]) => assinadaMock(...args),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({ toast: toastMock }));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: flags.linhas, isLoading: false }),
}));

import { DeliveryReceiptUpload } from "./DeliveryReceiptUpload";

const ENTREGA = "8f14e45f-ceea-467a-9c1e-1c2b3d4e5f60";

async function subirArquivo() {
  const { container } = render(<DeliveryReceiptUpload entregaId={ENTREGA} />);
  const input = container.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  fireEvent.change(input, {
    target: {
      files: [new File(["x"], "nota.pdf", { type: "application/pdf" })],
    },
  });
  await waitFor(() => expect(updateMock).toHaveBeenCalled());
}

describe("DeliveryReceiptUpload — flag ocr_comprovante_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.linhas = [{ key: "ocr_comprovante_enabled", is_enabled: true }];
    uploadMock.mockResolvedValue({ error: null });
    insertMock.mockResolvedValue({ error: null });
    assinadaMock.mockResolvedValue("https://exemplo/assinada");
    invokeMock.mockResolvedValue({ error: null });
  });

  it("com a flag ligada, chama o OCR", async () => {
    await subirArquivo();
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("ocr-receipt-processor", {
        body: { storage_path: expect.any(String), delivery_id: ENTREGA },
      }),
    );
  });

  it("com a flag desligada, salva o comprovante e NÃO chama o OCR", async () => {
    flags.linhas = [{ key: "ocr_comprovante_enabled", is_enabled: false }];
    await subirArquivo();
    expect(updateMock.mock.calls[0][0]).toMatchObject({
      comprovante_entrega_url: "https://exemplo/assinada",
    });
    await waitFor(() => expect(toastMock.info).toHaveBeenCalled());
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("flag ausente não desliga o OCR", async () => {
    flags.linhas = [];
    await subirArquivo();
    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
  });
});

describe("DeliveryReceiptUpload — aviso do estado do OCR", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.linhas = [{ key: "ocr_comprovante_enabled", is_enabled: true }];
    uploadMock.mockResolvedValue({ error: null });
    insertMock.mockResolvedValue({ error: null });
    assinadaMock.mockResolvedValue("https://exemplo/assinada");
  });

  it("not_implemented: avisa sem alarme e não diz que extraiu dados", async () => {
    invokeMock.mockResolvedValue({
      data: { success: true, data: { implemented: false } },
      error: null,
    });
    await subirArquivo();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain(
      "OCR não executado: a leitura automática ainda não está ativa",
    );
    expect(toastMock.warning).not.toHaveBeenCalled();
    expect(toastMock.success).toHaveBeenCalledWith(
      "Comprovante recebido e vinculado à entrega.",
    );
    expect(toastMock.success).not.toHaveBeenCalledWith(
      expect.stringContaining("extraídos"),
    );
  });

  it("falha da edge: mostra OCR falhou como aviso, mantendo o comprovante salvo", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("boom") });
    await subirArquivo();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("OCR falhou");
    expect(toastMock.warning).toHaveBeenCalledWith(
      expect.stringContaining("OCR falhou"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("OCR lido (sem implemented=false): mostra concluído", async () => {
    invokeMock.mockResolvedValue({ data: { success: true, data: {} }, error: null });
    await subirArquivo();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("OCR concluído");
  });

  it("flag desligada: mostra OCR desativado", async () => {
    flags.linhas = [{ key: "ocr_comprovante_enabled", is_enabled: false }];
    await subirArquivo();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("OCR desativado");
  });
});
