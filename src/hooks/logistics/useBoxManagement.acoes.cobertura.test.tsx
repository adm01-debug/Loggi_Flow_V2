import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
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

describe("useBoxManagement.toggleCrossDocking", () => {
  it("liga o cross-docking com contagem exata e avisa", async () => {
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.toggleCrossDocking("e-3", true);
    });

    const [ops] = achar("entregas", "update");
    expect(ops[0].args).toEqual([
      { is_cross_docking: true },
      { count: "exact" },
    ]);
    expect(ops).toContainEqual({ m: "eq", args: ["id", "e-3"] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Status de Cross-docking atualizado",
    );
  });

  it("count 0 (RLS) vira erro explicito", async () => {
    mocks.handler = (table, ops) =>
      metodo(ops) === "update" ? { count: 0 } : { data: [] };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await expect(
        result.current.toggleCrossDocking("e-3", false),
      ).rejects.toThrow(/Alterar o Cross-docking: nada foi alterado/);
    });

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro ao atualizar Cross-docking",
      expect.objectContaining({
        description: expect.stringContaining("nada foi alterado"),
      }),
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("erro do banco e repassado", async () => {
    mocks.handler = (table, ops) =>
      metodo(ops) === "update"
        ? { error: { message: "sem permissao" } }
        : { data: [] };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await expect(
        result.current.toggleCrossDocking("e-3", true),
      ).rejects.toMatchObject({ message: "sem permissao" });
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro ao atualizar Cross-docking",
      { description: "sem permissao" },
    );
  });
});

describe("useBoxManagement.removeFromBox", () => {
  it("libera o box e registra a remocao no historico", async () => {
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.removeFromBox(7);
    });

    const lookup = achar("entregas", "select").find(
      (ops) => ops[0].args[0] === "id, status",
    ) as Op[];
    expect(lookup).toContainEqual({ m: "eq", args: ["box_alocado", "07"] });
    const [ops] = achar("entregas", "update");
    expect(ops[0].args).toEqual([{ box_alocado: null }, { count: "exact" }]);
    expect(ops).toContainEqual({ m: "eq", args: ["box_alocado", "07"] });

    const [hist] = achar("kanban_history", "insert");
    expect(hist[0].args[0]).toEqual({
      delivery_id: "e-box",
      from_status: "pronto_despacho",
      to_status: "pronto_despacho",
      action_by: "u1",
      notes: "Removido do BOX 07",
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("BOX 07 liberado");
  });

  it("box sem entrega vinculada libera sem gravar historico", async () => {
    mocks.handler = (table, ops) =>
      metodo(ops) === "select" ? { data: null } : { count: 1 };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await result.current.removeFromBox(12);
    });

    expect(achar("kanban_history", "insert")).toHaveLength(0);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("BOX 12 liberado");
  });

  it("count 0 nao reporta sucesso e nao grava historico", async () => {
    mocks.handler = (table, ops) =>
      metodo(ops) === "update"
        ? { count: 0 }
        : { data: { id: "e-box", status: "x" } };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await expect(result.current.removeFromBox(4)).rejects.toThrow(
        /Liberar o BOX 04: nada foi alterado/,
      );
    });

    expect(achar("kanban_history", "insert")).toHaveLength(0);
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro ao liberar box",
      expect.objectContaining({
        description: expect.stringContaining("BOX 04"),
      }),
    );
  });

  it("erro do banco ao liberar e repassado", async () => {
    mocks.handler = (table, ops) =>
      metodo(ops) === "update"
        ? { error: { message: "timeout" } }
        : { data: null };
    const { result } = renderHookWithQuery(() => useBoxManagement());

    await act(async () => {
      await expect(result.current.removeFromBox(4)).rejects.toMatchObject({
        message: "timeout",
      });
    });
    expect(mocks.toastError).toHaveBeenCalledWith("Erro ao liberar box", {
      description: "timeout",
    });
  });
});
