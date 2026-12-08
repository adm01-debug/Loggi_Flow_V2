import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// `reGeocodeDelivery` ficava no hook sem nenhum botao na tela, e devolvia
// sucesso sem olhar se a gravacao em `entregas` tinha passado — a policy de
// UPDATE exige admin, logo um operador via "atualizado" e nada salvava.

const ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-2026-0001",
  status: "em_transito",
  endereco_entrega: "Rua das Flores, 100",
  previsao_entrega: null,
  data_entrega_efetiva: null,
  latitude: null,
  longitude: null,
  geocoded_at: null,
  transportadora: null,
  cliente: {
    id: "c1",
    nome_fantasia: "Cliente",
    razao_social: "Cliente LTDA",
    cidade: "São Paulo",
    estado: "SP",
  },
};

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        not: () => ({
          order: () => Promise.resolve({ data: [ENTREGA], error: null }),
        }),
      }),
      update: (payload: Record<string, unknown>) => {
        mocks.update(payload);
        return { eq: () => mocks.update.mock.results[mocks.update.mock.results.length - 1]?.value };
      },
    }),
    functions: { invoke: mocks.invoke },
  },
}));

import { useDeliveryRoutes } from "./useDeliveryRoutes";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useDeliveryRoutes(false), {
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children),
  });
}

describe("useDeliveryRoutes.reGeocodeDelivery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("grava latitude e longitude e devolve sucesso", async () => {
    mocks.invoke.mockResolvedValue({
      data: { coordinates: { lat: -23.5, lng: -46.6 } },
      error: null,
    });
    mocks.update.mockReturnValue(Promise.resolve({ error: null }));

    const { result } = montar();
    await waitFor(() => expect(result.current.data?.length).toBe(1));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.reGeocodeDelivery("e1");
    });

    expect(ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: -23.5, longitude: -46.6 }),
    );
  });

  it("devolve falha quando o UPDATE em entregas e negado", async () => {
    mocks.invoke.mockResolvedValue({
      data: { coordinates: { lat: -23.5, lng: -46.6 } },
      error: null,
    });
    mocks.update.mockReturnValue(
      Promise.resolve({ error: { message: "permission denied" } }),
    );

    const { result } = montar();
    await waitFor(() => expect(result.current.data?.length).toBe(1));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.reGeocodeDelivery("e1");
    });

    expect(ok).toBe(false);
  });

  it("devolve falha quando o UPDATE casa com zero linhas (RLS filtrou)", async () => {
    mocks.invoke.mockResolvedValue({
      data: { coordinates: { lat: -23.5, lng: -46.6 } },
      error: null,
    });
    mocks.update.mockReturnValue(Promise.resolve({ error: null, count: 0 }));

    const { result } = montar();
    await waitFor(() => expect(result.current.data?.length).toBe(1));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.reGeocodeDelivery("e1");
    });

    expect(ok).toBe(false);
  });

  it("devolve falha quando o endereco nao geocodifica", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { message: "nada" } });
    mocks.update.mockReturnValue(Promise.resolve({ error: null }));

    const { result } = montar();
    await waitFor(() => expect(result.current.data?.length).toBe(1));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.reGeocodeDelivery("e1");
    });

    expect(ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
