import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DespachoConcluido } from "@/components/freight/DespachoConcluido";

const dados = {
  cotacaoId: "33333333-3333-3333-3333-333333333333",
  entregaId: "11111111-1111-1111-1111-111111111111",
  entregaNumero: "ENT-2026-0001",
  transportadoraNome: "Rodonaves",
  valorTotal: 250.5,
  prazoDias: 3,
};

const montar = (onVerCotacoes = vi.fn(), onNovaCotacao = vi.fn()) =>
  render(
    <MemoryRouter>
      <DespachoConcluido
        dados={dados}
        onVerCotacoes={onVerCotacoes}
        onNovaCotacao={onNovaCotacao}
      />
    </MemoryRouter>,
  );

describe("DespachoConcluido", () => {
  it("mostra o que foi criado e leva ao registro e a entrega", () => {
    const { container } = montar();
    expect(screen.getByText(/despacho registrado com rodonaves/i)).toBeTruthy();
    const texto = container.textContent ?? "";
    expect(texto).toContain("ENT-2026-0001");
    expect(texto).toContain("33333333");
    expect(
      screen
        .getByRole("link", { name: /acompanhar entrega/i })
        .getAttribute("href"),
    ).toBe(`/entregas/${dados.entregaId}`);
  });

  it("oferece ver as cotações salvas e começar outra cotação", () => {
    const onVerCotacoes = vi.fn();
    const onNovaCotacao = vi.fn();
    montar(onVerCotacoes, onNovaCotacao);
    fireEvent.click(
      screen.getByRole("button", { name: /ver cotações registradas/i }),
    );
    expect(onVerCotacoes).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /nova cotação/i }));
    expect(onNovaCotacao).toHaveBeenCalledTimes(1);
  });
});
