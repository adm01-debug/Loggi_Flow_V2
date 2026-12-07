import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { PickupReceiptUpload } from "./PickupReceiptUpload";

// `coletas.comprovante_coleta_url` existia no banco e nenhuma tela escrevia
// nela. Aqui o alvo e a pasta do upload (`coletas/`, a unica liberada pela
// policy), a URL assinada gravada na coluna e a recusa de arquivo invalido.

const { uploadMock, updateMock, eqMock, urlAssinada, toastSonner, aoSalvar } =
  vi.hoisted(() => ({
    uploadMock: vi.fn(),
    updateMock: vi.fn(),
    eqMock: vi.fn(),
    urlAssinada: vi.fn(),
    toastSonner: { success: vi.fn(), error: vi.fn() },
    aoSalvar: vi.fn(),
  }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: { from: () => ({ upload: uploadMock }) },
    from: () => ({ update: updateMock }),
  },
}));

vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: urlAssinada,
}));

vi.mock("sonner", () => ({ toast: toastSonner }));

const COLETA = "11111111-1111-1111-1111-111111111111";

function anexar(tipo = "image/jpeg", nome = "comprovante.jpg") {
  const campo = screen.getByLabelText("Comprovante da coleta");
  fireEvent.change(campo, {
    target: { files: [new File(["x"], nome, { type: tipo })] },
  });
}

describe("PickupReceiptUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    uploadMock.mockResolvedValue({ error: null });
    eqMock.mockResolvedValue({ error: null });
    updateMock.mockReturnValue({ eq: eqMock });
    urlAssinada.mockResolvedValue("https://exemplo/assinada");
  });

  it("sobe o arquivo na pasta coletas/ e grava a URL assinada na ficha", async () => {
    render(
      <PickupReceiptUpload coletaId={COLETA} onUploadSuccess={aoSalvar} />,
    );
    anexar();

    await waitFor(() => expect(uploadMock).toHaveBeenCalled());
    const caminho = uploadMock.mock.calls[0][0] as string;
    expect(caminho.startsWith(`coletas/${COLETA}_`)).toBe(true);
    expect(caminho.endsWith(".jpg")).toBe(true);

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith(
        { comprovante_coleta_url: "https://exemplo/assinada" },
        { count: "exact" },
      ),
    );
    expect(eqMock).toHaveBeenCalledWith("id", COLETA);
    expect(aoSalvar).toHaveBeenCalled();
  });

  it("recusa arquivo que nao e imagem nem PDF, sem tocar no storage", async () => {
    render(<PickupReceiptUpload coletaId={COLETA} />);
    anexar("text/plain", "planilha.txt");

    await waitFor(() => expect(toastSonner.error).toHaveBeenCalled());
    expect(uploadMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("nao grava nada na ficha quando o upload falha", async () => {
    uploadMock.mockResolvedValue({ error: { message: "RLS" } });
    render(<PickupReceiptUpload coletaId={COLETA} />);
    anexar();

    await waitFor(() => expect(toastSonner.error).toHaveBeenCalled());
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("com comprovante gravado, abre o arquivo e permite remover", async () => {
    render(
      <PickupReceiptUpload
        coletaId={COLETA}
        currentUrl="https://exemplo/antigo"
        onUploadSuccess={aoSalvar}
      />,
    );
    expect(screen.getByRole("link", { name: /Abrir/i })).toHaveAttribute(
      "href",
      "https://exemplo/antigo",
    );

    fireEvent.click(screen.getByRole("button", { name: /Remover/i }));
    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith(
        { comprovante_coleta_url: null },
        { count: "exact" },
      ),
    );
    expect(aoSalvar).toHaveBeenCalled();
  });

  it("RLS que filtra a linha (0 afetadas) não vira falso 'Comprovante removido'", async () => {
    eqMock.mockResolvedValue({ error: null, count: 0 });
    render(
      <PickupReceiptUpload
        coletaId={COLETA}
        currentUrl="https://exemplo/antigo"
        onUploadSuccess={aoSalvar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Remover/i }));
    await waitFor(() => expect(toastSonner.error).toHaveBeenCalled());
    expect(String(toastSonner.error.mock.calls[0][0])).toContain(
      "nada foi alterado",
    );
    expect(toastSonner.success).not.toHaveBeenCalled();
    expect(aoSalvar).not.toHaveBeenCalled();
  });
});

describe("integração da ficha de coleta", () => {
  const ficha = readFileSync(
    "src/components/coletas/PickupDetailsDialog.tsx",
    "utf8",
  );

  it("a ficha renderiza o upload com o id e a URL já gravada", () => {
    expect(ficha).toContain("<PickupReceiptUpload");
    expect(ficha).toContain("coletaId={pickup.id}");
    expect(ficha).toContain("currentUrl={pickup.comprovante_coleta_url}");
  });

  it("a listagem traz a coluna, senão a ficha abriria sempre vazia", () => {
    expect(readFileSync("src/pages/Coletas.tsx", "utf8")).toContain(
      "comprovante_coleta_url",
    );
  });
});
