/* eslint-disable max-lines -- cada caso do teclado precisa do proprio render */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { NavigationContext } from "./navigationContext";
import {
  formatShortcut,
  isTypingTarget,
  SHORTCUT_SEQUENCE_TIMEOUT_MS,
  useGlobalShortcuts,
  useKeyboardShortcut,
  useKeyboardShortcuts,
  useKeySequence,
  useShortcutsDialog,
} from "./useKeyboardShortcuts";

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigateMock,
}));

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

describe("formatShortcut", () => {
  it("meta e ctrl viram o mesmo símbolo de comando", () => {
    expect(formatShortcut("k", { meta: true })).toBe("⌘ + K");
    expect(formatShortcut("k", { ctrl: true })).toBe("⌘ + K");
  });

  it("monta a ordem comando → alt → shift → tecla", () => {
    expect(formatShortcut("s", { ctrl: true, alt: true, shift: true })).toBe(
      "⌘ + Alt + Shift + S",
    );
  });

  it("sem modificador mostra só a tecla, em maiúscula", () => {
    expect(formatShortcut("esc", {})).toBe("ESC");
  });
});

describe("useKeyboardShortcut", () => {
  it("dispara a ação quando a tecla e os modificadores batem", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("h", acao, { alt: true }));
    press("h", undefined, { altKey: true });
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it("Alt+tecla não troca de tela enquanto a pessoa digita num campo", () => {
    // Ficha #60: Alt+1..8 das abas de Melhor Envio disparavam com o foco no
    // formulário e a pessoa perdia o que estava escrevendo.
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("1", acao, { alt: true }));
    press("1", document.createElement("input"), { altKey: true });
    expect(acao).not.toHaveBeenCalled();
  });

  it("Ctrl+tecla continua valendo dentro de campo de texto", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("k", acao, { ctrl: true }));
    press("k", document.createElement("input"), { ctrlKey: true });
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it("não dispara se faltar o modificador exigido", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("h", acao, { alt: true }));
    press("h");
    expect(acao).not.toHaveBeenCalled();
  });

  it("não dispara com modificador a mais (Alt+Ctrl não é Alt)", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("h", acao, { alt: true }));
    press("h", undefined, { altKey: true, ctrlKey: true });
    expect(acao).not.toHaveBeenCalled();
  });

  it("compara a tecla sem diferenciar maiúscula", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("k", acao, { ctrl: true }));
    press("K", undefined, { ctrlKey: true });
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it("segura o atalho do navegador (preventDefault) ao disparar", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("k", acao, { ctrl: true }));
    const evento = new KeyboardEvent("keydown", {
      key: "k",
      ctrlKey: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(evento);
    });
    expect(evento.defaultPrevented).toBe(true);
  });

  it("evento sem tecla é ignorado", () => {
    const acao = vi.fn();
    renderHook(() => useKeyboardShortcut("", acao));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown"));
    });
    expect(acao).not.toHaveBeenCalled();
  });

  it("disabled não registra o atalho", () => {
    const acao = vi.fn();
    renderHook(() =>
      useKeyboardShortcut("h", acao, { alt: true, disabled: true }),
    );
    press("h", undefined, { altKey: true });
    expect(acao).not.toHaveBeenCalled();
  });

  it("remove o listener ao desmontar (tecla depois disso não dispara)", () => {
    const acao = vi.fn();
    const { unmount } = renderHook(() =>
      useKeyboardShortcut("h", acao, { alt: true }),
    );
    unmount();
    press("h", undefined, { altKey: true });
    expect(acao).not.toHaveBeenCalled();
  });

  it("não navega com o foco num campo de texto (etapa 132)", () => {
    const acao = vi.fn();
    const campo = document.createElement("input");
    document.body.appendChild(campo);
    renderHook(() => useKeyboardShortcut("n", acao, { alt: true }));
    press("n", campo, { altKey: true });
    expect(acao).not.toHaveBeenCalled();
    campo.remove();
  });

  it("Ctrl+K continua valendo dentro de campo de texto", () => {
    const acao = vi.fn();
    const campo = document.createElement("textarea");
    document.body.appendChild(campo);
    renderHook(() => useKeyboardShortcut("k", acao, { ctrl: true }));
    press("k", campo, { ctrlKey: true });
    expect(acao).toHaveBeenCalledTimes(1);
    campo.remove();
  });
});

