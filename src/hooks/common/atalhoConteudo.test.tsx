import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { ID_CONTEUDO_PRINCIPAL } from "@/lib/focoConteudo";
import { useGlobalShortcuts } from "./useKeyboardShortcuts";

vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));

describe("Alt+C (etapa 143)", () => {
  it("leva o foco ao conteúdo principal sem trocar de tela", () => {
    const main = document.createElement("main");
    main.id = ID_CONTEUDO_PRINCIPAL;
    main.tabIndex = -1;
    document.body.appendChild(main);
    renderHook(() => useGlobalShortcuts());

    const evento = new KeyboardEvent("keydown", {
      key: "c",
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(evento);
    });

    expect(document.activeElement).toBe(main);
    expect(evento.defaultPrevented).toBe(true);
    main.remove();
  });
});
