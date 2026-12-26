import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QuotationResults } from "./QuotationResults";

const resultado = {
  transportadora_id: "t1",
  transportadora_nome: "Braspress",
  regiao_destino: "SP",
  valor_total: 150,
  prazo_dias: 3,
  preco_por_kg: 10,
  taxa_fixa: 50,
} as never;

describe("QuotationResults — favoritas", () => {
  it("alterna a favorita e reflete o estado no botao", () => {
    const alternar = vi.fn();
    const { rerender } = render(
      <QuotationResults
        results={[resultado]}
        hasSearched
        favoritas={{ isFavorite: () => false, toggleFavorite: alternar }}
      />,
    );
    const botao = screen.getByRole("button", { name: "Favoritar Braspress" });
    expect(botao).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(botao);
    expect(alternar).toHaveBeenCalledWith(resultado);

    rerender(
      <QuotationResults
        results={[resultado]}
        hasSearched
        favoritas={{ isFavorite: () => true, toggleFavorite: alternar }}
      />,
    );
    expect(botao).toHaveAttribute("aria-pressed", "true");
  });
});
