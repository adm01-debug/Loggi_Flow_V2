import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MapaSite from "../MapaSite";

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

function renderizar() {
  return render(
    <MemoryRouter>
      <MapaSite />
    </MemoryRouter>,
  );
}

describe("MapaSite (etapa 061)", () => {
  it("lista as telas agrupadas pelas secoes do menu", () => {
    renderizar();
    expect(
      screen.getByRole("heading", { level: 1, name: /mapa do sistema/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Opera\u00e7\u00f5es")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^envios \/envios$/i })).toHaveAttribute(
      "href",
      "/envios",
    );
  });

  it("filtra pelo nome e ignora acento e caixa", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText(/buscar tela/i), {
      target: { value: "COTACAO" },
    });
    expect(
      screen.getByRole("link", { name: /cotação frete/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^envios \/envios$/i }),
    ).not.toBeInTheDocument();
  });

  it("mostra estado vazio quando nada corresponde", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText(/buscar tela/i), {
      target: { value: "zzzznaoexiste" },
    });
    expect(screen.getByText(/nenhuma tela encontrada/i)).toBeInTheDocument();
  });
});
