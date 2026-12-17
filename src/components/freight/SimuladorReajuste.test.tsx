import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { SimuladorReajuste } from "./SimuladorReajuste";

vi.mock("@/lib/exportUtils", () => ({ exportToCSV: vi.fn() }));

const cotacoes = [
  { transportadora_id: "rte", transportadora_nome: "Rodonaves", valor_total: 100, prazo_dias: 5 },
  { transportadora_id: "brs", transportadora_nome: "Braspress", valor_total: 130, prazo_dias: 3 },
];

describe("SimuladorReajuste", () => {
  it("sem cotacao pede para calcular antes", () => {
    render(<SimuladorReajuste cotacoes={[]} />);
    expect(screen.getByText(/aba Cotacao/i)).toBeInTheDocument();
  });

  it("mostra o custo escolhido hoje", () => {
    render(<SimuladorReajuste cotacoes={cotacoes} />);
    expect(screen.getByText("Custo escolhido hoje")).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s*100,00/).length).toBeGreaterThan(0);
  });

  it("aumento que encarece a barata troca a melhor opcao", () => {
    render(<SimuladorReajuste cotacoes={cotacoes} />);
    // O aumento geral entra em todas as linhas; zerar deixa so a Rodonaves subir.
    fireEvent.change(screen.getByLabelText("Aumento geral (%)"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Reajuste de Rodonaves"), {
      target: { value: "40" },
    });
    const corpo = (document.body.textContent ?? "").replace(/\s+/g, " ");
    expect(corpo).toContain("passa a ser Braspress");
    expect(screen.getByLabelText("Reajuste de Braspress")).toBeInTheDocument();
  });

  it("exporta a simulacao", async () => {
    const { exportToCSV } = await import("@/lib/exportUtils");
    render(<SimuladorReajuste cotacoes={cotacoes} />);
    fireEvent.click(screen.getByRole("button", { name: /exportar/i }));
    expect(exportToCSV).toHaveBeenCalled();
  });
});
