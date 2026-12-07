import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Exclusao logica e restauracao por id: se o RLS filtra a linha, o UPDATE casa
// com zero linhas e o PostgREST responde sucesso. O usuario lia "movido para a
// lixeira" e o item continuava na lista.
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
    return { update };
  };
  return { supabase: { from } };
});

import { renderHookWithQuery } from "@/test/renderWithQuery";

import { useSoftDelete } from "./useSoftDelete";

beforeEach(() => {
  mocks.escrita = { error: null, count: 1 };
  mocks.updateArgs = [];
  mocks.toastSucesso.mockReset();
  mocks.toastErro.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

const montar = () =>
  renderHookWithQuery(() => useSoftDelete("clientes", [["clientes"]]));

describe("useSoftDelete - softDelete", () => {
  it("count 1 pede count exact e avisa sucesso", async () => {
    const { result } = montar();
    await act(async () => {
      result.current.softDelete("c-1");
    });

    await waitFor(() => expect(mocks.toastSucesso).toHaveBeenCalledTimes(1));
    expect(mocks.toastSucesso.mock.calls[0][0]).toBe(
      "Item movido para a lixeira",
    );
    expect(mocks.updateArgs[0]?.[1]).toEqual({ count: "exact" });
    expect(mocks.toastErro).not.toHaveBeenCalled();
  });

  it("count 0 (RLS filtrou) vira erro e nao avisa sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    const { result } = montar();
    await act(async () => {
      result.current.softDelete("c-1");
    });

    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith("Erro ao remover item"),
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});

describe("useSoftDelete - restore", () => {
  it("count 1 avisa restauracao", async () => {
    const { result } = montar();
    await act(async () => {
      result.current.restore("c-1");
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith(
        "Item restaurado com sucesso",
      ),
    );
    expect(mocks.updateArgs[0]?.[1]).toEqual({ count: "exact" });
  });

  it("count 0 (RLS filtrou) vira erro e nao avisa sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    const { result } = montar();
    await act(async () => {
      result.current.restore("c-1");
    });

    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith("Erro ao restaurar item"),
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});
