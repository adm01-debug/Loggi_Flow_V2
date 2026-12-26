import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useGeocoding } from "./useGeocoding";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } },
}));

const RESPOSTA = {
  data: {
    coordinates: { lat: -23.55, lng: -46.63 },
    placeName: "São Paulo, SP",
    confidence: 0.9,
  },
  error: null,
};

describe("useGeocoding", () => {
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue(RESPOSTA);
  });

  it("devolve o endereco geocodificado e guarda no cache com a trilha do provedor", async () => {
    const { result } = renderHook(() => useGeocoding());
    let primeiro;
    await act(async () => {
      primeiro = await result.current.geocodeAddress("Av Paulista 1000");
    });
    expect(primeiro).toEqual({ ...RESPOSTA.data, provedor: "openstreetmap" });
    expect(invoke).toHaveBeenCalledTimes(1);

    // segunda chamada do mesmo endereco nao vai na edge: vem do cache
    let segundo;
    await act(async () => {
      segundo = await result.current.geocodeAddress("  AV PAULISTA 1000 ");
    });
    expect(segundo).toEqual({ ...RESPOSTA.data, provedor: "openstreetmap" });
    expect(invoke).toHaveBeenCalledTimes(1);

    act(() => result.current.clearCache());
  });

  it("refaz a consulta quando a trilha do contrato marca o cache como vencido", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const { result } = renderHook(() => useGeocoding());
    await act(async () => {
      await result.current.geocodeAddress("Rua Validade 1");
    });
    expect(invoke).toHaveBeenCalledTimes(1);

    // dentro da validade (VALIDADE_DIAS = 180): continua vindo do cache
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    await act(async () => {
      await result.current.geocodeAddress("Rua Validade 1");
    });
    expect(invoke).toHaveBeenCalledTimes(1);

    // passados os 180 dias, resultadoExpirado() derruba o cache
    vi.setSystemTime(new Date("2026-07-02T00:00:00Z"));
    await act(async () => {
      await result.current.geocodeAddress("Rua Validade 1");
    });
    expect(invoke).toHaveBeenCalledTimes(2);

    act(() => result.current.clearCache());
    vi.useRealTimers();
  });

  it("consulta a edge de novo depois de clearCache", async () => {
    const { result } = renderHook(() => useGeocoding());
    await act(async () => {
      await result.current.geocodeAddress("Rua Dois 2");
    });
    act(() => result.current.clearCache());
    await act(async () => {
      await result.current.geocodeAddress("Rua Dois 2");
    });
    expect(invoke).toHaveBeenCalledTimes(2);
    act(() => result.current.clearCache());
  });

  it("descarta entrada de cache sem a trilha do contrato e refaz a consulta", async () => {
    // Cache antigo (anterior ao contrato de provedor) nao tem provedor/obtido_em
    window.localStorage.setItem(
      "loggi-flow:geocoding-cache-v1",
      JSON.stringify({
        "rua sem trilha 9": { dados: { coordinates: { lat: 1, lng: 2 } } },
      }),
    );
    vi.resetModules();
    const { useGeocoding: useGeocodingNovo } = await import("./useGeocoding");
    const { result } = renderHook(() => useGeocodingNovo());
    let r;
    await act(async () => {
      r = await result.current.geocodeAddress("Rua Sem Trilha 9");
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ ...RESPOSTA.data, provedor: "openstreetmap" });
    act(() => result.current.clearCache());
  });

  it("devolve coordenadas nulas quando a edge responde erro, sem cachear", async () => {
    invoke.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { result } = renderHook(() => useGeocoding());
    let r;
    await act(async () => {
      r = await result.current.geocodeAddress("Rua Tres 3");
    });
    expect(r).toEqual({ coordinates: null });
    await act(async () => {
      await result.current.geocodeAddress("Rua Tres 3");
    });
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("nao reaproveita 'nao encontrado' depois do reload da pagina", async () => {
    invoke.mockResolvedValue({ data: { coordinates: null }, error: null });
    const primeira = renderHook(() => useGeocoding());
    await act(async () => {
      await primeira.result.current.geocodeAddress("Rua Sem Retorno 1");
    });

    vi.resetModules();
    const { useGeocoding: recarregado } = await import("./useGeocoding");
    invoke.mockResolvedValue(RESPOSTA);
    const segunda = renderHook(() => recarregado());
    let resposta;
    await act(async () => {
      resposta =
        await segunda.result.current.geocodeAddress("Rua Sem Retorno 1");
    });

    expect(resposta).toMatchObject({ coordinates: RESPOSTA.data.coordinates });
    expect(invoke).toHaveBeenCalledTimes(2);
    act(() => segunda.result.current.clearCache());
  });
});
