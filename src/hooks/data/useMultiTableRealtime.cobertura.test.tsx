import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useMultiTableRealtime } from "./useRealtime";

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

describe("useMultiTableRealtime", () => {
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
      ch.subscribe.mockImplementation(() => ch);
      h.channels.push(ch);
      return ch;
    });
  });

  it("abre um canal por tabela com a config de cada uma", () => {
    const { Wrapper } = wrap();
    renderHook(
      () =>
        useMultiTableRealtime([
          { table: "a", filter: "x=eq.1" },
          { table: "b", event: "INSERT", schema: "outro" },
        ]),
      { wrapper: Wrapper },
    );
    expect(h.channels).toHaveLength(2);
    expect(h.channels[0].config).toEqual({
      event: "*",
      schema: "public",
      table: "a",
      filter: "x=eq.1",
    });
    expect(h.channels[1].config).toEqual({
      event: "INSERT",
      schema: "outro",
      table: "b",
    });
    expect(h.channels[0].name).toMatch(/^realtime:a:hook-\d+$/);
  });

  it("encaminha INSERT, UPDATE e DELETE para o callback da tabela certa", () => {
    const { Wrapper, spy } = wrap();
    const onInsert = vi.fn();
    const onUpdate = vi.fn();
    const onDelete = vi.fn();
    renderHook(
      () =>
        useMultiTableRealtime([
          { table: "a", queryKey: ["ka"], onInsert, onUpdate, onDelete },
        ]),
      { wrapper: Wrapper },
    );
    const handler = h.channels[0].handler;
    handler?.({ eventType: "INSERT", new: { id: 1 } });
    handler?.({ eventType: "UPDATE", new: { id: 2 }, old: { id: 1 } });
    handler?.({ eventType: "DELETE", old: { id: 2 } });

    expect(onInsert).toHaveBeenCalledWith({ id: 1 });
    expect(onUpdate).toHaveBeenCalledWith({ old: { id: 1 }, new: { id: 2 } });
    expect(onDelete).toHaveBeenCalledWith({ id: 2 });
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["ka"] });
  });

  it("evento sem queryKey nao invalida nada", () => {
    const { Wrapper, spy } = wrap();
    renderHook(() => useMultiTableRealtime([{ table: "a" }]), {
      wrapper: Wrapper,
    });
    h.channels[0].handler?.({ eventType: "INSERT", new: { id: 1 } });
    expect(spy).not.toHaveBeenCalled();
  });

  it("enabled=false nao abre canais", () => {
    const { Wrapper } = wrap();
    renderHook(() => useMultiTableRealtime([{ table: "a" }], false), {
      wrapper: Wrapper,
    });
    expect(h.channel).not.toHaveBeenCalled();
  });

  it("ao desmontar remove todos os canais", () => {
    const { Wrapper } = wrap();
    const { unmount } = renderHook(
      () => useMultiTableRealtime([{ table: "a" }, { table: "b" }]),
      { wrapper: Wrapper },
    );
    const abertos = [...h.channels];
    unmount();
    expect(h.removeChannel).toHaveBeenCalledTimes(2);
    for (const c of abertos) expect(h.removeChannel).toHaveBeenCalledWith(c);
  });
});
