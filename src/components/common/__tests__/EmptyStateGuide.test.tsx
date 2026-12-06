import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Truck } from "lucide-react";
import { EmptyStateGuide } from "../EmptyStateGuide";

function renderizar(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("EmptyStateGuide (etapa 062)", () => {
  it("mostra acao primaria que dispara o proximo passo", () => {
    const onClick = vi.fn();
    renderizar(
      <EmptyStateGuide
        icon={Truck}
        title="Nenhuma transportadora"
        action={{ label: "Cadastrar", onClick }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /cadastrar/i }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("leva para a tela relacionada", () => {
    renderizar(
      <EmptyStateGuide
        icon={Truck}
        title="Nenhuma entrega"
        link={{ label: "Importar em massa", to: "/importacao-massa" }}
      />,
    );
    expect(
      screen.getByRole("link", { name: /importar em massa/i }),
    ).toHaveAttribute("href", "/importacao-massa");
  });

  it("sem acao nem link nao renderiza botoes", () => {
    renderizar(<EmptyStateGuide icon={Truck} title="Nenhum frete" />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
