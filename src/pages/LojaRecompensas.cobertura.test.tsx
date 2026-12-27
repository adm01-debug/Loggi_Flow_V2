import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";

const h = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  auth: { user: { id: "user-1" } as { id: string } | null, isAdmin: false },
  gami: {
    userLevel: { coins: 500 } as { coins: number } | null,
    gamificacaoAtiva: true,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: h.rpcMock, from: h.fromMock },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => h.auth }));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => h.gami,
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/rewards/RewardPurchaseHistory", () => ({
  RewardPurchaseHistory: () => <div data-testid="historico" />,
}));
vi.mock("@/components/rewards/RewardDeliveryManager", () => ({
  RewardDeliveryManager: () => <div data-testid="entregas" />,
}));
vi.mock("@/components/rewards/RewardItemManager", () => ({
  RewardItemManager: ({ items }: { items: unknown[] }) => (
    <div data-testid="premios">{items.length}</div>
  ),
}));
vi.mock("sonner", () => ({
  toast: { success: h.toastSuccess, error: h.toastError },
}));

// FilterBar usa Select do Radix (nao abre no jsdom): stub expõe os mesmos callbacks.
vi.mock("@/components/common/FilterBar", () => ({
  FilterBar: (p: {
    search: string;
    onSearchChange: (v: string) => void;
    extraFilters: Array<{
      key: string;
      value: string;
      onChange: (v: string) => void;
      options: Array<{ value: string; label: string }>;
    }>;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    totalFiltered: number;
    totalOriginal: number;
  }) => (
    <div>
      <input
        aria-label="busca"
        value={p.search}
        onChange={(e) => p.onSearchChange(e.target.value)}
      />
      {p.extraFilters.flatMap((f) =>
        ["all", ...f.options.map((o) => o.value)].map((v) => (
          <button key={`${f.key}-${v}`} onClick={() => f.onChange(v)}>
            {`${f.key}:${v}`}
          </button>
        )),
      )}
      <span data-testid="contagem">{`${p.totalFiltered}/${p.totalOriginal}`}</span>
      {p.hasActiveFilters && <button onClick={p.onClearFilters}>limpar</button>}
    </div>
  ),
}));

import LojaRecompensas from "./LojaRecompensas";

const item = (over: Record<string, unknown>) => ({
  id: "x",
  name: "Item",
  description: "Descricao",
  coins_cost: 100,
  category: "alimentacao",
  icon: "Coffee",
  rarity: "common",
  available: true,
  stock: 5,
  ...over,
});

const ITENS = [
  item({ id: "r1", name: "Café premium", coins_cost: 100 }),
  item({
    id: "r2",
    name: "Camiseta oficial",
    description: "Camiseta da frota",
    coins_cost: 200,
    category: "vestuario",
    icon: "Shirt",
    rarity: "rare",
    stock: 0,
  }),
  item({
    id: "r3",
    name: "Mouse gamer",
    coins_cost: 900,
    category: "tecnologia",
    icon: "IconeInexistente",
    rarity: "legendary",
    stock: null,
  }),
  item({
    id: "r4",
    name: "Vale combustivel",
    coins_cost: 50,
    rarity: "epic",
    available: false,
  }),
];

function prepararLista(resolve: () => Promise<unknown>) {
  const chain = { select: vi.fn(), order: vi.fn() };
  chain.select.mockReturnValue(chain);
  chain.order.mockImplementation(resolve);
  h.fromMock.mockReturnValue(chain);
  return chain;
}

function renderLoja() {
  const client = makeQueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LojaRecompensas />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { spy };
}

const nomesNaTela = () =>
  screen.getAllByRole("heading", { level: 3 }).map((e) => e.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  h.auth = { user: { id: "user-1" }, isAdmin: false };
  h.gami = { userLevel: { coins: 500 }, gamificacaoAtiva: true };
  prepararLista(() => Promise.resolve({ data: ITENS, error: null }));
});

