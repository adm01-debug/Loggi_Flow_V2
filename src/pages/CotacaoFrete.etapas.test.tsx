import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";

// Etapa 087 do PLANO_UX_NAVEGACAO_200_ETAPAS: o fluxo de cotacao de frete tem
// quatro passos (`FlowStep`), mas a tela so mostrava a aba atual. O indicador
// precisa dizer em que passo o operador esta e quantos faltam.

const estadoDoFluxo = vi.hoisted(() => ({
  step: "dados" as "dados" | "resultados" | "comparar" | "despachar",
  isCalculating: false,
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/logistics/useQuotationFlow", () => ({
  useQuotationFlow: () => ({
    step: estadoDoFluxo.step,
    setStep: vi.fn(),
    cargoData: null,
    quotationResults: [],
    selectedResult: null,
    hasSearched: false,
    isCalculating: estadoDoFluxo.isCalculating,
    calculate: vi.fn(),
    selectAndAdvance: vi.fn(),
    resetFlow: vi.fn(),
    simulateScenario: vi.fn(),
    templates: [],
    saveTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    loadTemplate: vi.fn(),
    favorites: [],
    toggleFavorite: vi.fn(),
    isFavorite: () => false,
    history: [],
    tabelasList: [],
    transportadoras: [],
    isLoadingTabelas: false,
    isErrorTabelas: false,
    addTabelaFrete: vi.fn(),
    updateTabelaFrete: vi.fn(),
    deleteTabelaFrete: vi.fn(),
    stats: { tabelas: 0, transportadoras: 0, estados: 0 },
  }),
}));

vi.mock("@/components/freight", () => {
  const Vazio = () => null;
  return {
    QuotationForm: ({ isLoading }: { isLoading?: boolean }) => (
      <button type="button" disabled={isLoading}>
        Calcular
      </button>
    ),
    QuotationResults: Vazio,
    FreightTableManager: Vazio,
    RodonavesQuotation: Vazio,
    SmartCarrierSelector: Vazio,
    QuotationHistory: Vazio,
    CargoTemplates: Vazio,
    ScenarioSimulator: Vazio,
    SimuladorReajuste: Vazio,
    DespacharCotacao: Vazio,
    DespachoConcluido: Vazio,
  };
});

vi.mock("@/components/freight/CotacoesFreteManager", () => ({
  CotacoesFreteManager: () => <div />,
}));

vi.mock("@/components/dashboard/TransportadoraRanking", () => ({
  TransportadoraRanking: () => <div />,
}));

vi.mock("@/components/freight/QuotationForm", () => ({
  QuotationForm: () => <div />,
}));

import CotacaoFrete from "./CotacaoFrete";

function renderizar() {
  return render(
    <MemoryRouter>
      <CotacaoFrete />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  estadoDoFluxo.step = "dados";
  estadoDoFluxo.isCalculating = false;
});

describe("botao Calcular da cotacao de frete", () => {
  it("fica desabilitado enquanto o calculo nao termina", () => {
    estadoDoFluxo.isCalculating = true;
    renderizar();
    expect(screen.getByRole("button", { name: "Calcular" })).toBeDisabled();
  });
});

describe("indicador de etapas da cotacao de frete (etapa 087)", () => {
  it("mostra o primeiro passo e o total", () => {
    renderizar();
    expect(
      screen.getByText("Etapa 1 de 4 · Dados da carga"),
    ).toBeInTheDocument();
  });

  it("acompanha o passo do fluxo e nomeia o passo atual", () => {
    estadoDoFluxo.step = "comparar";
    renderizar();
    expect(screen.getByText("Etapa 3 de 4 · Comparar")).toBeInTheDocument();
  });

  it("lista os quatro passos com nome", () => {
    renderizar();
    const trilha = screen.getByRole("navigation", {
      name: "Progresso do fluxo",
    });
    const nomes = ["Dados da carga", "Resultados", "Comparar", "Despachar"];
    for (const nome of nomes) {
      expect(within(trilha).getByText(nome)).toBeInTheDocument();
    }
  });
});
