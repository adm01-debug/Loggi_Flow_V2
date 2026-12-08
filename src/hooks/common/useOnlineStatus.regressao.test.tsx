import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useApiStatus } from "./useOnlineStatus";

const URL_HEALTH = "https://api.test/health";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// fetch que nunca responde, mas respeita o AbortSignal como o navegador
function fetchPendurado() {
  return vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("abortado", "AbortError")),
        );
      }),
  );
}

describe("useApiStatus - timeout e checagens sobrepostas", () => {
  it("aborta o HEAD pendurado após 8s, marca offline e libera isChecking", async () => {
    vi.useFakeTimers();
    const fetchMock = fetchPendurado();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useApiStatus(URL_HEALTH));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isChecking).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(7999);
    });
    expect(result.current.isChecking).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.isChecking).toBe(false);
    expect(result.current.isApiOnline).toBe(false);
    expect(result.current.lastCheck).toBeInstanceOf(Date);
  });

  it("não empilha nova checagem enquanto a anterior está em curso", async () => {
    vi.useFakeTimers();
    const fetchMock = fetchPendurado();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useApiStatus(URL_HEALTH));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.checkApi();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // timeout de 8s libera a checagem; o intervalo de 30s dispara a seguinte
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
