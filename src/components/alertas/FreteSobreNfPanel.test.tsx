import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FreteSobreNfPanel } from "./FreteSobreNfPanel";

const setLimites = vi.fn();
const exportToPDF = vi.fn();

vi.mock("@/lib/exportUtils", () => ({
  exportToPDF: (...args: unknown[]) => exportToPDF(...args),
}));
let alertas: unknown[] = [];
let isError = false;
const refetch = vi.fn();

vi.mock("@/hooks/logistics/useFreteSobreNf", () => ({
  useFreteSobreNf: () => ({
    alertas,
    limites: { cif: 30, fob: 30, cortesia: 100 },
    setLimites,
    isLoading: false,
    isError,
    refetch,
  }),
}));

const renderPanel = () =>
  render(
    <MemoryRouter>
      <FreteSobreNfPanel />
    </MemoryRouter>,
  );

describe("FreteSobreNfPanel", () => {
  beforeEach(() => {
    setLimites.mockClear();
    exportToPDF.mockClear();
    alertas = [];
    isError = false;
    refetch.mockClear();
  });

  it("nao afirma que esta dentro do limite quando a leitura falhou", () => {
    isError = true;
    renderPanel();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível conferir o frete sobre a NF",
    );
    expect(
      screen.queryByText(/Nenhuma entrega com frete acima do limite/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("0 no limite")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /tentar/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("mostra estado vazio quando nada passou do limite", () => {
    renderPanel();
    expect(
      screen.getByText(/Nenhuma entrega com frete acima do limite/i),
    ).toBeInTheDocument();
  });

  it("lista as entregas acima do limite e destaca o critico", () => {
    alertas = [
      {
        entrega_id: "e1",
        numero_entrega: "ENT-1",
        cliente_nome: "Alfa",
        created_at: "2026-02-10T12:00:00Z",
        valor_frete: 96.89,
        valor_nf: 5,
        tipo_frete: "cif",
        percentual: 1937.8,
        limite: 30,
        severidade: "critico",
      },
    ];
    renderPanel();
    expect(screen.getByText("ENT-1")).toBeInTheDocument();
    expect(screen.getByText(/1937.8%/)).toBeInTheDocument();
    expect(screen.getByText("1 crítico(s)")).toBeInTheDocument();
    expect(screen.getByText(/2026-02: 1/)).toBeInTheDocument();
  });

  it("exporta o relatorio mensal em PDF", () => {
    alertas = [
      {
        entrega_id: "e1",
        numero_entrega: "ENT-1",
        cliente_nome: "Alfa",
        created_at: "2026-02-10T12:00:00Z",
        valor_frete: 96.89,
        valor_nf: 5,
        tipo_frete: "cif",
        percentual: 1937.8,
        limite: 30,
        severidade: "critico",
      },
    ];
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: /Relatório mensal/i }));
    expect(exportToPDF).toHaveBeenCalledTimes(1);
    expect(exportToPDF.mock.calls[0][0]).toEqual([
      {
        Mes: "2026-02",
        Ocorrencias: 1,
        Criticos: 1,
        "Pior percentual": "1937.8%",
      },
    ]);
  });

  it("salva o limite editado por tipo de frete", () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText(/Limite CIF/i), {
      target: { value: "45" },
    });
    expect(setLimites).toHaveBeenCalledWith({
      cif: 45,
      fob: 30,
      cortesia: 100,
    });
  });
});
