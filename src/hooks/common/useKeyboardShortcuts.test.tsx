import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  GLOBAL_SHORTCUTS,
  isTypingTarget,
  SHORTCUT_SEQUENCE_TIMEOUT_MS,
  useKeySequence,
} from "./useKeyboardShortcuts";

function press(
  key: string,
  target?: EventTarget,
  init: KeyboardEventInit = {},
) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, ...init });
  if (target) Object.defineProperty(event, "target", { value: target });
  act(() => {
    window.dispatchEvent(event);
  });
}

describe("isTypingTarget", () => {
  it("reconhece input, textarea, select e contenteditable", () => {
    expect(isTypingTarget(document.createElement("input"))).toBe(true);
    expect(isTypingTarget(document.createElement("textarea"))).toBe(true);
    expect(isTypingTarget(document.createElement("select"))).toBe(true);
    const editable = document.createElement("div");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    expect(isTypingTarget(editable)).toBe(true);
  });

  it("não considera div comum nem null", () => {
    expect(isTypingTarget(document.createElement("div"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("useKeySequence", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it("G e depois D dispara a ação de d", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    press("g");
    press("d");
    expect(d).toHaveBeenCalledTimes(1);
  });

  it("segunda tecla sem ação registrada não faz nada", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    press("g");
    press("x");
    expect(d).not.toHaveBeenCalled();
  });

  it("D sem o G antes não dispara", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    press("d");
    expect(d).not.toHaveBeenCalled();
  });

  it("passado o tempo limite a sequência desarma", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    press("g");
    act(() => {
      vi.advanceTimersByTime(SHORTCUT_SEQUENCE_TIMEOUT_MS + 10);
    });
    press("d");
    expect(d).not.toHaveBeenCalled();
  });

  it("não arma com modificador (Ctrl+G não é prefixo)", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    press("g", undefined, { ctrlKey: true });
    press("d");
    expect(d).not.toHaveBeenCalled();
  });

  it("ignora quem está digitando num input", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }));
    const input = document.createElement("input");
    press("g", input);
    press("d", input);
    expect(d).not.toHaveBeenCalled();
  });

  it("disabled não registra nada", () => {
    const d = vi.fn();
    renderHook(() => useKeySequence("g", { d }, { disabled: true }));
    press("g");
    press("d");
    expect(d).not.toHaveBeenCalled();
  });
});

describe("GLOBAL_SHORTCUTS", () => {
  it("lista as sequências G+D e G+C e o Shift+?", () => {
    const descricoes = GLOBAL_SHORTCUTS.map((s) => s.keys.join(" "));
    expect(descricoes).toContain("G então D");
    expect(descricoes).toContain("G então C");
    expect(descricoes).toContain("Shift ?");
  });

  it("não anuncia atalho sem handler (Ctrl+B, Ctrl+S, Delete)", () => {
    const todos = GLOBAL_SHORTCUTS.map((s) => s.keys.join("+"));
    expect(todos).not.toContain("Ctrl+B");
    expect(todos).not.toContain("Ctrl+S");
    expect(todos).not.toContain("Delete");
  });
});
