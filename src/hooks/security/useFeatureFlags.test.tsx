import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// RLS de feature_flags: UPDATE so para admin. Para quem nao e admin o UPDATE
// casa com zero linhas e o PostgREST devolve sucesso: a tela avisava
// "Flag ativada" sem nada ter sido gravado.
const mocks = vi.hoisted(() => ({
  escrita: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number | null;
  },
  updateArgs: [] as unknown[][],
  toastSucesso: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSucesso, error: mocks.toastErro },
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const eq = () => Promise.resolve(mocks.escrita);
    const update = (...args: unknown[]) => {
      mocks.updateArgs.push(args);
      return { eq };
    };
    const order = () => Promise.resolve({ data: [], error: null });
    const select = () => ({ order });
    return { select, update };
  };
  return { supabase: { from } };
});

import { renderHookWithQuery } from "@/test/renderWithQuery";

import { useFeatureFlagsAdmin } from "./useFeatureFlags";

beforeEach(() => {
  mocks.escrita = { error: null, count: 1 };
  mocks.updateArgs = [];
  mocks.toastSucesso.mockReset();
  mocks.toastErro.mockReset();
});

describe("useFeatureFlagsAdmin - toggleFlag", () => {
  it("count 1 pede count exact e avisa sucesso", async () => {
    const { result } = renderHookWithQuery(() => useFeatureFlagsAdmin());
    await act(async () => {
      result.current.toggleFlag.mutate({ id: "f-1", isEnabled: true });
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith("Flag ativada"),
    );
    expect(mocks.updateArgs[0]?.[1]).toEqual({ count: "exact" });
    expect(mocks.toastErro).not.toHaveBeenCalled();
  });

  it("count 0 (RLS filtrou) vira erro e nao avisa sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    const { result } = renderHookWithQuery(() => useFeatureFlagsAdmin());
    await act(async () => {
      result.current.toggleFlag.mutate({ id: "f-1", isEnabled: true });
    });

    await waitFor(() => expect(mocks.toastErro).toHaveBeenCalledTimes(1));
    expect(mocks.toastErro.mock.calls[0][0]).toContain("Alterar a flag");
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});

describe("useFeatureFlagsAdmin - setMetadataNumber", () => {
  const entrada = {
    id: "f-1",
    metadata: { limite: 1 },
    field: "limite",
    value: 5,
  };

  it("count 1 avisa o valor salvo", async () => {
    const { result } = renderHookWithQuery(() => useFeatureFlagsAdmin());
    await act(async () => {
      result.current.setMetadataNumber.mutate(entrada);
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith("Valor salvo: 5"),
    );
    expect(mocks.updateArgs[0]?.[1]).toEqual({ count: "exact" });
  });

  it("count 0 (RLS filtrou) vira erro e nao avisa sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    const { result } = renderHookWithQuery(() => useFeatureFlagsAdmin());
    await act(async () => {
      result.current.setMetadataNumber.mutate(entrada);
    });

    await waitFor(() => expect(mocks.toastErro).toHaveBeenCalledTimes(1));
    expect(mocks.toastErro.mock.calls[0][0]).toContain(
      "Salvar o valor da flag",
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});
