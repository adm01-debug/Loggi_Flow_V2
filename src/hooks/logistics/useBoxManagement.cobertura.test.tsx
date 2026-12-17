import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

interface Op {
  m: string;
  args: unknown[];
}
interface Resultado {
  data?: unknown;
  error?: { message: string } | null;
  count?: number | null;
}

const mocks = vi.hoisted(() => ({
  chamadas: [] as Array<{ table: string; ops: Op[] }>,
  handler: null as null | ((table: string, ops: Op[]) => Resultado),
  user: { current: { id: "u1" } as { id: string } | null },
  aoMudar: null as null | (() => void),
  removeChannel: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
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
              const r = mocks.handler?.(table, ops) ?? {};
              const resultado = { data: null, error: null, count: 1, ...r };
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
    channel: () => {
      const canal = {
        on: (_t: string, _f: unknown, cb: () => void) => {
          mocks.aoMudar = cb;
          return canal;
        },
        subscribe: () => canal,
      };
      return canal;
    },
    removeChannel: mocks.removeChannel,
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: mocks.user.current }),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { useBoxManagement } from "@/hooks/logistics/useBoxManagement";

const dia = 24 * 3600 * 1000;

function entrega(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    numero_entrega: `ENT-${id}`,
    endereco_entrega: "Rua A",
    status: "pronto_despacho",
    previsao_entrega: null,
    box_alocado: null,
    is_cross_docking: false,
    version: 1,
    cliente: { razao_social: "Cliente" },
    transportadora: null,
    ...extra,
  };
}

function metodo(ops: Op[]) {
  return ops[0]?.m;
}

function achar(table: string, m: string) {
  return mocks.chamadas
    .filter((c) => c.table === table && metodo(c.ops) === m)
    .map((c) => c.ops);
}

const lista = {
  entregas: [] as unknown[],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chamadas.length = 0;
  mocks.aoMudar = null;
  mocks.user.current = { id: "u1" };
  lista.entregas = [];
  mocks.handler = (table, ops) => {
    if (table === "entregas" && metodo(ops) === "select") {
      const colunas = String(ops[0].args[0]);
      if (colunas === "status") return { data: { status: "nf_emitida" } };
      if (colunas === "id, status") {
        return { data: { id: "e-box", status: "pronto_despacho" } };
      }
      return { data: lista.entregas };
    }
    return { count: 1 };
  };
});

describe("useBoxManagement leitura e montagem dos boxes", () => {
  it("monta 16 boxes vazios quando nao ha entregas", async () => {
    const { result } = renderHookWithQuery(() => useBoxManagement());
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.boxes).toHaveLength(16);
    expect(result.current.boxes.map((b) => b.number)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1),
    );
    expect(result.current.boxes.every((b) => !b.isOccupied)).toBe(true);
    expect(result.current.pendingDeliveries).toEqual([]);
  });

  it("ocupa o box pela numeracao com zero a esquerda e separa as pendentes", async () => {
    lista.entregas = [
      entrega("a", {
        box_alocado: "03",
        is_cross_docking: true,
        previsao_entrega: new Date(Date.now() - 3 * dia).toISOString(),
      }),
      entrega("b", {
        box_alocado: "16",
        previsao_entrega: new Date(Date.now() + 10 * dia).toISOString(),
      }),
      entrega("c"),
    ];
    const { result } = renderHookWithQuery(() => useBoxManagement());
    await waitFor(() =>
      expect(result.current.pendingDeliveries).toHaveLength(1),
    );

    const box3 = result.current.boxes[2];
    expect(box3).toMatchObject({
      number: 3,
      isOccupied: true,
      isUrgent: true,
      isCrossDocking: true,
    });
    expect(box3.delivery?.id).toBe("a");

    const box16 = result.current.boxes[15];
    expect(box16).toMatchObject({
      number: 16,
      isOccupied: true,
      isUrgent: false,
      isCrossDocking: false,
    });
    expect(result.current.pendingDeliveries[0].id).toBe("c");
    // sem previsao a entrega nunca e urgente
    expect(result.current.boxes[0].isUrgent).toBe(false);
  });

  it("consulta apenas entregas ativas nos status de expedicao", async () => {
    const { result } = renderHookWithQuery(() => useBoxManagement());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const [ops] = achar("entregas", "select");
    expect(ops).toContainEqual({ m: "is", args: ["deleted_at", null] });
    expect(ops).toContainEqual({
      m: "in",
      args: ["status", ["pronto_despacho", "nf_emitida", "cotacao_frete"]],
    });
    expect(ops).toContainEqual({ m: "limit", args: [500] });
  });

  it("sem usuario logado nao consulta o banco", async () => {
    mocks.user.current = null;
    const { result } = renderHookWithQuery(() => useBoxManagement());
    await act(async () => {
      await Promise.resolve();
    });
    expect(achar("entregas", "select")).toHaveLength(0);
    expect(result.current.boxes).toHaveLength(16);
  });

  it("erro na consulta deixa os boxes vazios", async () => {
    mocks.handler = () => ({ data: null, error: { message: "falhou" } });
    const { result } = renderHookWithQuery(() => useBoxManagement());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.boxes.every((b) => !b.isOccupied)).toBe(true);
  });

  it("mudanca em entregas via realtime refaz a consulta e desmontar remove o canal", async () => {
    const { result, unmount } = renderHookWithQuery(() => useBoxManagement());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(achar("entregas", "select")).toHaveLength(1);

    await act(async () => {
      mocks.aoMudar?.();
    });
    await waitFor(() => expect(achar("entregas", "select")).toHaveLength(2));

    expect(mocks.removeChannel).not.toHaveBeenCalled();
    unmount();
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
  });
});

describe("useBoxManagement.allocateToBox", () => {
  it("usa o status atual no historico e filtra o update pela versao", async () => {
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.allocateToBox(5, "e-1", 4);
    });

    const [ops] = achar("entregas", "update");
    expect(ops[0].args).toEqual([{ box_alocado: "05" }, { count: "exact" }]);
    expect(ops).toContainEqual({ m: "eq", args: ["id", "e-1"] });
    expect(ops).toContainEqual({ m: "eq", args: ["version", 4] });

    const [hist] = achar("kanban_history", "insert");
    expect(hist[0].args[0]).toEqual({
      delivery_id: "e-1",
      from_status: "nf_emitida",
      to_status: "nf_emitida",
      action_by: "u1",
      notes: "Alocado ao BOX 05",
    });
  });

  it("sem status atual grava desconhecido no historico", async () => {
    mocks.handler = (table, ops) =>
      table === "entregas" && String(ops[0]?.args[0]) === "status"
        ? { data: null }
        : { count: 1, data: [] };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.allocateToBox(1, "e-1", 1);
    });

    const [hist] = achar("kanban_history", "insert");
    expect(hist[0].args[0]).toMatchObject({
      from_status: null,
      to_status: "desconhecido",
    });
  });

  it("falha so no historico e registrada em aviso e a alocacao segue valida", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.handler = (table, ops) => {
      if (table === "kanban_history") return { error: { message: "hist rls" } };
      if (metodo(ops) === "select") return { data: { status: "x" } };
      return { count: 1 };
    };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.allocateToBox(2, "e-9", 1);
    });

    expect(aviso).toHaveBeenCalledWith("kanban_history insert:", "hist rls");
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Entrega alocada no BOX 02",
    );
    aviso.mockRestore();
  });
});
