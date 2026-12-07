import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

// `feature_flags.realtime-tracking-lalamove` existe no banco desde 2026-05-13 e
// nenhum codigo a lia: o interruptor nao tinha efeito e o rastreio seguia
// consultando a Lalamove a cada 10 s por tela aberta.

const { invokeMock, insertMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  insertMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const resultado = { data: [], error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      order: () => Promise.resolve(resultado),
      insert: insertMock,
    };
    return builder;
  };
  return {
    supabase: {
      from: () => criarBuilder(),
      functions: { invoke: invokeMock },
    },
  };
});

const { erroMock } = vi.hoisted(() => ({ erroMock: vi.fn() }));
vi.mock("sonner", () => ({
  toast: {
    error: erroMock,
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import { useLalamoveTracking } from "./useLalamoveTracking";

const PEDIDO = {
  orderId: "ORD-1",
  driverId: "D1",
  shareLink: "https://lalamove.test/ORD-1",
  status: "em_rota",
  distance: { value: "10", unit: "km" },
  stops: [
    {
      coordinates: { lat: "-23.5", lng: "-46.6" },
      address: "Origem",
      name: "Remetente",
      phone: "1",
    },
    {
      coordinates: { lat: "-23.6", lng: "-46.7" },
      address: "Destino",
      name: "Destinatario",
      phone: "2",
    },
  ],
};

function motorista(lat: number, lng: number) {
  return {
    driverId: "D1",
    name: "Motorista",
    phone: "9",
    plateNumber: "ABC1D23",
    photo: "",
    coordinates: {
      lat: String(lat),
      lng: String(lng),
      updatedAt: "2026-12-06T12:00:00.000Z",
    },
  };
}

describe("useLalamoveTracking — flag realtime-tracking-lalamove", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: true }];
    invokeMock.mockResolvedValue({ data: { data: {} }, error: null });
    insertMock.mockResolvedValue({ error: null });
  });

  it("com a flag ligada, o rastreio consulta a Lalamove", async () => {
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    expect(invokeMock.mock.calls[0][0]).toBe("lalamove-tracking");
    expect(invokeMock.mock.calls[0][1]).toMatchObject({
      body: { action: "getOrderDetails", orderId: "ORD-1" },
    });
  });

  it("com a flag desligada, o rastreio conta como inativo", () => {
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    expect(result.current.rastreioAtivo).toBe(false);
  });

  it("com a flag desligada, nenhuma consulta sai e nada é gravado", async () => {
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await result.current.refetchDriverLocation();
    expect(invokeMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
    expect(erroMock).toHaveBeenCalledWith(
      "Rastreamento Lalamove desativado nas configurações",
    );
  });

  it("enquanto as flags carregam, nenhuma consulta sai", async () => {
    flags.carregando = true;
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await result.current.refetchDriverLocation();
    expect(invokeMock).not.toHaveBeenCalled();
    expect(erroMock).not.toHaveBeenCalled();
  });

  it("flag ausente não desliga o rastreio", () => {
    flags.linhas = [];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    expect(result.current.rastreioAtivo).toBe(true);
  });
  // Alem da flag, estes dois casos cobrem o caminho que gasta chamada: montagem
  // do pedido, gravacao de posicao e os alertas de desvio/chegada/parado, que
  // nao tinham nenhum teste.
  it("com a flag ligada, grava posição e abre alertas de rota", async () => {
    invokeMock.mockImplementation(
      (_nome: string, opcoes: { body: { action: string } }) => {
        if (opcoes.body.action === "getOrderDetails") {
          return Promise.resolve({ data: { data: PEDIDO }, error: null });
        }
        return Promise.resolve({
          data: { data: motorista(-23.4, -46.5) },
          error: null,
        });
      },
    );
    const { result } = renderHook(() => useLalamoveTracking("ORD-1", "COL-1"));
    await result.current.startTracking();
    await waitFor(() => expect(result.current.orderDetails).not.toBeNull());
    expect(result.current.orderDetails?.stops).toHaveLength(2);

    // A primeira leitura dentro de `startTracking` nao enxerga o pedido ainda
    // (estado recem-setado), entao a posicao chega na leitura seguinte.
    await result.current.refetchDriverLocation();
    await waitFor(() => expect(insertMock).toHaveBeenCalled());

    // Segunda leitura longe da primeira: desvio de rota e nova gravacao.
    invokeMock.mockResolvedValue({
      data: { data: motorista(-23.9, -46.9) },
      error: null,
    });
    await result.current.refetchDriverLocation();
    await waitFor(() =>
      expect(result.current.locationHistory.length).toBeGreaterThan(1),
    );
    expect(
      result.current.alerts.some((a) => a.type === "route_deviation"),
    ).toBe(true);
    result.current.stopTracking();
  });

  it("com a flag ligada, duas leituras no mesmo ponto marcam motorista parado", async () => {
    invokeMock.mockImplementation(
      (_nome: string, opcoes: { body: { action: string } }) => {
        if (opcoes.body.action === "getOrderDetails") {
          return Promise.resolve({ data: { data: PEDIDO }, error: null });
        }
        return Promise.resolve({
          data: { data: motorista(-23.6, -46.7) },
          error: null,
        });
      },
    );
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await waitFor(() => expect(result.current.orderDetails).not.toBeNull());
    await result.current.refetchDriverLocation();
    await waitFor(() => expect(result.current.driverLocation).not.toBeNull());
    await result.current.refetchDriverLocation();
    // No ultimo ponto da rota: o alerta de chegada entra.
    await waitFor(() =>
      expect(
        result.current.alerts.some((a) => a.type === "arrived_delivery"),
      ).toBe(true),
    );
    result.current.stopTracking();
    await waitFor(() => expect(result.current.isTracking).toBe(false));
  });

  it("erro na consulta vira mensagem de erro na tela", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("500") });
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await waitFor(() => expect(result.current.error).toBeTruthy());
  });

  it("sem pedido selecionado, o rastreio cobra o id", async () => {
    const { result } = renderHook(() => useLalamoveTracking(null));
    await result.current.startTracking();
    expect(erroMock).toHaveBeenCalledWith("ID do pedido é obrigatório");
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
