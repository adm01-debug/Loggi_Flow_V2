import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

interface Op {
  m: string;
  args: unknown[];
}

const mocks = vi.hoisted(() => ({
  tabelas: {} as Record<string, unknown[] | null>,
  chamadas: [] as Array<{ table: string; ops: Op[] }>,
  inserirTatico: null as null | ((payload: unknown) => void),
  removeChannel: vi.fn(),
  canais: [] as string[],
  toastError: vi.fn(),
  toastWarning: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const ops: Op[] = [];
      mocks.chamadas.push({ table, ops });
      const builder: unknown = new Proxy(
        {},
        {
          get(_alvo, prop: string) {
            if (prop === "then") {
              const resultado = {
                data: mocks.tabelas[table] ?? [],
                error: null,
              };
              return (
                ok: (v: unknown) => unknown,
                ko: (e: unknown) => unknown,
              ) => Promise.resolve(resultado).then(ok, ko);
            }
            return (...args: unknown[]) => {
              ops.push({ m: prop, args });
              return builder;
            };
          },
        },
      );
      return builder;
    },
    channel: (nome: string) => {
      mocks.canais.push(nome);
      const canal = {
        on: (_tipo: string, _filtro: unknown, cb: (p: unknown) => void) => {
          mocks.inserirTatico = cb;
          return canal;
        },
        subscribe: () => canal,
      };
      return canal;
    },
    removeChannel: mocks.removeChannel,
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    warning: mocks.toastWarning,
    info: mocks.toastInfo,
  },
}));

import { useSmartAlerts } from "@/hooks/logistics/useSmartAlerts";

const AGORA = new Date("2026-12-07T12:00:00.000Z");

async function esvaziar() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function montar() {
  const hook = renderHook(() => useSmartAlerts());
  await esvaziar();
  return hook;
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
  vi.clearAllMocks();
  mocks.tabelas = {};
  mocks.chamadas.length = 0;
  mocks.canais.length = 0;
  mocks.inserirTatico = null;
  // o store de alertas e global do modulo: zera antes de cada teste
  const limpeza = renderHook(() => useSmartAlerts());
  act(() => limpeza.result.current.clearAllAlerts());
  limpeza.unmount();
  vi.clearAllMocks();
  mocks.chamadas.length = 0;
  mocks.canais.length = 0;
  mocks.inserirTatico = null;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useSmartAlerts gerenciamento de alertas", () => {
  async function comDoisAlertas() {
    const hook = await montar();
    act(() => {
      mocks.inserirTatico?.({
        new: { id: "a", type: "crit", message: "um", target_vehicle: null },
      });
      mocks.inserirTatico?.({
        new: { id: "b", type: "info", message: "dois", target_vehicle: null },
      });
    });
    return hook;
  }

  it("marca um alerta como lido e atualiza a contagem", async () => {
    const { result } = await comDoisAlertas();
    expect(result.current.unreadCount).toBe(2);

    act(() => result.current.markAsRead(result.current.alerts[0].id));

    expect(result.current.unreadCount).toBe(1);
    expect(result.current.alerts[0].read).toBe(true);
    expect(result.current.alerts[1].read).toBe(false);
  });

  it("marca todos como lidos", async () => {
    const { result } = await comDoisAlertas();
    act(() => result.current.markAllAsRead());
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.alerts.every((a) => a.read)).toBe(true);
  });

  it("remove um alerta e depois todos", async () => {
    const { result } = await comDoisAlertas();

    act(() => result.current.clearAlert(result.current.alerts[0].id));
    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alerts[0].entityId).toBe("a");

    act(() => result.current.clearAllAlerts());
    expect(result.current.alerts).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it("duas instancias do hook veem o mesmo store de alertas", async () => {
    const primeira = await montar();
    const segunda = await montar();

    act(() =>
      mocks.inserirTatico?.({
        new: { id: "z", type: "crit", message: "x", target_vehicle: null },
      }),
    );

    expect(primeira.result.current.alerts).toHaveLength(1);
    expect(segunda.result.current.alerts).toHaveLength(1);
    expect(mocks.canais[0]).not.toBe(mocks.canais[1]);
  });
});
