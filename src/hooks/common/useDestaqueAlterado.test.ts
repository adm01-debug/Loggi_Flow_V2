import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDestaqueAlterado } from "./useDestaqueAlterado";

describe("useDestaqueAlterado (etapa 117)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("destaca a linha salva e apaga sozinho", () => {
    const { result } = renderHook(() => useDestaqueAlterado(1000));

    act(() => result.current.destacar("c1"));
    expect(result.current.destacadoId).toBe("c1");

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.destacadoId).toBeNull();
  });

  it("salvar outro registro troca o destaque e reinicia o tempo", () => {
    const { result } = renderHook(() => useDestaqueAlterado(1000));

    act(() => result.current.destacar("c1"));
    act(() => vi.advanceTimersByTime(600));
    act(() => result.current.destacar("c2"));
    expect(result.current.destacadoId).toBe("c2");

    act(() => vi.advanceTimersByTime(600));
    expect(result.current.destacadoId).toBe("c2");

    act(() => vi.advanceTimersByTime(400));
    expect(result.current.destacadoId).toBeNull();
  });
});
