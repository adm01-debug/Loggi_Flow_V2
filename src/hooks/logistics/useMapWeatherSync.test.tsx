import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const { orMock, orderMock } = vi.hoisted(() => ({
  orMock: vi.fn(),
  orderMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        or: (filtro: string) => {
          orMock(filtro);
          return { order: () => orderMock() };
        },
      }),
    }),
    channel: () => {
      const canal = { on: () => canal, subscribe: () => canal };
      return canal;
    },
    removeChannel: vi.fn(),
  },
}));

import { useMapWeatherSync } from "./useMapWeatherSync";

describe("useMapWeatherSync (05-09)", () => {
  beforeEach(() => {
    orMock.mockClear();
    orderMock.mockReset();
  });

  it("nao traz zona vencida: filtra por expires_at", async () => {
    orderMock.mockResolvedValue({ data: [], error: null });
    renderHook(() => useMapWeatherSync());
    await waitFor(() => expect(orMock).toHaveBeenCalled());
    const filtro = String(orMock.mock.calls[0][0]);
    expect(filtro).toContain("expires_at.is.null");
    expect(filtro).toMatch(/expires_at\.gt\.\d{4}-\d{2}-\d{2}/);
  });

  it("mapeia a zona para o formato do mapa, com critical preservado", async () => {
    orderMock.mockResolvedValue({
      data: [
        {
          id: "z1",
          center_lat: -23.55,
          center_lng: -46.63,
          radius: 8000,
          severity: "critical",
          cause: "chuva torrencial",
          suggested_action: "Suspender rota",
          expires_at: "2026-12-03T23:00:00Z",
        },
      ],
      error: null,
    });
    const { result } = renderHook(() => useMapWeatherSync());
    await waitFor(() => expect(result.current.riskZones).toHaveLength(1));
    expect(result.current.riskZones[0]).toMatchObject({
      id: "z1",
      center: [-46.63, -23.55],
      severity: "critical",
      action: "Suspender rota",
    });
  });
});
