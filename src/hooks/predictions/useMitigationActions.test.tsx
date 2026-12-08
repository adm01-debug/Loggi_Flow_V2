import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// RLS de mitigation_actions: dono ou admin. Excluir mitigacao alheia casa com
// zero linhas: a tela avisava "Mitigação removida" e o registro continuava la.
const mocks = vi.hoisted(() => ({
  escrita: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number | null;
  },
  deleteArgs: [] as unknown[][],
  toastSucesso: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSucesso, error: mocks.toastErro },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" } }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const eq = () => Promise.resolve(mocks.escrita);
    const del = (...args: unknown[]) => {
      mocks.deleteArgs.push(args);
      return { eq };
    };
    const limit = () => Promise.resolve({ data: [], error: null });
    const order = () => ({ limit });
    const select = () => ({ order });
    return { select, delete: del };
  };
  return { supabase: { from } };
});

import { renderHookWithQuery } from "@/test/renderWithQuery";

import { useMitigationActions } from "./useMitigationActions";

beforeEach(() => {
  mocks.escrita = { error: null, count: 1 };
  mocks.deleteArgs = [];
  mocks.toastSucesso.mockReset();
  mocks.toastErro.mockReset();
});

describe("useMitigationActions - remove", () => {
  it("count 1 pede count exact e avisa sucesso", async () => {
    const { result } = renderHookWithQuery(() => useMitigationActions());
    await act(async () => {
      result.current.remove.mutate("m-1");
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith("Mitigação removida"),
    );
    expect(mocks.deleteArgs[0]).toEqual([{ count: "exact" }]);
    expect(mocks.toastErro).not.toHaveBeenCalled();
  });

  it("count 0 (RLS filtrou) vira toast de falha e nao de sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    const { result } = renderHookWithQuery(() => useMitigationActions());
    await act(async () => {
      result.current.remove.mutate("m-1");
    });

    await waitFor(() => expect(mocks.toastErro).toHaveBeenCalledTimes(1));
    expect(mocks.toastErro.mock.calls[0][0]).toContain("Remover a mitigação");
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});
