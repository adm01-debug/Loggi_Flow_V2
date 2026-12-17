import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { GlobalSearch } from "./GlobalSearch";

const navigateMock = vi.fn();

// jsdom nao implementa scrollIntoView, usado pelo cmdk ao destacar o item.
Element.prototype.scrollIntoView = vi.fn();

vi.mock("react-router-dom", async (orig) => {
  const atual = await orig<typeof import("react-router-dom")>();
  return { ...atual, useNavigate: () => navigateMock };
});

const busca = vi.hoisted(() => ({
  query: "rua das flores" as string,
  results: [
    {
      id: "e1",
      type: "entrega",
      title: "ENT-2026-0001",
      subtitle: "Rua das Flores, 100",
      url: "/envios/e1",
    },
  ] as { id: string; type: string; title: string; subtitle: string; url: string }[],
}));

vi.mock("@/hooks/common/useGlobalSearch", () => ({
  useGlobalSearch: () => ({
    query: busca.query,
    setQuery: vi.fn(),
    results: busca.results,
    isOpen: true,
    setIsOpen: vi.fn(),
    clearSearch: vi.fn(),
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ signOut: vi.fn(), isAdmin: false }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn() }),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

function abrir() {
  render(
    <MemoryRouter>
      <GlobalSearch />
    </MemoryRouter>,
  );
}

describe("GlobalSearch — etapa 138", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    busca.query = "rua das flores";
    busca.results = [
      {
        id: "e1",
        type: "entrega",
        title: "ENT-2026-0001",
        subtitle: "Rua das Flores, 100",
        url: "/envios/e1",
      },
    ];
  });

  it("mantem visivel o resultado achado pelo endereco", () => {
    abrir();
    expect(screen.getByText("ENT-2026-0001")).toBeTruthy();
  });

  it("resultado leva ao registro", () => {
    abrir();
    fireEvent.click(screen.getByText("ENT-2026-0001"));
    expect(navigateMock).toHaveBeenCalledWith("/envios/e1", expect.anything());
  });

  it("acao rapida abre o formulario na tela certa", () => {
    busca.query = "";
    busca.results = [];
    abrir();
    fireEvent.click(screen.getByText("Nova Coleta"));
    expect(navigateMock).toHaveBeenCalledWith(
      "/coletas?coleta=nova",
      expect.anything(),
    );
  });
});

describe("GlobalSearch — etapa 136", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    busca.query = "concilia";
    busca.results = [];
  });

  it("lista a tela do sistema pelo nome de exibicao", () => {
    abrir();
    expect(screen.getByText("Conciliação")).toBeTruthy();
    expect(screen.getByText("Financeiro")).toBeTruthy();
  });

  it("tela encontrada navega para a rota dela", () => {
    abrir();
    fireEvent.click(screen.getByText("Conciliação"));
    expect(navigateMock).toHaveBeenCalledWith("/conciliacao", expect.anything());
  });

  it("nao oferece tela de administracao para quem nao e admin", () => {
    busca.query = "alertas de custo";
    abrir();
    expect(screen.queryByText("Alertas de Custo")).toBeNull();
  });
});
