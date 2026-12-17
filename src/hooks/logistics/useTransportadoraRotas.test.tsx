import { describe, expect, it, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";

// DELETE em transportadora_rotas é só para admin: com o RLS escondendo a linha o
// PostgREST devolve sucesso com zero linhas e a tela avisaria "Rota removida".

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
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: undefined }),
}));

import { useTransportadoraRotas } from "./useTransportadoraRotas";
import { renderHookWithQuery } from "@/test/renderWithQuery";

function montarBanco(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const del = vi.fn((_opcoes?: { count?: string }) => ({ eq }));
  // As queries de leitura do hook rodam no mount: respondem vazio.
  const leitura = {
    select: vi.fn(() => leitura),
    order: vi.fn(() => leitura),
    eq: vi.fn(() => leitura),
    then: (res: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(res),
  };
  fromMock.mockReturnValue({ ...leitura, delete: del });
  return { del, eq };
}

describe("useTransportadoraRotas.deleteRota — escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("count 1: pede count exact, filtra por id e avisa sucesso", async () => {
    const { del, eq } = montarBanco({ error: null, count: 1 });
    const { result } = renderHookWithQuery(() => useTransportadoraRotas());

    await act(async () => {
      await result.current.deleteRota.mutateAsync("r-1");
    });

    expect(del).toHaveBeenCalledWith({ count: "exact" });
    expect(eq).toHaveBeenCalledWith("id", "r-1");
    expect(toastSuccess).toHaveBeenCalledWith("Rota removida com sucesso!");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("count 0: vira erro e não avisa sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    const { result } = renderHookWithQuery(() => useTransportadoraRotas());

    await act(async () => {
      await result.current.deleteRota.mutateAsync("r-1").catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith("Erro ao remover rota");
  });
});
