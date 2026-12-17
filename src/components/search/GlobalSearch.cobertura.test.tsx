import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";

type Resultado = {
  id: string;
  type: "entrega" | "coleta" | "cliente" | "fornecedor";
  title: string;
  subtitle: string;
  url: string;
};

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(),
  setTheme: vi.fn(),
  toast: vi.fn(),
  clearSearch: vi.fn(),
  setQuery: vi.fn(),
  cfg: {
    isAdmin: false,
    theme: "light" as string | undefined,
    query: "",
    results: [] as Resultado[],
    pathname: "/envios",
    search: "?aba=1",
  },
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({
    pathname: mocks.cfg.pathname,
    search: mocks.cfg.search,
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ signOut: mocks.signOut, isAdmin: mocks.cfg.isAdmin }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: mocks.cfg.theme, setTheme: mocks.setTheme }),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/common/useGlobalSearch", () => ({
  useGlobalSearch: () => {
    const [isOpen, setIsOpen] = useState(false);
    return {
      query: mocks.cfg.query,
      setQuery: mocks.setQuery,
      results: mocks.cfg.results,
      isOpen,
      setIsOpen,
      clearSearch: mocks.clearSearch,
    };
  },
}));

import { GlobalSearch } from "./GlobalSearch";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.signOut.mockReset();
  mocks.setTheme.mockReset();
  mocks.toast.mockReset();
  mocks.clearSearch.mockReset();
  mocks.setQuery.mockReset();
  mocks.cfg.isAdmin = false;
  mocks.cfg.theme = "light";
  mocks.cfg.query = "";
  mocks.cfg.results = [];
  mocks.cfg.pathname = "/envios";
  mocks.cfg.search = "?aba=1";
});

function abrir() {
  render(<GlobalSearch />);
  fireEvent.click(screen.getByRole("button", { name: /Busca rápida/ }));
}

describe("GlobalSearch", () => {
  it("comeca fechado e o botao abre o dialogo", () => {
    render(<GlobalSearch />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Busca rápida/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("Ctrl+K alterna e o listener sai ao desmontar", () => {
    const { unmount } = render(<GlobalSearch />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(document, { key: "x", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    unmount();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("digitar no campo repassa para setQuery", () => {
    abrir();
    fireEvent.change(
      screen.getByPlaceholderText(
        "Busque entregas, coletas ou digite um comando...",
      ),
      { target: { value: "abc" } },
    );
    expect(mocks.setQuery).toHaveBeenCalledWith("abc");
  });

  it.each([
    // Etapa 138: as acoes rapidas abrem o formulario via query string.
    ["Nova Entrega", "/envios?envio=novo"],
    ["Nova Coleta", "/coletas?coleta=nova"],
    ["Novo Cliente", "/clientes?novo-cliente=1"],
    ["Meu Perfil", "/perfil"],
  ])(
    "acao %s navega para %s levando a origem e limpa a busca",
    (rotulo, rota) => {
      abrir();
      fireEvent.click(screen.getByText(rotulo));
      expect(mocks.navigate).toHaveBeenCalledWith(rota, {
        state: { from: "/envios?aba=1" },
      });
      expect(mocks.clearSearch).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("Telemetria so aparece para administrador", () => {
    abrir();
    expect(screen.queryByText("Telemetria do Sistema")).toBeNull();
  });

  it("administrador ve Telemetria e ela navega para /admin/telemetria", () => {
    mocks.cfg.isAdmin = true;
    abrir();
    fireEvent.click(screen.getByText("Telemetria do Sistema"));
    expect(mocks.navigate).toHaveBeenCalledWith("/admin/telemetria", {
      state: { from: "/envios?aba=1" },
    });
  });

  it("tema claro oferece Escuro e alterna para dark", () => {
    abrir();
    fireEvent.click(screen.getByText("Alternar Tema (Escuro)"));
    expect(mocks.setTheme).toHaveBeenCalledWith("dark");
    expect(mocks.clearSearch).toHaveBeenCalled();
  });

  it("tema escuro oferece Claro e alterna para light", () => {
    mocks.cfg.theme = "dark";
    abrir();
    fireEvent.click(screen.getByText("Alternar Tema (Claro)"));
    expect(mocks.setTheme).toHaveBeenCalledWith("light");
  });

  it("Sair do Sistema encerra a sessao e avisa com toast", () => {
    abrir();
    fireEvent.click(screen.getByText("Sair do Sistema"));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith({ title: "Sessão encerrada" });
  });

  it("com texto e resultados lista o grupo e navega com highlight", () => {
    mocks.cfg.query = "p";
    mocks.cfg.results = [
      {
        id: "e1",
        type: "entrega",
        title: "Pedido P1",
        subtitle: "SP",
        url: "/envios",
      },
      {
        id: "c1",
        type: "coleta",
        title: "Coleta P2",
        subtitle: "RJ",
        url: "/coletas",
      },
      {
        id: "k1",
        type: "cliente",
        title: "Cliente P3",
        subtitle: "MG",
        url: "/clientes",
      },
      {
        id: "f1",
        type: "fornecedor",
        title: "Fornecedor P4",
        subtitle: "PR",
        url: "/fornecedores",
      },
    ];
    abrir();
    expect(screen.getByText("Resultados da Busca")).toBeTruthy();
    expect(screen.getByText("SP")).toBeTruthy();
    fireEvent.click(screen.getByText("Cliente P3"));
    // O resultado usa a URL que o proprio item carrega.
    expect(mocks.navigate).toHaveBeenCalledWith("/clientes", {
      state: { from: "/envios?aba=1" },
    });
    expect(mocks.clearSearch).toHaveBeenCalled();
  });

  it("sem texto nao mostra o grupo de resultados mesmo havendo itens", () => {
    mocks.cfg.query = "";
    mocks.cfg.results = [
      {
        id: "e1",
        type: "entrega",
        title: "Pedido P1",
        subtitle: "SP",
        url: "/envios",
      },
    ];
    abrir();
    expect(screen.queryByText("Resultados da Busca")).toBeNull();
  });

  it("texto sem resultado e sem acao compativel mostra o vazio", () => {
    mocks.cfg.query = "zzzzzzzz";
    abrir();
    expect(screen.getByText("Nenhum resultado encontrado.")).toBeTruthy();
  });
});
