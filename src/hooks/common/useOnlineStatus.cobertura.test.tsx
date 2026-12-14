import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { toast } from "sonner";
import {
  OnlineStatusIndicator,
  useApiStatus,
  useOfflineSync,
  useOnlineStatus,
} from "./useOnlineStatus";
import { enfileirar, removerDaFila } from "@/lib/filaPendencias";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

type Uuid = `${string}-${string}-${string}-${string}-${string}`;

function setNavigatorOnLine(value: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);
}

function goOffline() {
  setNavigatorOnLine(false);
  act(() => {
    window.dispatchEvent(new Event("offline"));
  });
}

function goOnline() {
  setNavigatorOnLine(true);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
}

function mockUuids(ids: string[]) {
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => ids.shift() as Uuid);
}

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useOnlineStatus", () => {
  it("começa com o valor de navigator.onLine", () => {
    setNavigatorOnLine(false);
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current.isOnline).toBe(false);
    expect(result.current.wasOffline).toBe(false);
  });

  it("ao perder a conexão marca offline e avisa o usuário", () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current.isOnline).toBe(true);

    goOffline();

    expect(result.current.isOnline).toBe(false);
    expect(result.current.wasOffline).toBe(true);
    expect(toast.warning).toHaveBeenCalledWith("Você está offline", {
      description: "Algumas funcionalidades podem não estar disponíveis.",
      duration: 5000,
    });
  });

  it("ao voltar depois de ficar offline avisa que a conexão foi restaurada", () => {
    const { result } = renderHook(() => useOnlineStatus());
    goOffline();
    goOnline();

    expect(result.current.isOnline).toBe(true);
    expect(result.current.wasOffline).toBe(false);
    expect(toast.success).toHaveBeenCalledWith("Conexão restaurada!", {
      description: "Você está online novamente.",
    });
  });

  it("evento online sem ter ficado offline não mostra toast", () => {
    const { result } = renderHook(() => useOnlineStatus());
    goOnline();
    expect(result.current.isOnline).toBe(true);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("remove os listeners ao desmontar", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useOnlineStatus());
    unmount();
    const removed = removeSpy.mock.calls.map((c) => c[0]);
    expect(removed).toContain("online");
    expect(removed).toContain("offline");
  });
});

