import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useGestoBordaEsquerda } from "./useGestoBordaEsquerda";

function toque(
  tipo: "touchstart" | "touchend",
  x: number,
  y: number,
  alvo: EventTarget = document.body,
) {
  const evento = new Event(tipo, { bubbles: true });
  Object.defineProperty(evento, "touches", {
    value: tipo === "touchstart" ? [{ clientX: x, clientY: y }] : [],
  });
  Object.defineProperty(evento, "changedTouches", {
    value: [{ clientX: x, clientY: y }],
  });
  alvo.dispatchEvent(evento);
}

describe("useGestoBordaEsquerda", () => {
  it("abre o menu ao deslizar da borda esquerda", () => {
    const abrir = vi.fn();
    renderHook(() => useGestoBordaEsquerda(abrir, true));
    toque("touchstart", 8, 300);
    toque("touchend", 120, 305);
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("ignora deslize que comeca no meio da tela ou sobe demais", () => {
    const abrir = vi.fn();
    renderHook(() => useGestoBordaEsquerda(abrir, true));
    toque("touchstart", 200, 300);
    toque("touchend", 340, 300);
    toque("touchstart", 8, 300);
    toque("touchend", 120, 500);
    expect(abrir).not.toHaveBeenCalled();
  });

  it("nao abre quando desabilitado", () => {
    const abrir = vi.fn();
    renderHook(() => useGestoBordaEsquerda(abrir, false));
    toque("touchstart", 8, 300);
    toque("touchend", 120, 300);
    expect(abrir).not.toHaveBeenCalled();
  });
});
