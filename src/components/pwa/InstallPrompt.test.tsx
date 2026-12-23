import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallPrompt, USOS_MINIMOS_INSTALAR } from "./InstallPrompt";
import { CHAVE_USOS } from "@/lib/momentoSeguro";

function simularConviteDoNavegador() {
  const evento = new Event("beforeinstallprompt") as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  evento.prompt = vi.fn().mockResolvedValue(undefined);
  evento.userChoice = Promise.resolve({ outcome: "dismissed" as const });
  act(() => {
    window.dispatchEvent(evento);
  });
}

describe("convite para instalar (etapa 126)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("nao aparece no primeiro uso, mesmo com o navegador oferecendo", () => {
    render(<InstallPrompt />);
    simularConviteDoNavegador();
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText(/Instalar Loggi Flow/)).toBeNull();
    expect(localStorage.getItem(CHAVE_USOS)).toBe("1");
  });

  it("aparece para quem ja voltou varias vezes", () => {
    localStorage.setItem(CHAVE_USOS, String(USOS_MINIMOS_INSTALAR));
    render(<InstallPrompt />);
    simularConviteDoNavegador();
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText(/Instalar Loggi Flow/)).toBeInTheDocument();
  });

  it("nao insiste por 7 dias depois que a pessoa dispensa", () => {
    localStorage.setItem(CHAVE_USOS, String(USOS_MINIMOS_INSTALAR));
    localStorage.setItem("pwa-install-dismissed", String(Date.now()));
    render(<InstallPrompt />);
    simularConviteDoNavegador();
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText(/Instalar Loggi Flow/)).toBeNull();
  });
});