describe("LojaRecompensas — estados da tela", () => {
  it("enquanto carrega nao mostra o catalogo", () => {
    prepararLista(() => new Promise(() => undefined));
    renderLoja();
    expect(screen.queryByText("Loja de Recompensas")).toBeNull();
    expect(screen.queryByText("Nenhuma recompensa disponível")).toBeNull();
  });

  it("erro de consulta mostra mensagem e acao de tentar novamente", async () => {
    prepararLista(() =>
      Promise.resolve({ data: null, error: new Error("banco fora") }),
    );
    renderLoja();
    expect(
      await screen.findByText("Erro ao carregar loja de recompensas"),
    ).toBeInTheDocument();
    expect(screen.getByText("banco fora")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
  });

  it("catalogo vazio mostra o estado vazio da loja", async () => {
    prepararLista(() => Promise.resolve({ data: [], error: null }));
    renderLoja();
    expect(
      await screen.findByText("Nenhuma recompensa disponível"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ainda não há recompensas cadastradas na loja."),
    ).toBeInTheDocument();
  });

  it("catalogo vazio para admin mantem o caminho para cadastrar", async () => {
    h.auth = { user: { id: "user-1" }, isAdmin: true };
    prepararLista(() => Promise.resolve({ data: [], error: null }));
    renderLoja();
    fireEvent.mouseDown(
      await screen.findByRole("tab", { name: /Gerenciar prêmios/ }),
      { button: 0 },
    );
    expect(await screen.findByTestId("premios")).toHaveTextContent("0");
    expect(screen.queryByText("Nenhuma recompensa encontrada")).toBeNull();
    // Busca e ordenacao da vitrine nao agem no cadastro, entao saem da aba.
    expect(screen.queryByPlaceholderText("Buscar recompensas...")).toBeNull();
    expect(screen.queryByRole("button", { name: /Preço/ })).toBeNull();
  });

  it("consulta reward_items ordenado por preco crescente", async () => {
    const chain = prepararLista(() =>
      Promise.resolve({ data: ITENS, error: null }),
    );
    renderLoja();
    await screen.findByText("Café premium");
    expect(h.fromMock).toHaveBeenCalledWith("reward_items");
    expect(chain.select).toHaveBeenCalledWith("*");
    expect(chain.order).toHaveBeenCalledWith("coins_cost", { ascending: true });
  });

  it("mostra saldo, estoque e ordena por preco crescente", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getAllByText("Estoque: 5")).toHaveLength(2);
    expect(screen.getByText("Estoque: 0")).toBeInTheDocument();
    expect(nomesNaTela()).toEqual([
      "Vale combustivel",
      "Café premium",
      "Camiseta oficial",
      "Mouse gamer",
    ]);
  });

  it("saldo zerado quando nao ha nivel do usuario", async () => {
    h.gami = { userLevel: null, gamificacaoAtiva: true };
    renderLoja();
    await screen.findByText("Café premium");
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Sem moedas" }).length,
    ).toBeGreaterThan(0);
  });

  it("rotula cada card conforme disponibilidade, estoque e saldo", async () => {
    h.gami = { userLevel: { coins: 150 }, gamificacaoAtiva: true };
    renderLoja();
    await screen.findByText("Café premium");
    const rotuloDe = (nome: string) =>
      within(
        screen.getByText(nome).closest(".card-interactive") as HTMLElement,
      ).getByRole("button");
    expect(rotuloDe("Café premium")).toHaveTextContent("Resgatar");
    expect(rotuloDe("Café premium")).toBeEnabled();
    expect(rotuloDe("Vale combustivel")).toHaveTextContent("Indisponível");
    expect(rotuloDe("Vale combustivel")).toBeDisabled();
    expect(rotuloDe("Camiseta oficial")).toHaveTextContent("Sem estoque");
    expect(rotuloDe("Mouse gamer")).toHaveTextContent("Sem moedas");
    expect(rotuloDe("Mouse gamer")).toBeDisabled();
  });

  it("gamificacao desativada avisa e pausa todos os resgates", async () => {
    h.gami = { userLevel: { coins: 500 }, gamificacaoAtiva: false };
    renderLoja();
    expect(
      await screen.findByText(/Gamificação desativada em Configurações/),
    ).toBeInTheDocument();
    const botoes = screen.getAllByRole("button", { name: "Resgates pausados" });
    expect(botoes).toHaveLength(ITENS.length);
    botoes.forEach((b) => expect(b).toBeDisabled());
  });
});

