import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, waitFor } from "@testing-library/react";

// UPDATE de alertas_custo é só para admin: sem { count: "exact" } o RLS que
// esconde a linha devolve sucesso com zero linhas e a tela avisaria "salvo".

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
import { useEditarAlertaCusto } from "./useEditarAlertaCusto";
import { makeQueryClient, renderHookWithQuery } from "@/test/renderWithQuery";

const dados = {
  id: "a-1",
  tipo: "global" as const,
  transportadora_id: null,
  estado_destino: null,
  limite_mensal: 2000,
  limite_por_entrega: null,
  notificar_percentual: 90,
  ativo: true,
};

function montarBanco(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const update = vi.fn(
    (_payload: Record<string, unknown>, _opcoes?: { count?: string }) => ({
      eq,
    }),
  );
  fromMock.mockReturnValue({ update });
  return { update, eq };
}

describe("useEditarAlertaCusto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("grava com count exact, sem o id no payload, e invalida o cache", async () => {
    const { update, eq } = montarBanco({ error: null, count: 1 });
    const client: QueryClient = makeQueryClient();
    const invalidar = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHookWithQuery(
      () => useEditarAlertaCusto(),
      client,
    );

    await act(async () => {
      await result.current.mutateAsync(dados);
    });

    expect(fromMock).toHaveBeenCalledWith("alertas_custo");
    const [payload, opcoes] = update.mock.calls[0];
    expect(opcoes).toEqual({ count: "exact" });
    expect(payload).not.toHaveProperty("id");
    expect(payload).toMatchObject({ limite_mensal: 2000, ativo: true });
    expect(eq).toHaveBeenCalledWith("id", "a-1");
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["alertas-custo"] });
    expect(toastSuccess).toHaveBeenCalled();
  });

  it("zero linhas afetadas vira erro e não avisa sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    const { result } = renderHookWithQuery(() => useEditarAlertaCusto());

    await act(async () => {
      await result.current.mutateAsync(dados).catch(() => undefined);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/nada foi alterado/);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it("propaga o erro do banco", async () => {
    montarBanco({ error: new Error("falha de rede"), count: null });
    const { result } = renderHookWithQuery(() => useEditarAlertaCusto());

    await act(async () => {
      await result.current.mutateAsync(dados).catch(() => undefined);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("falha de rede"),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
