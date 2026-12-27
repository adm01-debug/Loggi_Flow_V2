import { describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";

const calculo = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock("@/hooks/logistics/useFreightQuotation", () => ({
  useFreightQuotation: () => ({
    tabelasFrete: [],
    transportadoras: [],
    isLoadingTabelas: false,
    isErrorTabelas: false,
    calculateQuotations: calculo.fn,
  }),
}));

vi.mock("@/hooks/logistics/useSmartCarrierSelection", () => ({
  useSmartCarrierSelection: () => ({ analyzeCarriers: vi.fn() }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/common/useLocalStorage", () => ({
  useLocalStorage: () => [[], vi.fn()],
}));

import { useQuotationFlow } from "@/hooks/logistics/useQuotationFlow";

const entrada = {
  estado_destino: "SP",
  peso_kg: 5,
  volumes: 1,
  valor_mercadoria: 500,
};

describe("useQuotationFlow.calculate", () => {
  it("servidor recusando a cotacao ainda mostra o vazio explicito", async () => {
    calculo.fn.mockRejectedValueOnce(new Error("500"));
    const { result } = renderHook(() => useQuotationFlow());

    await act(async () => {
      await result.current.calculate(entrada);
    });

    expect(result.current.hasSearched).toBe(true);
    expect(result.current.quotationResults).toEqual([]);
  });

  it("marca isCalculating enquanto o servidor nao responde", async () => {
    let responder: (v: unknown[]) => void = () => {};
    calculo.fn.mockReturnValueOnce(
      new Promise((resolve) => {
        responder = resolve;
      }),
    );
    const { result } = renderHook(() => useQuotationFlow());

    let pendente: Promise<void> = Promise.resolve();
    act(() => {
      pendente = result.current.calculate(entrada);
    });
    expect(result.current.isCalculating).toBe(true);

    await act(async () => {
      responder([]);
      await pendente;
    });
    expect(result.current.isCalculating).toBe(false);
  });

  it("lista vazia nao entra no historico", async () => {
    calculo.fn.mockResolvedValueOnce([]);
    const { result } = renderHook(() => useQuotationFlow());

    await act(async () => {
      await result.current.calculate(entrada);
    });

    expect(result.current.history).toEqual([]);
  });
});
