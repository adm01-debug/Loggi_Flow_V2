// Debounce de valor e de callback: o que se mede é o atraso (nada acontece
// antes do tempo), a segunda chamada cancelando a primeira e o callback mais
// recente sendo o executado.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebounce, useDebouncedCallback } from "./useDebounce";

describe("useDebounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("só devolve o valor novo depois do atraso", () => {
    const { result, rerender } = renderHook(
      ({ valor }: { valor: string }) => useDebounce(valor, 300),
      { initialProps: { valor: "a" } },
    );
    expect(result.current).toBe("a");

    rerender({ valor: "b" });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("b");
  });

  it("cancela o atraso pendente quando o valor muda de novo", () => {
    const { result, rerender } = renderHook(
      ({ valor }: { valor: string }) => useDebounce(valor, 100),
      { initialProps: { valor: "a" } },
    );
    rerender({ valor: "b" });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    rerender({ valor: "c" });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe("a");
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe("c");
  });
});

describe("useDebouncedCallback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("executa uma única vez, com o último argumento, depois do atraso", () => {
    const chamadas: unknown[] = [];
    const { result } = renderHook(() =>
      useDebouncedCallback((valor: unknown) => {
        chamadas.push(valor);
      }, 200),
    );

    act(() => {
      result.current(1);
      result.current(2);
      result.current(3);
    });
    expect(chamadas).toEqual([]);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(chamadas).toEqual([3]);
  });

  it("mantém a identidade da função entre renders", () => {
    const { result, rerender } = renderHook(() =>
      useDebouncedCallback(() => undefined, 100),
    );
    const primeira = result.current;
    rerender();
    expect(result.current).toBe(primeira);
  });
});