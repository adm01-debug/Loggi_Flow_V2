import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSessionStorage } from "./useSessionStorage";

describe("useSessionStorage", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it("lê o valor inicial quando a aba nunca guardou nada", () => {
    const { result } = renderHook(() => useSessionStorage("k", { a: 1 }));
    expect(result.current[0]).toEqual({ a: 1 });
  });

  it("grava em sessionStorage e não em localStorage", () => {
    const { result } = renderHook(() => useSessionStorage("k", { a: 1 }));
    act(() => result.current[1]({ a: 2 }));
    expect(window.sessionStorage.getItem("k")).toBe('{"a":2}');
    expect(window.localStorage.getItem("k")).toBeNull();
  });

  it("apaga a cópia antiga do localStorage (dado pessoal da versão anterior)", () => {
    window.localStorage.setItem("me-sender-form", '{"doc":"123"}');
    const { result } = renderHook(() =>
      useSessionStorage("me-sender-form", { doc: "" }),
    );
    act(() => result.current[1]({ doc: "456" }));
    expect(window.localStorage.getItem("me-sender-form")).toBeNull();
    expect(window.sessionStorage.getItem("me-sender-form")).toBe('{"doc":"456"}');
  });

  it("valor inicial é usado quando o JSON guardado está quebrado", () => {
    window.sessionStorage.setItem("k", "{quebrado");
    const { result } = renderHook(() => useSessionStorage("k", "padrao"));
    expect(result.current[0]).toBe("padrao");
  });
});
