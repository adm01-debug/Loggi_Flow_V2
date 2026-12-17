import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { makeQueryClient, withQuery } from "@/test/renderWithQuery";
import { useNotifications, useNotificationBadge } from "./useNotifications";

const h = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  result: {
    data: [] as unknown[] | null,
    error: null as { message: string } | null,
  },
  calls: [] as Array<[string, ...unknown[]]>,
  from: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: h.user }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: h.from },
}));

function makeChain() {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "update", "delete", "eq", "order", "limit"]) {
    chain[m] = vi.fn((...args: unknown[]) => {
      h.calls.push([m, ...args]);
      return chain;
    });
  }
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(h.result).then(resolve);
  return chain;
}

const n = (id: string, read: boolean) => ({
  id,
  user_id: "u1",
  title: `t${id}`,
  message: "m",
  type: "info",
  read,
  action_url: null,
  metadata: {},
  created_at: "2026-01-01T00:00:00Z",
  read_at: null,
});

function setup() {
  const client = makeQueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const hook = renderHook(() => useNotifications(), {
    wrapper: withQuery(client),
  });
  return { ...hook, invalidate };
}

describe("useNotifications", () => {
  beforeEach(() => {
    h.user = { id: "u1" };
    h.result = { data: [], error: null };
    h.calls = [];
    h.from.mockReset();
    h.from.mockImplementation(() => makeChain());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("busca as 50 notificacoes mais recentes do usuario e calcula derivados", async () => {
    const lista = Array.from({ length: 12 }, (_, i) => n(`${i}`, i >= 3));
    h.result = { data: lista, error: null };
    const { result } = setup();

    await waitFor(() => expect(result.current.notifications).toHaveLength(12));

    expect(h.from).toHaveBeenCalledWith("notifications");
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(h.calls).toContainEqual([
      "order",
      "created_at",
      { ascending: false },
    ]);
    expect(h.calls).toContainEqual(["limit", 50]);
    expect(result.current.unreadCount).toBe(3);
    expect(result.current.unreadNotifications.map((x) => x.id)).toEqual([
      "0",
      "1",
      "2",
    ]);
    expect(result.current.recentNotifications).toHaveLength(10);
  });

  it("nao consulta o banco sem usuario logado", async () => {
    h.user = null;
    const { result } = setup();
    await act(async () => {
      await Promise.resolve();
    });
    expect(h.from).not.toHaveBeenCalled();
    expect(result.current.notifications).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it("erro na consulta mantem a lista vazia", async () => {
    h.result = { data: null, error: { message: "falhou" } };
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.notifications).toEqual([]);
  });

  it("markAsRead atualiza a notificacao pelo id e invalida a lista", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    h.calls = [];

    act(() => result.current.markAsRead("abc"));

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["notifications", "u1"],
      }),
    );
    const update = h.calls.find((c) => c[0] === "update");
    expect(update?.[1]).toMatchObject({ read: true });
    expect(typeof (update?.[1] as { read_at: string }).read_at).toBe("string");
    expect(h.calls).toContainEqual(["eq", "id", "abc"]);
  });

  it("markAllAsRead filtra por usuario e nao lidas", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    h.calls = [];

    act(() => result.current.markAllAsRead());

    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(h.calls).toContainEqual(["eq", "read", false]);
    expect(h.calls.some((c) => c[0] === "update")).toBe(true);
  });

  it("markAllAsRead sem usuario nao escreve no banco", async () => {
    h.user = null;
    const { result } = setup();
    act(() => result.current.markAllAsRead());
    await act(async () => {
      await Promise.resolve();
    });
    expect(h.from).not.toHaveBeenCalled();
  });

  it("deleteNotification remove pelo id e invalida a lista", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    h.calls = [];

    act(() => result.current.deleteNotification("xyz"));

    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    expect(h.calls.some((c) => c[0] === "delete")).toBe(true);
    expect(h.calls).toContainEqual(["eq", "id", "xyz"]);
  });

  it("erro ao marcar como lida nao invalida a lista", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    invalidate.mockClear();
    h.result = { data: null, error: { message: "rls" } };

    act(() => result.current.markAsRead("abc"));
    await waitFor(() =>
      expect(h.calls.some((c) => c[0] === "update")).toBe(true),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  describe("permissao do navegador", () => {
    function stubNotification(permission: string, request?: () => unknown) {
      const ctor = vi.fn();
      Object.assign(ctor, {
        permission,
        requestPermission: request ?? vi.fn(),
      });
      vi.stubGlobal("Notification", ctor);
      return ctor;
    }

    it("requestPermission retorna true quando ja concedida, sem pedir de novo", async () => {
      const request = vi.fn();
      stubNotification("granted", request);
      const { result } = setup();
      await expect(result.current.requestPermission()).resolves.toBe(true);
      expect(request).not.toHaveBeenCalled();
    });

    it("requestPermission pede ao usuario quando 'default'", async () => {
      const request = vi.fn().mockResolvedValue("granted");
      stubNotification("default", request);
      const { result } = setup();
      await expect(result.current.requestPermission()).resolves.toBe(true);
      expect(request).toHaveBeenCalledTimes(1);
    });

    it("requestPermission retorna false quando o usuario nega", async () => {
      stubNotification("default", vi.fn().mockResolvedValue("denied"));
      const { result } = setup();
      await expect(result.current.requestPermission()).resolves.toBe(false);
    });

    it("requestPermission retorna false quando ja bloqueada", async () => {
      const request = vi.fn();
      stubNotification("denied", request);
      const { result } = setup();
      await expect(result.current.requestPermission()).resolves.toBe(false);
      expect(request).not.toHaveBeenCalled();
    });

    it("requestPermission retorna false sem suporte a Notification", async () => {
      const { result } = setup();
      const w = window as unknown as Record<string, unknown>;
      const original = Object.getOwnPropertyDescriptor(w, "Notification");
      delete w.Notification;
      try {
        await expect(result.current.requestPermission()).resolves.toBe(false);
      } finally {
        if (original) Object.defineProperty(w, "Notification", original);
      }
    });

    it("showBrowserNotification dispara so com permissao concedida", () => {
      const ctor = stubNotification("granted");
      const { result } = setup();
      result.current.showBrowserNotification("Ola", { body: "corpo" });
      expect(ctor).toHaveBeenCalledWith("Ola", { body: "corpo" });
    });

    it("showBrowserNotification ignora quando a permissao nao foi concedida", () => {
      const ctor = stubNotification("denied");
      const { result } = setup();
      result.current.showBrowserNotification("Ola");
      expect(ctor).not.toHaveBeenCalled();
    });
  });

  it("useNotificationBadge devolve a contagem de nao lidas", async () => {
    h.result = {
      data: [n("1", false), n("2", true), n("3", false)],
      error: null,
    };
    const { result } = renderHook(() => useNotificationBadge(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current).toBe(2));
  });
});
