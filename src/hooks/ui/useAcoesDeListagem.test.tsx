import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { ATRIBUTO_FILTRO, useAcoesDeListagem } from "./useAcoesDeListagem";

function teclar(key: string, target?: EventTarget) {
  const evento = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  if (target) Object.defineProperty(evento, "target", { value: target });
  act(() => {
    window.dispatchEvent(evento);
  });
  return evento;
}

describe("useAcoesDeListagem", () => {
  it("N abre novo, E exporta e F vai ao filtro", () => {
    const busca = document.createElement("input");
    busca.setAttribute(ATRIBUTO_FILTRO, "");
    document.body.appendChild(busca);
    const novo = vi.fn();
    const exportar = vi.fn();
    renderHook(() => useAcoesDeListagem({ novo, exportar }));

    teclar("n");
    teclar("e");
    const eventoF = teclar("f");

    expect(novo).toHaveBeenCalledTimes(1);
    expect(exportar).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(busca);
    expect(eventoF.defaultPrevented).toBe(true);
    busca.remove();
  });

  it("nao dispara tecla digitada em campo de texto", () => {
    const novo = vi.fn();
    renderHook(() => useAcoesDeListagem({ novo }));
    const input = document.createElement("input");
    teclar("n", input);
    expect(novo).not.toHaveBeenCalled();
  });

  it("nao dispara com dialogo aberto", () => {
    const novo = vi.fn();
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.appendChild(dialog);
    renderHook(() => useAcoesDeListagem({ novo }));
    teclar("n");
    expect(novo).not.toHaveBeenCalled();
    dialog.remove();
  });

  it("ignora combinacao com modificador", () => {
    const novo = vi.fn();
    renderHook(() => useAcoesDeListagem({ novo }));
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "n", ctrlKey: true, bubbles: true }),
      );
    });
    expect(novo).not.toHaveBeenCalled();
  });
});
