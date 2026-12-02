import { describe, expect, it, beforeEach, vi, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useLocalStorage } from "./useLocalStorage";

describe("useLocalStorage", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("usa o valor inicial quando não há nada guardado", () => {
    const { result } = renderHook(() => useLocalStorage("k", { a: 1 }));
    expect(result.current[0]).toEqual({ a: 1 });
  });

  it("lê o que já está guardado", () => {
    window.localStorage.setItem("k", JSON.stringify([1, 2, 3]));
    const { result } = renderHook(() => useLocalStorage<number[]>("k", []));
    expect(result.current[0]).toEqual([1, 2, 3]);
  });

  it("grava no localStorage ao setar", () => {
    const { result } = renderHook(() => useLocalStorage("k", "x"));
    act(() => result.current[1]("y"));
    expect(result.current[0]).toBe("y");
    expect(window.localStorage.getItem("k")).toBe(JSON.stringify("y"));
  });

  it("atualização funcional lê o estado mais recente, não o do closure", () => {
    const { result } = renderHook(() => useLocalStorage("n", 0));
    act(() => {
      result.current[1]((v) => v + 1);
      result.current[1]((v) => v + 1);
      result.current[1]((v) => v + 1);
    });
    expect(result.current[0]).toBe(3);
    expect(window.localStorage.getItem("n")).toBe("3");
  });

  it("JSON corrompido cai no valor inicial em vez de quebrar", () => {
    window.localStorage.setItem("k", "{isso nao e json");
    const { result } = renderHook(() => useLocalStorage("k", "padrao"));
    expect(result.current[0]).toBe("padrao");
  });

  it("localStorage que recusa escrita não derruba a tela", () => {
    // O spy vai no prototype: em jsdom o setItem do objeto localStorage vem de
    // Storage.prototype, e espionar a instância não intercepta a chamada.
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
    const { result } = renderHook(() => useLocalStorage("k", "a"));
    act(() => result.current[1]("b"));
    // O estado em memória avança mesmo sem conseguir persistir.
    expect(result.current[0]).toBe("b");
    expect(spy).toHaveBeenCalled();
  });
});
