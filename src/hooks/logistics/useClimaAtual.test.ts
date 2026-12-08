import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

import { coordenadaValida, useClimaAtual } from "./useClimaAtual";

const CLIMA = {
  lat: -23.55,
  lon: -46.63,
  available: true,
  condition: "chuva leve",
  tempC: 21,
  humidity: 80,
  rainLast1hMm: 1.2,
  windMps: 3,
  summary: "Clima atual: chuva leve, 21°C",
  fetchedAt: "2026-12-07T12:00:00.000Z",
};

describe("useClimaAtual", () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  it("chama get-weather-data com lat/lon e devolve o clima", async () => {
    invokeMock.mockResolvedValue({ data: CLIMA, error: null });
    const { result } = renderHookWithQuery(() => useClimaAtual(-23.55, -46.63));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invokeMock).toHaveBeenCalledWith("get-weather-data", {
      body: { lat: -23.55, lon: -46.63 },
    });
    expect(result.current.data?.tempC).toBe(21);
  });

  it("nao consulta sem coordenada (vazio)", () => {
    const { result } = renderHookWithQuery(() => useClimaAtual(null, null));
    expect(result.current.fetchStatus).toBe("idle");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("nao consulta coordenada fora da faixa (seguranca)", () => {
    const { result } = renderHookWithQuery(() => useClimaAtual(95, -46.63));
    expect(result.current.fetchStatus).toBe("idle");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("propaga erro da function", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("falhou") });
    const { result } = renderHookWithQuery(() => useClimaAtual(-23.55, -46.63));
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("rejeita resposta sem o campo available", async () => {
    invokeMock.mockResolvedValue({ data: { foo: 1 }, error: null });
    const { result } = renderHookWithQuery(() => useClimaAtual(-23.55, -46.63));
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("coordenadaValida", () => {
  it("valida faixa e tipo", () => {
    expect(coordenadaValida(-23.5, -46.6)).toBe(true);
    expect(coordenadaValida(0, 0)).toBe(true);
    expect(coordenadaValida(null, 1)).toBe(false);
    expect(coordenadaValida(1, undefined)).toBe(false);
    expect(coordenadaValida(91, 0)).toBe(false);
    expect(coordenadaValida(0, 181)).toBe(false);
    expect(coordenadaValida(Number.NaN, 0)).toBe(false);
  });
});
