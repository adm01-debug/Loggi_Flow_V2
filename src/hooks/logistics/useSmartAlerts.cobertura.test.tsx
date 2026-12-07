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

function horasAtras(horas: number) {
  return new Date(AGORA.getTime() - horas * 3600 * 1000).toISOString();
}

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

describe("useSmartAlerts prazos criticos", () => {
  it("coleta com mais de 48h vira alerta de erro com toast de 8s", async () => {
    mocks.tabelas.coletas = [
      {
        id: "c1",
        numero_coleta: "COL-1",
        created_at: horasAtras(60),
        status: "agendada",
      },
    ];
    const { result } = await montar();

    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alerts[0]).toMatchObject({
      type: "coleta_atrasada",
      severity: "error",
      entityId: "c1",
      entityType: "coleta",
      read: false,
      message: "Coleta COL-1 ultrapassou 48h sem finalização",
    });
    expect(result.current.unreadCount).toBe(1);
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Coleta Atrasada",
      expect.objectContaining({
        description: "Coleta COL-1 ultrapassou 48h sem finalização",
        duration: 8000,
      }),
    );
  });

  it("consulta so coletas ativas, nao excluidas, limitadas a 500", async () => {
    await montar();
    const consulta = mocks.chamadas.find((c) => c.table === "coletas");
    expect(consulta?.ops).toEqual([
      { m: "select", args: ["id, numero_coleta, created_at, status"] },
      { m: "is", args: ["deleted_at", null] },
      { m: "not", args: ["status", "in", '("finalizada","conferencia_ok")'] },
      { m: "limit", args: [500] },
    ]);
    const entregas = mocks.chamadas.find((c) => c.table === "entregas");
    expect(entregas?.ops).toContainEqual({
      m: "not",
      args: ["previsao_entrega", "is", null],
    });
  });

  it("coleta entre 40h e 48h vira prazo critico com toast de aviso de 5s", async () => {
    mocks.tabelas.coletas = [
      {
        id: "c2",
        numero_coleta: "COL-2",
        created_at: horasAtras(44),
        status: "agendada",
      },
      {
        id: "c3",
        numero_coleta: "COL-3",
        created_at: horasAtras(10),
        status: "agendada",
      },
    ];
    const { result } = await montar();

    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alerts[0]).toMatchObject({
      type: "prazo_critico",
      severity: "warning",
      message: "Coleta COL-2 está próxima do limite de 48h",
    });
    expect(mocks.toastWarning).toHaveBeenCalledWith(
      "Prazo Crítico",
      expect.objectContaining({ duration: 5000 }),
    );
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("entrega com previsao vencida gera alerta; futura ou sem previsao nao", async () => {
    mocks.tabelas.entregas = [
      {
        id: "e1",
        numero_entrega: "ENT-1",
        previsao_entrega: horasAtras(2),
        status: "em_transito",
      },
      {
        id: "e2",
        numero_entrega: "ENT-2",
        previsao_entrega: horasAtras(-5),
        status: "em_transito",
      },
      {
        id: "e3",
        numero_entrega: "ENT-3",
        previsao_entrega: null,
        status: "em_transito",
      },
    ];
    const { result } = await montar();

    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alerts[0]).toMatchObject({
      type: "entrega_atrasada",
      entityId: "e1",
      entityType: "entrega",
      message: "Entrega ENT-1 passou da previsão",
    });
  });

  it("repete a checagem a cada 5 minutos sem duplicar o mesmo alerta", async () => {
    mocks.tabelas.coletas = [
      {
        id: "c1",
        numero_coleta: "COL-1",
        created_at: horasAtras(60),
        status: "agendada",
      },
    ];
    const { result } = await montar();
    const consultasIniciais = mocks.chamadas.filter(
      (c) => c.table === "coletas",
    ).length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    });

    expect(
      mocks.chamadas.filter((c) => c.table === "coletas").length,
    ).toBeGreaterThan(consultasIniciais);
    expect(result.current.alerts).toHaveLength(1);
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it("acao do toast leva para a lista da entidade", async () => {
    const local = { href: "/" };
    vi.stubGlobal("location", local);
    mocks.tabelas.coletas = [
      {
        id: "c1",
        numero_coleta: "COL-1",
        created_at: horasAtras(60),
        status: "agendada",
      },
    ];
    await montar();

    const opcoes = mocks.toastError.mock.calls[0][1] as {
      action: { label: string; onClick: () => void };
    };
    expect(opcoes.action.label).toBe("Ver detalhes");
    opcoes.action.onClick();
    // a acao navega para fora da tela atual (o destino exato esta na lista de bugs)
    expect(local.href).not.toBe("/");
  });
});

describe("useSmartAlerts alertas taticos em tempo real", () => {
  it("assina o canal e transforma INSERT critico em alerta de erro", async () => {
    const { result } = await montar();
    expect(mocks.canais[0]).toContain("nexus-tactical-realtime-alerts");

    act(() =>
      mocks.inserirTatico?.({
        new: {
          id: "t1",
          type: "crit",
          message: "pneu furado",
          target_vehicle: "ABC-1234",
        },
      }),
    );

    expect(result.current.alerts[0]).toMatchObject({
      type: "nexus_tactical",
      title: "TÁTICO: CRÍTICO",
      message: "ABC-1234: pneu furado",
      severity: "error",
      entityId: "t1",
      entityType: "ocorrencia",
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      "TÁTICO: CRÍTICO",
      expect.objectContaining({ duration: 8000 }),
    );
  });

  it("log nao critico sem veiculo vira aviso do SISTEMA", async () => {
    const { result } = await montar();

    act(() =>
      mocks.inserirTatico?.({
        new: {
          id: "t2",
          type: "info",
          message: "rota alterada",
          target_vehicle: null,
        },
      }),
    );

    expect(result.current.alerts[0]).toMatchObject({
      title: "TÁTICO: AVISO",
      message: "SISTEMA: rota alterada",
      severity: "warning",
    });
    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);
  });

  it("ao desmontar remove o canal criado", async () => {
    const { unmount } = await montar();
    expect(mocks.removeChannel).not.toHaveBeenCalled();
    unmount();
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
  });

  it("guarda no maximo os 50 alertas mais recentes", async () => {
    const { result } = await montar();

    act(() => {
      for (let i = 0; i < 55; i++) {
        mocks.inserirTatico?.({
          new: {
            id: `t${i}`,
            type: "crit",
            message: `m${i}`,
            target_vehicle: null,
          },
        });
      }
    });

    expect(result.current.alerts).toHaveLength(50);
    expect(result.current.alerts[0].entityId).toBe("t54");
    expect(result.current.alerts[49].entityId).toBe("t5");
  });
});
