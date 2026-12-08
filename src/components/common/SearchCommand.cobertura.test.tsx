import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

type Resultado = {
  id: string;
  type: "entrega" | "cliente";
  title: string;
  subtitle: string;
  status?: string;
  url: string;
};

const { buscaMock, navigateMock } = vi.hoisted(() => ({
  buscaMock: {
    query: "",
    setQuery: vi.fn(),
    results: [] as Resultado[],
    isSearching: false,
    totalResults: 0,
    hasResults: false,
  },
  navigateMock: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("@/hooks/common/useGlobalSearch", () => ({
  useGlobalSearch: () => buscaMock,
  getSearchTypeLabel: (t: string) => (t === "entrega" ? "Entrega" : "Cliente"),
  getSearchTypeColor: () => "cor-teste",
}));

import SearchCommand, { SearchCommand as Nomeado } from "./SearchCommand";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  buscaMock.query = "";
  buscaMock.setQuery = vi.fn();
  buscaMock.results = [];
  buscaMock.isSearching = false;
  buscaMock.totalResults = 0;
  buscaMock.hasResults = false;
  navigateMock.mockReset();
});

function abrir() {
  render(<SearchCommand />);
  fireEvent.click(screen.getByRole("button", { name: /Buscar/ }));
}

describe("SearchCommand", () => {
  it("export default e nomeado sao o mesmo componente", () => {
    expect(SearchCommand).toBe(Nomeado);
  });

  it("comeca fechado e o botao abre o dialogo de busca", () => {
    render(<SearchCommand />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Buscar/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      screen.getByPlaceholderText("Busque entregas, clientes, páginas..."),
    ).toBeTruthy();
  });

  it("Ctrl+K e Cmd+K alternam o dialogo; outras teclas nao", () => {
    render(<SearchCommand />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    fireEvent.keyDown(document, { key: "k" });
    fireEvent.keyDown(document, { key: "j", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("remove o listener de teclado ao desmontar", () => {
    const { unmount } = render(<SearchCommand />);
    unmount();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("digitar no campo repassa o texto para setQuery", () => {
    abrir();
    fireEvent.change(
      screen.getByPlaceholderText("Busque entregas, clientes, páginas..."),
      { target: { value: "joao" } },
    );
    expect(buscaMock.setQuery).toHaveBeenCalledWith("joao");
  });

  it("mostra os atalhos fixos e navega ao escolher cada um", () => {
    const casos: Array<[string, string]> = [
      ["Dashboard Principal", "/"],
      ["Meu Perfil", "/perfil"],
      ["Configurações", "/configuracoes"],
    ];
    for (const [rotulo, rota] of casos) {
      navigateMock.mockReset();
      buscaMock.setQuery = vi.fn();
      const { unmount } = render(<SearchCommand />);
      fireEvent.click(screen.getByRole("button", { name: /Buscar/ }));
      fireEvent.click(screen.getByText(rotulo));
      expect(navigateMock).toHaveBeenCalledWith(rota);
      expect(buscaMock.setQuery).toHaveBeenCalledWith("");
      expect(screen.queryByRole("dialog")).toBeNull();
      unmount();
    }
  });

  it("com texto curto mostra a dica de minimo de 2 caracteres", () => {
    buscaMock.query = "z";
    abrir();
    expect(screen.getByText(/Digite pelo menos 2 caracteres/)).toBeTruthy();
  });

  it("com texto longo sem resultado mostra a mensagem de vazio", () => {
    buscaMock.query = "zzzzz";
    abrir();
    expect(screen.getByText("Nenhum resultado encontrado.")).toBeTruthy();
    expect(screen.queryByText(/Digite pelo menos 2/)).toBeNull();
  });

  it("agrupa resultados por tipo, mostra status e navega ao selecionar", () => {
    buscaMock.results = [
      {
        id: "1",
        type: "entrega",
        title: "Pedido 100",
        subtitle: "Sao Paulo",
        status: "em transito",
        url: "/envios/1",
      },
      {
        id: "2",
        type: "entrega",
        title: "Pedido 200",
        subtitle: "Rio",
        url: "/envios/2",
      },
      {
        id: "3",
        type: "cliente",
        title: "Acme Ltda",
        subtitle: "acme@exemplo.test",
        url: "/clientes/3",
      },
    ];
    buscaMock.hasResults = true;
    buscaMock.totalResults = 3;
    abrir();
    expect(screen.getByText("Entrega")).toBeTruthy();
    expect(screen.getByText("Cliente")).toBeTruthy();
    expect(screen.getByText("em transito")).toBeTruthy();
    expect(screen.getByText("3 resultados encontrados")).toBeTruthy();
    fireEvent.click(screen.getByText("Acme Ltda"));
    expect(navigateMock).toHaveBeenCalledWith("/clientes/3");
    expect(buscaMock.setQuery).toHaveBeenCalledWith("");
  });

  it("sem resultados nao mostra o contador e sem busca nao mostra spinner", () => {
    abrir();
    expect(screen.queryByText(/resultados encontrados/)).toBeNull();
    expect(document.querySelector("svg.animate-spin")).toBeNull();
  });

  it("enquanto busca mostra o spinner", () => {
    buscaMock.isSearching = true;
    abrir();
    expect(document.querySelector("svg.animate-spin")).not.toBeNull();
  });
});
