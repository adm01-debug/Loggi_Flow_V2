import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import {
  ESPERA_CONVITE_MS,
  InstallPrompt,
  USOS_MINIMOS_INSTALAR,
  usePWAInstall,
} from "./InstallPrompt";
import { CHAVE_USOS } from "@/lib/momentoSeguro";

type Escolha = "accepted" | "dismissed";

function criarEvento(outcome: Escolha = "dismissed") {
  const evento = new Event("beforeinstallprompt", {
    cancelable: true,
  }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: Escolha }>;
  };
  evento.prompt = vi.fn().mockResolvedValue(undefined);
  evento.userChoice = Promise.resolve({ outcome });
  return evento;
}

function disparar(evento: Event) {
  act(() => {
    window.dispatchEvent(evento);
  });
}

function avancar(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function simularStandalone(ativo: boolean) {
  (window.matchMedia as unknown as ReturnType<typeof vi.fn>).mockImplementation(
    (query: string) => ({
      matches: ativo,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  );
}

describe("InstallPrompt (cobertura)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    localStorage.setItem(CHAVE_USOS, String(USOS_MINIMOS_INSTALAR));
    simularStandalone(false);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("o convite do navegador é cancelado (preventDefault) para ser reaproveitado", () => {
    render(<InstallPrompt />);
    const evento = criarEvento();
    disparar(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it("só aparece depois da espera configurada", () => {
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS - 1);
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
    avancar(1);
    expect(screen.getByText("Instalar Loggi Flow")).toBeInTheDocument();
  });

  it("app já instalado (standalone): nunca mostra o convite", () => {
    simularStandalone(true);
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS + 1000);
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
  });

  it("dispensa antiga (mais de 7 dias) não bloqueia o convite", () => {
    const oitoDias = 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem(
      "pwa-install-dismissed",
      String(Date.now() - oitoDias),
    );
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS);
    expect(screen.getByText("Instalar Loggi Flow")).toBeInTheDocument();
  });

  it("Depois fecha o convite e grava o horário da dispensa", () => {
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS);
    fireEvent.click(screen.getByRole("button", { name: "Depois" }));
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
    expect(Number(localStorage.getItem("pwa-install-dismissed"))).toBe(
      Date.now(),
    );
  });

  it("o botão Fechar também dispensa", () => {
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
    expect(localStorage.getItem("pwa-install-dismissed")).not.toBeNull();
  });

  it("Instalar chama prompt() do navegador e fecha o convite", async () => {
    render(<InstallPrompt />);
    const evento = criarEvento("accepted");
    disparar(evento);
    avancar(ESPERA_CONVITE_MS);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Instalar$/ }));
    });
    expect(evento.prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
  });

  it("Instalar recusado no navegador também fecha o convite", async () => {
    render(<InstallPrompt />);
    const evento = criarEvento("dismissed");
    disparar(evento);
    avancar(ESPERA_CONVITE_MS);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Instalar$/ }));
    });
    expect(evento.prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
  });

  it("evento appinstalled esconde o convite", () => {
    render(<InstallPrompt />);
    disparar(criarEvento());
    avancar(ESPERA_CONVITE_MS);
    expect(screen.getByText("Instalar Loggi Flow")).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(screen.queryByText("Instalar Loggi Flow")).toBeNull();
  });

  it("ao desmontar, remove os ouvintes de beforeinstallprompt", () => {
    const { unmount } = render(<InstallPrompt />);
    unmount();
    const evento = criarEvento();
    disparar(evento);
    expect(evento.defaultPrevented).toBe(false);
  });
});

describe("usePWAInstall (cobertura)", () => {
  beforeEach(() => {
    simularStandalone(false);
  });

  it("começa sem poder instalar e não instalado", () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.canInstall).toBe(false);
    expect(result.current.isInstalled).toBe(false);
  });

  it("reflete o modo standalone como já instalado", () => {
    simularStandalone(true);
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.isInstalled).toBe(true);
  });

  it("install() sem convite do navegador devolve false", async () => {
    const { result } = renderHook(() => usePWAInstall());
    let retorno: boolean | undefined;
    await act(async () => {
      retorno = await result.current.install();
    });
    expect(retorno).toBe(false);
  });

  it("beforeinstallprompt habilita canInstall e install() aceito devolve true", async () => {
    const { result } = renderHook(() => usePWAInstall());
    const evento = criarEvento("accepted");
    disparar(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(result.current.canInstall).toBe(true);

    let retorno: boolean | undefined;
    await act(async () => {
      retorno = await result.current.install();
    });
    expect(evento.prompt).toHaveBeenCalledTimes(1);
    expect(retorno).toBe(true);
    expect(result.current.isInstalled).toBe(true);
  });

  it("install() recusado devolve false e mantém não instalado", async () => {
    const { result } = renderHook(() => usePWAInstall());
    disparar(criarEvento("dismissed"));
    let retorno: boolean | undefined;
    await act(async () => {
      retorno = await result.current.install();
    });
    expect(retorno).toBe(false);
    expect(result.current.isInstalled).toBe(false);
  });

  it("appinstalled marca instalado e desabilita canInstall", () => {
    const { result } = renderHook(() => usePWAInstall());
    disparar(criarEvento());
    expect(result.current.canInstall).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canInstall).toBe(false);
  });
});
