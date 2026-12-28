import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ORDEM_PADRAO_WIDGETS } from "@/components/dashboard/widgetOrder";
import type { DashboardWidget } from "@/components/dashboard/DraggableDashboard";
import Index from "./Index";

vi.mock("@/hooks/analytics/useDashboardMetrics", () => ({
  useDashboardMetrics: () => ({ refetch: vi.fn(), isError: false }),
  useRecentAlerts: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useTransportadoraPerformance: () => ({
    data: [],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/hooks/analytics/useDashboardData", () => ({
  useDashboardData: () => ({
    chartData: [],
    statusStats: { pendentes: 0, transito: 0, finalizadas: 0, problemas: 0 },
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: vi.fn() }));
vi.mock("@/hooks/analytics/useAlertasDoPainel", () => ({
  useAlertasDoPainel: () => ({ alertas: [], isLoading: false }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: null }),
}));
vi.mock("@/components/dashboard/LiveStatusBar", () => ({
  LiveStatusBar: () => null,
}));
vi.mock("@/components/dashboard/FavoriteMetricsBar", () => ({
  FavoriteMetricsBar: () => null,
}));
vi.mock("@/components/dashboard/DraggableDashboard", () => ({
  DraggableDashboard: ({ widgets }: { widgets: DashboardWidget[] }) => (
    <output data-testid="ordem">{widgets.map((w) => w.id).join(",")}</output>
  ),
}));

const montar = () =>
  render(
    <MemoryRouter>
      <Index />
    </MemoryRouter>,
  );

const maisOpcoes = () => screen.getByRole("button", { name: "Mais opções" });

const abrirMenu = () => fireEvent.keyDown(maisOpcoes(), { key: "Enter" });

const escolher = (papel: "menuitem" | "menuitemcheckbox", nome: string) => {
  abrirMenu();
  fireEvent.click(screen.getByRole(papel, { name: nome }));
};

const fileira = () =>
  screen.getByRole("button", { name: "Atualizar dados" }).parentElement!
    .parentElement!;

describe("Index - botões do topo (E021)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("a fileira quebra em linhas, sem rolagem escondida nem margem negativa", () => {
    montar();
    expect(fileira()).toHaveClass("flex", "flex-wrap", "items-center", "gap-2");
    expect(fileira().className).not.toMatch(
      /overflow-x-auto|scrollbar-none|-mx-/,
    );
  });

  it("mostra o tempo desde a atualização também no celular", () => {
    montar();
    expect(screen.getByText("0s atrás")).not.toHaveClass("hidden");
  });

  it("fora da edição só há período, atualizar e Mais opções na fileira", () => {
    montar();
    expect(fileira().querySelectorAll("button")).toHaveLength(3);
    abrirMenu();
    expect(
      screen.getByRole("menuitemcheckbox", { name: "Modo desempenho" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("menuitem", { name: "Personalizar painel" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Restaurar padrão" }),
    ).not.toBeInTheDocument();
  });

  it("Modo desempenho fica marcado quando ligado", () => {
    montar();
    escolher("menuitemcheckbox", "Modo desempenho");
    abrirMenu();
    expect(
      screen.getByRole("menuitemcheckbox", { name: "Modo desempenho" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("na edição mostra Adicionar e Salvar e restaura o padrão pelo menu", () => {
    localStorage.setItem(
      "dashboard-widget-order",
      JSON.stringify(["kpi-pendentes"]),
    );
    montar();
    escolher("menuitem", "Personalizar painel");

    expect(screen.getByRole("button", { name: /CUSTOMIZAR/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeVisible();
    abrirMenu();
    expect(
      screen.getByRole("menuitem", { name: "Personalizar painel" }),
    ).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("menuitem", { name: "Restaurar padrão" }));

    expect(screen.getByTestId("ordem")).toHaveTextContent(
      ORDEM_PADRAO_WIDGETS.join(","),
    );
  });

  it("Salvar sai da edição e devolve o foco a Mais opções", () => {
    montar();
    escolher("menuitem", "Personalizar painel");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(
      screen.queryByRole("button", { name: "Salvar" }),
    ).not.toBeInTheDocument();
    expect(maisOpcoes()).toHaveFocus();
  });
});
