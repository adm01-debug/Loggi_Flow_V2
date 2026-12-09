import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { SystemAlert } from "@/hooks/logistics/useSmartAlerts";

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
  clearAlert: vi.fn(),
  clearAllAlerts: vi.fn(),
  estado: { alerts: [] as unknown[], unreadCount: 0 },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => h.navigate }));
vi.mock("@/hooks/logistics/useSmartAlerts", () => ({
  useSmartAlerts: () => ({
    alerts: h.estado.alerts,
    unreadCount: h.estado.unreadCount,
    markAsRead: h.markAsRead,
    markAllAsRead: h.markAllAsRead,
    clearAlert: h.clearAlert,
    clearAllAlerts: h.clearAllAlerts,
  }),
}));

import { NotificationCenter } from "./NotificationCenter";

function alerta(parcial: Partial<SystemAlert>): SystemAlert {
  return {
    id: "a-1",
    type: "ocorrencia",
    title: "Alerta",
    message: "Detalhe",
    severity: "info",
    createdAt: new Date(),
    read: false,
    ...parcial,
  };
}

function definir(alerts: SystemAlert[]) {
  h.estado.alerts = alerts;
  h.estado.unreadCount = alerts.filter((a) => !a.read).length;
}

function abrir() {
  render(<NotificationCenter />);
  fireEvent.click(screen.getByRole("button", { name: "Alertas do sistema" }));
}

describe("NotificationCenter (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    definir([]);
  });

  it("sem alertas não mostra contador no sino", () => {
    render(<NotificationCenter />);
    const botao = screen.getByRole("button", { name: "Alertas do sistema" });
    expect(within(botao).queryByText(/^\d+\+?$/)).toBeNull();
  });

  it("mostra o contador exato de não lidos", () => {
    definir([alerta({ id: "a" }), alerta({ id: "b" })]);
    render(<NotificationCenter />);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("limita o contador a 9+", () => {
    definir(Array.from({ length: 12 }, (_, i) => alerta({ id: `a-${i}` })));
    render(<NotificationCenter />);
    expect(screen.getByText("9+")).toBeInTheDocument();
  });

  it("estado vazio: Status Nominal e Limpar Todos desabilitado", () => {
    abrir();
    expect(screen.getByText("Status: Nominal")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpar Todos" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Lidas/ })).toBeNull();
  });

  it("lista título, mensagem e o rótulo da entidade de cada alerta", () => {
    definir([
      alerta({
        id: "c",
        type: "coleta_atrasada",
        title: "Coleta 10",
        message: "Passou do prazo",
        entityType: "coleta",
      }),
      alerta({
        id: "e",
        type: "entrega_atrasada",
        title: "Entrega 20",
        entityType: "entrega",
        severity: "warning",
      }),
      alerta({
        id: "o",
        type: "ocorrencia",
        title: "Ocorrência 30",
        entityType: "ocorrencia",
        severity: "error",
      }),
    ]);
    abrir();
    expect(screen.getByText("Coleta 10")).toBeInTheDocument();
    expect(screen.getByText("Passou do prazo")).toBeInTheDocument();
    expect(screen.getByText("Coleta")).toBeInTheDocument();
    expect(screen.getByText("Entrega")).toBeInTheDocument();
    expect(screen.getByText("Ocorrência")).toBeInTheDocument();
  });

  it("alerta sem entityType não mostra o rótulo da entidade", () => {
    definir([
      alerta({ id: "x", title: "Sem entidade", entityType: undefined }),
    ]);
    abrir();
    expect(screen.getByText("Sem entidade")).toBeInTheDocument();
    expect(screen.queryByText("Coleta")).toBeNull();
    expect(screen.queryByText("Entrega")).toBeNull();
  });

  it("renderiza todos os tipos de alerta sem quebrar", () => {
    const tipos: SystemAlert["type"][] = [
      "coleta_atrasada",
      "entrega_atrasada",
      "divergencia",
      "ocorrencia",
      "prazo_critico",
      "nexus_tactical",
    ];
    definir(
      tipos.map((type) => alerta({ id: type, type, title: `T-${type}` })),
    );
    abrir();
    for (const tipo of tipos) {
      expect(screen.getByText(`T-${tipo}`)).toBeInTheDocument();
    }
  });

  it("clicar em alerta não lido marca como lido", () => {
    definir([alerta({ id: "a-5", title: "Pendente" })]);
    abrir();
    fireEvent.click(screen.getByText("Pendente"));
    expect(h.markAsRead).toHaveBeenCalledWith("a-5");
  });

  it("clicar em alerta já lido não chama markAsRead", () => {
    definir([alerta({ id: "a-6", title: "Lido", read: true })]);
    abrir();
    fireEvent.click(screen.getByText("Lido"));
    expect(h.markAsRead).not.toHaveBeenCalled();
  });

  it("a lixeira descarta só aquele alerta, sem marcá-lo como lido", () => {
    definir([alerta({ id: "a-7", title: "Descartar" })]);
    abrir();
    const cartao = screen.getByText("Descartar").closest("div.group");
    expect(cartao).not.toBeNull();
    fireEvent.click(within(cartao as HTMLElement).getByRole("button"));
    expect(h.clearAlert).toHaveBeenCalledWith("a-7");
    expect(h.markAsRead).not.toHaveBeenCalled();
  });

  it("Lidas marca todos como lidos quando há não lidos", () => {
    definir([alerta({ id: "a" })]);
    abrir();
    fireEvent.click(screen.getByRole("button", { name: /Lidas/ }));
    expect(h.markAllAsRead).toHaveBeenCalledTimes(1);
  });

  it("Limpar Todos descarta todos os alertas", () => {
    definir([alerta({ id: "a" }), alerta({ id: "b", read: true })]);
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Limpar Todos" }));
    expect(h.clearAllAlerts).toHaveBeenCalledTimes(1);
  });

  it("Configurações navega para a aba de notificações", () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: /Configurações/ }));
    expect(h.navigate).toHaveBeenCalledWith("/configuracoes?tab=notifications");
  });

  it("o X do cabeçalho fecha o painel", () => {
    abrir();
    const titulo = screen.getByText("Alertas do Sistema");
    const cabecalho = titulo.closest("div.p-4") as HTMLElement;
    const botoes = within(cabecalho).getAllByRole("button");
    fireEvent.click(botoes[botoes.length - 1]);
    expect(screen.queryByText("Alertas do Sistema")).toBeNull();
  });
});
