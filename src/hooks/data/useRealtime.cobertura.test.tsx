import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useRealtime } from "./useRealtime";

type Handler = (payload: Record<string, unknown>) => void;
type StatusCb = (status: string) => void;

interface FakeChannel {
  name: string;
  config: Record<string, unknown> | null;
  handler: Handler | null;
  statusCb: StatusCb | null;
  on: ReturnType<typeof vi.fn>;
  subscribe: ReturnType<typeof vi.fn>;
}

const h = vi.hoisted(() => ({
  channels: [] as FakeChannel[],
  channel: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { channel: h.channel, removeChannel: h.removeChannel },
}));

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

let seq = 0;
/** Payload diferente a cada chamada (o hook descarta payload repetido da mesma tabela). */
const novo = (extra: Record<string, unknown> = {}) => ({
  id: `r${++seq}`,
  ...extra,
});

const ultimo = () => h.channels[h.channels.length - 1];

describe("useRealtime — eventos", () => {
  beforeEach(() => {
    h.channels = [];
    h.removeChannel.mockReset();
    h.channel.mockReset();
    h.channel.mockImplementation((name: string) => {
      const ch: FakeChannel = {
        name,
        config: null,
        handler: null,
        statusCb: null,
        on: vi.fn(),
        subscribe: vi.fn(),
      };
      ch.on.mockImplementation(
        (_type: string, cfg: Record<string, unknown>, fn: Handler) => {
          ch.config = cfg;
          ch.handler = fn;
          return ch;
        },
      );
      ch.subscribe.mockImplementation((cb?: StatusCb) => {
        ch.statusCb = cb ?? null;
        return ch;
      });
      h.channels.push(ch);
      return ch;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("assina postgres_changes com schema, evento e filtro informados", () => {
    const { Wrapper } = wrap();
    renderHook(
      () =>
        useRealtime({
          table: "entregas",
          schema: "public",
          event: "UPDATE",
          filter: "status=eq.ok",
        }),
      { wrapper: Wrapper },
    );
    expect(ultimo().config).toEqual({
      event: "UPDATE",
      schema: "public",
      table: "entregas",
      filter: "status=eq.ok",
    });
    expect(ultimo().name.startsWith("realtime:entregas:hook-")).toBe(true);
  });

  it("sem filtro, nao inclui a chave filter na config", () => {
    const { Wrapper } = wrap();
    renderHook(() => useRealtime({ table: "entregas" }), { wrapper: Wrapper });
    expect(ultimo().config).toEqual({
      event: "*",
      schema: "public",
      table: "entregas",
    });
  });

  it("enabled=false nao abre canal", () => {
    const { Wrapper } = wrap();
    renderHook(() => useRealtime({ table: "entregas", enabled: false }), {
      wrapper: Wrapper,
    });
    expect(h.channel).not.toHaveBeenCalled();
  });

  it("expoe o canal criado e o remove ao desmontar", () => {
    const { Wrapper } = wrap();
    const { result, unmount } = renderHook(
      () => useRealtime({ table: "entregas" }),
      { wrapper: Wrapper },
    );
    expect(result.current.channel).toBe(ultimo());
    const canal = ultimo();
    unmount();
    expect(h.removeChannel).toHaveBeenCalledWith(canal);
  });

  it("dois hooks na mesma tabela usam topicos distintos", () => {
    const { Wrapper } = wrap();
    renderHook(() => useRealtime({ table: "entregas" }), { wrapper: Wrapper });
    renderHook(() => useRealtime({ table: "entregas" }), { wrapper: Wrapper });
    expect(h.channels[0].name).not.toBe(h.channels[1].name);
  });

  it("INSERT invalida a queryKey e chama onInsert com o novo registro", () => {
    const { Wrapper, spy } = wrap();
    const onInsert = vi.fn();
    const onUpdate = vi.fn();
    const onDelete = vi.fn();
    renderHook(
      () =>
        useRealtime({
          table: "tab_insert",
          queryKey: ["k-insert"],
          onInsert,
          onUpdate,
          onDelete,
        }),
      { wrapper: Wrapper },
    );
    const registro = novo();
    ultimo().handler?.({ eventType: "INSERT", new: registro, old: {} });

    expect(spy).toHaveBeenCalledWith({ queryKey: ["k-insert"] });
    expect(onInsert).toHaveBeenCalledWith(registro);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("UPDATE entrega old e new ao onUpdate", () => {
    const { Wrapper } = wrap();
    const onUpdate = vi.fn();
    renderHook(() => useRealtime({ table: "tab_update", onUpdate }), {
      wrapper: Wrapper,
    });
    const antigo = novo({ v: 1 });
    const atual = novo({ v: 2 });
    ultimo().handler?.({ eventType: "UPDATE", new: atual, old: antigo });
    expect(onUpdate).toHaveBeenCalledWith({ old: antigo, new: atual });
  });

  it("DELETE chama onDelete com o registro antigo", () => {
    const { Wrapper } = wrap();
    const onDelete = vi.fn();
    renderHook(() => useRealtime({ table: "tab_delete", onDelete }), {
      wrapper: Wrapper,
    });
    const antigo = novo();
    ultimo().handler?.({ eventType: "DELETE", new: undefined, old: antigo });
    expect(onDelete).toHaveBeenCalledWith(antigo);
  });

  it("payload identico em sequencia na mesma tabela e ignorado", () => {
    const { Wrapper } = wrap();
    const onInsert = vi.fn();
    renderHook(() => useRealtime({ table: "tab_dup", onInsert }), {
      wrapper: Wrapper,
    });
    const registro = novo();
    ultimo().handler?.({ eventType: "INSERT", new: registro });
    ultimo().handler?.({ eventType: "INSERT", new: registro });
    expect(onInsert).toHaveBeenCalledTimes(1);
  });

  it("usa os callbacks do render mais recente sem reabrir o canal", () => {
    const { Wrapper } = wrap();
    const primeiro = vi.fn();
    const segundo = vi.fn();
    const { rerender } = renderHook(
      ({ cb }: { cb: () => void }) =>
        useRealtime({ table: "tab_ref", onInsert: cb }),
      { wrapper: Wrapper, initialProps: { cb: primeiro } },
    );
    rerender({ cb: segundo });
    ultimo().handler?.({ eventType: "INSERT", new: novo() });
    expect(primeiro).not.toHaveBeenCalled();
    expect(segundo).toHaveBeenCalledTimes(1);
    expect(h.channel).toHaveBeenCalledTimes(1);
  });

  it("tabela de metricas dispara invalidacao debounced do dashboard", () => {
    vi.useFakeTimers();
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
    });
    const { Wrapper, spy } = wrap();
    renderHook(
      () => useRealtime({ table: "entregas", queryKey: ["entregas-lista"] }),
      { wrapper: Wrapper },
    );
    ultimo().handler?.({ eventType: "INSERT", new: novo() });
    spy.mockClear();

    act(() => {
      vi.advanceTimersByTime(1499);
    });
    expect(spy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2);
    });
    const chamadas = spy.mock.calls.map((c) => c[0]);
    expect(chamadas).toContainEqual({ queryKey: ["dashboard-metrics"] });
    expect(chamadas).toContainEqual({ queryKey: ["recent-alerts"] });
    expect(chamadas).toContainEqual({ queryKey: ["notifications"] });
    expect(vibrate).toHaveBeenCalledWith(5);
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("tabela nao relacionada a metricas nao agenda invalidacao do dashboard", () => {
    vi.useFakeTimers();
    const { Wrapper, spy } = wrap();
    renderHook(
      () => useRealtime({ table: "tab_outra", queryKey: ["k-outra"] }),
      { wrapper: Wrapper },
    );
    ultimo().handler?.({ eventType: "INSERT", new: novo() });
    spy.mockClear();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(spy).not.toHaveBeenCalled();
  });

  describe("reconexao", () => {
    beforeEach(() => vi.useFakeTimers());

    it("CHANNEL_ERROR remove o canal e reconecta com backoff exponencial", () => {
      const { Wrapper } = wrap();
      renderHook(() => useRealtime({ table: "entregas" }), {
        wrapper: Wrapper,
      });
      const base = ultimo().name;
      const primeiro = ultimo();

      act(() => primeiro.statusCb?.("CHANNEL_ERROR"));
      expect(h.channel).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(h.removeChannel).toHaveBeenCalledWith(primeiro);
      expect(h.channel).toHaveBeenCalledTimes(2);
      expect(ultimo().name).toBe(`${base}:1`);

      act(() => ultimo().statusCb?.("TIMED_OUT"));
      act(() => {
        vi.advanceTimersByTime(1999);
      });
      expect(h.channel).toHaveBeenCalledTimes(2);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(h.channel).toHaveBeenCalledTimes(3);
      expect(ultimo().name).toBe(`${base}:2`);
    });

    it("SUBSCRIBED zera o contador de tentativas", () => {
      const { Wrapper } = wrap();
      renderHook(() => useRealtime({ table: "entregas" }), {
        wrapper: Wrapper,
      });
      const base = ultimo().name;

      act(() => ultimo().statusCb?.("CLOSED"));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      act(() => ultimo().statusCb?.("SUBSCRIBED"));
      act(() => ultimo().statusCb?.("CLOSED"));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(h.channel).toHaveBeenCalledTimes(3);
      expect(ultimo().name).toBe(`${base}:1`);
    });

    it("o atraso de reconexao tem teto de 30s", () => {
      const { Wrapper } = wrap();
      renderHook(() => useRealtime({ table: "entregas" }), {
        wrapper: Wrapper,
      });
      let esperado = 1;
      for (let i = 0; i < 7; i += 1) {
        act(() => ultimo().statusCb?.("CHANNEL_ERROR"));
        act(() => {
          vi.advanceTimersByTime(Math.min(1000 * 2 ** i, 30_000));
        });
        esperado += 1;
        expect(h.channel).toHaveBeenCalledTimes(esperado);
      }
      // tentativa 7 => 128s limitado a 30s
      act(() => ultimo().statusCb?.("CHANNEL_ERROR"));
      act(() => {
        vi.advanceTimersByTime(29_999);
      });
      expect(h.channel).toHaveBeenCalledTimes(esperado);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(h.channel).toHaveBeenCalledTimes(esperado + 1);
    });

    it("desmontar cancela a reconexao pendente", () => {
      const { Wrapper } = wrap();
      const { unmount } = renderHook(() => useRealtime({ table: "entregas" }), {
        wrapper: Wrapper,
      });
      const cb = ultimo().statusCb;
      act(() => cb?.("CHANNEL_ERROR"));
      unmount();
      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(h.channel).toHaveBeenCalledTimes(1);
    });

    it("erro depois de desmontar nao agenda reconexao", () => {
      const { Wrapper } = wrap();
      const { unmount } = renderHook(() => useRealtime({ table: "entregas" }), {
        wrapper: Wrapper,
      });
      const cb = ultimo().statusCb;
      unmount();
      act(() => cb?.("CLOSED"));
      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(h.channel).toHaveBeenCalledTimes(1);
    });
  });
});
