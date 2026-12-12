import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import DossieRenegociacao from "../DossieRenegociacao";

const exportToPDF = vi.fn();

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/common/PageHeader", () => ({
  PageHeader: ({
    title,
    actions,
  }: {
    title: string;
    actions?: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  ),
}));
vi.mock("@/components/common/DateRangePicker", () => ({
  DateRangePicker: () => <div data-testid="range" />,
}));
vi.mock("@/hooks/common/usePeriodoNaUrl", () => ({
  usePeriodoNaUrl: () => [
    { from: new Date("2026-01-01T00:00:00Z"), to: new Date("2026-03-01T00:00:00Z") },
    vi.fn(),
  ],
}));
vi.mock("@/lib/exportUtils", () => ({
  exportToPDF: (...args: unknown[]) => exportToPDF(...args),
}));

const entregas = [
  {
    valor_frete: 100,
    peso_kg: 10,
    previsao_entrega: "2026-02-10",
    data_entrega_efetiva: "2026-02-09",
    cliente: { estado: "SP" },
    transportadora: { id: "a", nome_fantasia: "Alfa" },
  },
  {
    valor_frete: 120,
    peso_kg: 10,
    previsao_entrega: "2026-02-10",
    data_entrega_efetiva: "2026-02-12",
    cliente: { estado: "SP" },
    transportadora: { id: "a", nome_fantasia: "Alfa" },
  },
  {
    valor_frete: 80,
    peso_kg: 10,
    previsao_entrega: null,
    data_entrega_efetiva: null,
    cliente: { estado: "SP" },
    transportadora: { id: "b", nome_fantasia: "Beta" },
  },
  {
    valor_frete: 90,
    peso_kg: 10,
    previsao_entrega: null,
    data_entrega_efetiva: null,
    cliente: { estado: "SP" },
    transportadora: { id: "b", nome_fantasia: "Beta" },
  },
];

vi.mock("@/hooks/logistics/useLogisticsCosts", () => ({
  useLogisticsCosts: () => ({
    entregas,
    isLoading: false,
    isError: false,
    costsByCarrier: [],
    costsByRoute: [],
    costsByClient: [],
    costsByPeriod: [],
    indicadores: {},
    summary: {},
  }),
}));

describe("DossieRenegociacao", () => {
  beforeEach(() => {
    exportToPDF.mockClear();
  });

  it("mostra transportadoras, prazo e comparacao na rota", () => {
    render(<DossieRenegociacao />);
    expect(screen.getByText("Dossiê de Renegociação")).toBeInTheDocument();
    expect(screen.getAllByText("Alfa").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
    expect(screen.getAllByText("50.0%").length).toBeGreaterThan(0);
    expect(screen.getByText(/diferença até/)).toBeInTheDocument();
  });

  it("exporta o dossie em PDF com as colunas de negociacao", () => {
    render(<DossieRenegociacao />);
    fireEvent.click(screen.getByRole("button", { name: /Exportar PDF/i }));
    expect(exportToPDF).toHaveBeenCalledTimes(1);
    const [linhas, colunas, arquivo] = exportToPDF.mock.calls[0];
    expect(linhas).toHaveLength(2);
    expect(colunas).toContain("Prazo cumprido");
    expect(colunas).toContain("R$/kg");
    expect(String(arquivo)).toMatch(/^dossie-renegociacao-\d{4}-\d{2}-\d{2}-a-/);
  });
});
