import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ImageUploader } from "./ImageUploader";

// `deleteImage` existia em useImageUpload sem nenhum chamador: remover a foto
// tirava a URL da lista e deixava o arquivo no bucket para sempre.

const mocks = vi.hoisted(() => ({
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));

vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({
    uploadImage: mocks.uploadImage,
    deleteImage: mocks.deleteImage,
    uploading: false,
    progress: 0,
  }),
}));

const BASE = "https://exemplo.supabase.co/storage/v1/object";
const FOTO_A = `${BASE}/sign/ocorrencias-fotos/a.jpg?token=t1`;
const FOTO_B = `${BASE}/sign/ocorrencias-fotos/sub/b.jpg?token=t2`;

describe("ImageUploader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteImage.mockResolvedValue(true);
  });

  it("apaga o arquivo no bucket ao remover a foto", async () => {
    const onImagesChange = vi.fn();
    render(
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
    render(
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
    render(
      <ImageUploader images={[FOTO_A]} onImagesChange={vi.fn()} disabled />,
    );

    // So o botao de zoom sobra.
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("amplia a foto dentro do proprio bloco, sem abrir outro modal", () => {
    render(<ImageUploader images={[FOTO_A]} onImagesChange={vi.fn()} />);

    // Etapa 078: a previa era um Dialog, que empilhava modal sobre modal.
    fireEvent.click(screen.getByRole("button", { name: "Ampliar foto 1" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByAltText("Pré-visualização da foto")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Fechar pré-visualização" }));
    expect(screen.queryByAltText("Pré-visualização da foto")).toBeNull();
  });
});
