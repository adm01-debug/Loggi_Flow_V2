import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";
import { ImageUploader } from "./ImageUploader";

// `deleteImage` existia em useImageUpload sem nenhum chamador: remover a foto
// tirava a URL da lista e deixava o arquivo no bucket para sempre.

const mocks = vi.hoisted(() => ({
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
  refreshSignedUrl: vi.fn(),
}));

vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({
    uploadImage: mocks.uploadImage,
    deleteImage: mocks.deleteImage,
    refreshSignedUrl: mocks.refreshSignedUrl,
    uploading: false,
    progress: 0,
  }),
}));

const BASE = "https://exemplo.supabase.co/storage/v1/object";
const FOTO_A = `${BASE}/sign/ocorrencias-fotos/a.jpg?token=t1`;
const FOTO_B = `${BASE}/sign/ocorrencias-fotos/sub/b.jpg?token=t2`;

function renderizar(ui: ReactElement) {
  const qc = new QueryClient();
  return render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  });
}

describe("ImageUploader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteImage.mockResolvedValue(true);
    mocks.refreshSignedUrl.mockImplementation(
      async (path: string) =>
        `${BASE}/sign/ocorrencias-fotos/${path}?token=novo`,
    );
  });

  it("apaga o arquivo no bucket ao remover a foto", async () => {
    const onImagesChange = vi.fn();
    renderizar(
      <ImageUploader
        images={[FOTO_A, FOTO_B]}
        onImagesChange={onImagesChange}
      />,
    );

    const botoes = screen.getAllByRole("button");
    // Cada foto rende um botao de zoom e um de remover, nesta ordem.
    fireEvent.click(botoes[3]);

    expect(onImagesChange).toHaveBeenCalledWith([FOTO_A]);
    await waitFor(() =>
      expect(mocks.deleteImage).toHaveBeenCalledWith("sub/b.jpg"),
    );
  });

  it("nao chama deleteImage quando a URL nao e do bucket", async () => {
    const onImagesChange = vi.fn();
    renderizar(
      <ImageUploader
        images={["https://cdn.externo.com/foto.jpg"]}
        onImagesChange={onImagesChange}
      />,
    );

    fireEvent.click(screen.getAllByRole("button")[1]);

    expect(onImagesChange).toHaveBeenCalledWith([]);
    await waitFor(() => expect(mocks.deleteImage).not.toHaveBeenCalled());
  });

  it("nao oferece o botao de remover quando desabilitado", () => {
    renderizar(
      <ImageUploader images={[FOTO_A]} onImagesChange={vi.fn()} disabled />,
    );

    // So o botao de zoom sobra.
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("amplia a foto dentro do proprio bloco, sem abrir outro modal", async () => {
    renderizar(<ImageUploader images={[FOTO_A]} onImagesChange={vi.fn()} />);

    // Etapa 078: a previa era um Dialog, que empilhava modal sobre modal.
    await screen.findByAltText("Foto 1");
    fireEvent.click(screen.getByRole("button", { name: "Ampliar foto 1" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByAltText("Pré-visualização da foto")).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar pré-visualização" }),
    );
    expect(screen.queryByAltText("Pré-visualização da foto")).toBeNull();
  });

  it("exibe miniatura e previa com link renovado, mantendo a URL gravada na lista", async () => {
    const onImagesChange = vi.fn();
    renderizar(
      <ImageUploader
        images={[FOTO_A, FOTO_B]}
        onImagesChange={onImagesChange}
      />,
    );
    const nova = `${BASE}/sign/ocorrencias-fotos/a.jpg?token=novo`;

    expect(await screen.findByAltText("Foto 1")).toHaveAttribute("src", nova);
    fireEvent.click(screen.getByRole("button", { name: "Ampliar foto 1" }));
    expect(screen.getByAltText("Pré-visualização da foto")).toHaveAttribute(
      "src",
      nova,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover foto 2" }));
    expect(onImagesChange).toHaveBeenCalledWith([FOTO_A]);
  });
});
