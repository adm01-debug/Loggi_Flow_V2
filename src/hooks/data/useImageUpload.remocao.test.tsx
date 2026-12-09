import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const remove = vi.fn();
const erro = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ remove }) } },
}));
vi.mock("sonner", () => ({ toast: { error: erro, success: vi.fn() } }));

const { useImageUpload } = await import("@/hooks/data/useImageUpload");

describe("useImageUpload — exclusão", () => {
  beforeEach(() => {
    remove.mockReset();
    erro.mockReset();
  });

  it("devolve true quando o storage removeu o objeto", async () => {
    remove.mockResolvedValue({ error: null, data: [{ name: "a.jpg" }] });
    const { result } = renderHook(() => useImageUpload("ocorrencias-fotos"));
    let ok = false;
    await act(async () => {
      ok = await result.current.deleteImage("a.jpg");
    });
    expect(ok).toBe(true);
    expect(erro).not.toHaveBeenCalled();
  });

  it("avisa e devolve false quando o storage devolve lista vazia (RLS)", async () => {
    remove.mockResolvedValue({ error: null, data: [] });
    const { result } = renderHook(() => useImageUpload("ocorrencias-fotos"));
    let ok = true;
    await act(async () => {
      ok = await result.current.deleteImage("a.jpg");
    });
    expect(ok).toBe(false);
    expect(erro).toHaveBeenCalledWith(
      expect.stringContaining("só quem enviou"),
    );
  });
});
