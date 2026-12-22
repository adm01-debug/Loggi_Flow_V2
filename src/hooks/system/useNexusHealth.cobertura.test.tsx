import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useNexusHealth } from "./useNexusHealth";

const h = vi.hoisted(() => ({
  statusCb: null as ((s: string) => void) | null,
  channel: vi.fn(),
  removeChannel: vi.fn(),
  invoke: vi.fn(),
  autoSubscribe: true,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: h.channel,
    removeChannel: h.removeChannel,
    functions: { invoke: h.invoke },
  },
}));

const ok = { database: true, storage: true, auth: true, ai: false };
const lat = { database: 12, storage: 34, auth: 56, ai: null };
const resposta = (checks: typeof ok, iaConfigurado = true) => ({
  data: {
    status: "healthy",
    checks,
    latency: lat,
    ia_configured: iaConfigurado,
  },
  error: null,
});

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe("useNexusHealth", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    h.autoSubscribe = true;
    h.statusCb = null;
    h.channel.mockReset();
    h.removeChannel.mockReset();
    h.invoke.mockReset();
    h.channel.mockImplementation((name: string) => {
      const ch = {
        name,
        subscribe: (cb: (s: string) => void) => {
          h.statusCb = cb;
          if (h.autoSubscribe) cb("SUBSCRIBED");
          return ch;
        },
      };
      return ch;
    });
    h.invoke.mockResolvedValue(resposta(ok, false));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("estado inicial e unknown, sem medicoes", () => {
    const { result } = renderHook(() => useNexusHealth());
    expect(result.current.status).toBe("unknown");
    expect(result.current.checks).toBeNull();
    expect(result.current.latency).toBeNull();
    expect(result.current.measuredAt).toBeNull();
    expect(result.current.isFetching).toBe(false);
  });

  it("primeira medicao com todos os checks ok vira healthy e grava latencia >= 1", async () => {
    const { result } = renderHook(() => useNexusHealth());
    await flush();

    expect(h.invoke).toHaveBeenCalledWith("health-check", {});
    expect(result.current.status).toBe("healthy");
    expect(result.current.checks).toEqual(ok);
    expect(result.current.latencies).toEqual(lat);
    expect(result.current.iaConfigured).toBe(false);
    expect(result.current.latency).toBeGreaterThanOrEqual(1);
    expect(result.current.measuredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(result.current.isFetching).toBe(false);
  });

  it("desembrulha o payload { checks, latency } da edge (OBS-04)", async () => {
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(result.current.latencies).toEqual({
      database: 12,
      storage: 34,
      auth: 56,
      ai: null,
    });
  });

  it("a sonda de latencia usa canal unico e o remove ao confirmar", async () => {
    renderHook(() => useNexusHealth());
    await flush();
    const nome = h.channel.mock.calls[0][0] as string;
    expect(nome.startsWith("nexus-latency-probe-")).toBe(true);
    expect(h.removeChannel).toHaveBeenCalledTimes(1);
  });

  it("checks parcialmente ok resultam em degraded", async () => {
    h.invoke.mockResolvedValue({
      data: {
        status: "degraded",
        checks: { database: true, storage: false, auth: true, ai: false },
        latency: lat,
      },
      error: null,
    });
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(result.current.status).toBe("degraded");
  });

  it("todos os checks falhando resultam em unhealthy", async () => {
    h.invoke.mockResolvedValue({
      data: {
        status: "degraded",
        checks: { database: false, storage: false, auth: false, ai: false },
        latency: lat,
      },
      error: null,
    });
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(result.current.status).toBe("unhealthy");
  });

  it("falha na edge function zera os checks mas preserva a latencia medida", async () => {
    h.invoke.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(result.current.checks).toBeNull();
    expect(result.current.latency).not.toBeNull();
    expect(result.current.status).toBe("unhealthy");
  });

  it("sem confirmar o subscribe em 4s a latencia fica nula e o canal e removido", async () => {
    h.autoSubscribe = false;
    h.invoke.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(h.removeChannel).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(h.removeChannel).toHaveBeenCalledTimes(1);
    expect(result.current.latency).toBeNull();
    expect(result.current.measuredAt).toBeNull();
    expect(result.current.status).toBe("unknown");
  });

  it("status diferente de SUBSCRIBED nao conclui a medicao", async () => {
    h.autoSubscribe = false;
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    act(() => h.statusCb?.("CHANNEL_ERROR"));
    expect(h.removeChannel).not.toHaveBeenCalled();
    expect(result.current.isFetching).toBe(true);
  });

  it("isFetching fica true durante a medicao e volta a false", async () => {
    h.autoSubscribe = false;
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    expect(result.current.isFetching).toBe(true);

    await act(async () => {
      h.statusCb?.("SUBSCRIBED");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isFetching).toBe(false);
  });

  it("refaz a medicao a cada refreshMs", async () => {
    renderHook(() => useNexusHealth(1000));
    await flush();
    expect(h.invoke).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(h.invoke).toHaveBeenCalledTimes(2);
  });

  it("refresh manual dispara nova medicao", async () => {
    const { result } = renderHook(() => useNexusHealth());
    await flush();
    await act(async () => {
      await result.current.refresh();
    });
    expect(h.invoke).toHaveBeenCalledTimes(2);
  });

  it("ao desmontar, para o intervalo", async () => {
    const { unmount } = renderHook(() => useNexusHealth(1000));
    await flush();
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });
});
