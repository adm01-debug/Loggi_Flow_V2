import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ requestPermission: vi.fn() }));

vi.mock("@/hooks/notifications/useNotifications", () => ({
  useNotifications: () => ({ requestPermission: h.requestPermission }),
}));

import {
  BrowserNotificationPrompt,
  NotificationPermissionStatus,
} from "./BrowserNotificationPrompt";

const CHAVE = "notification-prompt-dismissed";

function instalarNotification(permission: NotificationPermission) {
  const ctor = vi.fn();
  Object.assign(ctor, { permission });
  vi.stubGlobal("Notification", ctor);
  return ctor;
}

function avancar(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("BrowserNotificationPrompt (cobertura)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("navegador sem suporte a Notification não mostra nada", () => {
    vi.stubGlobal("Notification", undefined);
    // `"Notification" in window` continua verdadeiro com undefined; removemos de fato.
    delete (window as unknown as Record<string, unknown>).Notification;
    const { container } = render(<BrowserNotificationPrompt />);
    avancar(5000);
    expect(container).toBeEmptyDOMElement();
  });

  it("espera 3 segundos antes de convidar quando a permissão é padrão", () => {
    instalarNotification("default");
    render(<BrowserNotificationPrompt />);
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
    avancar(2999);
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
    avancar(1);
    expect(screen.getByText("Ativar Notificações")).toBeInTheDocument();
  });

  it("permissão já concedida: nunca convida", () => {
    instalarNotification("granted");
    const { container } = render(<BrowserNotificationPrompt />);
    avancar(5000);
    expect(container).toBeEmptyDOMElement();
  });

  it("permissão negada: nunca convida", () => {
    instalarNotification("denied");
    const { container } = render(<BrowserNotificationPrompt />);
    avancar(5000);
    expect(container).toBeEmptyDOMElement();
  });

  it("convite já dispensado antes: não reaparece", () => {
    instalarNotification("default");
    localStorage.setItem(CHAVE, "true");
    const { container } = render(<BrowserNotificationPrompt />);
    avancar(5000);
    expect(container).toBeEmptyDOMElement();
  });

  it("Agora não dispensa e grava a escolha no localStorage", () => {
    instalarNotification("default");
    render(<BrowserNotificationPrompt />);
    avancar(3000);
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
    expect(localStorage.getItem(CHAVE)).toBe("true");
  });

  it("o X do convite também dispensa", () => {
    instalarNotification("default");
    render(<BrowserNotificationPrompt />);
    avancar(3000);
    const titulo = screen.getByText("Ativar Notificações");
    const botaoX = titulo.parentElement?.querySelector("button");
    expect(botaoX).not.toBeNull();
    fireEvent.click(botaoX as HTMLElement);
    expect(localStorage.getItem(CHAVE)).toBe("true");
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
  });

  it("Ativar com permissão concedida fecha o convite e mostra notificação de teste", async () => {
    const ctor = instalarNotification("default");
    h.requestPermission.mockResolvedValue(true);
    render(<BrowserNotificationPrompt />);
    avancar(3000);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Ativar$/ }));
    });
    expect(h.requestPermission).toHaveBeenCalledTimes(1);
    expect(ctor).toHaveBeenCalledWith("Notificações Ativadas! 🔔", {
      body: "Você receberá alertas importantes mesmo quando a aba não estiver em foco.",
      icon: "/favicon.ico",
    });
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
  });

  it("Ativar com permissão negada não cria a notificação de teste nem grava dispensa", async () => {
    const ctor = instalarNotification("default");
    h.requestPermission.mockResolvedValue(false);
    render(<BrowserNotificationPrompt />);
    avancar(3000);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Ativar$/ }));
    });
    expect(h.requestPermission).toHaveBeenCalledTimes(1);
    expect(ctor).not.toHaveBeenCalled();
    expect(localStorage.getItem(CHAVE)).toBeNull();
  });

  it("Ativar com permissão negada esconde o convite", async () => {
    instalarNotification("default");
    h.requestPermission.mockResolvedValue(false);
    render(<BrowserNotificationPrompt />);
    avancar(3000);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Ativar$/ }));
    });
    expect(screen.queryByText("Ativar Notificações")).toBeNull();
  });
});

describe("NotificationPermissionStatus (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sem suporte: avisa que o navegador não suporta", () => {
    delete (window as unknown as Record<string, unknown>).Notification;
    render(<NotificationPermissionStatus />);
    expect(
      screen.getByText("Navegador não suporta notificações"),
    ).toBeInTheDocument();
  });

  it("permissão concedida: mostra ativas e orienta a desativar pelo navegador", () => {
    instalarNotification("granted");
    const alerta = vi.spyOn(window, "alert").mockImplementation(() => {});
    render(<NotificationPermissionStatus />);
    fireEvent.click(
      screen.getByRole("button", { name: /Notificações Ativas/ }),
    );
    expect(alerta).toHaveBeenCalledWith(
      "Para desativar notificações, use as configurações do navegador.",
    );
    expect(h.requestPermission).not.toHaveBeenCalled();
  });

  it("permissão padrão: pede permissão e passa a mostrar ativas", async () => {
    instalarNotification("default");
    h.requestPermission.mockResolvedValue(true);
    render(<NotificationPermissionStatus />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Ativar Notificações/ }),
      );
    });
    expect(h.requestPermission).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: /Notificações Ativas/ }),
    ).toBeInTheDocument();
  });

  it("permissão pedida e negada: continua oferecendo ativar", async () => {
    instalarNotification("default");
    h.requestPermission.mockResolvedValue(false);
    render(<NotificationPermissionStatus />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Ativar Notificações/ }),
      );
    });
    expect(
      screen.getByRole("button", { name: /Ativar Notificações/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Notificações Ativas")).toBeNull();
  });
});
