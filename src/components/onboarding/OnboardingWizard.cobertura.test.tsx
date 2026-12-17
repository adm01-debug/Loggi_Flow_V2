import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  completeStep: vi.fn(),
  dismissWizard: vi.fn(),
  fecharSemDispensar: vi.fn(),
  setCurrentView: vi.fn(),
  estado: {
    showWizard: true,
    currentView: "welcome" as "welcome" | "steps" | "complete",
    isCompleted: false,
    completed: [] as string[],
    progressPercentage: 0,
    totalXpEarned: 0,
  },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => h.navigate }));

vi.mock("@/hooks/ui/useOnboarding", () => {
  const steps = [
    {
      id: "profile",
      title: "Complete seu perfil",
      description: "Adicione sua foto",
      icon: "User",
      xpReward: 50,
      route: "/perfil",
    },
    {
      id: "first_client",
      title: "Cadastre um cliente",
      description: "Adicione seu primeiro cliente",
      icon: "Users",
      xpReward: 100,
      route: "/clientes",
    },
    {
      id: "sem_rota",
      title: "Etapa sem rota",
      description: "Não navega",
      icon: "IconeInexistente",
      xpReward: 25,
    },
  ];
  return {
    useOnboarding: () => ({
      steps,
      completedSteps: h.estado.completed,
      isCompleted: h.estado.isCompleted,
      progressPercentage: h.estado.progressPercentage,
      isStepCompleted: (id: string) => h.estado.completed.includes(id),
      completeStep: h.completeStep,
      showWizard: h.estado.showWizard,
      dismissWizard: h.dismissWizard,
      fecharSemDispensar: h.fecharSemDispensar,
      currentView: h.estado.currentView,
      setCurrentView: h.setCurrentView,
      totalXpEarned: h.estado.totalXpEarned,
    }),
  };
});

import { OnboardingWizard } from "./OnboardingWizard";

describe("OnboardingWizard (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.estado.showWizard = true;
    h.estado.currentView = "welcome";
    h.estado.isCompleted = false;
    h.estado.completed = [];
    h.estado.progressPercentage = 0;
    h.estado.totalXpEarned = 0;
  });

  it("com showWizard falso não renderiza o diálogo", () => {
    h.estado.showWizard = false;
    render(<OnboardingWizard />);
    expect(
      screen.queryByText(
        "Bem-vindo à nova era da logística inteligente. Vamos configurar seu workspace?",
      ),
    ).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("boas-vindas: mostra o total de módulos e a soma de XP das etapas", () => {
    render(<OnboardingWizard />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Módulos").previousSibling).toHaveTextContent("3");
    expect(screen.getByText("XP Bonus").previousSibling).toHaveTextContent(
      "175",
    );
  });

  it("Iniciar Workshop troca para a visão de etapas", () => {
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Workshop/ }));
    expect(h.setCurrentView).toHaveBeenCalledWith("steps");
  });

  it("Fazer depois fecha sem dispensar", () => {
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: "Fazer depois" }));
    expect(h.fecharSemDispensar).toHaveBeenCalledTimes(1);
    expect(h.dismissWizard).not.toHaveBeenCalled();
  });

  it("etapas: lista cada etapa com título, descrição e XP", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    expect(screen.getByText("Complete seu perfil")).toBeInTheDocument();
    expect(screen.getByText("Adicione sua foto")).toBeInTheDocument();
    expect(screen.getByText("+50 XP")).toBeInTheDocument();
    expect(screen.getByText("+100 XP")).toBeInTheDocument();
    expect(screen.getByText("Etapa sem rota")).toBeInTheDocument();
  });

  it("etapas: mostra progresso arredondado, contagem e XP acumulado", () => {
    h.estado.currentView = "steps";
    h.estado.completed = ["profile"];
    h.estado.progressPercentage = 33.4;
    h.estado.totalXpEarned = 50;
    render(<OnboardingWizard />);
    expect(screen.getByText("33%")).toBeInTheDocument();
    expect(screen.getByText(/1 de 3 objetivos/)).toBeInTheDocument();
    expect(screen.getByText("+50")).toBeInTheDocument();
  });

  it("a etapa atual (primeira não concluída) tem botão Pronto, as demais Pular", () => {
    h.estado.currentView = "steps";
    h.estado.completed = ["profile"];
    render(<OnboardingWizard />);
    expect(screen.getAllByRole("button", { name: "Pronto" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Pular" })).toHaveLength(1);
  });

  it("etapa concluída não tem botão de ação", () => {
    h.estado.currentView = "steps";
    h.estado.completed = ["profile", "first_client", "sem_rota"];
    render(<OnboardingWizard />);
    expect(screen.queryByRole("button", { name: "Pronto" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pular" })).toBeNull();
  });

  it("Pronto conclui a etapa sem navegar", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: "Pronto" }));
    expect(h.completeStep).toHaveBeenCalledWith("profile");
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it("Pular conclui a etapa correspondente", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    const [primeiroPular] = screen.getAllByRole("button", { name: "Pular" });
    fireEvent.click(primeiroPular);
    expect(h.completeStep).toHaveBeenCalledWith("first_client");
  });

  it("clicar no cartão navega até a rota e fecha sem dispensar", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByText("Cadastre um cliente"));
    expect(h.navigate).toHaveBeenCalledWith("/clientes");
    expect(h.fecharSemDispensar).toHaveBeenCalledTimes(1);
    expect(h.dismissWizard).not.toHaveBeenCalled();
  });

  it("clicar em etapa sem rota não navega nem fecha", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByText("Etapa sem rota"));
    expect(h.navigate).not.toHaveBeenCalled();
    expect(h.fecharSemDispensar).not.toHaveBeenCalled();
  });

  it("Voltar retorna para as boas-vindas", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /Voltar/ }));
    expect(h.setCurrentView).toHaveBeenCalledWith("welcome");
  });

  it("o X do cabeçalho dispensa o tour", () => {
    h.estado.currentView = "steps";
    render(<OnboardingWizard />);
    const titulo = screen.getByText("Status do Setup");
    const cabecalho = titulo.closest("div.p-8") as HTMLElement;
    const botoes = within(cabecalho).getAllByRole("button");
    fireEvent.click(botoes[0]);
    expect(h.dismissWizard).toHaveBeenCalledTimes(1);
  });

  it("tour concluído força a visão complete uma vez", () => {
    h.estado.currentView = "steps";
    h.estado.isCompleted = true;
    render(<OnboardingWizard />);
    expect(h.setCurrentView).toHaveBeenCalledWith("complete");
  });

  it("já na visão complete não repete setCurrentView", () => {
    h.estado.currentView = "complete";
    h.estado.isCompleted = true;
    render(<OnboardingWizard />);
    expect(h.setCurrentView).not.toHaveBeenCalled();
  });

  it("visão complete mostra o XP ganho e Ir para o Painel dispensa", () => {
    h.estado.currentView = "complete";
    h.estado.isCompleted = true;
    h.estado.totalXpEarned = 375;
    render(<OnboardingWizard />);
    expect(screen.getByText("+375 XP")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ir para o Painel/ }));
    expect(h.dismissWizard).toHaveBeenCalledTimes(1);
  });

  it("Esc no diálogo dispensa o tour (onOpenChange(false))", () => {
    render(<OnboardingWizard />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(h.dismissWizard).toHaveBeenCalledTimes(1);
  });
});
