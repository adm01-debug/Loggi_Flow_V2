import { describe, expect, it } from "vitest";
import { pathDoStorage } from "./storagePath";

const BASE = "https://jvfhclubfpxrtrrazrgr.supabase.co/storage/v1/object";

describe("pathDoStorage", () => {
  it("le o caminho de uma URL assinada e descarta o token", () => {
    expect(
      pathDoStorage(
        `${BASE}/sign/ocorrencias-fotos/1764990000-ab12cd.jpg?token=eyJhbGci`,
        "ocorrencias-fotos",
      ),
    ).toBe("1764990000-ab12cd.jpg");
  });

  it("le caminho com subpasta", () => {
    expect(
      pathDoStorage(`${BASE}/sign/avatars/u-1/foto.jpg?token=x`, "avatars"),
    ).toBe("u-1/foto.jpg");
  });

  it("aceita URL publica antiga", () => {
    expect(
      pathDoStorage(
        `${BASE}/public/ocorrencias-fotos/a.jpg`,
        "ocorrencias-fotos",
      ),
    ).toBe("a.jpg");
  });

  it("decodifica caracteres escapados", () => {
    expect(
      pathDoStorage(
        `${BASE}/sign/avatars/pasta%20com%20espaco/a.jpg`,
        "avatars",
      ),
    ).toBe("pasta com espaco/a.jpg");
  });

  it("devolve null quando a URL e de outro bucket", () => {
    expect(
      pathDoStorage(`${BASE}/sign/avatars/a.jpg`, "ocorrencias-fotos"),
    ).toBeNull();
  });

  it("devolve null para URL fora do storage, vazia ou nula", () => {
    expect(pathDoStorage("https://exemplo.com/a.jpg", "avatars")).toBeNull();
    expect(pathDoStorage("", "avatars")).toBeNull();
    expect(pathDoStorage(null, "avatars")).toBeNull();
    expect(pathDoStorage(`${BASE}/sign/avatars/`, "avatars")).toBeNull();
  });
});