describe("useApiStatus", () => {
  it("sem URL não chama fetch e checkApi é no-op", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useApiStatus());

    await act(async () => {
      await result.current.checkApi();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.isApiOnline).toBe(true);
    expect(result.current.lastCheck).toBeNull();
  });

  it("faz HEAD no health check e marca a API online quando response.ok", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() =>
      useApiStatus("https://api.test/health"),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetchMock).toHaveBeenCalledWith("https://api.test/health", {
      method: "HEAD",
      cache: "no-cache",
      // O hook ganhou timeout por AbortController (correcao de 07/12).
      signal: expect.any(AbortSignal),
    });
    expect(result.current.isApiOnline).toBe(true);
    expect(result.current.lastCheck).toBeInstanceOf(Date);
    expect(result.current.isChecking).toBe(false);
  });

  it("marca offline quando a resposta não é ok", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    const { result } = renderHook(() =>
      useApiStatus("https://api.test/health"),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isApiOnline).toBe(false);
  });

  it("marca offline quando o fetch lança erro", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("rede")));
    const { result } = renderHook(() =>
      useApiStatus("https://api.test/health"),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isApiOnline).toBe(false);
    expect(result.current.lastCheck).toBeInstanceOf(Date);
  });

  it("repete a checagem a cada 30s e para ao desmontar", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const { unmount } = renderHook(() => useApiStatus("https://api.test/h"));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    unmount();
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("useOfflineSync", () => {
  it("carrega operações pendentes do localStorage", () => {
    const op = { id: "a", type: "create", entity: "x", data: {}, timestamp: 1 };
    window.localStorage.setItem("pendingOperations", JSON.stringify([op]));
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.pendingOperations).toEqual([op]);
    expect(result.current.pendingCount).toBe(1);
  });

  it("descarta JSON corrompido e começa vazio", () => {
    window.localStorage.setItem("pendingOperations", "{nao-json");
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.pendingOperations).toEqual([]);
    expect(window.localStorage.getItem("pendingOperations")).toBeNull();
  });

  it("queueOperation enfileira com id, tipo e persiste no localStorage", () => {
    mockUuids(["11111111-1111-1111-1111-111111111111"]);
    const { result } = renderHook(() => useOfflineSync());
    let id = "";
    act(() => {
      id = result.current.queueOperation("update", "coleta", { n: 1 });
    });
    expect(id).toBe("11111111-1111-1111-1111-111111111111");
    expect(result.current.pendingCount).toBe(1);
    expect(result.current.pendingOperations[0]).toMatchObject({
      id,
      type: "update",
      entity: "coleta",
      data: { n: 1 },
    });
    const stored = JSON.parse(
      window.localStorage.getItem("pendingOperations") ?? "[]",
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].entity).toBe("coleta");
  });

  it("removeOperation remove só a operação indicada", () => {
    mockUuids(["id-1", "id-2"]);
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("create", "a", 1);
      result.current.queueOperation("delete", "b", 2);
    });
    act(() => result.current.removeOperation("id-1"));
    expect(result.current.pendingOperations.map((o) => o.id)).toEqual(["id-2"]);
  });

  it("clearOperations limpa a fila", () => {
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("create", "a", 1);
    });
    act(() => result.current.clearOperations());
    expect(result.current.pendingCount).toBe(0);
    expect(window.localStorage.getItem("pendingOperations")).toBe("[]");
  });

  it("syncOperations não faz nada offline", async () => {
    setNavigatorOnLine(false);
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("create", "a", 1);
    });
    const syncFn = vi.fn().mockResolvedValue(true);
    let out: unknown;
    await act(async () => {
      out = await result.current.syncOperations(syncFn);
    });
    expect(out).toBeUndefined();
    expect(syncFn).not.toHaveBeenCalled();
  });

  it("syncOperations não faz nada com fila vazia", async () => {
    const { result } = renderHook(() => useOfflineSync());
    const syncFn = vi.fn();
    await act(async () => {
      await result.current.syncOperations(syncFn);
    });
    expect(syncFn).not.toHaveBeenCalled();
  });

  it("syncOperations remove as bem-sucedidas, mantém as que falham e avisa", async () => {
    mockUuids(["ok", "false", "throw"]);
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("create", "a", 1);
      result.current.queueOperation("update", "b", 2);
      result.current.queueOperation("delete", "c", 3);
    });
    const syncFn = vi.fn(async (op: { id: string }) => {
      if (op.id === "throw") throw new Error("boom");
      return op.id === "ok";
    });

    let out: { id: string; success: boolean }[] | undefined;
    await act(async () => {
      out = await result.current.syncOperations(syncFn);
    });

    expect(syncFn).toHaveBeenCalledTimes(3);
    expect(out).toEqual([
      { id: "ok", success: true },
      { id: "false", success: false },
      { id: "throw", success: false },
    ]);
    expect(result.current.pendingOperations.map((o) => o.id)).toEqual([
      "false",
      "throw",
    ]);
    expect(result.current.isSyncing).toBe(false);
    expect(toast.success).toHaveBeenCalledWith("1 operações sincronizadas");
    expect(toast.error).toHaveBeenCalledWith(
      "2 operações falharam na sincronização",
    );
  });
});

describe("fila unica entre o hook e lib/filaPendencias", () => {
  it("enfileirar fora do hook aparece no hook sem perder o que ja estava", () => {
    mockUuids(["do-hook", "de-fora"]);
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("update", "coleta", { n: 1 });
    });
    act(() => {
      enfileirar("create", "ocorrencias", { n: 2 });
    });

    expect(result.current.pendingOperations.map((o) => o.id)).toEqual([
      "do-hook",
      "de-fora",
    ]);
    expect(result.current.pendingCount).toBe(2);
    expect(
      JSON.parse(window.localStorage.getItem("pendingOperations") ?? "[]"),
    ).toHaveLength(2);
  });

  it("descartar pela tela de pendencias some do hook", () => {
    mockUuids(["a", "b"]);
    const { result } = renderHook(() => useOfflineSync());
    act(() => {
      result.current.queueOperation("create", "coleta", 1);
      result.current.queueOperation("create", "ocorrencias", 2);
    });
    act(() => {
      removerDaFila("a");
    });
    expect(result.current.pendingOperations.map((o) => o.id)).toEqual(["b"]);
  });
});

describe("OnlineStatusIndicator", () => {
  it("não renderiza nada quando online", () => {
    const { container } = render(<OnlineStatusIndicator />);
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra 'Modo Offline' quando offline", () => {
    setNavigatorOnLine(false);
    render(<OnlineStatusIndicator />);
    expect(screen.getByText("Modo Offline")).toBeInTheDocument();
  });
});
