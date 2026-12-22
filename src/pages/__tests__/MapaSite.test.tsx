import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MapaSite from "../MapaSite";

const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => auth }));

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
    expect(
      screen.getByRole("link", { name: /^envios\s*\/envios$/i }),
    ).toHaveAttribute("href", "/envios");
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
      screen.queryByRole("link", { name: /^envios\s*\/envios$/i }),
    ).not.toBeInTheDocument();
  });

  it("mostra estado vazio quando nada corresponde", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText(/buscar tela/i), {
      target: { value: "zzzznaoexiste" },
    });
    expect(screen.getByText(/nenhuma tela encontrada/i)).toBeInTheDocument();
  });

  it("esconde Administração e itens adminOnly de quem não é admin", () => {
    auth.isAdmin = false;
    renderizar();
    expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /alertas de custo/i }),
    ).not.toBeInTheDocument();
  });

  it("admin vê a seção Administração e os itens adminOnly", () => {
    auth.isAdmin = true;
    renderizar();
    expect(screen.getByText("Administração")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /alertas de custo/i }),
    ).toBeInTheDocument();
    auth.isAdmin = false;
  });
});
