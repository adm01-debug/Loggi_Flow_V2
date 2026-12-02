import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  isRealtimePublished,
  REALTIME_FALLBACK_POLL_MS,
  REALTIME_PUBLISHED_TABLES,
  useRealtime,
} from "./useRealtime";

vi.mock("@/integrations/supabase/client", () => {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  };
  return {
    supabase: {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
    },
  };
});

function wrap() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const spy = vi.spyOn(client, "invalidateQueries");
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { Wrapper, spy };
}

const QUERY_KEY = ["coletas-list"];

describe("isRealtimePublished", () => {
  it("reconhece as 5 tabelas da publication do banco oficial", () => {
    for (const t of [
      "entregas",
      "notifications",
      "nexus_tactical_logs",
      "cotacoes_multicanal",
      "risk_zones",
    ]) {
      expect(isRealtimePublished(t)).toBe(true);
    }
    expect(REALTIME_PUBLISHED_TABLES.size).toBe(5);
  });

  it("não reconhece as que o código assina mas não recebem evento", () => {
    for (const t of ["coletas", "audit_logs", "user_levels"]) {
      expect(isRealtimePublished(t)).toBe(false);
    }
  });
});

describe("useRealtime — fallback de polling", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("tabela fora da publication passa a refazer a busca por timer", () => {
    const { Wrapper, spy } = wrap();
    const { result } = renderHook(
      () => useRealtime({ table: "coletas", queryKey: QUERY_KEY }),
      { wrapper: Wrapper },
    );

    expect(result.current.usandoPolling).toBe(true);
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS + 10);
    expect(spy).toHaveBeenCalledWith({ queryKey: QUERY_KEY });
  });

  it("tabela publicada não liga polling (o evento chega)", () => {
    const { Wrapper, spy } = wrap();
    const { result } = renderHook(
      () => useRealtime({ table: "entregas", queryKey: ["entregas-list"] }),
      { wrapper: Wrapper },
    );

    expect(result.current.usandoPolling).toBe(false);
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS * 3);
    expect(spy).not.toHaveBeenCalled();
  });

  it("pollIntervalMs 0 desliga o fallback", () => {
    const { Wrapper, spy } = wrap();
    const { result } = renderHook(
      () =>
        useRealtime({
          table: "coletas",
          queryKey: QUERY_KEY,
          pollIntervalMs: 0,
        }),
      { wrapper: Wrapper },
    );

    expect(result.current.usandoPolling).toBe(false);
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS * 3);
    expect(spy).not.toHaveBeenCalled();
  });

  it("enabled false não liga polling", () => {
    const { Wrapper, spy } = wrap();
    const { result } = renderHook(
      () =>
        useRealtime({ table: "coletas", queryKey: QUERY_KEY, enabled: false }),
      { wrapper: Wrapper },
    );
    expect(result.current.usandoPolling).toBe(false);
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS * 2);
    expect(spy).not.toHaveBeenCalled();
  });

  it("aba escondida não gasta requisição", () => {
    const spyVis = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    const { Wrapper, spy } = wrap();
    renderHook(() => useRealtime({ table: "coletas", queryKey: QUERY_KEY }), {
      wrapper: Wrapper,
    });
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS + 10);
    expect(spy).not.toHaveBeenCalled();
    spyVis.mockRestore();
  });

  it("desmontar limpa o timer", () => {
    const { Wrapper, spy } = wrap();
    const { unmount } = renderHook(
      () => useRealtime({ table: "coletas", queryKey: QUERY_KEY }),
      { wrapper: Wrapper },
    );
    unmount();
    spy.mockClear();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS * 2);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("useRealtime — onPoll", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("chama onPoll no refetch de reserva (telas que não usam queryKey)", () => {
    const { Wrapper } = wrap();
    const onPoll = vi.fn();
    renderHook(() => useRealtime({ table: "audit_logs", onPoll }), {
      wrapper: Wrapper,
    });

    expect(onPoll).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS + 10);
    expect(onPoll).toHaveBeenCalledTimes(1);
  });

  it("não chama onPoll em tabela publicada", () => {
    const { Wrapper } = wrap();
    const onPoll = vi.fn();
    renderHook(() => useRealtime({ table: "entregas", onPoll }), {
      wrapper: Wrapper,
    });
    vi.advanceTimersByTime(REALTIME_FALLBACK_POLL_MS * 3);
    expect(onPoll).not.toHaveBeenCalled();
  });
});
