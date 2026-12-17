import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Notification } from "@/hooks/notifications/useNotifications";

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
  deleteNotification: vi.fn(),
  shouldShow: vi.fn(),
  estado: {
    todas: [] as unknown[],
    naoLidas: [] as unknown[],
    isLoading: false,
  },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => h.navigate }));
vi.mock("@/hooks/notifications/useNotifications", () => ({
  useNotifications: () => ({
    notifications: h.estado.todas,
    unreadNotifications: h.estado.naoLidas,
    isLoading: h.estado.isLoading,
    markAsRead: h.markAsRead,
    markAllAsRead: h.markAllAsRead,
    deleteNotification: h.deleteNotification,
  }),
}));
vi.mock("@/hooks/notifications/useNotificationPreferences", () => ({
  useNotificationPreferences: () => ({ shouldShowNotification: h.shouldShow }),
}));

import { UserNotificationCenter } from "./UserNotificationCenter";

function criar(parcial: Partial<Notification>): Notification {
  return {
    id: "n-1",
    user_id: "u-1",
    title: "Título",
    message: "Mensagem",
    type: "info",
    read: false,
    action_url: null,
    metadata: {},
    created_at: new Date().toISOString(),
    read_at: null,
    ...parcial,
  };
}

function definir(todas: Notification[]) {
  h.estado.todas = todas;
  h.estado.naoLidas = todas.filter((n) => !n.read);
}

function abrir() {
  render(<UserNotificationCenter />);
  fireEvent.click(
    screen.getByRole("button", { name: "Notificações pessoais" }),
  );
}

function irParaNaoLidas() {
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Não Lidas/ }));
}

