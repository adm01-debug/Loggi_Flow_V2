import { describe, expect, it, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";

// DELETE de ocorrencias é só para admin: sem { count: "exact" } o RLS que
// esconde a linha devolve sucesso com zero linhas e a tela avisaria "excluída".

const { fromMock, toastSuccess, toastError } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

import { QueryClient } from "@tanstack/react-query";
import { useExcluirOcorrencia } from "./useExcluirOcorrencia";
import { makeQueryClient, renderHookWithQuery } from "@/test/renderWithQuery";

function montarBanco(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const del = vi.fn((_opcoes?: { count?: string }) => ({ eq }));
  fromMock.mockReturnValue({ delete: del });
  return { del, eq };
}

describe("useExcluirOcorrencia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("apaga com count exact, invalida o cache, avisa e chama onExcluida", async () => {
    const { del, eq } = montarBanco({ error: null, count: 1 });
    const client: QueryClient = makeQueryClient();
    const invalidar = vi.spyOn(client, "invalidateQueries");
    const onExcluida = vi.fn();
    const { result } = renderHookWithQuery(
      () => useExcluirOcorrencia({ onExcluida }),
      client,
    );

    await act(async () => {
      await result.current.mutateAsync("o-1");
    });

    expect(fromMock).toHaveBeenCalledWith("ocorrencias");
    expect(del).toHaveBeenCalledWith({ count: "exact" });
    expect(eq).toHaveBeenCalledWith("id", "o-1");
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["ocorrencias"] });
    expect(toastSuccess).toHaveBeenCalled();
    expect(onExcluida).toHaveBeenCalled();
  });

  it("zero linhas afetadas vira erro e não avisa sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    const onExcluida = vi.fn();
    const { result } = renderHookWithQuery(() =>
      useExcluirOcorrencia({ onExcluida }),
    );

    await act(async () => {
      await result.current.mutateAsync("o-1").catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(onExcluida).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("Excluir a ocorrência"),
    );
  });

  it("erro do banco (ex.: FK) mostra a mensagem e não avisa sucesso", async () => {
    montarBanco({ error: new Error("violates foreign key constraint") });
    const { result } = renderHookWithQuery(() => useExcluirOcorrencia());

    await act(async () => {
      await result.current.mutateAsync("o-1").catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("foreign key"),
    );
  });
});
