import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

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

function horasAtras(horas: number) {
  return new Date(AGORA.getTime() - horas * 3600 * 1000).toISOString();
}

async function esvaziar() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function montar() {
  const hook = renderHook(() => useSmartAlerts(), {
    wrapper: MemoryRouter,
  });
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
  const limpeza = renderHook(() => useSmartAlerts(), {
    wrapper: MemoryRouter,
  });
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

describe("useSmartAlerts aviso unico por tipo", () => {
  const coletas = (quantas: number, horas: number, prefixo = "c") =>
    Array.from({ length: quantas }, (_, i) => ({
      id: `${prefixo}${i}`,
      numero_coleta: `COL-${prefixo}${i}`,
      created_at: horasAtras(horas),
      status: "agendada",
    }));
  const entregas = (quantas: number) =>
    Array.from({ length: quantas }, (_, i) => ({
      id: `e${i}`,
      numero_entrega: `ENT-${i}`,
      previsao_entrega: horasAtras(2),
      status: "em_transito",
    }));
  const titulos = (toastMock: typeof mocks.toastError) =>
    toastMock.mock.calls.map((chamada) => chamada[0]);
  const proximaRodada = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    });
  it("9 entregas atrasadas geram um unico aviso com o total", async () => {
    mocks.tabelas.entregas = entregas(9);
    const { result } = await montar();

    expect(result.current.alerts).toHaveLength(9);
    expect(titulos(mocks.toastError)).toEqual(["9 entregas atrasadas"]);
    expect(mocks.toastError.mock.calls[0][1]).toMatchObject({
      id: "entrega_atrasada",
    });
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  it("um aviso por tipo, cada um com o seu total", async () => {
    mocks.tabelas.coletas = [...coletas(3, 60), ...coletas(2, 44, "p")];
    mocks.tabelas.entregas = entregas(4);
    await montar();

    expect(titulos(mocks.toastError)).toEqual([
      "3 coletas atrasadas",
      "4 entregas atrasadas",
    ]);
    expect(titulos(mocks.toastWarning)).toEqual([
      "2 coletas perto do limite de 48 h",
    ]);
  });

  it("so avisa de novo quando ha alerta novo, somando o que nao foi lido", async () => {
    mocks.tabelas.entregas = entregas(2);
    const { result } = await montar();
    mocks.toastError.mockClear();

    await proximaRodada();
    expect(mocks.toastError).not.toHaveBeenCalled();

    mocks.tabelas.entregas = entregas(3);
    await proximaRodada();
    expect(titulos(mocks.toastError)).toEqual(["3 entregas atrasadas"]);

    act(() => result.current.markAllAsRead());
    mocks.toastError.mockClear();
    mocks.tabelas.entregas = entregas(4);
    await proximaRodada();
    expect(titulos(mocks.toastError)).toEqual(["1 entrega atrasada"]);
  });

  it("o total nao encolhe com o corte de 50 alertas guardados", async () => {
    mocks.tabelas.coletas = coletas(40, 60);
    mocks.tabelas.entregas = entregas(60);
    await montar();

    expect(titulos(mocks.toastError)).toEqual([
      "40 coletas atrasadas",
      "60 entregas atrasadas",
    ]);
  });
});
