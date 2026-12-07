import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// `lalamove_enabled` existia em `feature_flags` (desligada) e nenhum codigo a
// lia: cada pedido na Lalamove custa dinheiro e era disparado de todo jeito.

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  insert: vi.fn(),
  flags: { flags: [] as unknown[], isLoading: false },
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/circuitoAberto", () => ({
  assertCircuitoFechado: () => undefined,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: () => ({ insert: mocks.insert }),
  },
}));

import { useLalamoveOrders } from "./useLalamoveOrders";

function montar() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return renderHook(() => useLalamoveOrders(), {
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children),
  });
}

describe("useLalamoveOrders respeita a flag lalamove_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.invoke.mockResolvedValue({
      data: { orderId: "o1", status: "ASSIGNING" },
      error: null,
    });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.flags = { flags: [], isLoading: false };
  });

  it("recusa criar pedido quando a flag esta desligada", async () => {
    mocks.flags = {
      flags: [{ key: "lalamove_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = montar();

    await act(async () => {
      await expect(result.current.createOrder.mutateAsync({})).rejects.toThrow(
        /desativada/i,
      );
    });

    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("recusa cotacao quando a flag esta desligada", async () => {
    mocks.flags = {
      flags: [{ key: "lalamove_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = montar();

    await act(async () => {
      await expect(
        result.current.getQuotation.mutateAsync({ stops: [] }),
      ).rejects.toThrow(/desativada/i);
    });

    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("recusa enquanto as flags ainda carregam", async () => {
    mocks.flags = { flags: [], isLoading: true };
    const { result } = montar();

    await act(async () => {
      await expect(result.current.createOrder.mutateAsync({})).rejects.toThrow(
        /Verificando/i,
      );
    });

    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("cria o pedido quando a flag esta ligada", async () => {
    mocks.flags = {
      flags: [{ key: "lalamove_enabled", is_enabled: true }],
      isLoading: false,
    };
    const { result } = montar();

    await act(async () => {
      const pedido = await result.current.createOrder.mutateAsync({});
      expect(pedido.orderId).toBe("o1");
    });

    expect(mocks.invoke).toHaveBeenCalledWith(
      "lalamove-api",
      expect.objectContaining({
        body: expect.objectContaining({ path: "/orders" }),
      }),
    );
  });

  it("flag ausente nao desliga a integracao", async () => {
    mocks.flags = {
      flags: [{ key: "outra", is_enabled: true }],
      isLoading: false,
    };
    const { result } = montar();

    await act(async () => {
      await result.current.createOrder.mutateAsync({});
    });

    expect(mocks.invoke).toHaveBeenCalled();
  });
});
