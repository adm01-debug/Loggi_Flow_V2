// As acoes do painel de alertas do dashboard: abrir o item e dispensar.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return { supabase: dubleDoSupabase(estado.respostas) };
});
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));
vi.mock("@/hooks/system/useNexusHealth", () => ({
  useNexusHealth: () => ({ latency: null }),
}));
vi.mock("@/hooks/analytics/useExecutiveMetrics", () => ({
  useExecutiveMetrics: () => ({ avgCollectionTime: { data: 0 } }),
}));
vi.mock("@/hooks/analytics/useDashboardData", () => ({
  useDashboardData: () => ({
    chartData: [],
    statusStats: { pendentes: 0, transito: 0, finalizadas: 0, problemas: 0 },
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/analytics/useDashboardWidgets", () => ({
  useDashboardWidgets: () => ({
    isEditMode: false,
    toggleEditMode: vi.fn(),
    availableWidgets: [],
  }),
}));
vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => undefined }));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: null }),
}));
vi.mock("@/components/dashboard/DraggableDashboard", () => ({
  DraggableDashboard: ({
    widgets,
  }: {
    widgets: { id: string; render: () => ReactNode }[];
  }) => widgets.map((w) => <div key={w.id}>{w.render()}</div>),
}));
vi.mock("@/components/dashboard/LiveStatusBar", () => ({
  LiveStatusBar: () => null,
}));
vi.mock("@/components/dashboard/FavoriteMetricsBar", () => ({
  FavoriteMetricsBar: () => null,
}));
vi.mock("@/components/common/DateRangePicker", () => ({
  DateRangePicker: () => null,
}));

import Index from "@/pages/Index";

function Endereco() {
  const { pathname, search } = useLocation();
  return <output data-testid="endereco">{pathname + search}</output>;
}

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Index />
        <Endereco />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const endereco = () => screen.getByTestId("endereco").textContent;
const OCORRENCIA = "Entrega ENT-7 com ocorrência pendente";
const FALHA = "Falha na integração de cotação com Rapida";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    "dashboard-widget-order",
    JSON.stringify(["alerts-panel"]),
  );
  estado.respostas.coletas = { data: [], error: null };
  estado.respostas.ai_delay_predictions = { data: [], error: null };
  estado.respostas.sla_alerts = { data: [], error: null };
  estado.respostas.transportadoras = { data: [], error: null };
  estado.respostas.entregas = {
    data: [
      {
        id: "e7",
        numero_entrega: "ENT-7",
        status: "ocorrencia",
        created_at: "2026-01-02T10:00:00Z",
      },
    ],
    error: null,
  };
  estado.respostas.cotacoes_multicanal = {
    data: [
      {
        id: "q1",
        valor_cotado: null,
        status: "falhou",
        transportadora: { nome_fantasia: "Rapida" },
        created_at: "2026-01-01T10:00:00Z",
      },
    ],
    error: null,
  };
});

describe("Index — ações do painel de alertas", () => {
  it("clicar no alerta de entrega abre a ficha dela", async () => {
    montar();
    fireEvent.click(await screen.findByText(OCORRENCIA));
    expect(endereco()).toBe("/entregas/e7");
  });

  it("o alerta abre por um botão nativo, sem botão dentro de botão", async () => {
    montar();
    await screen.findByText(OCORRENCIA);
    const abrir = screen.getByRole("button", { name: OCORRENCIA });
    expect(abrir.tagName).toBe("BUTTON");
    for (const x of screen.getAllByRole("button", {
      name: "Dispensar alerta",
    }))
      expect(x.parentElement?.closest("button, [role='button']")).toBeNull();
    fireEvent.click(abrir);
    expect(endereco()).toBe("/entregas/e7");
  });

  it("clicar no alerta de cotação abre a lista de cotações", async () => {
    montar();
    fireEvent.click(await screen.findByText(FALHA));
    expect(endereco()).toBe("/dashboard-cotacoes?tab=todas");
  });

  it("dispensar esconde o alerta, continua escondido ao voltar e dá para restaurar", async () => {
    const primeira = montar();
    await screen.findByText(OCORRENCIA);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Dispensar alerta" })[0],
    );
    await waitFor(() => expect(screen.queryByText(OCORRENCIA)).toBeNull());
    // Dispensar nao e abrir: o clique no X nao navega.
    expect(endereco()).toBe("/");
    primeira.unmount();

    montar();
    await screen.findByText(FALHA);
    expect(screen.queryByText(OCORRENCIA)).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Mostrar alertas dispensados (1)",
      }),
    );
    expect(await screen.findByText(OCORRENCIA)).toBeTruthy();
  });

  it("com tudo dispensado, o painel não diz que a operação está estável", async () => {
    localStorage.setItem(
      "nexus-alertas-dispensados",
      JSON.stringify({ u1: ["ocorrencia-e7", "falha-frete-q1"] }),
    );
    montar();
    expect(await screen.findByText("ALERTAS DISPENSADOS")).toBeTruthy();
    expect(screen.queryByText("NÚCLEO ESTÁVEL")).toBeNull();
  });
});