describe("UserNotificationCenter (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.shouldShow.mockReturnValue(true);
    h.estado.isLoading = false;
    definir([]);
  });

  it("sem notificações, o sino não mostra contador", () => {
    render(<UserNotificationCenter />);
    const botao = screen.getByRole("button", { name: "Notificações pessoais" });
    expect(within(botao).queryByText(/^\d+\+?$/)).toBeNull();
  });

  it("mostra o contador de não lidas e limita a 99+", () => {
    definir(Array.from({ length: 100 }, (_, i) => criar({ id: `n-${i}` })));
    render(<UserNotificationCenter />);
    expect(screen.getByText("99+")).toBeInTheDocument();
  });

  it("mostra o número exato quando abaixo de 100", () => {
    definir([criar({ id: "a" }), criar({ id: "b" }), criar({ id: "c" })]);
    render(<UserNotificationCenter />);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("aplica as preferências: categoria desligada some da lista e da contagem", () => {
    definir([
      criar({ id: "a", title: "Visível", metadata: { categoria: "x" } }),
      criar({ id: "b", title: "Oculta", type: "warning" }),
    ]);
    h.shouldShow.mockImplementation((tipo: string) => tipo !== "warning");
    abrir();
    expect(screen.getByText("Visível")).toBeInTheDocument();
    expect(screen.queryByText("Oculta")).toBeNull();
    expect(screen.getByText("Todas (1)")).toBeInTheDocument();
    expect(screen.getByText("Não Lidas (1)")).toBeInTheDocument();
    expect(h.shouldShow).toHaveBeenCalledWith("info", { categoria: "x" });
  });

  it("estado vazio: mostra Inbox Vazio e desabilita o botão Lidas", () => {
    abrir();
    expect(screen.getByText("Inbox Vazio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lidas" })).toBeDisabled();
  });

  it("estado de carregamento não mostra a lista nem o estado vazio", () => {
    h.estado.isLoading = true;
    abrir();
    expect(screen.queryByText("Inbox Vazio")).toBeNull();
    expect(screen.queryByText("Título")).toBeNull();
  });

  it("clicar na notificação não lida marca como lida", () => {
    definir([criar({ id: "n-9", title: "Entrega atrasada" })]);
    abrir();
    fireEvent.click(screen.getByText("Entrega atrasada"));
    expect(h.markAsRead).toHaveBeenCalledWith("n-9");
  });

  it("clicar na notificação já lida não chama markAsRead", () => {
    definir([criar({ id: "n-9", title: "Já lida", read: true })]);
    abrir();
    fireEvent.click(screen.getByText("Já lida"));
    expect(h.markAsRead).not.toHaveBeenCalled();
  });

  it("notificação com action_url exibe o link Abrir", () => {
    definir([criar({ action_url: "#/destino", read: true })]);
    abrir();
    expect(screen.getAllByText("Abrir").length).toBeGreaterThan(0);
  });

  it("clicar em notificação com action_url marca como lida e segue o link", () => {
    window.location.hash = "";
    definir([criar({ id: "n-3", title: "Com link", action_url: "#/destino" })]);
    abrir();
    fireEvent.click(screen.getByText("Com link"));
    expect(h.markAsRead).toHaveBeenCalledWith("n-3");
    expect(window.location.hash).toBe("#/destino");
    window.location.hash = "";
  });

  it("notificação sem action_url não exibe Abrir", () => {
    definir([criar({ action_url: null })]);
    abrir();
    expect(screen.queryByText("Abrir")).toBeNull();
  });

  it("o botão X exclui sem marcar como lida", () => {
    definir([criar({ id: "n-7", title: "Apagar" })]);
    abrir();
    const cartao = screen.getByText("Apagar").closest("div.group");
    expect(cartao).not.toBeNull();
    const botoes = within(cartao as HTMLElement).getAllByRole("button");
    fireEvent.click(botoes[0]);
    expect(h.deleteNotification).toHaveBeenCalledWith("n-7");
    expect(h.markAsRead).not.toHaveBeenCalled();
  });

  it("Lidas marca todas como lidas quando há não lidas", () => {
    definir([criar({ id: "a" })]);
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Lidas" }));
    expect(h.markAllAsRead).toHaveBeenCalledTimes(1);
  });

  it("renderiza notificações de todos os tipos", () => {
    definir(
      (["success", "warning", "error", "achievement", "info"] as const).map(
        (type) => criar({ id: type, type, title: `T-${type}`, read: true }),
      ),
    );
    abrir();
    for (const tipo of ["success", "warning", "error", "achievement", "info"]) {
      expect(screen.getByText(`T-${tipo}`)).toBeInTheDocument();
    }
  });

  it("aba Não Lidas mostra só as não lidas", () => {
    definir([
      criar({ id: "a", title: "Nova" }),
      criar({ id: "b", title: "Antiga", read: true }),
    ]);
    abrir();
    irParaNaoLidas();
    expect(screen.getByText("Nova")).toBeInTheDocument();
    expect(screen.queryByText("Antiga")).toBeNull();
  });

  it("aba Não Lidas vazia mostra Zero Pendências", () => {
    definir([criar({ id: "b", title: "Antiga", read: true })]);
    abrir();
    irParaNaoLidas();
    expect(screen.getByText("Zero Pendências")).toBeInTheDocument();
  });

  it("Preferências de Email navega para a aba de notificações", () => {
    abrir();
    fireEvent.click(
      screen.getByRole("button", { name: /Preferências de Email/ }),
    );
    expect(h.navigate).toHaveBeenCalledWith("/configuracoes?tab=notifications");
  });

  it("o botão de fechar do cabeçalho fecha o popover", () => {
    abrir();
    expect(screen.getByText("Mensagens e Conquistas")).toBeInTheDocument();
    const cabecalho = screen
      .getByText("Mensagens e Conquistas")
      .closest("div.p-4") as HTMLElement;
    const botoes = within(cabecalho).getAllByRole("button");
    fireEvent.click(botoes[botoes.length - 1]);
    expect(screen.queryByText("Mensagens e Conquistas")).toBeNull();
  });
});
