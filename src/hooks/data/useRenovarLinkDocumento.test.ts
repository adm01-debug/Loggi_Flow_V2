import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const assinada = vi.fn();
vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: (...args: unknown[]) => assinada(...args),
}));

const { useRenovarLinkDocumento } =
  await import("@/hooks/data/useRenovarLinkDocumento");

const URL_ANTIGA =
  "https://x.supabase.co/storage/v1/object/sign/documents/entregas/1/a%20b.pdf?token=velho";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useRenovarLinkDocumento", () => {
  it("gera URL nova de 1 ano a partir do caminho da URL antiga", async () => {
    assinada.mockResolvedValue("https://novo/link");
    const { result } = renderHook(() => useRenovarLinkDocumento());

    let nova: string | null = null;
    await act(async () => {
      nova = await result.current.renovar(URL_ANTIGA);
    });

    expect(nova).toBe("https://novo/link");
    expect(assinada).toHaveBeenCalledWith(
      "entregas/1/a b.pdf",
      60 * 60 * 24 * 365,
    );
    expect(result.current.erro).toBeNull();
    expect(result.current.isRenovando).toBe(false);
  });

  it("URL que não é do storage: erro e nenhuma chamada", async () => {
    const { result } = renderHook(() => useRenovarLinkDocumento());
    let nova: string | null = "x";
    await act(async () => {
      nova = await result.current.renovar("https://exemplo.com/a.pdf");
    });
    expect(nova).toBeNull();
    expect(result.current.erro).toMatch(/identificar o arquivo/);
    expect(assinada).not.toHaveBeenCalled();
  });

  it("bucket diferente de documents não é renovado", async () => {
    const { result } = renderHook(() => useRenovarLinkDocumento());
    await act(async () => {
      await result.current.renovar(
        "https://x.supabase.co/storage/v1/object/sign/avatars/u/a.png?token=t",
      );
    });
    expect(result.current.erro).not.toBeNull();
    expect(assinada).not.toHaveBeenCalled();
  });

  it("falha do storage (null) vira mensagem de erro", async () => {
    assinada.mockResolvedValue(null);
    const { result } = renderHook(() => useRenovarLinkDocumento());
    let nova: string | null = "x";
    await act(async () => {
      nova = await result.current.renovar(URL_ANTIGA);
    });
    expect(nova).toBeNull();
    expect(result.current.erro).toMatch(/renovar o link/);
    expect(result.current.isRenovando).toBe(false);
  });

  it("exceção do storage também vira erro e solta o loading", async () => {
    assinada.mockRejectedValue(new Error("rede"));
    const { result } = renderHook(() => useRenovarLinkDocumento());
    await act(async () => {
      await result.current.renovar(URL_ANTIGA);
    });
    expect(result.current.erro).toMatch(/Erro ao renovar/);
    expect(result.current.isRenovando).toBe(false);
  });
});
