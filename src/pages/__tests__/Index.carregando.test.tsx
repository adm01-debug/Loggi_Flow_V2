// Início: indicadores e gráfico não mostram zero enquanto os dados não chegaram.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return { supabase: dubleDoSupabase(estado.respostas) };
});
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

// O alvo é a ligação Index <-> useDashboardData; o resto da tela é dublado.
vi.mock("@/hooks/analytics/useDashboardMetrics", () => {
  const consulta = { data: [], isLoading: false, isError: false };
  const refetch = () => {};
  return {
    useDashboardMetrics: () => ({ ...consulta, refetch }),
    useRecentAlerts: () => ({ ...consulta, refetch }),
    useTransportadoraPerformance: () => consulta,
  };
});
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: null }),
}));
vi.mock("@/hooks/analytics/useDashboardWidgets", () => ({
  useDashboardWidgets: () => ({ isEditMode: false, availableWidgets: [] }),
}));
vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => {} }));

vi.mock("@/components/dashboard/DraggableDashboard", () => ({
  DraggableDashboard: ({
    widgets,
  }: {
    widgets: { id: string; render: () => React.ReactNode }[];
  }) =>
    widgets
      .filter((w) => /^(kpi-|chart-)/.test(w.id))
      .map((w) => <div key={w.id}>{w.render()}</div>),
}));
vi.mock("@/components/ui/skeleton", () => ({
  SkeletonKPICard: () => <div data-testid="kpi-carregando" />,
  SkeletonChart: () => <div data-testid="grafico-carregando" />,
}));
vi.mock("@/components/dashboard/KPICard", () => ({
  KPICard: ({ title, value }: { title: string; value: number }) => (
    <p>{`${title}: ${value}`}</p>
  ),
}));
vi.mock("@/components/dashboard/PerformanceChart", () => ({
  PerformanceChart: () => <p>gráfico</p>,
}));
vi.mock("@/components/dashboard", () => ({}));
vi.mock("@/components/dashboard/AlertsPanel", () => ({}));
vi.mock("@/components/dashboard/TransportadoraRanking", () => ({}));
vi.mock("@/components/dashboard/XPProgressBar", () => ({}));
vi.mock("@/components/dashboard/QuickActions", () => ({}));
vi.mock("@/components/dashboard/WidgetPicker", () => ({}));
vi.mock("@/components/dashboard/SystemHealthWidget", () => ({}));
vi.mock("@/components/freight/QuickQuoteWidget", () => ({}));
vi.mock("@/components/predictions/DelayPredictionPanel", () => ({}));
vi.mock("@/components/dashboard/FavoriteMetricsBar", () => ({
  FavoriteMetricsBar: () => null,
}));
vi.mock("@/components/dashboard/LiveStatusBar", () => ({
  LiveStatusBar: () => null,
}));
vi.mock("@/components/common/DateRangePicker", () => ({
  DateRangePicker: () => null,
}));

import Index from "@/pages/Index";

const FALHA = { data: null, error: { message: "falhou" } };
const linhas = (status: string): Resposta => ({
  data: [{ id: "1", status, created_at: new Date().toISOString() }],
  error: null,
});

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Index />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return qc;
}

beforeEach(() => {
  (
    globalThis as unknown as { __limparFilaDuble?: () => void }
  ).__limparFilaDuble?.();
  estado.respostas.coletas = linhas("solicitada");
  estado.respostas.entregas = linhas("entregue");
});

describe("Início: carregando e erro dos indicadores", () => {
  it("mostra esqueleto, e nenhum zero, enquanto os dados não chegam", async () => {
    estado.respostas.coletas = new Promise<Resposta>(() => {});
    renderizar();
    expect(await screen.findAllByTestId("kpi-carregando")).toHaveLength(4);
    expect(screen.getByTestId("grafico-carregando")).toBeInTheDocument();
    expect(screen.queryByText(/Pendentes:/)).not.toBeInTheDocument();
    expect(screen.queryByText("gráfico")).not.toBeInTheDocument();
  });

  it("troca o esqueleto pelos números e pelo gráfico", async () => {
    renderizar();
    expect(await screen.findByText("Pendentes: 1")).toBeInTheDocument();
    expect(screen.getByText("Finalizadas: 1")).toBeInTheDocument();
    expect(await screen.findByText("gráfico")).toBeInTheDocument();
    expect(screen.queryByTestId("kpi-carregando")).not.toBeInTheDocument();
  });

  it("falha na consulta vira tela de erro, não zero", async () => {
    estado.respostas.entregas = FALHA;
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar o dashboard"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Pendentes:/)).not.toBeInTheDocument();
  });

  it("recarga que falha mantém os números já carregados", async () => {
    estado.respostas.entregas = [linhas("entregue"), FALHA];
    const qc = renderizar();
    await screen.findByText("Finalizadas: 1");
    fireEvent.click(screen.getByRole("button", { name: "Atualizar dados" }));
    await waitFor(() =>
      expect(qc.getQueryCache().getAll()[0].state.status).toBe("error"),
    );
    expect(screen.getByText("Finalizadas: 1")).toBeInTheDocument();
  });
});
