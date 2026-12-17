import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { isPendenteEntrega, useRewardDeliveries } from "./useRewardDeliveries";

const mocks = vi.hoisted(() => ({
  auth: { user: { id: "admin-1" } as { id: string } | null },
  compras: [] as unknown[],
  perfis: [] as unknown[],
  update: {
    error: null as { message: string } | null,
    count: 1 as number | null,
  },
  updatePayload: undefined as unknown,
  updateOpts: undefined as unknown,
  updateFiltros: [] as unknown[][],
  toastSucesso: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSucesso, error: mocks.toastErro },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => mocks.auth }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === "profiles") {
        return {
          select: () => ({
            in: () => ({
              limit: () => Promise.resolve({ data: mocks.perfis, error: null }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          order: () => ({
            limit: () => Promise.resolve({ data: mocks.compras, error: null }),
          }),
        }),
        update: (payload: unknown, opts: unknown) => {
          mocks.updatePayload = payload;
          mocks.updateOpts = opts;
          const cadeia = {
            eq: (...a: unknown[]) => {
              mocks.updateFiltros.push(["eq", ...a]);
              return cadeia;
            },
            in: (...a: unknown[]) => {
              mocks.updateFiltros.push(["in", ...a]);
              return Promise.resolve(mocks.update);
            },
          };
          return cadeia;
        },
      };
    },
  },
}));

const compra = (id: string, status: string, extra = {}) => ({
  id,
  user_id: "u1",
  reward_item_id: "r1",
  coins_spent: 50,
  status,
  created_at: "2026-12-01T10:00:00Z",
  redeemed_at: null,
  delivered_by: null,
  delivery_note: null,
  reward_item: { name: "Caneca", icon: "Coffee", rarity: "common" },
  ...extra,
});

describe("useRewardDeliveries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.user = { id: "admin-1" };
    mocks.update = { error: null, count: 1 };
    mocks.updateFiltros = [];
    mocks.perfis = [{ id: "u1", full_name: "Maria", email: "m@x.com" }];
    mocks.compras = [
      compra("a", "purchased"),
      compra("b", "pending"),
      compra("c", "delivered", { delivered_by: "u1", delivery_note: "ok" }),
    ];
  });

  it("separa pendentes (purchased/pending) de entregues e resolve nomes", async () => {
    const { result } = renderHookWithQuery(() => useRewardDeliveries(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.pendentes.map((c) => c.id)).toEqual(["a", "b"]);
    expect(result.current.entregues.map((c) => c.id)).toEqual(["c"]);
    expect(result.current.pendentes[0].comprador).toBe("Maria");
    expect(result.current.entregues[0].entregador).toBe("Maria");
  });

  it("não consulta nada quando desabilitado (não admin)", () => {
    const { result } = renderHookWithQuery(() => useRewardDeliveries(false));
    expect(result.current.pendentes).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("marca como entregue com count exact, autor e observação aparada", async () => {
    const { result } = renderHookWithQuery(() => useRewardDeliveries(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.marcarEntregue.mutateAsync({
        id: "a",
        observacao: "  entregue na recepção  ",
      });
    });
    expect(mocks.updateOpts).toEqual({ count: "exact" });
    expect(mocks.updatePayload).toMatchObject({
      status: "delivered",
      delivered_by: "admin-1",
      delivery_note: "entregue na recepção",
    });
    expect(mocks.updateFiltros).toContainEqual(["eq", "id", "a"]);
    expect(mocks.updateFiltros).toContainEqual([
      "in",
      "status",
      ["purchased", "pending"],
    ]);
    expect(mocks.toastSucesso).toHaveBeenCalled();
  });

  it("observação vazia grava null", async () => {
    const { result } = renderHookWithQuery(() => useRewardDeliveries(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.marcarEntregue.mutateAsync({
        id: "a",
        observacao: "   ",
      });
    });
    expect(mocks.updatePayload).toMatchObject({ delivery_note: null });
  });

  it("zero linhas (RLS ou já entregue) vira erro, não sucesso", async () => {
    mocks.update = { error: null, count: 0 };
    const { result } = renderHookWithQuery(() => useRewardDeliveries(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await expect(
        result.current.marcarEntregue.mutateAsync({ id: "a", observacao: "" }),
      ).rejects.toThrow(/nada foi alterado/);
    });
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
    expect(mocks.toastErro).toHaveBeenCalled();
  });

  it("erro do PostgREST é propagado", async () => {
    mocks.update = { error: { message: "boom" }, count: null };
    const { result } = renderHookWithQuery(() => useRewardDeliveries(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await expect(
        result.current.marcarEntregue.mutateAsync({ id: "a", observacao: "" }),
      ).rejects.toEqual({ message: "boom" });
    });
  });

  it("isPendenteEntrega", () => {
    expect(isPendenteEntrega("purchased")).toBe(true);
    expect(isPendenteEntrega("pending")).toBe(true);
    expect(isPendenteEntrega("delivered")).toBe(false);
  });
});