describe("useGlobalShortcuts — para onde cada atalho navega", () => {
  function fixarHistorico(tamanho: number) {
    Object.defineProperty(window.history, "length", {
      value: tamanho,
      configurable: true,
    });
  }

  beforeEach(() => {
    navigateMock.mockClear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => vi.useRealTimers());

  function wrapperCom(
    goBack: () => void,
    extras: { goForward?: () => void; canGoForward?: boolean } = {},
  ) {
    return ({ children }: { children: ReactNode }) => (
      <NavigationContext.Provider
        value={
          {
            goBack,
            goForward: extras.goForward ?? (() => {}),
            canGoForward: extras.canGoForward ?? false,
            canGoBack: true,
            recentPages: [],
            currentLabel: "Pagina",
            direction: "forward",
            getPageLabel: (q: string) => q,
          } as never
        }
      >
        {children}
      </NavigationContext.Provider>
    );
  }

  it("Alt+\u2190 sem destino nao sequestra a tecla do navegador (etapa 142)", () => {
    const goBack = vi.fn();
    const { unmount } = renderHook(() => useGlobalShortcuts(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NavigationContext.Provider
          value={
            {
              goBack,
              goForward: () => {},
              canGoForward: false,
              canGoBack: false,
              recentPages: [],
              currentLabel: "Pagina",
              direction: "forward",
              getPageLabel: (q: string) => q,
            } as never
          }
        >
          {children}
        </NavigationContext.Provider>
      ),
    });
    const evento = new KeyboardEvent("keydown", {
      key: "ArrowLeft",
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(evento);
    });
    expect(goBack).not.toHaveBeenCalled();
    expect(evento.defaultPrevented).toBe(false);
    unmount();
  });

  it("Alt+\u2190 usa o goBack do provider, nao history.length", () => {
    fixarHistorico(5);
    const providerGoBack = vi.fn();
    renderHook(() => useGlobalShortcuts(), {
      wrapper: wrapperCom(providerGoBack),
    });
    press("ArrowLeft", undefined, { altKey: true });
    expect(providerGoBack).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("Alt+\u2190 com di\u00e1logo aberto n\u00e3o troca de tela (etapa 043)", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.appendChild(dialog);
    const providerGoBack = vi.fn();
    const { unmount } = renderHook(() => useGlobalShortcuts(), {
      wrapper: wrapperCom(providerGoBack),
    });
    press("ArrowLeft", dialog, { altKey: true });
    expect(providerGoBack).not.toHaveBeenCalled();
    dialog.remove();
    unmount();
  });

  it("Alt+← sem provider cai para a home em vez de sair do app", () => {
    fixarHistorico(1);
    renderHook(() => useGlobalShortcuts());
    press("ArrowLeft", undefined, { altKey: true });
    expect(navigateMock).toHaveBeenCalledWith("/");
  });

  it("Alt+→ avança pela pilha do provider (etapa 134)", () => {
    const goForward = vi.fn();
    renderHook(() => useGlobalShortcuts(), {
      wrapper: wrapperCom(vi.fn(), { goForward, canGoForward: true }),
    });
    press("ArrowRight", undefined, { altKey: true });
    expect(goForward).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("Alt+→ sem destino não faz nada (atalho morto eliminado)", () => {
    renderHook(() => useGlobalShortcuts(), {
      wrapper: wrapperCom(vi.fn(), { canGoForward: false }),
    });
    press("ArrowRight", undefined, { altKey: true });
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("Alt+H, Alt+N e Alt+P vão para início, despachos e perfil", () => {
    renderHook(() => useGlobalShortcuts());
    press("h", undefined, { altKey: true });
    press("n", undefined, { altKey: true });
    press("p", undefined, { altKey: true });
    expect(navigateMock.mock.calls).toEqual([
      ["/"],
      ["/despachos"],
      ["/perfil"],
    ]);
  });

  it("sequência G+D vai ao dashboard e G+C às coletas", () => {
    renderHook(() => useGlobalShortcuts());
    press("g");
    press("d");
    press("g");
    press("c");
    expect(navigateMock.mock.calls).toEqual([["/"], ["/coletas"]]);
  });

  it("digitando num input a sequência não rouba a tecla", () => {
    renderHook(() => useGlobalShortcuts());
    const input = document.createElement("input");
    press("g", input);
    press("c", input);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("useKeyboardShortcuts registra os mesmos atalhos globais", () => {
    renderHook(() => useKeyboardShortcuts());
    press("h", undefined, { altKey: true });
    expect(navigateMock).toHaveBeenCalledWith("/");
  });
});

describe("useShortcutsDialog", () => {
  it("começa fechado e abre quando pedido", () => {
    const { result } = renderHook(() => useShortcutsDialog());
    expect(result.current.isOpen).toBe(false);
    act(() => result.current.setIsOpen(true));
    expect(result.current.isOpen).toBe(true);
  });
});
