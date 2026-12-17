import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => ({
  resultado: {
    error: null as { message: string } | null,
    count: 1 as number | null,
  },
  update: vi.fn(),
  eq: vi.fn(),
  toastErro: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastOk, error: mocks.toastErro },
}));

vi.mock("@/integrations/supabase/client", () => {
  const lista = Promise.resolve({ data: [], error: null });
  const chain = {
    select: () => chain,
    order: () => lista,
    update: (...args: unknown[]) => {
      mocks.update(...args);
      return chain;
    },
    eq: (...args: unknown[]) => {
      mocks.eq(...args);
      return Promise.resolve(mocks.resultado);
    },
  };
  return { supabase: { from: () => chain } };
});

import { useLogisticaReversaReal } from "./useLogisticaReversaReal";

const dados = {
  motivo: "Avaria",
  descricao_detalhada: null,
  prioridade: "media" as const,
  codigo_rastreio_reverso: null,
  cliente_id: "c1",
  entrega_id: "e1",
  valor_estorno: 99.9,
};

describe("useLogisticaReversaReal.update", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resultado = { error: null, count: 1 };
  });

  it("grava vínculos e estorno pedindo count exact", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await act(async () => {
      await result.current.update.mutateAsync({ id: "r1", dados });
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        cliente_id: "c1",
        entrega_id: "e1",
        valor_estorno: 99.9,
      }),
      { count: "exact" },
    );
    expect(mocks.eq).toHaveBeenCalledWith("id", "r1");
    expect(mocks.toastOk).toHaveBeenCalled();
  });

  it("zero linhas (RLS) vira erro, não sucesso", async () => {
    mocks.resultado = { error: null, count: 0 };
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await act(async () => {
      await result.current.update
        .mutateAsync({ id: "r1", dados })
        .catch(() => undefined);
    });
    await waitFor(() => expect(mocks.toastErro).toHaveBeenCalled());
    expect(mocks.toastOk).not.toHaveBeenCalled();
  });
});