describe("LojaRecompensas — abas, filtros e ordenacao", () => {
  it("aba de categoria filtra os cards e a vazia mostra mensagem", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Vestuário" }), {
      button: 0,
    });
    await waitFor(() => expect(nomesNaTela()).toEqual(["Camiseta oficial"]));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Experiências" }), {
      button: 0,
    });
    expect(
      await screen.findByText("Nenhuma recompensa encontrada"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });

  it("abas Meus Resgates e Entregas (so admin) abrem seus paineis", async () => {
    h.auth = { user: { id: "user-1" }, isAdmin: true };
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Meus Resgates/ }), {
      button: 0,
    });
    expect(await screen.findByTestId("historico")).toBeInTheDocument();
    expect(screen.queryByText("Nenhuma recompensa encontrada")).toBeNull();
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Entregas/ }), {
      button: 0,
    });
    expect(await screen.findByTestId("entregas")).toBeInTheDocument();
    expect(screen.queryByTestId("historico")).toBeNull();
  });

  it("usuario comum nao ve a aba Entregas", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    expect(screen.queryByRole("tab", { name: /Entregas/ })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Gerenciar prêmios/ })).toBeNull();
  });

  it("filtro de disponibilidade separa disponiveis e indisponiveis", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.click(screen.getByRole("button", { name: "available:no" }));
    await waitFor(() => expect(nomesNaTela()).toEqual(["Vale combustivel"]));
    fireEvent.click(screen.getByRole("button", { name: "available:yes" }));
    await waitFor(() =>
      expect(nomesNaTela()).not.toContain("Vale combustivel"),
    );
    expect(screen.getByTestId("contagem")).toHaveTextContent("3/3");
  });

  it("filtro de raridade restringe e 'all' remove o filtro", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.click(screen.getByRole("button", { name: "rarity:rare" }));
    await waitFor(() => expect(nomesNaTela()).toEqual(["Camiseta oficial"]));
    fireEvent.click(screen.getByRole("button", { name: "rarity:all" }));
    await waitFor(() => expect(nomesNaTela()).toHaveLength(4));
  });

  it("busca por texto filtra por nome ou descricao", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.change(screen.getByLabelText("busca"), {
      target: { value: "frota" },
    });
    await waitFor(() => expect(nomesNaTela()).toEqual(["Camiseta oficial"]));
  });

  it("limpar filtros restaura a lista completa e a disponibilidade", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.click(screen.getByRole("button", { name: "available:no" }));
    fireEvent.click(await screen.findByRole("button", { name: "limpar" }));
    await waitFor(() => expect(nomesNaTela()).toHaveLength(4));
    expect(screen.queryByRole("button", { name: "limpar" })).toBeNull();
  });

  it("botao Preco inverte a ordem e Raridade reordena", async () => {
    renderLoja();
    await screen.findByText("Café premium");
    fireEvent.click(screen.getByRole("button", { name: /Preço/ }));
    await waitFor(() =>
      expect(nomesNaTela()).toEqual([
        "Mouse gamer",
        "Camiseta oficial",
        "Café premium",
        "Vale combustivel",
      ]),
    );
    fireEvent.click(screen.getByRole("button", { name: /Raridade/ }));
    await waitFor(() =>
      expect(nomesNaTela()).toEqual([
        "Café premium",
        "Vale combustivel",
        "Mouse gamer",
        "Camiseta oficial",
      ]),
    );
  });

  it("pagina de 9 em 9 e navega para a proxima pagina", async () => {
    const muitos = Array.from({ length: 11 }, (_, i) =>
      item({
        id: `p${i}`,
        name: `Prêmio ${String(i).padStart(2, "0")}`,
        coins_cost: i + 1,
      }),
    );
    prepararLista(() => Promise.resolve({ data: muitos, error: null }));
    renderLoja();
    await screen.findByText("Prêmio 00");
    expect(nomesNaTela()).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    await waitFor(() =>
      expect(nomesNaTela()).toEqual(["Prêmio 09", "Prêmio 10"]),
    );
  });
});
